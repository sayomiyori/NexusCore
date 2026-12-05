<div align="center">

<img src="assets/hero-banner.svg" alt="NexusCore — Multi-Tenant Telegram Bot and AI Platform Architecture" width="100%" />

<p>
  <strong>English</strong> · <a href="README.ru.md">Русский</a>
  &nbsp;|&nbsp;
  <a href="STATUS.md">Verification Matrix</a> ·
  <a href="llms.txt"><code>llms.txt</code></a> ·
  <a href="docs/live-adoption-stage5-2026-12-05.md">Stage 5 Live Receipt</a>
</p>

<p>
  <a href="https://github.com/sayomiyori/NexusCore/commits/main"><img src="https://img.shields.io/github/last-commit/sayomiyori/NexusCore?style=flat-square&color=29C7D9&labelColor=05070D" alt="Last Commit" /></a>
  <img src="https://img.shields.io/badge/Suite-1%2C399%20Verified%20Tests-5DE2F0?style=flat-square&labelColor=05070D" alt="1,399 Verified Tests" />
  <img src="https://img.shields.io/badge/Stack-FastAPI%20%C2%B7%20Celery%20%C2%B7%20PG16%20%C2%B7%20Next.js%2016.5-D98CB3?style=flat-square&labelColor=05070D" alt="Tech Stack" />
  <img src="https://img.shields.io/badge/Hardening-ro%3Atrue%20%C2%B7%203x3%20DB%20Roles%20%C2%B7%20Nonce%20CSP-B8AC68?style=flat-square&labelColor=05070D" alt="Security Hardening" />
</p>

</div>

---

**NexusCore** composes five independent microservice repositories (`AuthFortress`, `WebHook_Manager`, `AgentHub`, `EventPipe`, `PipeWatch`) and a Next.js 16.5 operator console into a **multi-tenant Telegram bot & AI platform**. Every sibling repository remains standalone; `NexusCore` owns root Compose orchestration, database role isolation, cross-service contracts, verification harnesses, and the BFF dashboard.

> [!IMPORTANT]
> Statuses here strictly separate **Verified** local/CI evidence from **Paused / Planned** work. All external Telegram/LLM platform flags default to `false`; public VPS deployment, TLS termination, and off-host backup recovery are not claimed ([STATUS.md](STATUS.md)).

---

## 1. Request Lifecycle & Tenant Invariants

```text
Operator / Telegram
       │
       ├──► Dashboard BFF (Next.js 16.5 · Nonce CSP · HttpOnly Cookies)
       │        └──► AuthFortress (JWT · 2FA · RBAC · Tenant Membership)
       │
       └──► WebHook Manager (Secret-Token Intake · Idempotency · Celery)
                └──► AgentHub (pgvector RAG · LLM Routing · Semantic Cache · Usage)
                         └──► Signed Reply ──► WebHook Send ──► Telegram
                                                                    │
                                Opt-In Observability ◄──────────────┘
                                (EventPipe/Kafka · PipeWatch/ClickHouse · Prometheus)
```

Three invariants hold across every layer:
1. **Authenticated tenant scope only** — no read, write, RAG search, cache key, or usage aggregate trusts `tenant_id` from request payload/query alone; AuthFortress verifies membership per request.
2. **Fail-closed ingress & egress** — `PLATFORM_BOTS_ENABLED`, `PLATFORM_TELEGRAM_ENABLED`, `TELEGRAM_AI_ENABLED`, and `TELEGRAM_REPLIES_ENABLED` default to `false` and are guarded by static regression tests (`tests/test_verify_root_telegram_wiring.py`).
3. **Separated secret planes** — `AgentHub` never receives Telegram bot credential encryption keys; workers run non-root (`UID 10001`) with `read_only: true` and `cap_drop: [ALL]`.

---

## 2. Service Constellation

| Layer | Component | Repository | Loopback Endpoint | Live Alembic Head | Verified Tests |
| :--- | :--- | :--- | :--- | :--- | ---: |
| **Identity** | **AuthFortress** — JWT, sessions, RBAC, TOTP 2FA, `006_email_verification`, explicit OAuth linking, tenants | [`sayomiyori/AuthFortress`](https://github.com/sayomiyori/AuthFortress) | `127.0.0.1:28080` | `006_email_verification` | **299** |
| **Ingress** | **WebHook Manager** — Telegram intake, HMAC/secret auth, Celery delivery, `reconcile_deliveries.py` | [`sayomiyori/WebHook_Manager`](https://github.com/sayomiyori/WebHook_Manager) | `127.0.0.1:8001` | `d9a4e7f2b108` | **412** |
| **AI Core** | **AgentHub** — LLM routing, pgvector RAG, semantic cache, AI settings/usage, `reconcile_documents.py` | [`sayomiyori/AgentHub`](https://github.com/sayomiyori/AgentHub) | `127.0.0.1:8014` | `004_merge_ai_resources` | **188** *(431 PG PR #2)* |
| **Events** | **EventPipe** — opt-in Kafka event pipeline, S3 retention, tenant-scoped query API | [`sayomiyori/EventPipe`](https://github.com/sayomiyori/EventPipe) | `--profile observability-events` | `002_tenant_boundary` | **57** |
| **Logs** | **PipeWatch** — opt-in ClickHouse TTL log pipeline, alert budgets, poison-batch quarantine | [`sayomiyori/PipeWatch`](https://github.com/sayomiyori/PipeWatch) | `--profile observability-logs` | — | **67** |
| **Console** | **NexusCore Dashboard** — Next.js 16.5 BFF (`dashboard/`), Uptown Gothic 2004 UI, Nonce CSP | [`dashboard/`](dashboard/README.md) | `127.0.0.1:3100` (local) | — | **154** |
| **Root** | **NexusCore Workspace** — Compose orchestration, hardening, relay, static/E2E gates | [`sayomiyori/NexusCore`](https://github.com/sayomiyori/NexusCore) | Compose root | — | **222** |
| | **Total Verified Across Workspace** | | | | **1,399** |

---

## 3. Security & Tenant Isolation Boundary

<p align="center">
  <img src="assets/tenant-boundary.svg" alt="NexusCore Security and Multi-Tenant Isolation Boundary" width="100%" />
</p>

On **2026-12-05**, Security Hardening Stages A–G were adopted live on the local `nexuscore` Docker stack ([`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md)):
- Pre-adoption binary `PGDMP` backups archived before schema or role changes.
- Per-service PostgreSQL roles (`auth_app`, `webhook_app`, `agent_app`) verified across the full 3×3 connection matrix (**3 ALLOW / 6 DENY**).
- Redis 7 `--requirepass` enforced (`NOAUTH` rejected, authenticated `PONG` verified).
- All 7 base containers (`postgres`, `redis`, `auth_service`, `webhook_service`, `webhook_worker`, `agent_service`, `agent_worker`) verified healthy with zero runtime tracebacks.

---

## 4. Operator Console (`dashboard/`)

Built with **Next.js 16.5**, styled in the cold obsidian/cyan/orchid **Uptown Gothic (2004)** palette:
- **Zero-violation Nonce CSP**: `dashboard/proxy.ts` issues a cryptographic nonce per request (`style-src 'self' 'nonce-...'`, no `'unsafe-inline'`); fonts (`Cinzel`, `Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono`) are self-hosted via `next/font/google`, and SSR reveals use pure CSS `@keyframes`.
- **Smooth motion & controls**: `lenis` smooth scroll, `framer-motion` transitions (`MotionConfig nonce={nonce}`), GPU `<canvas>` cursor trail with `Console ⌘K` controls and automatic `prefers-reduced-motion` pause.
- **Verified**: **154/154** tests (`node --test`), `biome check`, `tsc --noEmit`, `0` `npm audit` vulnerabilities, and live browser sign-in check (**0** CSP violations, **0** console errors, **0** hydration warnings).

```powershell
Push-Location dashboard
$env:DASHBOARD_ORIGIN='http://127.0.0.1:3100'
$env:DASHBOARD_AUTH_ORIGIN='http://127.0.0.1:28080'
$env:DASHBOARD_WEBHOOK_ORIGIN='http://127.0.0.1:8001'
$env:DASHBOARD_AGENT_ORIGIN='http://127.0.0.1:8014'
npm run build; npx next start --hostname 127.0.0.1 --port 3100
Pop-Location
```

---

## 5. Local Stack & Verification Runbook

Clone sibling repositories side by side (`workspace/{NexusCore,AuthFortress,WebHook_Manager,AgentHub,EventPipe,PipeWatch}`), then start a fresh stack on empty volumes:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Set independent 32+ char signing secrets and URL-safe DB/Redis passwords in .env.

docker compose config --quiet
docker compose build auth_service webhook_service webhook_worker agent_service agent_worker
docker compose up -d --wait --wait-timeout 180 postgres redis
docker compose run --rm --no-deps --entrypoint python agent_service -m alembic upgrade head
docker compose up -d --no-build --pull never --wait --wait-timeout 180 auth_service webhook_service webhook_worker agent_service agent_worker
docker compose ps
```

Run the regression gates locally without external credentials:

```powershell
# Root Compose wiring, hardening & relay tests (222 tests + Ruff)
.\.venv\tooling-checks\Scripts\python.exe -m unittest discover -s tests -p "test_verify*.py" -q
.\.venv\tooling-checks\Scripts\ruff.exe check --no-cache scripts tests

# Dashboard tests, lint, typecheck & production build (154 tests)
Push-Location dashboard; npm test; npm run lint; npm run typecheck; npm run build; Pop-Location

# Isolated controlled E2E & recovery scanners (no host ports, synthetic Telegram/LLM)
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_stack.py
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_telegram_ai.py --scanners
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_root_telegram_e2e.py
```

---

## 6. Opt-In Profiles, Contracts & Current Boundary

| Profile / Surface | Services Included | Default | Contract / Receipt |
| :--- | :--- | :--- | :--- |
| **Base stack** | PostgreSQL 16 + pgvector, Redis 7, AuthFortress, WebHook Manager, AgentHub | **Active (7/7 healthy)** | [`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) |
| **`observability-events`** | ZooKeeper, Kafka, EventPipe DB, SeaweedFS, EventPipe ingest/transform/query | Opt-in (stopped) | [`docs/root-observability-stage1-2026-11-16.md`](docs/root-observability-stage1-2026-11-16.md) |
| **`observability-logs`** | ClickHouse 24, dedicated Redis, PipeWatch + idempotent relay | Opt-in (stopped) | [`docs/root-observability-stage2-2026-11-18.md`](docs/root-observability-stage2-2026-11-18.md) |
| **`observability-metrics`** | Prometheus + file-provisioned Grafana (loopback only) | Opt-in (stopped) | [`specs/root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **`telegram-ai` / `telegram-demo`** | Dedicated AI/reply/send workers, 5 recovery scanners, restricted nginx edge | **Paused (`flags=false`)** | [`docs/root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md) |

Core contracts: [`specs/integration-contracts.md`](specs/integration-contracts.md) · [`specs/telegram-ingress.md`](specs/telegram-ingress.md) · [`specs/telegram-ai-reply.md`](specs/telegram-ai-reply.md) · [`specs/tenant-ai-settings.md`](specs/tenant-ai-settings.md) · [`specs/runtime-hardening.md`](specs/runtime-hardening.md) · [`specs/root-observability-integration.md`](specs/root-observability-integration.md).

Full breakdown of what is **Verified** vs **Paused / Planned** (live Telegram/LLM secrets, VPS/TLS, off-host backups): **[`STATUS.md`](STATUS.md)**.

---

<div align="center">
<sub>NexusCore · <a href="https://github.com/sayomiyori">@sayomiyori</a> · <a href="STATUS.md">STATUS.md</a> · <a href="llms.txt">llms.txt</a> · <a href="README.ru.md">Русская версия</a></sub>
</div>
