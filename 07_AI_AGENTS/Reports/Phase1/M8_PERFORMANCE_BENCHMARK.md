# M8 Performance Benchmark (C21 / PRS §8.1)

Run: 2026-12-12T15:41:31.623Z (tag BENCH-1797090090258)

## Environment (documented per C21)

| Node | Postgres | Host |
|---|---|---|
| v26.12.1 | 16.16 | MEENAKSHI |

## Measured end-to-end latency (ms) — HTTP surface via createApp(), rate-limit calibrated

| Endpoint | p50 | p95 | p99 | min | max | avg |
|---|---|---|---|---|---|---|
| POST /public/checkout (DB write chain, n=10) | 22.07 | 237.14 | 237.14 | 17.26 | 237.14 | 44.75 |
| GET /public/track/:ref (public_orders query, n=10) | 10.42 | 23.49 | 23.49 | 5.87 | 23.49 | 10.27 |
| GET /public/product/P-1001 (byId, n=30) | 3.89 | 7.22 | 7.36 | 2.97 | 7.36 | 4.51 |
| GET /public/catalog (in-memory, n=60) | 4.11 | 9.01 | 10.34 | 2.96 | 10.34 | 4.99 |

## C21 / §8.1 acceptance targets

- **C21 PDF generation < 8s / 10,000 records:** UNIMPLEMENTED — no PDF library or render module in the backend
- **C21 ~50,000 ID cards/day production throughput:** NOT MEASURABLE — production proof/PDF pipeline does not exist
- **C21 PageSpeed > 90:** FRONTEND — no served web build on this branch to measure
- **§25 large-project 50k+ records browsed without crashing:** FRONTEND — no served web build; browser test not present
- **checkout rate-limit cap:** 10/min per IP => 14,400/day absolute max on the public checkout path

## Findings

- **RATE_LIMIT_SHARED_BUCKET:** src/modules/public/rate-limit.guard.ts line 44: the bucket key is the IP ONLY (key = ip), route not included. Every public route shares ONE sliding-window bucket, but each route checks its own @RateLimit max against that shared count. Consequence: a burst on GET /catalog (max 120) fills the shared bucket and blocks POST /checkout (max 10) for the rest of the window — the money action is starved by catalogue traffic. The per-route @RateLimit caps are not independently enforced.

> The C21 PDF-generation and 50k/day production targets cannot be benchmarked because the
> production proof/PDF pipeline is not implemented in the backend (no PDF library, no render
> module). Only the public commerce surface (catalogue, product, track, checkout) is measured.
