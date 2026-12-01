# Relay retry and dead letter — live verification, 2026-12-01

Status: **accepted**. The Stage 3 relay state machine
(`specs/root-observability-integration.md` §5.2) was exercised against the live
root stack: definite rejection, the due-time gate, a single recovery send, the
attempt limit and the read-only dead-letter listing.

## Environment

- NexusCore `main` `c40598a` plus the timeout fix below.
- Both observability profiles ran in project `nexuscore` with `--no-deps`;
  temporary subnet overrides (`10.255.254.0/24`, `10.255.253.0/24`) avoided the
  exhausted Docker address pools and are not committed.
- A temporary env file carried the EventPipe database password and the PipeWatch
  ClickHouse password; the repository `.env` was not modified and no secret was
  printed.
- `nexus-webhook-api` / `nexus-agent-api` were recreated with
  `PLATFORM_BOTS_ENABLED`, `PLATFORM_READ_ENABLED` and `PLATFORM_TENANT_ENABLED`
  set to `true` from an exact snapshot, and restored to the snapshot afterwards
  (all flags `false`, both healthy).
- Fixture: one synthetic AuthFortress owner/tenant, a `telegram_bots` row and
  four `completed` `telegram_ai_jobs` rows. No provider or Telegram call was made.

## Evidence

| Check | Result |
| --- | --- |
| Happy path, fresh state | `{"pending":0,"accepted":6,"unknown":0}`; 3 EventPipe rows, 3 PipeWatch rows, attempts 1 |
| Ingest container stopped (no response) | `unknown`, exit 1; never retried on later sweeps (attempts stayed 1) |
| Kafka stopped, ingest alive | ingest answers `503` in 5.08 s; relay records `rejected`, `last_status=503`, `next_attempt_at` set, exit 1 |
| Due-time gate | with `next_attempt_at` 300 s in the future a sweep sends nothing and `attempts` stays frozen |
| Recovery | Kafka restarted, row made due: exactly one resend, `accepted` with `attempts=4`, EventPipe grew from 3 to 4 rows and no duplicate appeared |
| Attempt limit | 8 consecutive `503` responses → `dead_letter`, `attempts=8`, `last_status=503`, no further sends afterwards |
| `--dead-letters` | exit 0, `[{"event_id":"…","sink":"eventpipe","attempts":8,"last_status":"503"}]`, no origins or bearer required |
| Ambiguous rows | the two `unknown` rows kept `attempts=1` across every later sweep |
| Base stack | running, original volumes and rows untouched; profiles stopped after the run |

## Defect found and fixed

The relay client used `httpx.Timeout(5, connect=2)`, while EventPipe answers `503`
only after its own 5 s producer timeout (measured: 5.08 s). The client therefore
always gave up first, so the documented "EventPipe 503 is a definite rejection"
branch was unreachable in practice and every Kafka outage degraded to `unknown`.

Fix: `REQUEST_TIMEOUT_SECONDS = 15` with a comment tying it to
`RECEIVER_PRODUCER_TIMEOUT_SECONDS = 5`, plus a unit test asserting the client
deadline outlasts the receiver's producer timeout. After the fix the same outage
produced `rejected` on the first attempt.

## Known non-gates

- `unknown` is terminal by design; the two ambiguous rows were never resent.
- PipeWatch duplicates on a re-run with a *different* state file remain the
  documented at-least-once gap (§8.4 item 1).
- Dead letters are listed, never replayed; replay stays a separate approved action.

## Cleanup

- Observability profiles stopped; volumes retained.
- API containers restored from the snapshot; platform flags `false`; both healthy.
- Synthetic rows remain in the local root databases, as in the Stage 2 run.
