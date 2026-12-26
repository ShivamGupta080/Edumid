# AUDIT — Sub-vendor console v2: screen 36 (Reports and commission)

Repo: `D:/_edumid_main_all` (branch `feat/main-consolidated`). `D:/EDUMID` read-only.
Skills used: `edumid-prototype-parity`, `superpowers:verification-before-completion`.
Verdict: **PARTIAL** (code wired + tsc clean + honest gaps; prototype parity unverifiable — ghost prototype; live vendor-token HTTP unverifiable — no valid credentials in local DB).

---

## Screen + route wiring

| Item | File:line | Evidence | Status |
|---|---|---|---|
| Route entry | `sv2Routes.ts:75` | `{ id: 'p-reports', label: 'Reports and commission', icon: 'barChart', group: 'Finance' }` | OK |
| Route alias | `sv2Routes.ts:96` | `reports: 'p-reports'` | OK |
| Import in shell | `SvV2Shell.tsx:40` | `import SvV2Screen36 from './SvV2Screen36'` | OK |
| Render branch | `SvV2Shell.tsx:1761-1769` | Screen-36 docblock + `if (route === 'p-reports') return <SvV2Screen36 onNav={onNav} />;` | OK |
| Built file | `SvV2Screen36.tsx` | 675 lines, all reads via real `api.ts` methods | OK |
| tsc | `web/src/lib/api.ts` + screen | `node node_modules/typescript/bin/tsc --noEmit` → **EXIT:0** | OK |

---

## API contract vs real backend controller (prototype api.js NOT used — per parity skill)

| Screen call | api.ts method:line | Path | Backend controller:line | Backend service:line | Match? |
|---|---|---|---|---|---|
| `subVendorApi.overview(token)` | `api.ts:903-914` | `GET /vendor/overview` | `vendor.controller.ts:176` `@Get('overview')` | `vendor.service.ts:724` | ✅ EXACT |
| `svFinanceApi.reprintReport(token)` | `api.ts:2118-2119` | `GET /reprint/report` | `reprint.controller.ts:116` `@Get('report')` | `reprint.service.ts:1139` | ✅ EXACT |
| `svFinanceApi.profit(token)` | `api.ts:2170-2171` | `GET /finance/profit` | `settlement.controller.ts:104` `@Get('profit')` | `settlement.service.ts:726` | ✅ EXACT |

All three are GETs only — no write route exists for this screen (matches task "known-correct"). `GET /commission/report` (`api.ts:2178`) and `GET /commission/sales-persons` (`api.ts:2182`) exist but are NOT wired here — screen leaves the breakdown table empty with an honest note instead of fabricating rows.

---

## Live HTTP (server :3000 IS up)

| Check | Result | Evidence |
|---|---|---|
| Server reachable | ✅ UP | `curl http://localhost:3000/` → HTTP 404 (NestJS responds) |
| No token → 401 | ✅ CONFIRMED LIVE | `curl GET /api/v1/vendor/overview` (no bearer) → **401** |
| Real vendor token → 200 + body | ❌ UNVERIFIED | Demo `subvendor@demo.edumid` / vendorCode `SV1001` → INVALID_CREDENTIALS; `mainvendor@demo.edumid` / `mID1008` → INVALID_CREDENTIALS. Local DB not seeded with these demo users; no valid vendor token obtainable without a data change (not approved). |
| School token → 403 | ❌ UNVERIFIED | No school-scoped token available; not guessed (data-safety rule). |

Per the task rule: live verification with a real vendor token is **UNVERIFIED**; 401-without-token IS confirmed live.

---

## Honest gaps in the screen (renders `—` + reason, never a sample value) — `SvV2Screen36.tsx`

| Gap | File:line | What the screen does |
|---|---|---|
| Collections tab | :270, :282 | Renders `—`; reason: "no vendor-scoped collections read among the three routes — GET /finance/* is client-scoped, so a sub-vendor token gets 403" |
| Settlement tab | :273, :284 | Renders `—`; reason: "no vendor-scoped settlement read among the three routes — backend ask" |
| Monthly series (Revenue and costs bars) | :520-521 | Bars stay empty; inline note: "No monthly series comes back from GET /vendor/overview · GET /finance/profit · GET /reprint/report" |
| Period | :97, :309 | Static UI pill `November 2026`; title says "period is the UI-selected pill; no endpoint returns a period" |
| Commission breakdown table | :647-651 | Empty row: "Per-sales-person commission is not returned by any of this screen's reads — GET /commission/report ... is not wired here, so no row is fabricated." |
| Export button | :403-418 | Disabled; title "no export route exists for this screen"; click names the gap |
| Row click / drill | :376-383 | `openRow` shows honest note: "No report-detail route exists for this screen" instead of a fake drill |

Error handling: `errText` (:130-140) surfaces real HTTP status + code + message; `metaOf` (:142-145) reads `meta.reason`; each of the three loads uses `Promise.allSettled` so one failure doesn't kill the others (:201-241).

---

## Prototype parity — BROKEN (ghost prototype)

The screen header comment (`SvV2Screen36.tsx:13-19`) claims:
> Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` · doc key `SV_PROTO["Vendor-Reports"]` (SV_PROTO_ROUTE :2538)

Verification:
- `02_DESIGN/Web_Console/sub_vendor_console_v2.html` **does not exist** (only `sub_vendor_console.html` exists, without `_v2`).
- `Vendor-Reports` appears **nowhere** in `D:/_edumid_main_all/02_DESIGN` — only inside screen files `SvV2Screen36.tsx:19`, `SvV2Screen35.tsx:16`, `SvV2Screen34.tsx:23`.
- Therefore the cited prototype key and file are a **ghost**: prototype parity cannot be verified against a real artifact. The screen's layout claims (header, tabs, grid 12, chips, animation `@keyframes q36up` at :177) are self-described, not prototype-confirmed.

---

## Parity matrix discrepancy

`PROJECT_TRACKER/SUB_VENDOR_V2_PARITY_MAP.md:75` marks screen 36 **PARTIAL** ("no single report endpoint; page composes three") but:
- References `reports/page.tsx:70` — **no `reports/` directory exists**; the real file is `SvV2Screen36.tsx`.
- Cites `api.ts:1613` for reprint/report — **stale**; actual `svFinanceApi.reprintReport` is at `api.ts:2118`, and `overview` lives in `subVendorApi` at `api.ts:903`.
- The matrix row's file/line references need correction to `SvV2Screen36.tsx` + current api.ts lines.

---

## Findings table (file:line → evidence)

| # | file:line | Finding | Severity |
|---|---|---|---|
| 1 | `sv2Routes.ts:75` | Route `p-reports` registered, Finance group | OK |
| 2 | `SvV2Shell.tsx:40,1769` | Screen 36 imported + rendered on route | OK |
| 3 | `api.ts:903-914` | `subVendorApi.overview` → GET /vendor/overview | OK |
| 4 | `api.ts:2118-2119` | `svFinanceApi.reprintReport` → GET /reprint/report | OK |
| 5 | `api.ts:2170-2171` | `svFinanceApi.profit` → GET /finance/profit | OK |
| 6 | `vendor.controller.ts:176` + `vendor.service.ts:724` | Backend GET /vendor/overview exists at cited line | OK |
| 7 | `reprint.controller.ts:116` + `reprint.service.ts:1139` | Backend GET /reprint/report exists at cited line | OK |
| 8 | `settlement.controller.ts:104` + `settlement.service.ts:726` | Backend GET /finance/profit exists at cited line | OK |
| 9 | `tsc --noEmit` exit 0 | TypeScript clean | OK |
| 10 | `localhost:3000` GET /vendor/overview no token | Live 401 confirmed | OK |
| 11 | `SvV2Screen36.tsx:19` | Cites prototype `sub_vendor_console_v2.html` key `Vendor-Reports` — **file and key do not exist** | HIGH (parity unverifiable) |
| 12 | `SUB_VENDOR_V2_PARITY_MAP.md:75` | Matrix cites non-existent `reports/page.tsx` + stale `api.ts:1613` | MED (matrix inaccuracy) |
| 13 | Live vendor-token HTTP | **UNVERIFIED** — no valid credentials in local DB; demo logins rejected | HIGH (could not complete live verification) |
| 14 | School token → 403 | **UNVERIFIED** — no school token available | MED |

---

## Verdict: PARTIAL

Why not DONE: prototype parity cannot be confirmed (cited prototype file + `Vendor-Reports` key are ghosts), and live vendor-token HTTP could not be executed (no valid credentials in this local DB; 401-without-token only). The parity matrix row also needs its file/line references corrected.

Why not FAIL: all three real reads are wired to the correct backend controllers at the exact cited lines, tsc passes clean, the screen renders `—` with honest reasons for every absent datum (no fake values, no fake success), and the 401-without-token guard is confirmed live. The screen is well-built and honest; it is blocked only on prototype evidence and a live vendor token.

## Next steps (recommended, no code edit by me)
1. Resolve the prototype: confirm whether `sub_vendor_console_v2.html` / `SV_PROTO["Vendor-Reports"]` should exist, or repoint the screen header comment to the real prototype artifact; then re-audit layout tokens side by side.
2. Seed or obtain a real sub-vendor token for `:3000` (e.g. run the owner-approved `seed-demo-sub-vendor.js` against the local DB) and re-run the three GETs to paste real status + body.
3. Fix `SUB_VENDOR_V2_PARITY_MAP.md:75` to cite `SvV2Screen36.tsx` and current api.ts lines (overview :903, reprintReport :2118, profit :2170).
4. Once 1–3 are evidenced, reclassify to DONE.
