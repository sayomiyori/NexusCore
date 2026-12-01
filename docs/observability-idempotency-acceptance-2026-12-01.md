# Consumer idempotency — live acceptance, 2026-12-01

Status: **accepted**. The Stage 3 gate in `root-observability-integration.md`
§3.5 / §8.4 item 1 now passes against the live root stack for both receivers.

## Environment

- EventPipe `main` `dcc4d15`, PipeWatch `master` `11edc60`, NexusCore `main`
  `7583f38`.
- EventPipe ingest and PipeWatch images were rebuilt from those commits; the
  first EventPipe attempt ran an old image and correctly showed two rows, which
  is why the rebuild is part of the procedure.
- Both profiles ran in project `nexuscore` with `--no-deps`; temporary subnet
  overrides (`10.255.254.0/24`, `10.255.253.0/24`) and a temporary env file were
  used and are not committed.
- `nexus-webhook-api` / `nexus-agent-api` were recreated with read flags from an
  exact snapshot and restored afterwards (all flags `false`, both healthy).
- Fixture: synthetic AuthFortress owner/tenant, a bot row and an AI job row.

## Evidence

The same envelope was posted twice to each sink, with a fresh token.

| Check | Result |
| --- | --- |
| EventPipe, two identical POSTs | `200`, `200`; identical storage id `c6522eb0-c23d-5383-82ed-b65fddca77ad` (UUIDv5) |
| EventPipe rows | `select count(*) ... payload->>'event_id' = <relay id>` → **1** |
| PipeWatch, two identical POSTs with the same `log_id` | `200`, `200` |
| PipeWatch rows | `/api/v1/logs?service=nexuscore&trace_id=<relay id>` → `total` **1** |
| Duplicate status | never `409`; both deliveries answer `200` |
| Base stack | running, original volumes and rows untouched; profiles stopped after the run |

Before the EventPipe rebuild the same check produced two different storage ids
and two rows, which confirms the acceptance is sensitive to the deployed image
and not a false positive.

## Not covered by this run

- A conflicting duplicate (same key, different content) was verified by unit
  tests only: EventPipe returns `event identity conflict` through its DLQ, and
  PipeWatch drops the row at flush and logs a static class. In PipeWatch the
  caller still receives `200` because admission is asynchronous.
- S3 object count was not measured; the key is derived from the storage id, so a
  duplicate writes the same key with identical bytes.
- Historical duplicate rows from earlier runs remain until the 30-day TTL; reads
  use `FINAL` and `COUNT(DISTINCT ...)` guidance is still valid for unkeyed logs.

## Cleanup

- Observability profiles stopped; volumes retained.
- API containers restored from the snapshot; platform flags `false`.
- Synthetic rows remain in the local root databases, as in the earlier runs.
