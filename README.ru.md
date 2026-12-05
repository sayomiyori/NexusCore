<div align="center">

<img src="assets/hero-banner.svg" alt="NexusCore — Архитектура мультитенантной платформы Telegram-ботов и AI" width="100%" />

<p>
  <a href="README.md">English</a> · <strong>Русский</strong>
  &nbsp;|&nbsp;
  <a href="STATUS.md">Матрица проверок</a> ·
  <a href="llms.txt"><code>llms.txt</code></a> ·
  <a href="docs/live-adoption-stage5-2026-12-05.md">Отчёт Stage 5</a>
</p>

<p>
  <a href="https://github.com/sayomiyori/NexusCore/commits/main"><img src="https://img.shields.io/github/last-commit/sayomiyori/NexusCore?style=flat-square&color=29C7D9&labelColor=05070D" alt="Last Commit" /></a>
  <img src="https://img.shields.io/badge/Suite-1%2C399%20Verified%20Tests-5DE2F0?style=flat-square&labelColor=05070D" alt="1,399 Verified Tests" />
  <img src="https://img.shields.io/badge/Stack-FastAPI%20%C2%B7%20Celery%20%C2%B7%20PG16%20%C2%B7%20Next.js%2016.5-D98CB3?style=flat-square&labelColor=05070D" alt="Tech Stack" />
  <img src="https://img.shields.io/badge/Hardening-ro%3Atrue%20%C2%B7%203x3%20DB%20Roles%20%C2%B7%20Nonce%20CSP-B8AC68?style=flat-square&labelColor=05070D" alt="Security Hardening" />
</p>

</div>

---

**NexusCore** объединяет пять самостоятельных микросервисных репозиториев (`AuthFortress`, `WebHook_Manager`, `AgentHub`, `EventPipe`, `PipeWatch`) и операторскую консоль на Next.js 16.5 в **мультитенантную платформу управления Telegram-ботами и AI-пайплайнами**. Каждый сервис остаётся полностью автономным; `NexusCore` держит корневой Docker Compose, изоляцию ролей PostgreSQL, межсервисные контракты, тестовые гейты и BFF-консоль.

> [!IMPORTANT]
> Статусы строго разделяют **подтверждённые** локальные/CI проверки и этапы **на паузе / в плане**. Все флаги внешнего трафика Telegram/LLM по умолчанию равны `false`; публичный VPS, TLS и off-host бэкапы не заявлены как завершённые ([STATUS.md](STATUS.md)).

---

## 1. Жизненный цикл запроса и инварианты

```text
Оператор / Telegram
       │
       ├──► Dashboard BFF (Next.js 16.5 · Nonce CSP · HttpOnly Cookies)
       │        └──► AuthFortress (JWT · 2FA · RBAC · Членство в tenant)
       │
       └──► WebHook Manager (Secret-Token Intake · Идемпотентность · Celery)
                └──► AgentHub (pgvector RAG · LLM Routing · Semantic Cache · Usage)
                         └──► Подписанный ответ ──► WebHook Send ──► Telegram
                                                                        │
                                Opt-In Observability ◄──────────────────┘
                                (EventPipe/Kafka · PipeWatch/ClickHouse · Prometheus)
```

Три обязательных инварианта:
1. **Только подтверждённый tenant-контекст** — ни одно чтение, изменение, RAG-поиск, ключ кэша или агрегат расходов не доверяет `tenant_id` из тела/query; членство проверяется в AuthFortress на каждом вызове.
2. **Fail-closed по умолчанию** — `PLATFORM_BOTS_ENABLED`, `PLATFORM_TELEGRAM_ENABLED`, `TELEGRAM_AI_ENABLED` и `TELEGRAM_REPLIES_ENABLED` всегда имеют дефолт `false` и защищены статическим гейтом (`tests/test_verify_root_telegram_wiring.py`).
3. **Разделение секретов** — `AgentHub` не получает ключ шифрования токенов Telegram-ботов; воркеры работают от непривилегированного `UID 10001` с `read_only: true` и `cap_drop: [ALL]`.

---

## 2. Созвездие сервисов

| Слой | Компонент | Репозиторий | Loopback-адрес | Голова Alembic (Live) | Тесты |
| :--- | :--- | :--- | :--- | :--- | ---: |
| **Идентичность** | **AuthFortress** — JWT, сессии, RBAC, TOTP 2FA, `006_email_verification`, OAuth-привязка, tenant'ы | [`sayomiyori/AuthFortress`](https://github.com/sayomiyori/AuthFortress) | `127.0.0.1:28080` | `006_email_verification` | **299** |
| **Вход / Webhooks** | **WebHook Manager** — приём Telegram, HMAC/secret auth, Celery, `reconcile_deliveries.py` | [`sayomiyori/WebHook_Manager`](https://github.com/sayomiyori/WebHook_Manager) | `127.0.0.1:8001` | `d9a4e7f2b108` | **412** |
| **AI-ядро** | **AgentHub** — маршрутизация LLM, pgvector RAG, semantic cache, AI-настройки/usage, `reconcile_documents.py` | [`sayomiyori/AgentHub`](https://github.com/sayomiyori/AgentHub) | `127.0.0.1:8014` | `004_merge_ai_resources` | **188** *(431 PG PR #2)* |
| **События** | **EventPipe** — opt-in пайплайн событий на Kafka, S3 retention, query API | [`sayomiyori/EventPipe`](https://github.com/sayomiyori/EventPipe) | `--profile observability-events` | `002_tenant_boundary` | **57** |
| **Логи** | **PipeWatch** — opt-in логи на ClickHouse TTL, бюджеты алертов, карантин | [`sayomiyori/PipeWatch`](https://github.com/sayomiyori/PipeWatch) | `--profile observability-logs` | — | **67** |
| **Консоль** | **NexusCore Dashboard** — Next.js 16.5 BFF (`dashboard/`), стиль Uptown Gothic 2004, Nonce CSP | [`dashboard/`](dashboard/README.md) | `127.0.0.1:3100` (локально) | — | **154** |
| **Корень** | **NexusCore Workspace** — Compose-оркестрация, hardening, relay, статические/E2E гейты | [`sayomiyori/NexusCore`](https://github.com/sayomiyori/NexusCore) | Корень Compose | — | **222** |
| | **Итого подтверждено по платформе** | | | | **1,399** |

---

## 3. Периметр безопасности и изоляции tenant'ов

<p align="center">
  <img src="assets/tenant-boundary.svg" alt="Периметр безопасности и мультитенантной изоляции NexusCore" width="100%" />
</p>

**2026-12-05** этапы Security Hardening A–G внедрены на живом локальном Docker-стеке `nexuscore` ([`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md)):
- Перед изменениями сняты бинарные бэкапы `PGDMP` всех 3 баз.
- Выданы изолированные роли PostgreSQL (`auth_app`, `webhook_app`, `agent_app`) и проверена полная матрица 3×3 (**3 ALLOW / 6 DENY**).
- Включён Redis 7 `--requirepass` (`NOAUTH` без пароля, `PONG` с авторизацией).
- Все 7 базовых контейнеров (`postgres`, `redis`, `auth_service`, `webhook_service`, `webhook_worker`, `agent_service`, `agent_worker`) работают в статусе `healthy` без runtime-traceback'ов.

---

## 4. Операторская консоль (`dashboard/`)

Реализована на **Next.js 16.5** в холодной обсидианово-цианово-орхидейной эстетике **Uptown Gothic (2004)**:
- **Строгий Nonce CSP без нарушений**: `dashboard/proxy.ts` генерирует криптографический nonce на каждый запрос (`style-src 'self' 'nonce-...'`, без `'unsafe-inline'`); шрифты (`Cinzel`, `Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono`) самохостятся через `next/font/google`, а SSR-появление текста идёт на чистых CSS `@keyframes`.
- **Плавные анимации и интерактив**: `lenis` для скролла, `framer-motion` (`MotionConfig nonce={nonce}`), GPU `<canvas>`-след за курсором с настройками в `Console ⌘K` и автопаузой при `prefers-reduced-motion`.
- **Проверено**: **154/154** теста (`node --test`), `biome check`, `tsc --noEmit`, `0` уязвимостей `npm audit` и живой вход в браузере (**0** CSP-нарушений, **0** консольных ошибок, **0** hydration warnings).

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

## 5. Локальный запуск и проверки

Клонируй репозитории рядом (`workspace/{NexusCore,AuthFortress,WebHook_Manager,AgentHub,EventPipe,PipeWatch}`), затем подними чистый стек на пустых томах:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Заполни .env независимыми ключами от 32 символов и URL-safe паролями БД/Redis.

docker compose config --quiet
docker compose build auth_service webhook_service webhook_worker agent_service agent_worker
docker compose up -d --wait --wait-timeout 180 postgres redis
docker compose run --rm --no-deps --entrypoint python agent_service -m alembic upgrade head
docker compose up -d --no-build --pull never --wait --wait-timeout 180 auth_service webhook_service webhook_worker agent_service agent_worker
docker compose ps
```

Прогон проверок без внешних секретов:

```powershell
# Корневые тесты Compose, hardening и relay (222 теста + Ruff)
.\.venv\tooling-checks\Scripts\python.exe -m unittest discover -s tests -p "test_verify*.py" -q
.\.venv\tooling-checks\Scripts\ruff.exe check --no-cache scripts tests

# Тесты, линт, typecheck и production-сборка консоли (154 теста)
Push-Location dashboard; npm test; npm run lint; npm run typecheck; npm run build; Pop-Location

# Изолированные E2E и recovery-сканеры (без портов хоста, синтетические Telegram/LLM)
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_stack.py
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_telegram_ai.py --scanners
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_root_telegram_e2e.py
```

---

## 6. Opt-In профили, контракты и текущая граница

| Профиль / контур | Состав | По умолчанию | Контракт / отчёт |
| :--- | :--- | :--- | :--- |
| **Базовый стек** | PostgreSQL 16 + pgvector, Redis 7, AuthFortress, WebHook Manager, AgentHub | **Активен (7/7 healthy)** | [`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) |
| **`observability-events`** | ZooKeeper, Kafka, БД EventPipe, SeaweedFS, ingest/transform/query | Opt-in (остановлен) | [`docs/root-observability-stage1-2026-11-16.md`](docs/root-observability-stage1-2026-11-16.md) |
| **`observability-logs`** | ClickHouse 24, отдельный Redis, PipeWatch + идемпотентный relay | Opt-in (остановлен) | [`docs/root-observability-stage2-2026-11-18.md`](docs/root-observability-stage2-2026-11-18.md) |
| **`observability-metrics`** | Prometheus + файловый provisioning Grafana (только loopback) | Opt-in (остановлен) | [`specs/root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **`telegram-ai` / `telegram-demo`** | Выделенные AI/reply/send воркеры, 5 сканеров, ограниченный nginx edge | **На паузе (`flags=false`)** | [`docs/root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md) |

Ключевые спеки: [`specs/integration-contracts.md`](specs/integration-contracts.md) · [`specs/telegram-ingress.md`](specs/telegram-ingress.md) · [`specs/telegram-ai-reply.md`](specs/telegram-ai-reply.md) · [`specs/tenant-ai-settings.md`](specs/tenant-ai-settings.md) · [`specs/runtime-hardening.md`](specs/runtime-hardening.md) · [`specs/root-observability-integration.md`](specs/root-observability-integration.md).

Полная матрица **Подтверждено** vs **На паузе / В плане** (внешние секреты Telegram/LLM, VPS/TLS, off-host бэкапы): **[`STATUS.md`](STATUS.md)**.

---

<div align="center">
<sub>NexusCore · <a href="https://github.com/sayomiyori">@sayomiyori</a> · <a href="STATUS.md">STATUS.md</a> · <a href="llms.txt">llms.txt</a> · <a href="README.md">English version</a></sub>
</div>
