# DEPLOYMENT HISTORY — EdumID (authoritative ledger)

**Created:** 2026-12-16 15:25 IST · **Owner of this file:** the deploy authority (see `AUDIT_2026-12-16/PRODUCTION_DEPLOYMENT_GOVERNANCE.md` §1)
**Rule:** a row is written **before** a deploy runs, never after. If the source SHA is not recorded, the row says so — it is never inferred.

**Environment:** Railway is the only active production path (Dockerfile/Railpack per service). No Hostinger VPS, PM2 or systemd deployment exists.

## Services

| Service | URL | Service ID | Live deployment |
|---|---|---|---|
| edumid (backend) | edumid-production.up.railway.app | `c760207f-126b-476d-a89e-6115b31e7402` | `e9a14295` |
| edumid-flutter-web | edumid-flutter-web-production.up.railway.app | `42ce2263-3c69-47f1-8d00-db7ea9b77a0f` | `80a8566e` |
| edumid-web (console) | edumid-web-production.up.railway.app | `9668e5e0-db16-4a18-9904-bd250eb8f541` | `a50f3338` |

## Backend (`edumid`) — deployment log

| # | Deploy ID | Result | Timestamp (IST) | Source SHA | Initiator | Notes |
|---|---|---|---|---|---|---|
| 1 | `e9a14295-d5c9-4a6b-b732-c288531323a6` | SUCCESS | 2026-12-16 00:57:10 | **NOT RECORDED** (`railway up`) | not recorded | **CURRENT LIVE BUILD.** Proven to include migrations `0060`–`0065` (prod `pgmigrations`); `0065_bulk_import` applied 2026-12-15 13:27 |
| 2 | `eb1bc809` | REMOVED | 2026-12-16 00:51 | NOT RECORDED | — | superseded by #1 |
| 3 | `73c2d6f0` | REMOVED | 2026-12-16 00:45 | NOT RECORDED | — | |
| 4 | `19fcdf8d` | REMOVED | 2026-12-16 00:31 | NOT RECORDED | — | |
| 5 | `eb3db3c0` | REMOVED | 2026-12-16 00:27 | NOT RECORDED | — | |
| 6 | `3ad4c52f` | REMOVED | 2026-12-16 00:17 | NOT RECORDED | — | |
| 7 | `34fee53f` | FAILED | 2026-12-16 00:01 | NOT RECORDED | — | failed build window |
| 8 | `2ffd2958` | FAILED | 2026-12-15 23:17 | NOT RECORDED | — | |
| 9 | `1d43174f` | FAILED | 2026-12-15 23:11 | NOT RECORDED | — | |
| 10 | `d2ec6851` | FAILED | 2026-12-15 22:58 | NOT RECORDED | — | |
| 11 | `c95680e7` | FAILED | 2026-12-15 22:43 | NOT RECORDED | — | earlier REMOVED/FAILED on 12-14/12-15 not itemised |

## Flutter web (`edumid-flutter-web`) — deployment log

| # | Deploy ID | Result | Timestamp (IST) | Source SHA | Notes |
|---|---|---|---|---|---|
| 1 | `80a8566e-d451-40b3-b4ae-b4bac6e2aaec` | SUCCESS | 2026-12-16 10:16:13 | **NOT RECORDED**; build matches `main@68c16fe` source (main.dart.js 4,147,684 bytes) | **CURRENT LIVE BUILD** — confidence HIGH |
| 2 | `63c2c206` | REMOVED | 2026-12-16 01:29 | NOT RECORDED | |
| 3 | `ac2dd680` | FAILED | 2026-12-16 01:14 | NOT RECORDED | |
| 4 | `aee7397b` | FAILED | 2026-12-15 20:31 | NOT RECORDED | |
| 5 | `c7ed3a9f` | FAILED | 2026-12-15 20:25 | NOT RECORDED | |
| 6 | `76ebc519` | REMOVED | 2026-12-15 19:16 | NOT RECORDED | |
| 7 | `a5caf774` | FAILED | 2026-12-15 19:15 | NOT RECORDED | |
| 8 | `9f3597f2` | FAILED | 2026-12-15 19:14 | NOT RECORDED | |
| 9 | `6b00794e` | REMOVED | 2026-12-15 17:27 | NOT RECORDED | |
| 10 | `0c998ed5` | REMOVED | 2026-12-15 17:08 | NOT RECORDED | |
| 11 | `761756c8` | REMOVED | 2026-12-15 16:31 | NOT RECORDED | |

## Live verification probes (independent of deployment metadata)

| When (IST) | Probe | Result |
|---|---|---|
| 2026-12-16 15:2x | `GET /api/v1/health` (backend) | `{"status":"ok","service":"edumid-m1"}` |
| 2026-12-16 15:2x | `GET /` (web console) | 200 |
| 2026-12-16 15:2x | `GET /` (flutter web) | 200 |
| 2026-12-16 12:0x | prod `pgmigrations` (read-only probe, per audit) | reaches `0065_bulk_import` (id 68, applied 12-15 13:27) |

## Known gap (why the SHA column is empty)

`railway up` is a local upload; it does not attach a git SHA to the deployment, so deployment → commit is **unprovable from Railway**. Until the deployer records the SHA here before uploading, the only way to answer "is fix X live?" is to probe the endpoint's behaviour.

## Not deployed — commits that exist only in git (as of 2026-12-16 15:25)

`8da9fdb` D-95 · `43cac39` D-96 · `c56913a` D-97 · `ace253f` D-74 · `da28c0c` D-98 · `1e61c64`/`a011750`/`12c745f`/`4d0ffcd` fabric card designer · `0ba102c` bulk-upload (code; its `0065` migration IS in the prod DB, source unproven).
