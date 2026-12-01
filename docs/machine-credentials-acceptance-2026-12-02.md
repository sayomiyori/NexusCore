# Machine credentials — live acceptance, 2026-12-02

Status: **accepted**. The relay authenticates with a tenant service account; the
last Stage 3 row is closed.

## Environment

- AuthFortress `main` `d8c1769` plus the tenant-read fix (PR #6), NexusCore
  `main` `97b17bf`.
- The AuthFortress image was rebuilt from source and the container recreated from
  an exact snapshot of its env, aliases and ports; migration `005_service_accounts`
  applied inside the container.
- Synthetic owner/tenant from the earlier runs; no real Telegram or LLM call.
- `PLATFORM_READ_ENABLED`/`PLATFORM_BOTS_ENABLED` were enabled for the relay
  sources and restored to `false` afterwards.

## Evidence

| Check | Result |
| --- | --- |
| Create account (owner) | `201`; `client_secret` returned once; list contains no secret |
| Issue token | `200`, `expires_in=900` |
| Authorize own tenant, granted permission | `200`, `user_id` equals the service account id |
| Authorize ungranted permission (`bot.manage` on an `ai.read` account) | `403` |
| Authorize a foreign tenant | `404` |
| Wrong secret | `401` |
| Revoke account | `204` |
| New token after revoke | `401` |
| Already issued token after revoke | `401` (account is re-read per request) |
| Relay sweep with service credentials | exit 1 only because sinks were unreachable: `{"pending":0,"accepted":0,"unknown":12}`, **no `source_errors`** — auth and agent sources authenticated with the machine token |
| Relay sweep after revoke | exit 1, generic failure, **no state rows created** (0 events, 0 deliveries): all sources refused the credential |
| `GET /tenants/{id}` with a service token | `200` with `tenant.read`; source works (this failed before PR #6) |

## Defect found and fixed

`GET /api/v1/tenants/{tenant_id}` accepted only a human session, so the relay's
tenant metadata source returned `401` with a machine token and every sweep
reported `source_errors`. PR #6 routes the endpoint through `get_principal`: a
service token may read its own tenant with `tenant.read`, answers `403` without
that permission and `404` for another tenant.

Permission scopes come from the consumers: AgentHub requests `ai.read`, WebHook
Manager requests `bot.read`, EventPipe and PipeWatch request `tenant.manage`.

## Cleanup

- The AuthFortress container was restored from its snapshot; platform flags are
  `false`; base stack healthy.
- Synthetic service accounts created during the run remain revoked in the local
  database.
