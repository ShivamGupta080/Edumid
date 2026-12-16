# M8 Performance Benchmark (C21 / PRS §8.1)

Run: 2026-12-16T08:08:11.822Z (tag BENCH-1797408489225)

## Environment (documented per C21)

| Node | Postgres | Host |
|---|---|---|
| v26.12.1 | 16.16 | MEENAKSHI |

## Measured end-to-end latency (ms) — HTTP surface via createApp(), rate-limit calibrated

| Endpoint | p50 | p95 | p99 | min | max | avg |
|---|---|---|---|---|---|---|
| POST /public/checkout (DB write chain, n=10) | 25.01 | 237.32 | 237.32 | 21.92 | 237.32 | 46.47 |
| GET /public/track/:ref (public_orders query, n=10) | 31.62 | 62.79 | 62.79 | 10.86 | 62.79 | 31.28 |
| GET /public/product/P-1001 (byId, n=30) | 22.88 | 49.26 | 50.30 | 8.59 | 50.30 | 25.28 |
| GET /public/catalog (in-memory, n=60) | 6.70 | 20.98 | 55.82 | 4.06 | 55.82 | 8.02 |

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
