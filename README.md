<div align="center">

<img src="assets/hero-banner.svg" alt="NexusCore — Multi-Tenant Telegram Bot and AI Platform" width="100%" />

<br />

<!-- Language Switcher -->
<p>
  <strong>English</strong> ·
  <a href="README.ru.md">Русский</a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="STATUS.md"><strong>Verification Status</strong></a> ·
  <a href="llms.txt"><code>llms.txt</code></a>
</p>

<!-- Verified Stack Badges -->
<p>
  <a href="https://github.com/sayomiyori/NexusCore/stargazers"><img src="https://img.shields.io/github/stars/sayomiyori/NexusCore?style=flat-square&logo=github&color=29C7D9&labelColor=0A0F1A" alt="GitHub Stars" /></a>
  <a href="https://github.com/sayomiyori/NexusCore/commits/main"><img src="https://img.shields.io/github/last-commit/sayomiyori/NexusCore?style=flat-square&logo=git&color=D98CB3&labelColor=0A0F1A" alt="Last Commit" /></a>
  <img src="https://img.shields.io/badge/Verified%20Tests-1%2C399%20Passing-29C7D9?style=flat-square&labelColor=0A0F1A" alt="1,399 Verified Tests" />
  <img src="https://img.shields.io/badge/Services-5%20Independent%20Repos-D98CB3?style=flat-square&labelColor=0A0F1A" alt="5 Independent Microservice Repos" />
  <img src="https://img.shields.io/badge/Base%20Stack-7%2F7%20Healthy%20(Loopback)-B8AC68?style=flat-square&labelColor=0A0F1A" alt="7 of 7 Base Containers Healthy" />
</p>

<p>
  <img src="https://img.shields.io/badge/Backend-FastAPI%20%C2%B7%20Celery%20%C2%B7%20SQLAlchemy%202-29C7D9?style=flat-square&labelColor=0A0F1A" alt="FastAPI Celery SQLAlchemy 2" />
  <img src="https://img.shields.io/badge/Data-PostgreSQL%2016%20%2B%20pgvector%20%C2%B7%20Redis%207-5DE2F0?style=flat-square&labelColor=0A0F1A" alt="PostgreSQL 16 pgvector Redis 7" />
  <img src="https://img.shields.io/badge/Console-Next.js%2016.5%20%C2%B7%20Nonce%20CSP%20(0%20Violations)-D98CB3?style=flat-square&labelColor=0A0F1A" alt="Next.js 16.5 Nonce CSP" />
  <img src="https://img.shields.io/badge/Observability-Kafka%20%C2%B7%20ClickHouse%20%C2%B7%20Prometheus-B8AC68?style=flat-square&labelColor=0A0F1A" alt="Kafka ClickHouse Prometheus" />
</p>

<p>
  <a href="#the-platform-journey">Platform Journey</a> ·
  <a href="#system-architecture">Architecture</a> ·
  <a href="#microservice-fleet--verified-tests">Microservices</a> ·
  <a href="#quick-start-local-development">Quick Start</a> ·
  <a href="#repository-map">Repo Map</a> ·
  <a href="#technical-faq">FAQ</a> ·
  <a href="STATUS.md">Status</a>
</p>

</div>

---

**NexusCore** is the integration root and operator console for a **multi-tenant Telegram bot & AI orchestration platform** built from **five independent microservice repositories** (`AuthFortress`, `WebHook_Manager`, `AgentHub`, `EventPipe`, `PipeWatch`).

Each service lives in its own repository and remains independently runnable and testable. `NexusCore` supplies the digest-pinned Docker Compose orchestration, least-privilege PostgreSQL initialization, cross-service contracts, static & isolated E2E verification harnesses, opt-in observability profiles, and the **Uptown Gothic 2004** Next.js 16.5 operator dashboard.

> [!NOTE]
> Every test count, Alembic revision, container health check, and CSP measurement in this repository comes from reproducible local runs and recorded receipts. External Telegram/LLM live flags remain `false` by default; public VPS deployment, TLS termination, and off-host backup recovery are explicitly separated as **Planned / Deferred** (see [STATUS.md](STATUS.md)).

---

## The Platform Journey

How five standalone repositories were composed into a hardened, tenant-isolated platform in verified increments:

| Stage | Milestone | Key Engineering Result | Detailed Evidence |
| :---: | :--- | :--- | :--- |
| **01** | **AuthFortress & Tenant Boundaries** | Unified identity layer: JWT sessions, RBAC, TOTP 2FA, tenant memberships, `006_email_verification`, explicit authenticated OAuth linking/unlinking with step-up & lockout guard (**299 tests** live PG16/Redis7) | [`integration-contracts.md`](specs/integration-contracts.md) · [`auth-session-hardening.md`](specs/auth-session-hardening.md) |
| **02** | **Telegram Ingress & AI Pipeline** | Signed per-bot secret-token intake, durable Celery queues, tenant-scoped RAG/pgvector, semantic cache, persisted tenant/bot AI model settings, isolated smoke & 5-scanner recovery verification | [`telegram-ingress.md`](specs/telegram-ingress.md) · [`telegram-ai-reply.md`](specs/telegram-ai-reply.md) · [`isolated-smoke.md`](docs/isolated-smoke.md) |
| **03** | **Operator Reconciliation** | Read-only dry-run and guarded apply CLIs for stuck documents (`AgentHub` `reconcile_documents.py`) and ambiguous deliveries (`WebHook_Manager` `reconcile_deliveries.py`), verified live inside running containers | [`legacy-delivery-recovery.md`](specs/legacy-delivery-recovery.md) · [`live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) |
| **04** | **Opt-In Observability & Metrics** | Three opt-in Compose profiles (`observability-events`, `observability-logs`, `observability-metrics`): EventPipe/Kafka/SeaweedFS, PipeWatch/ClickHouse/Redis, idempotent relay with dead-letter retry, and Prometheus + Grafana | [`root-observability-integration.md`](specs/root-observability-integration.md) · [`root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **05** | **Security Hardening Live Adoption (Stages A–G)** | Digest-pinned base stack adopted live: pre-adoption `PGDMP` backups, `read_only: true`, `cap_drop: [ALL]`, Redis `--requirepass`, per-service PostgreSQL roles (`3 ALLOW / 6 DENY`), **7/7 containers healthy** on loopback | [`live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) · [`runtime-hardening.md`](specs/runtime-hardening.md) |
| **06** | **Uptown Gothic 2004 Operator Console** | Next.js 16.5 BFF dashboard (`dashboard/`): Uptown Gothic 2004 palette, Lenis smooth scroll, Framer Motion transitions, canvas cursor trail, strict client+server validation, **154 tests**, **0 `npm audit` vulns**, **0 browser CSP violations** | [`dashboard/README.md`](dashboard/README.md) · [`STATUS.md`](STATUS.md) |
| **07** | **Live Telegram E2E & VPS Production Edge** | **Paused / Planned**: root Telegram E2E static/controlled gates pass (`verify_root_telegram_e2e.py`) and local `.env` prep is complete with live flags `false`; public HTTPS edge, external secrets, and VPS off-host backups stay gated | [`root-telegram-e2e.md`](specs/root-telegram-e2e.md) · [`root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md) |

---

## System Architecture

All base containers bind exclusively to `127.0.0.1` and communicate over internal Docker networks (`nexus_net`, plus isolated opt-in observability networks).

```mermaid
flowchart LR
    subgraph Edge["Operator Console & External Edge"]
        UI["Next.js 16.5 Dashboard\n(Uptown Gothic 2004 · Nonce CSP\nHttpOnly Cookie BFF)"]
        TG["Telegram Bot API\n(Opt-in · flags=false by default)"]
    end

    subgraph Core["Core Platform Runtime (nexus_net · Loopback Only)"]
        AUTH["AuthFortress :28080\nJWT · RBAC · 2FA · OAuth\nTenant Authorization"]
        WH["WebHook Manager :8001\nSecret-Token Intake · Idempotency\n+ Celery Worker"]
        AG["AgentHub :8014\nLLM Routing · pgvector RAG\nAI Settings & Usage + Worker"]
    end

    subgraph Data["Hardened Data Layer"]
        PG[("PostgreSQL 16 + pgvector :25432\n3 Isolated DBs · Least-Privilege Roles\n3 ALLOW / 6 DENY")]
        RD[("Redis 7 :26379\n--requirepass AUTH\nCelery Broker & Cache")]
    end

    subgraph Obs["Opt-In Observability Profiles (Stopped by Default)"]
        EP["EventPipe\nKafka · SeaweedFS · Event DB"]
        PW["PipeWatch\nClickHouse TTL · Alert Caps"]
        PM["Prometheus + Grafana\nLoopback Metrics Contour"]
    end

    UI -->|"Same-origin BFF"| AUTH
    UI -->|"Fresh tenant check"| WH
    UI -->|"Fresh tenant check"| AG
    TG -.->|"Opt-in webhook"| WH
    WH -->|"Verify tenant/bot"| AUTH
    WH -->|"Signed ingress via Celery"| AG
    AG -->|"Signed reply"| WH
    AUTH --> PG
    WH --> PG
    AG --> PG
    AUTH --> RD
    WH --> RD
    AG --> RD
    UI -.->|"Authorized reads"| EP
    UI -.->|"Authorized reads"| PW
    PM -.->|"Scrape /metrics"| Core

    classDef dark fill:#11101B,stroke:#5A6577,color:#EDF0F5
    classDef cyan fill:#0B242C,stroke:#29C7D9,color:#EDF0F5
    classDef orchid fill:#281420,stroke:#D98CB3,color:#F2C2DA
    classDef gold fill:#242010,stroke:#B8AC68,color:#DFD286
    class UI,TG dark
    class AUTH,WH,AG cyan
    class PG,RD orchid
    class EP,PW,PM gold
```

### Multi-Tenant Invariants

- Every read, write, vector search, cache lookup, and usage aggregation is scoped by an **authenticated tenant context** verified through AuthFortress — never trusted from request body or query parameters alone.
- Each core service connects to PostgreSQL under its own least-privilege role (`auth_app`, `webhook_app`, `agent_app`); cross-database access is verified denied (`3 ALLOW / 6 DENY`).
- Platform workers never receive Telegram bot credential encryption keys where not required; `AgentHub` stays isolated from raw bot secrets.

---

## Microservice Fleet & Verified Tests

| Component | Responsibility | Repository | Loopback Port | Alembic Head (Live 2026-12-05) | Verified Tests |
| :--- | :--- | :--- | :--- | :--- | ---: |
| **NexusCore Root** | Compose orchestration, hardening, static/E2E gates, relay | [`sayomiyori/NexusCore`](https://github.com/sayomiyori/NexusCore) | Compose root | — | **222** |
| **NexusCore Dashboard** | Next.js 16.5 BFF operator console (Uptown Gothic 2004) | [`dashboard/`](dashboard/) | local dev/preview | — | **154** |
| **AuthFortress** | Identity, JWT sessions, RBAC, 2FA, email verification, OAuth linking, tenants | [`sayomiyori/AuthFortress`](https://github.com/sayomiyori/AuthFortress) | `127.0.0.1:28080` | `006_email_verification` | **299** |
| **WebHook Manager** | Telegram intake, HMAC/secret auth, Celery delivery, reconciliation | [`sayomiyori/WebHook_Manager`](https://github.com/sayomiyori/WebHook_Manager) | `127.0.0.1:8001` | `d9a4e7f2b108` | **412** |
| **AgentHub** | Multi-provider LLM routing, pgvector RAG, semantic cache, usage, reconciliation | [`sayomiyori/AgentHub`](https://github.com/sayomiyori/AgentHub) | `127.0.0.1:8014` | `004_merge_ai_resources` | **188** *(431 PG PR #2)* |
| **EventPipe** | Opt-in event ingestion, Kafka transform, S3 retention, query API | [`sayomiyori/EventPipe`](https://github.com/sayomiyori/EventPipe) | opt-in profile | `002_tenant_boundary` | **57** |
| **PipeWatch** | Opt-in log ingestion, ClickHouse TTL, alert budgets, quarantine | [`sayomiyori/PipeWatch`](https://github.com/sayomiyori/PipeWatch) | opt-in profile | — | **67** |
| **Workspace Total** | | | | | **1,399** |

---

## Quick Start (Local Development)

### 1. Workspace Layout

Clone the repositories side by side so `docker-compose.yml` resolves sibling build contexts:

```text
workspace/
├── NexusCore/
├── AuthFortress/
├── WebHook_Manager/
├── AgentHub/
├── EventPipe/        # required only for --profile observability-events
└── PipeWatch/        # required only for --profile observability-logs
```

### 2. Fresh Stack Startup (PowerShell)

For a clean stack with empty volumes (existing live volumes require the checked migration procedure in [`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md)):

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Edit .env with independent 32+ char signing secrets and URL-safe local DB/Redis passwords.

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Invalid Compose configuration' }

docker compose build auth_service webhook_service webhook_worker agent_service agent_worker
docker compose up -d --wait --wait-timeout 180 postgres redis
docker compose run --rm --no-deps --entrypoint python agent_service -m alembic upgrade head
docker compose up -d --no-build --pull never --wait --wait-timeout 180 auth_service webhook_service webhook_worker agent_service agent_worker
docker compose ps
```

All published ports bind strictly to `127.0.0.1`:
- AuthFortress Swagger: `http://127.0.0.1:28080/docs`
- WebHook Manager Swagger: `http://127.0.0.1:8001/docs`
- AgentHub Swagger: `http://127.0.0.1:8014/docs`
- PostgreSQL: `127.0.0.1:25432` · Redis: `127.0.0.1:26379`

### 3. Run Local Verification Gates

```powershell
# Root static & wiring regression gate (222 tests + Ruff)
.\.venv\tooling-checks\Scripts\python.exe -m unittest discover -s tests -p "test_verify*.py" -q
.\.venv\tooling-checks\Scripts\ruff.exe check --no-cache scripts tests

# Dashboard console checks (154 tests, Biome, tsc, production build)
Push-Location dashboard
npm test
npm run lint
npm run typecheck
npm run build
Pop-Location

# Controlled isolated E2E & scanner suites (no host ports, no live Telegram/LLM secrets)
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_stack.py
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_telegram_ai.py --scanners
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_root_telegram_e2e.py
```

---

## Repository Map

| Path | Layer | Contents | Entry Point |
| :--- | :--- | :--- | :--- |
| **`dashboard/`** | Operator Console | Next.js 16.5 BFF UI (Uptown Gothic 2004, Lenis, Framer Motion, canvas cursor trail, strict nonce CSP, 154 tests) | [`dashboard/README.md`](dashboard/README.md) |
| **`specs/`** | Architecture Contracts | Integration contracts, Telegram ingress/AI/E2E gates, AI settings, observability, metrics, runtime & supply-chain hardening | [`specs/integration-contracts.md`](specs/integration-contracts.md) |
| **`scripts/`** | Verification & Relay | Isolated smoke (`verify_stack.py`, `verify_telegram_ai.py`, `verify_root_telegram_e2e.py`), loopback load probe, observability relay | [`docs/isolated-smoke.md`](docs/isolated-smoke.md) |
| **`tests/`** | Root Regression Suite | 222 static & contract tests guarding Compose wiring, port bindings, env defaults, hardening flags, metrics, and relay retry logic | [`docs/local-checks.md`](docs/local-checks.md) |
| **`observability/`** | Metrics Contour | Prometheus scrape config (`nexus_net` only) and file-provisioned Grafana datasource & dashboard for `--profile observability-metrics` | [`specs/root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **`init-scripts/`** | Database Bootstrap | Initial multi-database PostgreSQL + pgvector setup and least-privilege role provisioning (`provision-service-db-roles.sh`) | [`init-scripts/`](init-scripts/) |
| **`deploy/`** | Edge Config | Restricted nginx demo edge configuration for optional Telegram webhook origin testing | [`docs/telegram-demo.md`](docs/telegram-demo.md) |
| **`docs/`** | Verification Receipts | Dated acceptance receipts, Stage 5 live adoption log, activation runbooks, and check guides | [`STATUS.md`](STATUS.md) |

---

## Technical FAQ

<details>
<summary><strong>Why are external Telegram and LLM flags disabled by default in root Compose?</strong></summary>

By contract ([`specs/root-telegram-e2e.md`](specs/root-telegram-e2e.md)), `PLATFORM_BOTS_ENABLED`, `PLATFORM_TELEGRAM_ENABLED`, `TELEGRAM_AI_ENABLED`, and `TELEGRAM_REPLIES_ENABLED` must default to `false`, and the root static test gate (`tests/test_verify_root_telegram_wiring.py`) fails closed if any flag drifts. Live activation requires a public HTTPS webhook origin, explicit external provider/Telegram credentials, and the checklist in [`docs/root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md).

</details>

<details>
<summary><strong>How is multi-tenant isolation enforced across services and PostgreSQL?</strong></summary>

AuthFortress is the sole identity and membership authority. Downstream services validate caller tokens and tenant membership on every protected operation rather than trusting `tenant_id` from request payloads. At the database layer, Stage 5 live adoption provisioned isolated per-service PostgreSQL roles (`auth_app`, `webhook_app`, `agent_app`) and verified the full 3×3 matrix (`3 ALLOW / 6 DENY`) plus mandatory Redis `--requirepass` authentication.

</details>

<details>
<summary><strong>How does the Uptown Gothic 2004 dashboard maintain 0 CSP violations with animations and custom fonts?</strong></summary>

`dashboard/proxy.ts` emits a per-request cryptographic nonce and strict `style-src 'self' 'nonce-...'` without `'unsafe-inline'`. Fonts (`Cinzel`, `Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono`) are self-hosted via `next/font/google`, initial SSR text/stage reveals use pure CSS `@keyframes` classes (emitting zero SSR `style="..."` attributes), interactive disclosures/modals use Framer Motion with `MotionConfig nonce={nonce}` and `AnimatePresence initial={false}`, and the custom cursor trail runs on a GPU `<canvas>` that automatically pauses on touch devices, idle tabs, and `prefers-reduced-motion: reduce`.

</details>

<details>
<summary><strong>How do EventPipe, PipeWatch, and Prometheus/Grafana run without bloating the base stack?</strong></summary>

They are isolated behind opt-in Docker Compose profiles (`--profile observability-events`, `--profile observability-logs`, `--profile observability-metrics`). A plain `docker compose up` starts only PostgreSQL, Redis, AuthFortress, WebHook Manager, and AgentHub. EventPipe and PipeWatch also retain standalone Compose setups in their own repositories.

</details>

<details>
<summary><strong>What is verified right now versus still planned or blocked?</strong></summary>

- **Verified:** All 7 base Docker containers healthy under Stage 5 hardening; 1,399 automated tests across root, dashboard, and all 5 sibling repos; operator reconciliation CLIs; AuthFortress email verification + explicit OAuth linking; Stages 1–3 observability acceptance; Uptown Gothic 2004 dashboard (`154` tests, `0` CSP violations).
- **Paused / Planned:** Live Telegram/LLM activation on the root stack (paused at external secrets with platform flags `false`), public VPS deployment, HTTPS/TLS edge, off-host backup restore, and production load/capacity benchmarks. Full breakdown: [`STATUS.md`](STATUS.md).

</details>

---

<div align="center">

<sub>NexusCore · Maintained by <a href="https://github.com/sayomiyori">@sayomiyori</a> · <a href="STATUS.md">Verification Status</a> · <a href="llms.txt">llms.txt</a> · <a href="README.ru.md">Русская версия</a></sub>

</div>
