# Live Adoption of Security Hardening (Stages A–G) — 2026-12-05

Status: **accepted on the local root stack**. All base services now run on the
hardened root `docker-compose.yml` with per-service least-privilege PostgreSQL
roles, authenticated Redis, digest-pinned infrastructure images, read-only API
filesystems, capability drops, and forward Alembic migrations applied as each
service role. Live Telegram/LLM platform flags remain `false`.

## Revisions adopted

| Repository | Revision | Live Alembic head |
| --- | --- | --- |
| `NexusCore` | `09cc301` | n/a |
| `AuthFortress` | `c64d82e` | `006_email_verification` |
| `WebHook_Manager` | `cc96314` | `d9a4e7f2b108` (merges `8f3b1c6d2a90` + `c42d8e91a730`) |
| `AgentHub` | `5bfe02f` | `004_merge_ai_resources` |

## Pre-adoption backup

Binary custom-format dumps (`pg_dump -Fc`, verified `PGDMP` header) were taken
for all three databases before stopping containers or modifying roles:
- `.venv/backups-2026-12-05/authfortress.dump` (66 030 bytes)
- `.venv/backups-2026-12-05/webhook_manager.dump` (53 336 bytes)
- `.venv/backups-2026-12-05/agenthub.dump` (42 498 bytes)

No volumes or historical data were deleted.

## Defect found and fixed during adoption

The live `webhook_manager` database carried revision `8f3b1c6d2a90` from the
2026-10-13 local hardening release (`wip/home-2026-11-14`), while `main` had
`c42d8e91a730` branching from the same parent `6e2f8a1c9b04`. Restoring
`8f3b1c6d2a90_harden_legacy_admission_and_resolution.py` verbatim and adding
merge revision `d9a4e7f2b108_merge_hardening_and_rate_limits.py` (`cc96314`)
allowed `webhook_service` to upgrade cleanly as `webhook_service` without
stamping or altering applied schema history.

## Verification evidence

| Check | Observed result |
| --- | --- |
| `scripts/provision-service-db-roles.sh` | exit `0` (idempotent) |
| Redis unauthenticated `PING` | `NOAUTH Authentication required.` |
| Redis authenticated `PING` (`REDISCLI_AUTH`) | `PONG` |
| PostgreSQL 3×3 role matrix (`auth_service`, `webhook_service`, `agent_service`) | 3 `ALLOW` (own DB only), 6 `DENY` (all cross-DB attempts refused) |
| Runtime hardening (`docker inspect`) | APIs `ro=true`, `cap_drop=[ALL]`, `no-new-privileges:true`, `pids=256`; workers `cap_drop=[ALL]`, `no-new-privileges:true`, `pids=256`; loopback-only host bindings |
| `AgentHub` UID/GID & `/app/uploads` | `uid=10001(appuser)`, `drwxr-xr-x appuser:appuser /app/uploads` |
| `AuthFortress` HTTP | `/health` `200`, `/api/v1/auth/me` no token `401`, invalid token `401` |
| `WebHook Manager` HTTP | `/health/ready` `200` (`database: ok`, `redis: ok`), `/api/v1/endpoints` no key `401` |
| `AgentHub` HTTP | `/health` `200`, legacy `/api/v1/documents` `404` (`PLATFORM_TENANT_ENABLED=true`) |
| Celery worker pings | `nexus-agent-worker`: `pong`; `nexus-webhook-worker`: `pong` |
| Live read-only reconciliation CLIs | `agent_service`: `reconcile_documents` exit `0` (`0` orphans, `0` stuck); `webhook_service`: `reconcile_deliveries` exit `0` (`0` stale) |
| Container logs | 0 tracebacks / 0 runtime errors across all 5 app/worker containers |
| `AuthFortress` live PG16/Redis7 suite | **299 passed, 0 failed** + `006_email_verification` upgrade/downgrade/upgrade roundtrip |
| `WebHook_Manager` live PG16/Redis7 suite | **412 passed, 0 failed** + `d9a4e7f2b108` merge roundtrip |
| `AgentHub` local suite | **188 passed, 254 skipped** (0 failed; PG-gated integration tests skipped without `AGENTHUB_PLATFORM_TEST_DATABASE_URL`) |

## Remaining boundaries

- Live Telegram/LLM activation (Item 6) remains disabled (`PLATFORM_BOTS_ENABLED`,
  `PLATFORM_TELEGRAM_ENABLED`, `TELEGRAM_AI_ENABLED`, `TELEGRAM_REPLIES_ENABLED`
  are all `false`) awaiting external secrets and explicit go-ahead.
- Public deployment, TLS/VPS, off-host backup restoration, and load
  certification (Item 7) remain out of scope without target infrastructure.
