# Retention: live S3 prune acceptance — 2026-12-02

Status: **accepted** for the S3 gap in root spec §5.4; the age filter and the
delete path both ran against SeaweedFS.

## Environment

- EventPipe `main` plus the explicit-cutoff change (PR #6).
- SeaweedFS `3.75` from the `observability-events` profile, reachable only inside
  `nexuscore_observability_events_net`.
- The script ran from a one-off container of the EventPipe transform image on
  that network, with the repository mounted read-only.
- S3 work used an isolated bucket `raw-retention-probe`; the shared `raw-events`
  bucket was left untouched. The database half ran against the profile's
  `eventpipe` database, which held only synthetic Stage 1 rows.

## Evidence

| Run | Result |
| --- | --- |
| `--days 3650 --s3` (dry) | `s3.expired = 0` — the age filter rejects fresh objects |
| `--cutoff 2030-01-01… --s3` (dry) | 19 `processed_events`, 2 `failed_events`, 2 S3 objects expired; `deleted = 0` |
| same with `--apply` | deleted 19 + 2 rows and 2 objects; report matches the dry run |
| database after apply | `processed_events = 0`, `failed_events = 0` |
| second apply (after re-uploading two objects) | `s3.deleted = 2`; bucket empty again |

The cutoff flag was added because the CLI refuses `--days 0`; without it the
delete path could only be exercised by waiting a day or forging object
timestamps. Both directions are now proven: a cutoff far in the past deletes
nothing, a cutoff in the future deletes everything selected.

## Retry-After

Implemented in PipeWatch PR #5: 429 (full backlog) and both transient 503 paths
(identity unavailable, Redis outage) carry `Retry-After`, configurable with
`APP_RETRY_AFTER_SECONDS` (default 5). Unit tests assert the header on all three
paths.

The live `curl` check was not completed: Docker Desktop crashed four times in
this session, taking Redis and ClickHouse with it. The unit coverage is on the
exact code paths; a live header check remains an optional follow-up once the
Docker daemon is stable.

## Cleanup

- The probe bucket was emptied and the profile services stopped.
- The disposable test containers were removed.
