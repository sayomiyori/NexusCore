# Root metrics contour: Prometheus and Grafana

Status: **implemented and verified live (2026-12-03)**. Opt-in profile
`observability-metrics`; it never starts on a plain `docker compose up`.

## Scope

Prometheus scrapes the three root services that already expose Prometheus
metrics over the private Compose network:

| Job | Target | Source |
| --- | --- | --- |
| `authfortress` | `auth_service:8000/metrics` | `app/core/metrics.py` |
| `webhook_manager` | `webhook_service:8000/metrics` | `metrics.py` router |
| `agenthub` | `agent_service:8000/metrics` | `app/metrics.py` |

EventPipe and PipeWatch are deliberately absent: their root profiles keep
`METRICS_ENABLED=false`, and both reject `/metrics` in platform mode so tenant or
event identifiers cannot leak into operational metrics.

Grafana is provisioned from files: one Prometheus datasource (`uid: prometheus`)
and one dashboard, `NexusCore overview` (folder `NexusCore`, six panels: targets
up, scrape duration, cumulative LLM spend, AuthFortress logins/s, WebHook
deliveries/s, AgentHub LLM requests/s).

## Configuration

- Profile: `observability-metrics` in `docker-compose.yml`.
- Prometheus: `observability/prometheus/prometheus.yml`, 15 s scrape interval,
  15-day retention in the `nexus_prometheus_data` volume.
- Grafana: `observability/grafana/provisioning/**` and
  `observability/grafana/dashboards/nexus-overview.json`, state in
  `nexus_grafana_data`.
- Ports: `127.0.0.1:29090` (Prometheus) and `127.0.0.1:23000` (Grafana). No
  public binding, no anonymous access, sign-up disabled.
- `GRAFANA_ADMIN_PASSWORD` is required by Compose interpolation and must come
  from the environment; `.env.example` documents it with an empty value.

```powershell
docker compose --profile observability-metrics up -d --wait prometheus grafana
curl.exe -s "http://127.0.0.1:29090/api/v1/query?query=up"
curl.exe -s -u "admin:$env:GRAFANA_ADMIN_PASSWORD" http://127.0.0.1:23000/api/health
```

## Evidence — 2026-12-03

| Check | Result |
| --- | --- |
| `docker compose --profile observability-metrics config --quiet` | exit 0 |
| `prometheus`, `grafana` containers | healthy |
| `up` for all three jobs | `1`, `1`, `1` |
| Active targets | `authfortress up`, `webhook_manager up`, `agenthub up` |
| Grafana `/api/health` | `200` |
| Provisioned dashboard | `NexusCore overview`, 6 panels, folder `NexusCore` |
| Provisioned datasource | `Prometheus` to `http://prometheus:9090` |
| Containers after the run | stopped; both volumes retained |

## Static gate

`tests/test_verify_root_metrics_wiring.py` (9 cases) parses the Compose file,
the Prometheus config, the Grafana provisioning and `.env.example`. It fails on
profile membership drift, a non-loopback port, an unpinned image, a scrape target
outside the three documented services, a datasource or dashboard uid mismatch,
or a committed Grafana password.

## Not included

- Alerting rules and Alertmanager. The contour collects and visualises only.
- Long-term retention or an external TSDB; 15 days in the local volume.
- Scraping event/log services, which stay metrics-free in platform mode by
  design.
