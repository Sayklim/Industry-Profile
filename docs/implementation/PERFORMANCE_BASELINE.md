# Performance Baseline (TASK-003)

Captured 2026-12-29. Reproduce: build, set `TEST_DATABASE_URL`, run `node tests/run.mjs bench` in `source/`. The database is dropped and recreated, so fixtures need no separate cleanup.

Environment: Windows, Node 26.15.1, private MariaDB 11.5.2, same machine for client and server, sequential requests, median of 7.

## `GET /api/profiles`

| Profiles | Response bytes | Gzip-equivalent bytes | Median ms | Median ms, single profile |
|---:|---:|---:|---:|---:|
| 100 | 149,961 | 2,927 | 36 | 32 |
| 1,000 | 1,503,561 | 24,062 | 110 | 60 |
| 10,000 | 15,075,561 | 233,996 | 694 | 110 |

- The application serves JSON uncompressed; compression depends on the proxy in front of it.
- Gzip figures are optimistic: fixtures repeat the same text. Real records will compress far less.
- Payload grows linearly (about 1.5 KB per profile) and every open page downloads the whole list.

## Static export

- 105 files, 2,629,700 bytes in total.
- Initial script per route: about 650–665 KB raw, 206–211 KB gzip.

## Not measured

Real-browser load timings and Core Web Vitals (no real browser in this environment), concurrent load, network latency.

## Proposed targets (not approved; revisit when real data volume is known)

| Measure | Proposed target |
|---|---|
| Profile list, 1,000 records, server time | under 250 ms |
| Profile list transfer, compressed | under 500 KB, otherwise paginate (TASK-022) |
| Initial script per route, gzip | under 250 KB |
