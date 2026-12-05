<div align="center">

<img src="assets/hero-banner.svg" alt="NexusCore — Мультитенантная платформа Telegram-ботов и AI" width="100%" />

<br />

<!-- Переключатель языков -->
<p>
  <a href="README.md">English</a> ·
  <strong>Русский</strong>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="STATUS.md"><strong>Статус проверок</strong></a> ·
  <a href="llms.txt"><code>llms.txt</code></a>
</p>

<!-- Бейджи подтверждённого стека -->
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
  <a href="#этапы-развития-платформы">Этапы</a> ·
  <a href="#архитектура-системы">Архитектура</a> ·
  <a href="#микросервисы-и-матрица-тестов">Сервисы</a> ·
  <a href="#быстрый-старт-локальная-разработка">Быстрый старт</a> ·
  <a href="#карта-репозитория">Карта репо</a> ·
  <a href="#технический-faq">FAQ</a> ·
  <a href="STATUS.md">Статус</a>
</p>

</div>

---

**NexusCore** — интеграционный корень и операторская консоль **мультитенантной SaaS-платформы для управления Telegram-ботами и AI-пайплайнами**, объединяющая **пять самостоятельных микросервисных репозиториев** (`AuthFortress`, `WebHook_Manager`, `AgentHub`, `EventPipe`, `PipeWatch`).

Каждый сервис живёт в собственном репозитории и сохраняет полную автономность запуска и тестирования. `NexusCore` отвечает за digest-pinned Docker Compose оркестрацию, инициализацию PostgreSQL с наименьшими привилегиями, межсервисные контракты, статические и изолированные E2E-проверки, opt-in профили наблюдаемости и операторский dashboard на Next.js 16.5 в стиле **Uptown Gothic 2004**.

> [!NOTE]
> Все числа тестов, ревизии Alembic, healthcheck'и контейнеров и результаты CSP-проверок получены из воспроизводимых локальных прогонов и зафиксированных отчётов. Флаги внешнего трафика Telegram/LLM по умолчанию остаются `false`; публичный VPS, TLS и off-host бэкапы явно вынесены в статус **Planned / Deferred** (см. [STATUS.md](STATUS.md)).

---

## Этапы развития платформы

| Этап | Веха | Подтверждённый инженерный результат | Отчёт / контракт |
| :---: | :--- | :--- | :--- |
| **01** | **AuthFortress и границы tenant'ов** | Единый слой идентичности: JWT-сессии, RBAC, TOTP 2FA, членство в tenant'ах, `006_email_verification`, явная OAuth-привязка/отвязка со step-up и защитой от блокировки последнего способа входа (**299 тестов** на живых PG16/Redis7) | [`integration-contracts.md`](specs/integration-contracts.md) · [`auth-session-hardening.md`](specs/auth-session-hardening.md) |
| **02** | **Telegram Ingress и AI-пайплайн** | Подписанный приём обновлений по per-bot secret-token, отказоустойчивые Celery-очереди, tenant-изолированный RAG/pgvector, semantic cache, сохранённые AI-настройки tenant/bot, изолированный smoke и 5 recovery-сканеров | [`telegram-ingress.md`](specs/telegram-ingress.md) · [`telegram-ai-reply.md`](specs/telegram-ai-reply.md) · [`isolated-smoke.md`](docs/isolated-smoke.md) |
| **03** | **Операторская сверка (Reconciliation)** | Read-only dry-run и защищённые apply CLI для зависших документов (`AgentHub` `reconcile_documents.py`) и неоднозначных доставок (`WebHook_Manager` `reconcile_deliveries.py`), проверены на живых контейнерах | [`legacy-delivery-recovery.md`](specs/legacy-delivery-recovery.md) · [`live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) |
| **04** | **Opt-In Observability и метрики** | Три opt-in профиля Compose (`observability-events`, `observability-logs`, `observability-metrics`): EventPipe/Kafka/SeaweedFS, PipeWatch/ClickHouse/Redis, идемпотентный relay с dead-letter retry, а также Prometheus + Grafana | [`root-observability-integration.md`](specs/root-observability-integration.md) · [`root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **05** | **Живое внедрение Security Hardening (Этапы A–G)** | Обновлён базовый стек в Docker: резервные копии `PGDMP`, `read_only: true`, `cap_drop: [ALL]`, Redis `--requirepass`, изолированные роли PostgreSQL (`3 ALLOW / 6 DENY`), **7/7 контейнеров healthy** на loopback | [`live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md) · [`runtime-hardening.md`](specs/runtime-hardening.md) |
| **06** | **Операторская консоль Uptown Gothic 2004** | Next.js 16.5 BFF dashboard (`dashboard/`): палитра Uptown Gothic 2004, плавный скролл Lenis, анимации Framer Motion, canvas-след курсора, клиентская+серверная валидация, **154 теста**, **0 уязвимостей**, **0 CSP-нарушений** в браузере | [`dashboard/README.md`](dashboard/README.md) · [`STATUS.md`](STATUS.md) |
| **07** | **Живой Telegram E2E и VPS-контур** | **На паузе / В плане**: статические и изолированные E2E-гейты зелёные (`verify_root_telegram_e2e.py`), локальный `.env` подготовлен с флагами `false`; подключение внешних секретов, HTTPS edge и VPS-бэкапов вынесено в отдельные шаги | [`root-telegram-e2e.md`](specs/root-telegram-e2e.md) · [`root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md) |

---

## Архитектура системы

Все базовые контейнеры привязаны строго к `127.0.0.1` и взаимодействуют во внутренней сети `nexus_net` (и изолированных opt-in сетях наблюдаемости).

```mermaid
flowchart LR
    subgraph Edge["Консоль оператора и внешний периметр"]
        UI["Next.js 16.5 Dashboard\n(Uptown Gothic 2004 · Nonce CSP\nHttpOnly Cookie BFF)"]
        TG["Telegram Bot API\n(Opt-in · флаги=false по умолчанию)"]
    end

    subgraph Core["Ядро платформы (nexus_net · только Loopback)"]
        AUTH["AuthFortress :28080\nJWT · RBAC · 2FA · OAuth\nАвторизация tenant'ов"]
        WH["WebHook Manager :8001\nSecret-Token Intake · Идемпотентность\n+ Celery Worker"]
        AG["AgentHub :8014\nLLM Routing · pgvector RAG\nAI-настройки и Usage + Worker"]
    end

    subgraph Data["Укреплённый слой данных"]
        PG[("PostgreSQL 16 + pgvector :25432\n3 изолированные БД · Роли по сервисам\n3 ALLOW / 6 DENY")]
        RD[("Redis 7 :26379\n--requirepass AUTH\nБрокер Celery и кэш")]
    end

    subgraph Obs["Opt-In профили наблюдаемости (выключены по умолчанию)"]
        EP["EventPipe\nKafka · SeaweedFS · БД событий"]
        PW["PipeWatch\nClickHouse TTL · Лимиты алертов"]
        PM["Prometheus + Grafana\nЛокальный контур метрик"]
    end

    UI -->|"Same-origin BFF"| AUTH
    UI -->|"Свежая проверка tenant"| WH
    UI -->|"Свежая проверка tenant"| AG
    TG -.->|"Opt-in webhook"| WH
    WH -->|"Проверка tenant/bot"| AUTH
    WH -->|"Подписанный вход через Celery"| AG
    AG -->|"Подписанный ответ"| WH
    AUTH --> PG
    WH --> PG
    AG --> PG
    AUTH --> RD
    WH --> RD
    AG --> RD
    UI -.->|"Авторизованное чтение"| EP
    UI -.->|"Авторизованное чтение"| PW
    PM -.->|"Сбор /metrics"| Core

    classDef dark fill:#11101B,stroke:#5A6577,color:#EDF0F5
    classDef cyan fill:#0B242C,stroke:#29C7D9,color:#EDF0F5
    classDef orchid fill:#281420,stroke:#D98CB3,color:#F2C2DA
    classDef gold fill:#242010,stroke:#B8AC68,color:#DFD286
    class UI,TG dark
    class AUTH,WH,AG cyan
    class PG,RD orchid
    class EP,PW,PM gold
```

---

## Микросервисы и матрица тестов

| Компонент | Зона ответственности | Репозиторий | Loopback-порт | Голова Alembic (Live 2026-12-05) | Тесты |
| :--- | :--- | :--- | :--- | :--- | ---: |
| **NexusCore Root** | Compose-оркестрация, hardening, статические/E2E гейты, relay | [`sayomiyori/NexusCore`](https://github.com/sayomiyori/NexusCore) | Корень Compose | — | **222** |
| **NexusCore Dashboard** | Операторский BFF UI на Next.js 16.5 (Uptown Gothic 2004) | [`dashboard/`](dashboard/) | local dev/preview | — | **154** |
| **AuthFortress** | Идентичность, JWT, RBAC, 2FA, подтверждение email, OAuth-привязка, tenant'ы | [`sayomiyori/AuthFortress`](https://github.com/sayomiyori/AuthFortress) | `127.0.0.1:28080` | `006_email_verification` | **299** |
| **WebHook Manager** | Приём Telegram-вебхуков, HMAC/secret auth, Celery, сверка доставок | [`sayomiyori/WebHook_Manager`](https://github.com/sayomiyori/WebHook_Manager) | `127.0.0.1:8001` | `d9a4e7f2b108` | **412** |
| **AgentHub** | Маршрутизация LLM, pgvector RAG, semantic cache, usage, сверка документов | [`sayomiyori/AgentHub`](https://github.com/sayomiyori/AgentHub) | `127.0.0.1:8014` | `004_merge_ai_resources` | **188** *(431 PG PR #2)* |
| **EventPipe** | Opt-in приём событий, Kafka, S3 retention, query API | [`sayomiyori/EventPipe`](https://github.com/sayomiyori/EventPipe) | opt-in профиль | `002_tenant_boundary` | **57** |
| **PipeWatch** | Opt-in приём логов, ClickHouse TTL, бюджеты алертов, карантин | [`sayomiyori/PipeWatch`](https://github.com/sayomiyori/PipeWatch) | opt-in профиль | — | **67** |
| **Итого по платформе** | | | | | **1,399** |

---

## Быстрый старт (локальная разработка)

### 1. Расположение репозиториев

Клонируй репозитории рядом, чтобы `docker-compose.yml` находил соседние build-контексты:

```text
workspace/
├── NexusCore/
├── AuthFortress/
├── WebHook_Manager/
├── AgentHub/
├── EventPipe/        # нужен только для --profile observability-events
└── PipeWatch/        # нужен только для --profile observability-logs
```

### 2. Запуск чистого стека (PowerShell)

Для чистого запуска на пустых томах (для уже существующих БД используется процедура миграции из [`docs/live-adoption-stage5-2026-12-05.md`](docs/live-adoption-stage5-2026-12-05.md)):

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Заполни .env независимыми ключами от 32 символов и URL-safe паролями БД/Redis.

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'Invalid Compose configuration' }

docker compose build auth_service webhook_service webhook_worker agent_service agent_worker
docker compose up -d --wait --wait-timeout 180 postgres redis
docker compose run --rm --no-deps --entrypoint python agent_service -m alembic upgrade head
docker compose up -d --no-build --pull never --wait --wait-timeout 180 auth_service webhook_service webhook_worker agent_service agent_worker
docker compose ps
```

### 3. Локальные проверки и тесты

```powershell
# Корневой гейт Compose/контрактов/relay (222 теста + Ruff)
.\.venv\tooling-checks\Scripts\python.exe -m unittest discover -s tests -p "test_verify*.py" -q
.\.venv\tooling-checks\Scripts\ruff.exe check --no-cache scripts tests

# Проверки операторской консоли (154 теста, Biome, tsc, production build)
Push-Location dashboard
npm test
npm run lint
npm run typecheck
npm run build
Pop-Location

# Изолированные E2E и scanner-проверки (без портов хоста и реальных секретов)
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_stack.py
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_telegram_ai.py --scanners
..\WebHook_Manager\.venv\Scripts\python.exe scripts/verify_root_telegram_e2e.py
```

---

## Карта репозитория

| Каталог | Слой | Содержимое | Точка входа |
| :--- | :--- | :--- | :--- |
| **`dashboard/`** | Консоль оператора | Next.js 16.5 BFF UI (Uptown Gothic 2004, Lenis, Framer Motion, canvas-курсор, строгий nonce CSP, 154 теста) | [`dashboard/README.md`](dashboard/README.md) |
| **`specs/`** | Контракты и спеки | Межсервисные контракты, Telegram ingress/AI/E2E, AI-настройки, observability, метрики, hardening | [`specs/integration-contracts.md`](specs/integration-contracts.md) |
| **`scripts/`** | Проверки и Relay | Изолированный smoke (`verify_stack.py`, `verify_telegram_ai.py`, `verify_root_telegram_e2e.py`), loopback load-probe, relay | [`docs/isolated-smoke.md`](docs/isolated-smoke.md) |
| **`tests/`** | Корневые тесты | 222 статических и контрактных теста: Compose-связность, порты, дефолты флагов, hardening, метрики, retry relay | [`docs/local-checks.md`](docs/local-checks.md) |
| **`observability/`** | Контур метрик | Конфиг Prometheus (`nexus_net`) и файловый provisioning Grafana для `--profile observability-metrics` | [`specs/root-metrics-contour.md`](specs/root-metrics-contour.md) |
| **`init-scripts/`** | Инициализация БД | Создание 3 БД PostgreSQL + pgvector и выдача ролей с минимальными правами (`provision-service-db-roles.sh`) | [`init-scripts/`](init-scripts/) |
| **`deploy/`** | Edge-конфигурация | Ограниченный nginx-конфиг для опциональной проверки Telegram webhook origin | [`docs/telegram-demo.md`](docs/telegram-demo.md) |
| **`docs/`** | Отчёты проверок | Датированные приёмки, отчёт Stage 5 live adoption, runbook активации и гайды проверок | [`STATUS.md`](STATUS.md) |

---

## Технический FAQ

<details>
<summary><strong>Почему внешние флаги Telegram и LLM выключены по умолчанию?</strong></summary>

По контракту [`specs/root-telegram-e2e.md`](specs/root-telegram-e2e.md) флаги `PLATFORM_BOTS_ENABLED`, `PLATFORM_TELEGRAM_ENABLED`, `TELEGRAM_AI_ENABLED` и `TELEGRAM_REPLIES_ENABLED` обязаны иметь дефолт `false`, что проверяется статическим гейтом `tests/test_verify_root_telegram_wiring.py`. Включение живого трафика требует публичного HTTPS webhook origin, внешних секретов и прохождения чеклиста из [`docs/root-telegram-e2e-activation.md`](docs/root-telegram-e2e-activation.md).

</details>

<details>
<summary><strong>Как гарантируется мультитенантная изоляция?</strong></summary>

AuthFortress — единственный источник истины по идентичности и членству в tenant'ах. Сервисы проверяют токен и принадлежность к tenant на каждом защищённом вызове. На уровне PostgreSQL после внедрения Stage 5 каждый сервис подключается под своей ролью с минимальными правами (`auth_app`, `webhook_app`, `agent_app`, матрица `3 ALLOW / 6 DENY`), а Redis требует `--requirepass`.

</details>

<details>
<summary><strong>Как Uptown Gothic 2004 dashboard сохраняет 0 нарушений CSP с анимациями и шрифтами?</strong></summary>

`dashboard/proxy.ts` генерирует криптографический nonce на каждый запрос и выставляет строгий `style-src 'self' 'nonce-...'` без `'unsafe-inline'`. Шрифты (`Cinzel`, `Cormorant Garamond`, `Plus Jakarta Sans`, `JetBrains Mono`) самохостятся через `next/font/google`, первичное появление текста и секций на SSR выполняется чистыми CSS `@keyframes` (0 инлайн-атрибутов `style="..."`), модалки и раскрытия анимируются через Framer Motion с `MotionConfig nonce={nonce}` и `AnimatePresence initial={false}`, а canvas-след курсора автоматически ставится на паузу при простое, на тач-устройствах и при `prefers-reduced-motion: reduce`.

</details>

<details>
<summary><strong>Что уже подтверждено, а что остаётся в планах?</strong></summary>

- **Подтверждено:** все 7 базовых контейнеров healthy с hardening Stage 5; 1 399 автотестов по корню, консоли и всем 5 сервисам; CLI-сверка документов/доставок; подтверждение email и явная OAuth-привязка в AuthFortress; этапы 1–3 observability; редизайн консоли Uptown Gothic 2004 (`154` теста, `0` CSP-нарушений).
- **На паузе / В плане:** живая активация Telegram/LLM (ожидает внешние секреты), публичный VPS, HTTPS/TLS, off-host восстановление бэкапов и production-нагрузочное тестирование. Подробная матрица: [`STATUS.md`](STATUS.md).

</details>

---

<div align="center">

<sub>NexusCore · Автор <a href="https://github.com/sayomiyori">@sayomiyori</a> · <a href="STATUS.md">Статус проверок</a> · <a href="llms.txt">llms.txt</a> · <a href="README.md">English version</a></sub>

</div>
