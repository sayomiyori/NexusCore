# Consumer idempotency for the observability sinks

Status: **accepted** (live run 2026-12-01, evidence in docs/observability-idempotency-acceptance-2026-12-01.md). This document
closes the Stage 3 gate in `root-observability-integration.md` В§3.5 and В§8.4
item 1.

## Contract

- A receiver persists a unique key `(tenant_id, canonical_event_id)`.
- A duplicate delivery returns the same success status as the first delivery
  (`200`/`202`, never `409`) and creates no second row, object, notification,
  usage record or alert.
- A duplicate with a byte-equivalent envelope is not a conflict.
- Different content under the same `(tenant_id, canonical_event_id)` fails
  closed: no overwrite, a static failure class is recorded, and the caller sees
  no success for the conflicting content.
- No exactly-once claim. The guarantee is at-least-once delivery with
  receiver-side idempotency.

## Canonical identity

The producer supplies it; the receiver never invents one for a keyed event.

- Root relay: `metadata.relay_event_id` (and the same value mirrored in
  `payload.event_id`), which is a UUIDv5 of the event content and is therefore
  stable across sweeps.
- Any other producer: no canonical id, so the receiver keeps its historical
  random id and no deduplication is claimed for it.

## EventPipe

**Implemented.**

Ingest previously generated a random storage UUID per POST, so a repeated
delivery always produced a second row and a second S3 object. The consumer was
already idempotent on the storage id: `processed_events.event_id` is unique,
`save_processed_event` uses `ON CONFLICT DO NOTHING` for tenant-scoped rows, and
the consumer re-reads the row and raises on a tenant or `raw_sha256` mismatch.

Change: `ingest_service/app/ids.py` derives the storage id as
`uuid5(NAMESPACE_URL, "eventpipe:<tenant_id>:<canonical_id>")` when the request
carries `metadata.relay_event_id` or a UUID-shaped `payload.event_id`. Otherwise
the random id is kept.

Consequences:

| Behaviour | Result |
| --- | --- |
| Duplicate POST | Same `event_id` in the response, same status `200` |
| Rows | One row (`ON CONFLICT DO NOTHING`), `raw_sha256` equal |
| S3 object | Same key `<date>/<sha256>/<id>.json`, overwritten with identical bytes |
| Different content, same key | `ValueError("event identity conflict")` в†’ DLQ + `failed_events`, no overwrite |
| Different tenants, same canonical id | Different storage ids, no cross-tenant collapse |

Acceptance:

```powershell
# Same body twice: identical event_id, one row, one object.
curl.exe -s -X POST http://127.0.0.1:28013/api/v1/events -H "Content-Type: application/json" `
  -H "Authorization: Bearer $env:NEXUS_EVENTS_TOKEN" -H "X-Tenant-ID: $env:TENANT_A" `
  --data-binary "@$env:TEMP\root-probe.json"
# then:
docker exec nexus-postgres psql -U postgres -d eventpipe -Atc `
  "select count(*) from processed_events where tenant_id='$env:TENANT_A' and payload->>'event_id'='<relay id>'"
# expect 1
```

Unit coverage: `ingest_service/tests/test_ids.py` and the duplicate cases in
`ingest_service/tests/test_rest.py`.

## PipeWatch

**Implemented.**

Current identity: a request without `log_id` gets a random UUID and is never
deduplicated; a request with `log_id` is deduplicated by `(tenant_id, log_id)`.

- `LogEntryCreate.log_id` accepts an optional UUID; the relay sends its event id.
- The `logs` table is `ReplacingMergeTree` ordered by `(tenant_id, log_id)` with a
  `content_hash` column; `ensure_tables` rebuilds a legacy `MergeTree` table once
  (`logs` -> `logs_v2` -> rename) and keeps every historical row.
- The flush path looks up the batch's keyed rows before inserting: an existing row
  with the same `content_hash` is skipped (duplicate), a different hash is dropped
  as a conflict and logged with a static class. `ReplacingMergeTree` is the
  backstop for a replayed or raced insert.
- Every read path uses `FINAL`, so a stored duplicate can never be counted twice.
- Unkeyed records get a generated id at insert time, so they never collapse.

Known limitation: admission is asynchronous, so the caller's `200` acknowledges
enqueueing, not storage. A conflicting duplicate is dropped at flush time and
recorded, but the caller is not told. EventPipe, which stores synchronously,
reports the conflict through its DLQ instead.

Acceptance (same body twice, one row):

```powershell
curl.exe -s -X POST http://127.0.0.1:28084/api/v1/logs -H "Content-Type: application/json" `
  -H "Authorization: Bearer $env:NEXUS_EVENTS_TOKEN" -H "X-Tenant-ID: $env:TENANT_A" `
  --data-binary "@$env:TEMP\pipewatch-probe.json"   # includes "log_id"
# Repeat the identical body; then:
curl.exe -fsS "http://127.0.0.1:28084/api/v1/logs?service=nexuscore&trace_id=<id>" `
  -H "Authorization: Bearer $env:NEXUS_EVENTS_TOKEN" -H "X-Tenant-ID: $env:TENANT_A"
# total must stay 1
```

Unit coverage: `tests/test_idempotent_logs.py` (duplicate, conflicting content,
unkeyed records, invalid id), run against a real ClickHouse.

## Out of scope

- Exactly-once delivery.
- Replay of dead letters or DLQ.
- Deduplication of arbitrary application logs that carry no client id.
