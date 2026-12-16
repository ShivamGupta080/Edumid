# DEPLOYMENT HISTORY AUDIT — EdumID
**Date:** 2026-12-16 · Railway is the authoritative deploy path (Dockerfile per service). No Hostinger VPS/PM2/systemd active deploy found.

## Services (all ● Online)
| Service | URL | Service ID | Current deployment ID | Deployed (IST) |
|---|---|---|---|---|
| edumid (backend) | edumid-production.up.railway.app | c760207f-126b-476d-a89e-6115b31e7402 | `e9a14295-d5c9-4a6b-b732-c288531323a6` | 2026-12-16 00:57:10 |
| edumid-flutter-web | edumid-flutter-web-production.up.railway.app | 42ce2263-3c69-47f1-8d00-db7ea9b77a0f | `80a8566e-d451-40b3-b4ae-b4bac6e2aaec` | 2026-12-16 10:16:13 |
| edumid-web (console) | edumid-web-production.up.railway.app | 9668e5e0-db16-4a18-9904-bd250eb8f541 | `a50f3338-f6c2-4f0f-98b7-53e2744c03cd` | (current) |

## Recent deployment history (backend, `railway deployment list`)
`e9a14295` SUCCESS 00:57 · `eb1bc809` REMOVED 00:51 · `73c2d6f0` REMOVED 00:45 · `19fcdf8d` REMOVED 00:31 · `eb3db3c0` REMOVED 00:27 · `3ad4c52f` REMOVED 00:17 · `34fee53f` FAILED 00:01 · `2ffd2958` FAILED 12-15 23:17 · `1d43174f` FAILED 12-15 23:11 · `d2ec6851` FAILED 12-15 22:58 · `c95680e7` FAILED 12-15 22:43 · … earlier REMOVED/FAILED (12-14/12-15).

## Flutter-web recent history
`80a8566e` SUCCESS 10:16 · `63c2c206` REMOVED 01:29 · `ac2dd680` FAILED 01:14 · `aee7397b` FAILED 12-15 20:31 · `c7ed3a9f` FAILED 12-15 20:25 · `76ebc519` REMOVED 12-15 19:16 · `a5caf774` FAILED 19:15 · `9f3597f2` FAILED 19:14 · `6b00794e` REMOVED 17:27 · `0c998ed5` REMOVED 17:08 · `761756c8` REMOVED 16:31 …

## Key observations
1. **High deploy churn with many FAILED + REMOVED** (esp. 2026-12-15 18:00–23:00 and 12-16 00:00–01:30). Each FAILED deploy is a window where prod may have run the previous (possibly older) build — investigate if any feature briefly disappeared.
2. **No confirmed "newer replaced by older" downgrade** among the current SUCCESS deployments: for both backend and flutter-web, the newest SUCCESS is later than the most recent REMOVED.
3. **`railway up` = local upload → no git SHA is recorded per deployment.** The exact commit behind `e9a14295`/`80a8566e` cannot be proven from Railway metadata alone (provenance limitation). Recommend (see GOVERNANCE) recording SHA in deployment metadata going forward.
4. **Prod DB is AHEAD of origin/main's committed migrations** (0065 vs 0059) — the deployed backend includes migrations not in `origin/main`. Any fresh `railway up` from `origin/main` would downgrade the DB. See LOST_IMPLEMENTATION_REGISTER #2/#3.

## Deployment→commit confidence
- flutter-web `80a8566e` = the SP-fix build (main.dart.js **4,147,684 bytes**; matches `main@68c16fe` source incl. vcard screens + SP scope pin). **HIGH**.
- backend `e9a14295` = includes 0060–0065 (prod DB proves it). **HIGH for migrations, MEDIUM for exact SHA** (not recorded).

---

# REFRESH — 2026-12-16 15:25 IST

## Nothing has been deployed since the 10:44 capture
| Probe | Result | When |
|---|---|---|
| `GET edumid-production.up.railway.app/api/v1/health` | `{"status":"ok","service":"edumid-m1"}` | 15:2x IST (this pass) |
| `GET edumid-web-production.up.railway.app/` | 200 | 15:2x IST |
| `GET edumid-flutter-web-production.up.railway.app/` | 200 | 15:2x IST |

The three SUCCESS deployment IDs in the table above (`e9a14295` 00:57, `80a8566e` 10:16, `a50f3338`) are therefore **still current** — no `railway up` was run during the last five hours of commits.

## What that means concretely
Every commit made after those deploys is **live nowhere**:

| Commit | Content | On prod? |
|---|---|---|
| `8da9fdb` D-95 | vendor photos/templates gate | ❌ |
| `43cac39` D-96 | vendor card/template gate | ❌ |
| `c56913a` D-97 | delegation ledger + revoke gate | ❌ |
| `ace253f` D-74 | teacher console permission gates | ❌ |
| `da28c0c` D-98 | orders print pipeline gate | ❌ |
| `1e61c64`,`a011750`,`12c745f`,`4d0ffcd` | fabric card designer | ❌ |
| `0ba102c` | bulk-upload wizard | ⚠️ **code yes / migration no** — prod DB has `0065_bulk_import`, but the source of that build is unproven and `main` does not contain `0ba102c` |

So production is running a build that predates five P1 authorization fixes. That is the *downgrade-in-place* the mandate asks about: not a newer deploy replaced by an older one, but a **five-hour window in which newer work is simply not shipped**.

## Ledger
`PROJECT_TRACKER/DEPLOYMENT_HISTORY.md` now exists (created this pass) as the single authoritative deployment ledger required by §8 of the governance doc. It records deploy IDs + times from Railway and marks SHA as `NOT RECORDED (railway up)` wherever that is the truth.
