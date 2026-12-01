"""Relay tenant-authorized metadata observations to EventPipe and PipeWatch; opt-in only."""

import argparse
import ipaddress
import json
import os
import random
import sqlite3
import stat
import sys
import time
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from uuid import NAMESPACE_URL, UUID, uuid5

import httpx
from pydantic import AwareDatetime, BaseModel, Field, StrictBool

if __package__:
    from .local_files import new_descriptor
else:
    from local_files import new_descriptor

MAX_BODY = 256 * 1024
# EventPipe answers 503 only after its 5 s producer timeout. A client deadline at or below
# that turns every definite rejection into an ambiguous timeout, so outlast the receiver.
RECEIVER_PRODUCER_TIMEOUT_SECONDS = 5
REQUEST_TIMEOUT_SECONDS = 15
SINKS = ("eventpipe", "pipewatch")
EVENT_TYPE = "ai.job.observed"
SOURCE_TYPES = {"agent": EVENT_TYPE, "auth": "auth.tenant.observed", "webhook": "webhook.bot.observed"}

MAX_ATTEMPTS = 8
RETRY_BASE_SECONDS = 5
RETRY_CAP_SECONDS = 300
DELIVERY_SCHEMA = """
    CREATE TABLE relay_deliveries(
        event_id TEXT NOT NULL REFERENCES relay_events(id), sink TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','unknown','accepted','rejected','dead_letter')),
        receipt TEXT, attempts INTEGER NOT NULL DEFAULT 0,
        next_attempt_at TEXT, last_status TEXT, PRIMARY KEY(event_id,sink));
"""
# Only these responses prove the receiver stored nothing. EventPipe answers 503 when
# Kafka rejected the write; PipeWatch has no equivalent contract, so its 503 stays ambiguous.
DEFINITE_REJECTIONS = frozenset({400, 401, 403, 404, 422, 429})
RECEIVER_REJECTIONS = {"eventpipe": DEFINITE_REJECTIONS | {503}, "pipewatch": DEFINITE_REJECTIONS}


def retry_delay(attempts):
    # attempts is the number of requests already made; jitter applies after the cap.
    base = min(RETRY_CAP_SECONDS, RETRY_BASE_SECONDS * 2 ** (attempts - 1))
    return base * random.uniform(0.8, 1.2)


class ResponseStatus(ValueError):
    def __init__(self, status):
        super().__init__("Unexpected response")
        self.status = status


class Parser(argparse.ArgumentParser):
    def error(self, message):
        super().error("Invalid arguments; details withheld")


class Job(BaseModel):
    id: UUID
    event_id: UUID
    state: Literal["pending", "processing", "completed", "failed", "unknown"]
    attempts: int = Field(strict=True, ge=0, le=2**31 - 1)
    updated_at: AwareDatetime


class Page(BaseModel):
    items: list[Job] = Field(max_length=100)
    next_cursor: UUID | None


class Tenant(BaseModel):
    id: UUID
    role: Literal["owner", "member"]
    created_at: AwareDatetime


class Bot(BaseModel):
    id: UUID
    tenant_id: UUID
    is_active: StrictBool
    webhook_status: Literal["not_configured", "configuring", "configured", "failed", "unknown"]
    updated_at: AwareDatetime


def origin(value):
    parsed = urlsplit(value)
    address = ipaddress.IPv4Address(parsed.hostname or "")
    allowed = any(address in ipaddress.IPv4Network(net) for net in (
        "127.0.0.0/8", "10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16",
    ))
    if (not allowed or parsed.scheme not in {"http", "https"} or parsed.username is not None
            or parsed.password is not None or parsed.query or parsed.fragment
            or parsed.path not in {"", "/"} or parsed.port == 0 or parsed.netloc.endswith(":")
            or not value.isascii() or any(c.isspace() or ord(c) < 32 for c in value)):
        raise ValueError("Invalid private origin")
    return f"{parsed.scheme}://{address}:{parsed.port or (443 if parsed.scheme == 'https' else 80)}"


def migrate_state(db):
    columns = {row[1] for row in db.execute("PRAGMA table_info(relay_deliveries)")}
    if "attempts" in columns:
        return
    # SQLite cannot widen the state CHECK in place; rebuild the table and keep every row.
    with db:
        db.execute(DELIVERY_SCHEMA.replace("relay_deliveries", "relay_deliveries_v2"))
        db.execute("INSERT INTO relay_deliveries_v2(event_id,sink,state,receipt) "
                   "SELECT event_id,sink,state,receipt FROM relay_deliveries")
        db.execute("DROP TABLE relay_deliveries")
        db.execute("ALTER TABLE relay_deliveries_v2 RENAME TO relay_deliveries")


def open_state(path, binding, *, read_only=False):
    if path.is_symlink() or path.is_junction() or (path.exists() and not stat.S_ISREG(path.stat().st_mode)):
        raise ValueError("Invalid state file")
    fresh = not path.exists()
    if read_only and fresh:
        raise ValueError("Existing state required")
    if read_only:
        # WAL readers may create/write shared-memory files even with mode=ro.
        with path.open("rb") as source:
            if source.read(20)[18:20] != b"\x01\x01":
                raise ValueError("Rollback-journal state required")
    if fresh:
        os.close(new_descriptor(path))
    db = (sqlite3.connect(path.absolute().as_uri() + "?mode=ro", uri=True, timeout=5)
          if read_only else sqlite3.connect(path, timeout=5))
    try:
        if fresh:
            db.executescript("CREATE TABLE relay_meta(binding TEXT NOT NULL);"
                             "CREATE TABLE relay_events(id TEXT PRIMARY KEY, envelope TEXT NOT NULL);"
                             + DELIVERY_SCHEMA)
            with db:
                db.execute("INSERT INTO relay_meta VALUES (?)", (binding,))
        if binding is not None and db.execute("SELECT binding FROM relay_meta").fetchall() != [(binding,)]:
            raise ValueError("State identity mismatch")
        if not read_only:
            migrate_state(db)
        return db
    except Exception:
        db.close()
        raise


def dead_letters(db):
    columns = {row[1] for row in db.execute("PRAGMA table_info(relay_deliveries)")}
    if "attempts" not in columns:
        # A pre-retry state file cannot hold dead letters; reading it stays side-effect free.
        return []
    rows = db.execute("SELECT event_id,sink,attempts,last_status FROM relay_deliveries "
                      "WHERE state='dead_letter' ORDER BY event_id,sink LIMIT 101").fetchall()
    if len(rows) > 100:
        raise ValueError("Dead-letter limit exceeded")
    return [{"event_id": identifier, "sink": sink, "attempts": attempts, "last_status": status}
            for identifier, sink, attempts, status in rows]


def utc_timestamp(value):
    try:
        return value.astimezone(UTC).isoformat()
    except OverflowError:
        raise ValueError("Timestamp exceeds UTC range") from None


def envelope(job, tenant_id, bot_id):
    occurred = utc_timestamp(job.updated_at)
    identifier = str(uuid5(NAMESPACE_URL, json.dumps([
        EVENT_TYPE, str(tenant_id), str(bot_id), str(job.id), str(job.event_id),
        job.state, job.attempts, occurred,
    ], separators=(",", ":"))))
    return {"event_id": identifier, "event_type": EVENT_TYPE, "schema_version": 1,
            "occurred_at": occurred, "tenant_id": str(tenant_id), "bot_id": str(bot_id),
            "correlation_id": str(job.event_id), "idempotency_key": identifier,
            "payload": {"job_id": str(job.id), "ingress_event_id": str(job.event_id),
                        "state": job.state, "attempts": job.attempts}}


def metadata_envelope(role, item, tenant_id, bot_id):
    kind = SOURCE_TYPES[role]
    if role == "auth":
        if item.id != tenant_id:
            raise ValueError("Canonical tenant mismatch")
        scope_bot = None
        payload = {"tenant_created_at": utc_timestamp(item.created_at), "observed_role": item.role}
        # The envelope must stay byte-identical across sweeps: reconciliation compares the
        # stored payload, so a poll-time timestamp would turn every later sweep into a conflict.
        occurred = utc_timestamp(item.created_at)
        identity_time = None
    else:
        if item.id != bot_id or item.tenant_id != tenant_id:
            raise ValueError("Canonical bot scope mismatch")
        scope_bot = str(bot_id)
        payload = {"is_active": item.is_active, "webhook_status": item.webhook_status}
        occurred = identity_time = utc_timestamp(item.updated_at)
    identifier = str(uuid5(NAMESPACE_URL, json.dumps([
        kind, str(tenant_id), scope_bot, identity_time, payload,
    ], sort_keys=True, separators=(",", ":"))))
    return {"event_id": identifier, "event_type": kind, "schema_version": 1,
            "occurred_at": occurred, "tenant_id": str(tenant_id), "bot_id": scope_bot,
            "correlation_id": str(item.id), "idempotency_key": identifier, "payload": payload}


def same_event(left, right):
    try:
        return json.dumps(left, sort_keys=True, allow_nan=False) == json.dumps(right, sort_keys=True, allow_nan=False)
    except RecursionError:
        raise ValueError("Nested event exceeds parser limit") from None


def saved_event(identifier, raw, tenant_id, bot_id):
    if len(raw) > MAX_BODY:
        raise ValueError("Saved event exceeds limit")
    try:
        event = json.loads(raw)
    except RecursionError:
        raise ValueError("Nested saved event exceeds parser limit") from None
    payload, kind = event["payload"], event["event_type"]
    occurred = datetime.fromisoformat(event["occurred_at"])
    if occurred.tzinfo is None:
        raise ValueError("Aware event time required")
    if kind == EVENT_TYPE:
        expected = envelope(Job(id=payload["job_id"], event_id=payload["ingress_event_id"],
                                state=payload["state"], attempts=payload["attempts"], updated_at=occurred), tenant_id, bot_id)
    elif kind == SOURCE_TYPES["auth"]:
        expected = metadata_envelope("auth", Tenant(id=tenant_id, role=payload["observed_role"],
                                     created_at=payload["tenant_created_at"]), tenant_id, bot_id)
        expected["occurred_at"] = utc_timestamp(occurred)
    elif kind == SOURCE_TYPES["webhook"]:
        expected = metadata_envelope("webhook", Bot(id=bot_id, tenant_id=tenant_id,
                                     is_active=payload["is_active"], webhook_status=payload["webhook_status"],
                                     updated_at=occurred), tenant_id, bot_id)
    else:
        raise ValueError("Unknown event type")
    if expected["event_id"] != identifier or not same_event(expected, event):
        raise ValueError("Saved event identity mismatch")
    return expected


class ServiceTokenSource:
    """Machine credential for the relay: short-lived tokens from client credentials.

    The client secret stays in the environment; only the derived token is ever sent.
    """

    def __init__(self, client, origin, client_id, secret):
        if not client_id or not secret:
            raise ValueError("Incomplete service credentials")
        self.client, self.origin = client, origin
        self.client_id, self.secret = client_id, secret
        self._token = None
        self._expires_at = 0.0

    def token(self):
        if self._token is not None and time.monotonic() < self._expires_at - 60:
            return self._token
        with self.client.stream("POST", self.origin + "/api/v1/auth/service-token",
                                json={"client_id": self.client_id, "client_secret": self.secret},
                                follow_redirects=False) as response:
            if response.status_code != 200 or response.headers.get("content-encoding", "identity") != "identity":
                raise ValueError("Service token unavailable")
            raw = bytearray()
            for chunk in response.iter_raw():
                if len(raw) + len(chunk) > MAX_BODY:
                    raise ValueError("Service token response too large")
                raw.extend(chunk)
        try:
            body = json.loads(raw)
            token = body["access_token"]
            expires_in = int(body["expires_in"])
        except (KeyError, TypeError, ValueError, RecursionError):
            raise ValueError("Invalid service token response") from None
        if not 1 <= expires_in <= 86400:
            raise ValueError("Invalid service token lifetime")
        if not 1 <= len(token) <= 8192 or not token.isascii() or not token.isprintable() or any(c.isspace() for c in token):
            raise ValueError("Invalid service token")
        self._token, self._expires_at = token, time.monotonic() + expires_in
        return token


class Relay:
    def __init__(self, db, client, origins, tenant_id, bot_id, token):
        self.db, self.client, self.origins = db, client, origins
        self.tenant_id, self.bot_id = tenant_id, bot_id
        self.set_token(token)

    def set_token(self, token):
        if not 1 <= len(token) <= 8192 or not token.isascii() or any(c.isspace() or ord(c) < 32 for c in token):
            raise ValueError("Invalid bearer")
        self.headers = {"Authorization": "Bearer " + token, "X-Tenant-ID": str(self.tenant_id),
                        "Accept-Encoding": "identity"}

    def request(self, method, role, path, body=None):
        with self.client.stream(method, self.origins[role] + path, headers=self.headers, json=body,
                                follow_redirects=False) as response:
            if response.status_code != 200:
                raise ResponseStatus(response.status_code)
            if response.headers.get("content-encoding", "identity") != "identity":
                raise ValueError("Unexpected response")
            raw = bytearray()
            for chunk in response.iter_raw():
                if len(raw) + len(chunk) > MAX_BODY:
                    raise ValueError("Response too large")
                raw.extend(chunk)
            try:
                return json.loads(raw)
            except RecursionError:
                raise ValueError("Nested response exceeds parser limit") from None

    def store(self, event):
        encoded = json.dumps(event, sort_keys=True, separators=(",", ":"))
        self.db.execute("INSERT OR IGNORE INTO relay_events VALUES (?,?)", (event["event_id"], encoded))
        for sink in SINKS:
            self.db.execute("INSERT OR IGNORE INTO relay_deliveries(event_id,sink,state,receipt) "
                            "VALUES (?,?,'pending',NULL)", (event["event_id"], sink))

    def collect_jobs(self):
        cursor = None
        route = f"/api/v1/tenants/{self.tenant_id}/bots/{self.bot_id}/ai/jobs?limit=100"
        for _ in range(100):
            page = Page.model_validate(self.request("GET", "agent", route + (f"&cursor={cursor}" if cursor else "")))
            if page.next_cursor and (not page.items or page.next_cursor != page.items[-1].id
                                     or (cursor is not None and page.next_cursor <= cursor)):
                raise ValueError("Invalid pagination")
            if any(a.id >= b.id for a, b in zip(page.items, page.items[1:])) or (
                    cursor is not None and any(item.id <= cursor for item in page.items)):
                raise ValueError("Unordered page")
            with self.db:
                for job in page.items:
                    self.store(envelope(job, self.tenant_id, self.bot_id))
            if page.next_cursor is None:
                return
            cursor = page.next_cursor
        raise ValueError("Sweep page limit exceeded")

    def collect(self):
        allowed = set()
        failures = 0
        for role, kind in SOURCE_TYPES.items():
            if role not in self.origins:
                continue
            try:
                if role == "agent":
                    self.collect_jobs()
                else:
                    route = f"/api/v1/tenants/{self.tenant_id}"
                    if role == "webhook":
                        route += f"/bots/{self.bot_id}"
                    model = Tenant if role == "auth" else Bot
                    item = model.model_validate(self.request("GET", role, route))
                    event = metadata_envelope(role, item, self.tenant_id, self.bot_id)
                    with self.db:
                        self.store(event)
                allowed.add(kind)
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                failures += 1
        if not allowed:
            raise ValueError("No source completed an authorized scan")
        return allowed, failures

    def eventpipe_matches(self, wanted):
        matches = {identifier: [] for identifier in wanted}
        seen = set()
        for page in range(1, 11):
            rows = self.request("GET", "eventpipe_query", f"/api/v1/events?source=nexuscore&page={page}&size=100")
            if not isinstance(rows, list) or len(rows) > 100:
                raise ValueError("Invalid event list")
            for row in rows:
                remote_id = str(UUID(row["event_id"]))
                if remote_id in seen or row["source"] != "nexuscore" or not isinstance(row["event_type"], str):
                    raise ValueError("Invalid event summary")
                seen.add(remote_id)
                full = self.request("GET", "eventpipe_query", "/api/v1/events/" + remote_id)
                if (full["event_id"] != remote_id or full["source"] != "nexuscore"
                        or full["event_type"] != row["event_type"]
                        or not isinstance(full["payload"], dict) or not isinstance(full["metadata"], dict)):
                    raise ValueError("Invalid event detail")
                for identifier in {full["payload"].get("event_id"), full["metadata"].get("relay_event_id")}:
                    if identifier not in wanted:
                        continue
                    event = wanted[identifier]
                    metadata = {"relay_event_id": identifier, **({"bot_id": event["bot_id"]} if event["bot_id"] else {})}
                    matches[identifier].append(full["event_type"] == event["event_type"]
                                               and same_event(full["payload"], event)
                                               and same_event(full["metadata"], metadata))
            if len(rows) < 100:
                return matches
        raise ValueError("Incomplete event scan")

    def pipewatch_matches(self, event):
        identifier = event["event_id"]
        page = self.request("GET", "pipewatch", f"/api/v1/logs?service=nexuscore&trace_id={identifier}&page=1&size=2")
        total, items = page["total"], page["items"]
        if (type(total) is not int or total < 0 or type(page["page"]) is not int or page["page"] != 1
                or type(page["size"]) is not int or page["size"] != 2
                or not isinstance(items, list) or len(items) != min(total, 2)):
            raise ValueError("Invalid log page")
        matches = [item["service"] == "nexuscore" and item["trace_id"] == identifier
                   and item["message"] == event["event_type"] and same_event(item["metadata"], event) for item in items]
        return matches

    def reconcile(self):
        rows = self.db.execute("SELECT d.event_id,d.sink,e.envelope FROM relay_deliveries d "
                               "LEFT JOIN relay_events e ON e.id=d.event_id WHERE d.state='unknown' "
                               "ORDER BY d.event_id,d.sink LIMIT 101").fetchall()
        if len(rows) > 100:
            raise ValueError("Unknown delivery limit exceeded")
        events = {}
        for identifier, sink, raw in rows:
            if sink not in SINKS:
                raise ValueError("Unknown sink")
            events[identifier] = saved_event(identifier, raw, self.tenant_id, self.bot_id)
        counts = dict.fromkeys(("confirmed", "unresolved", "duplicates", "conflicts", "errors"), 0)
        wanted = {identifier: events[identifier] for identifier, sink, _ in rows if sink == "eventpipe"}
        eventpipe = None
        if wanted:
            try:
                eventpipe = self.eventpipe_matches(wanted)
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                pass
        for identifier, sink, _ in rows:
            try:
                if sink == "eventpipe":
                    if eventpipe is None:
                        raise ValueError("Event scan failed")
                    matches = eventpipe[identifier]
                else:
                    matches = self.pipewatch_matches(events[identifier])
                status = ("conflicts" if not all(matches) else "duplicates" if len(matches) > 1
                          else "confirmed" if matches else "unresolved")
                counts[status] += 1
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                counts["errors"] += 1
        return counts

    def sweep(self):
        # Gate each type on its own fresh source authorization, including saved pending rows.
        allowed, failures = self.collect()
        now = datetime.now(UTC)
        due = self.db.execute("SELECT event_id,sink,attempts FROM relay_deliveries WHERE state='pending'").fetchall()
        for identifier, sink, attempts, scheduled in self.db.execute(
                "SELECT event_id,sink,attempts,next_attempt_at FROM relay_deliveries WHERE state='rejected'"):
            if datetime.fromisoformat(scheduled) <= now:
                due.append((identifier, sink, attempts))
        for identifier, sink, attempts in due:
            event = json.loads(self.db.execute("SELECT envelope FROM relay_events WHERE id=?", (identifier,)).fetchone()[0])
            if event["event_type"] not in allowed:
                continue
            with self.db:
                # Committed before the HTTP call: a crash stays ambiguous, never a silent success.
                claimed = self.db.execute(
                    "UPDATE relay_deliveries SET state='unknown',attempts=attempts+1,"
                    "next_attempt_at=NULL,last_status=NULL WHERE event_id=? AND sink=? AND state IN ('pending','rejected')",
                    (identifier, sink)).rowcount
            if not claimed:
                continue
            try:
                if sink == "eventpipe":
                    receipt = self.request("POST", sink, "/api/v1/events", {
                        "source": "nexuscore", "event_type": event["event_type"], "payload": event,
                        "metadata": {"relay_event_id": identifier, **({"bot_id": event["bot_id"]} if event["bot_id"] else {})},
                    })
                    if receipt.get("status") != "accepted":
                        raise ValueError("Invalid receipt")
                    remote_id = str(UUID(receipt["event_id"]))
                else:
                    receipt = self.request("POST", sink, "/api/v1/logs", {
                        "service": "nexuscore", "level": "error" if any(
                            event["payload"].get(key) in {"failed", "unknown"} for key in ("state", "webhook_status")) else "info",
                        "message": event["event_type"], "trace_id": identifier, "metadata": event,
                        "log_id": identifier,
                    })
                    if receipt != {"status": "accepted", "count": 1} or type(receipt["count"]) is not int:
                        raise ValueError("Invalid receipt")
                    remote_id = None
                with self.db:
                    self.db.execute("UPDATE relay_deliveries SET state='accepted',receipt=? WHERE event_id=? AND sink=?",
                                    (remote_id, identifier, sink))
            except ResponseStatus as failure:
                if failure.status not in RECEIVER_REJECTIONS[sink]:
                    continue  # Ambiguous (for example a proxy 502): never retried automatically.
                attempts += 1
                exhausted = attempts >= MAX_ATTEMPTS
                with self.db:
                    self.db.execute(
                        "UPDATE relay_deliveries SET state=?,next_attempt_at=?,last_status=? WHERE event_id=? AND sink=?",
                        ("dead_letter" if exhausted else "rejected",
                         None if exhausted else utc_timestamp(now + timedelta(seconds=retry_delay(attempts))),
                         str(failure.status), identifier, sink))
            except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
                # Either sink may have committed before losing its response; never resend automatically.
                continue
        counts = dict(self.db.execute("SELECT state,count(*) FROM relay_deliveries GROUP BY state").fetchall())
        return {**{state: counts.get(state, 0) for state in ("pending", "accepted", "unknown")},
                **{state: counts[state] for state in ("rejected", "dead_letter") if counts.get(state)},
                **({"source_errors": failures} if failures else {})}


def main(argv=None):
    parser = Parser(description=__doc__)
    for role in SINKS:
        parser.add_argument(f"--{role}-origin")
    for role in SOURCE_TYPES:
        parser.add_argument(f"--{role}-origin")
    parser.add_argument("--tenant-id")
    parser.add_argument("--bot-id")
    parser.add_argument("--state", required=True, type=Path)
    parser.add_argument("--interval", type=int, default=0)
    parser.add_argument("--reconcile", action="store_true")
    parser.add_argument("--eventpipe-query-origin")
    parser.add_argument("--dead-letters", action="store_true")
    args = parser.parse_args(argv)
    try:
        if args.dead_letters:
            # Read-only operator listing: no origins, no bearer, no writes and never a replay.
            if args.reconcile or args.eventpipe_query_origin or args.interval:
                raise ValueError("Invalid dead-letter configuration")
            with closing(open_state(args.state, None, read_only=True)) as db:
                print(json.dumps(dead_letters(db)), flush=True)
            return 0
        if any(getattr(args, role + "_origin") is None for role in SINKS):
            raise ValueError("Both sink origins are required")
        if args.tenant_id is None or args.bot_id is None:
            raise ValueError("Tenant and bot are required")
        origins = {role: origin(getattr(args, role + "_origin")) for role in (*SOURCE_TYPES, *SINKS)
                   if getattr(args, role + "_origin") is not None}
        if not set(SOURCE_TYPES) & origins.keys():
            raise ValueError("At least one source is required")
        if args.interval != 0 and not 5 <= args.interval <= 3600:
            raise ValueError("Invalid relay configuration")
        if args.reconcile != bool(args.eventpipe_query_origin) or (args.reconcile and args.interval):
            raise ValueError("Invalid reconciliation configuration")
        query_origin = origin(args.eventpipe_query_origin) if args.reconcile else None
        tenant_id, bot_id = UUID(args.tenant_id), UUID(args.bot_id)
        service_client = os.environ.get("NEXUS_SERVICE_CLIENT_ID", "")
        service_secret = os.environ.get("NEXUS_SERVICE_CLIENT_SECRET", "")
        human_token = os.environ.get("NEXUS_EVENTS_TOKEN", "")
        if service_client or service_secret:
            if not service_client or not service_secret:
                raise ValueError("Incomplete service credentials")
            if "auth" not in origins:
                raise ValueError("Service credentials require --auth-origin")
            token = ""
        else:
            token = human_token
            if not token or not token.isascii() or not token.isprintable() or any(c.isspace() for c in token) or len(token) > 8192:
                raise ValueError("Invalid bearer")
        binding = json.dumps({"version": 1, "origins": origins, "tenant": str(tenant_id), "bot": str(bot_id)}, sort_keys=True)
        with closing(open_state(args.state, binding, read_only=args.reconcile)) as db, httpx.Client(
                timeout=httpx.Timeout(REQUEST_TIMEOUT_SECONDS, connect=2), trust_env=False,
                follow_redirects=False) as client:
            source = (ServiceTokenSource(client, origins["auth"], service_client, service_secret)
                      if service_client else None)
            relay = Relay(db, client, origins, tenant_id, bot_id, source.token() if source else token)
            if args.reconcile:
                origins["eventpipe_query"] = query_origin
                counts = relay.reconcile()
                print(json.dumps(counts), flush=True)
                return int(any(counts[key] for key in ("unresolved", "duplicates", "conflicts", "errors")))
            while True:
                if source is not None:
                    relay.set_token(source.token())
                counts = relay.sweep()
                print(json.dumps(counts), flush=True)
                if (counts["pending"] or counts["unknown"] or counts.get("source_errors")
                        or counts.get("dead_letter") or (counts.get("rejected") and not args.interval)):
                    return 1
                # In interval mode a scheduled rejection is retried by a later sweep, not fatal.
                if not args.interval:
                    return 0
                time.sleep(args.interval)
    except (OSError, ValueError, sqlite3.Error, httpx.HTTPError, TypeError, KeyError, AttributeError):
        print("Relay failed; input, credentials, response and filesystem details withheld", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
