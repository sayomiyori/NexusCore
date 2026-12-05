# NexusCore Verification Status

Snapshot date: **2026-12-05**.

All statuses strictly separate **Verified** (reproducible test/HTTP/Docker evidence), **Implemented** (code present in repo, pending live activation), **Planned**, and **Blocked / Deferred**.

[English README](README.md) · [Русский README](README.ru.md) · [`llms.txt`](llms.txt) · [Stage 5 Live Receipt](docs/live-adoption-stage5-2026-12-05.md)

---

## Live Local Docker Stack (`nexuscore`) — Verified 2026-12-05

All 7 base containers were adopted under Security Hardening Stages A–G, migrated under per-service least-privilege PostgreSQL roles, and verified healthy on loopback-only ports with `read_only: true`, `cap_drop: [ALL]`, and `no-new-privileges: true`.

| Component | Container | Loopback Endpoint | Alembic Head | Live Verification (2026-12-05) |
| :--- | :--- | :--- | :--- | :--- |
| PostgreSQL 16 + pgvector | `nexus-postgres` | `127.0.0.1:25432` | — | Healthy; 3×3 role isolation matrix verified (`3 ALLOW / 6 DENY`) |
| Redis 7 | `nexus-redis` | `127.0.0.1:26379` | — | Healthy; `--requirepass` enforced (`NOAUTH` without password, `PONG` with auth) |
| AuthFortress API | `nexus-auth` | `127.0.0.1:28080` | `006_email_verification` | Healthy; `/health` 200, `/api/v1/auth/me` 401 without token |
| WebHook Manager API | `nexus-webhook-api` | `127.0.0.1:8001` | `d9a4e7f2b108` | Healthy; `/health` 200; read-only `reconcile_deliveries.py` verified |
| WebHook Manager Worker | `nexus-webhook-worker` | internal (`nexus_net`) | — | Healthy; Celery `ping` -> `pong` |
| AgentHub API | `nexus-agent-api` | `127.0.0.1:8014` | `004_merge_ai_resources` | Healthy; `/health` 200; read-only `reconcile_documents.py` verified |
| AgentHub Worker | `nexus-agent-worker` | internal (`nexus_net`) | — | Healthy; Celery `ping` -> `pong` |

---

## Verified Automated Test Matrix (1,399 Tests Total)

| Repository / Module | Verified Tests | Static & Security Gates | Scope & Date |
| :--- | ---: | :--- | :--- |
| **NexusCore** (root harness & wiring gates) | **222** | `ruff check`, `py_compile`, `docker compose config --quiet` (all profiles) | 2026-12-05 (`tests/test_verify*.py`) |
| **NexusCore Dashboard** (`dashboard/`) | **154** | `biome check`, `tsc --noEmit`, `npm audit` (0 vulns), `next build`, live browser `0` CSP violations | 2026-12-05 (Uptown Gothic 2004 console + unslop pass) |
| **AuthFortress** (`../AuthFortress`) | **299** | Ruff, Mypy (44 files), Alembic `001→006→005→006` roundtrip | 2026-12-05 live PG16/Redis7 (`c64d82e`) |
| **WebHook Manager** (`../WebHook_Manager`) | **412** | Ruff, strict Mypy, Alembic `d9a4e7f2b108` roundtrip | 2026-12-05 live PG16/Redis7 (`cc96314`) |
| **AgentHub** (`../AgentHub`) | **188** local (0 failed) | Ruff, Mypy, live read-only `reconcile_documents.py` | 2026-12-05 (`5bfe02f`; 431 PG-backed on PR #2) |
| **EventPipe** (`../EventPipe`) | **57** | CI `lint-test-build` (0 skipped), 3 Docker builds, Stage 1–3 live acceptance | 2026-12-02 (`61ca0db`) |
| **PipeWatch** (`../PipeWatch`) | **67** | Real ClickHouse/Redis suite, Stage 2–3 live acceptance | 2026-12-02 (`222af0d`) |

---

## Roadmap Stage Breakdown

| Stage | Scope | Status | Evidence / Boundary |
| :---: | :--- | :--- | :--- |
| **1** | **AuthFortress Identity & Multi-Tenant Foundation** | **Verified** | JWT, sessions, RBAC, TOTP 2FA, tenant memberships, `006_email_verification`, explicit OAuth linking/unlinking (`c64d82e`, 299 tests) |
| **2** | **WebHook Manager & AgentHub Core Pipeline** | **Verified** | Signed Telegram ingress, durable Celery queues, tenant-isolated RAG/AI settings/usage, isolated `verify_stack.py` & `verify_telegram_ai.py` |
| **3** | **Operator Reconciliation (`AgentHub` & `WebHook_Manager`)** | **Verified** | Read-only CLI & apply guards in `reconcile_documents.py` (`5bfe02f`) and `reconcile_deliveries.py` (`cc96314`), verified live in containers |
| **4** | **AuthFortress Email Verification & Explicit OAuth Linking** | **Verified** | Pluggable verification flow, reset on email change, step-up & atomic `getdel` OAuth linking with last-method lockout guard (`c64d82e`) |
| **5** | **Security Hardening Stages A–G Live Adoption** | **Verified** | Local backups (`PGDMP`), hardened Compose, least-privilege PG roles, Redis auth, live migrations, 7/7 containers healthy (`docs/live-adoption-stage5-2026-12-05.md`) |
| **6** | **Live Root Telegram E2E Activation** | **Paused / Prep Done** | Local `.env` credentials populated and all Compose profiles validate; external platform flags (`PLATFORM_*`, `TELEGRAM_*`) remain `false` until external Telegram/LLM secrets and HTTPS edge are explicitly enabled |
| **7** | **Public VPS Deployment, TLS & Off-Host Backups** | **Planned / Deferred** | No public domain, VPS host, off-host backup restore, or production capacity benchmark is claimed |

---

## Opt-In Profiles Status

- **`observability-events`** (EventPipe + Kafka + ZooKeeper + SeaweedFS): **Verified** in Stages 1–3 (`docs/root-observability-stage1-2026-11-16.md`, `docs/observability-idempotency-acceptance-2026-12-01.md`, `docs/retention-s3-acceptance-2026-12-02.md`); stopped by default.
- **`observability-logs`** (PipeWatch + ClickHouse + dedicated Redis + relay): **Verified** in Stages 2–3 (`docs/root-observability-stage2-2026-11-18.md`, `docs/root-observability-stage3-relay-retry-2026-12-01.md`); stopped by default.
- **`observability-metrics`** (Prometheus + Grafana): **Implemented & statically verified** (`specs/root-metrics-contour.md`, `tests/test_verify_root_metrics_wiring.py`); opt-in profile.
- **`telegram-ingress` / `telegram-ai` / `telegram-demo`**: **Verified in controlled isolated fixtures** (`verify_root_telegram_e2e.py`, `verify_telegram_ai.py --scanners`); kept `false` on live root stack by design.
