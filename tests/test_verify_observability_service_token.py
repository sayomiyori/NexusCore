"""Machine credentials: the relay exchanges client credentials for short-lived tokens."""

import contextlib
import io
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from uuid import UUID, uuid4

import httpx

from scripts import relay_observability as relay

# Patching relay.httpx.Client patches the shared module, so keep the real class for factories.
REAL_CLIENT = httpx.Client

TENANT, BOT = UUID(int=10), UUID(int=20)
ORIGINS = {"agent": "http://127.0.0.1:1", "auth": "http://127.0.0.1:4",
           "eventpipe": "http://127.0.0.1:2", "pipewatch": "http://127.0.0.1:3"}
JOB = {"id": str(UUID(int=100)), "event_id": str(UUID(int=200)), "state": "completed",
       "attempts": 1, "updated_at": "2026-10-22T10:00:00Z"}
TENANT_BODY = {"id": str(TENANT), "role": "owner", "created_at": "2026-10-20T10:00:00Z"}


def response(data, status=200):
    return httpx.Response(status, stream=httpx.ByteStream(json.dumps(data).encode()))


class ServiceTokenTests(unittest.TestCase):
    def setUp(self):
        self.calls = []
        self.token_status = 200
        self.token_body = {"access_token": "svc-bearer-value", "expires_in": 900}

        def handle(request):
            self.calls.append((request.method, str(request.url)))
            if request.url.port == 4 and request.method == "POST":
                if request.url.path == "/api/v1/auth/service-token":
                    payload = request.content and json.loads(request.content)
                    self.assertEqual(payload, {"client_id": "client-id", "client_secret": "client-secret"})
                    return response(self.token_body, self.token_status)
                # authorize calls from the sink side are not part of this test
                return response({"allowed": True})
            if request.method == "GET":
                if request.url.port == 4:
                    return response(TENANT_BODY)
                return response({"items": [JOB], "next_cursor": None})
            role = "eventpipe" if request.url.port == 2 else "pipewatch"
            self.last_authorization = request.headers.get("authorization")
            return response({"status": "accepted", "event_id": str(uuid4())} if role == "eventpipe"
                            else {"status": "accepted", "count": 1})

        self.handle = handle
        self.client = httpx.Client(transport=httpx.MockTransport(handle), trust_env=False)
        self.addCleanup(self.client.close)

    def source(self):
        return relay.ServiceTokenSource(self.client, ORIGINS["auth"], "client-id", "client-secret")

    def test_token_is_fetched_once_and_reused(self):
        source = self.source()
        self.assertEqual(source.token(), "svc-bearer-value")
        self.assertEqual(source.token(), "svc-bearer-value")
        token_calls = [call for call in self.calls if call[1].endswith("/api/v1/auth/service-token")]
        self.assertEqual(len(token_calls), 1)

    def test_rejected_credentials_fail_closed(self):
        self.token_status = 401
        with self.assertRaises(ValueError):
            self.source().token()

    def test_malformed_and_untrusted_responses_fail_closed(self):
        for body in ({"expires_in": 900}, {"access_token": "t", "expires_in": 0},
                     {"access_token": "t", "expires_in": 900000}, {"access_token": "has space", "expires_in": 60}):
            self.token_body = body
            with self.assertRaises(ValueError):
                self.source().token()

    def test_incomplete_credentials_are_rejected(self):
        for client_id, secret in (("", "x"), ("x", "")):
            with self.assertRaises(ValueError):
                relay.ServiceTokenSource(self.client, ORIGINS["auth"], client_id, secret)

    def test_main_uses_service_credentials_without_a_human_token(self):
        with tempfile.TemporaryDirectory() as directory:
            state = Path(directory) / "state.sqlite"
            args = ["--agent-origin", ORIGINS["agent"], "--auth-origin", ORIGINS["auth"],
                    "--eventpipe-origin", ORIGINS["eventpipe"], "--pipewatch-origin", ORIGINS["pipewatch"],
                    "--tenant-id", str(TENANT), "--bot-id", str(BOT), "--state", str(state)]
            env = {"NEXUS_SERVICE_CLIENT_ID": "client-id", "NEXUS_SERVICE_CLIENT_SECRET": "client-secret",
                   "NEXUS_EVENTS_TOKEN": ""}
            output = io.StringIO()
            with (patch.dict(os.environ, env, clear=False),
                  patch.object(relay.httpx, "Client", side_effect=lambda *a, **k: REAL_CLIENT(
                      transport=httpx.MockTransport(self.handle), trust_env=False)),
                  contextlib.redirect_stdout(output)):
                self.assertEqual(relay.main(args), 0)
            self.assertEqual(json.loads(output.getvalue())["accepted"], 4)
            self.assertEqual(self.last_authorization, "Bearer svc-bearer-value")

    def test_service_credentials_require_an_auth_origin(self):
        with tempfile.TemporaryDirectory() as directory:
            args = ["--agent-origin", ORIGINS["agent"], "--eventpipe-origin", ORIGINS["eventpipe"],
                    "--pipewatch-origin", ORIGINS["pipewatch"], "--tenant-id", str(TENANT),
                    "--bot-id", str(BOT), "--state", str(Path(directory) / "state.sqlite")]
            env = {"NEXUS_SERVICE_CLIENT_ID": "client-id", "NEXUS_SERVICE_CLIENT_SECRET": "client-secret",
                   "NEXUS_EVENTS_TOKEN": ""}
            with patch.dict(os.environ, env, clear=False), contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(relay.main(args), 1)


if __name__ == "__main__":
    unittest.main()
