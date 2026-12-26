# AUDIT — Sub-vendor console v2: screen 34 (Earnings and commission)

Screen: `SvV2Screen34.tsx` — route `commission` — Finance group
Repo: `D:/_edumid_main_all` (branch `feat/main-consolidated`). `D:/EDUMID` read-only. No code edited, no commit.

## Verdict: PARTIAL

Code side (wiring, API contract, honest gaps, tsc): **VERIFIED PASS**.
Live HTTP with a real vendor token: **UNVERIFIED** — server is up but no vendor/school token obtainable locally (all demo logins → 401). Per task rule, live verification marked UNVERIFIED, code correctness still checked.

Overall: **PARTIAL** — everything checkable statically passes; the required live vendor-token 200 and school-token 403 checks could not be executed.

---

## Findings table (file:line → evidence)

| # | Check | file:line | Evidence | Status |
|---|-------|-----------|----------|--------|
| 1 | Route registered | `03_SOURCE_CODE/web/src/components/sub-vendor/v2/sv2Routes.ts:73` | `{ id: 'commission', label: 'Earnings and commission', icon: 'percent', group: 'Finance' }` — visible, Finance group | PASS |
| 2 | Route wired in shell | `SvV2Shell.tsx:38` (import), `:1747` (render) | `if (route === 'commission') return <SvV2Screen34 onNav={onNav} />;` | PASS |
| 3 | Nav reachable from prototype | `sub_vendor_console_v2.html:6452` (btn `data-r="commission"`), `:6573` (label override) | Prototype route `commission` → "Earnings and commission" | PASS |
| 4 | API: commissionRules | `web/src/lib/api.ts:2174` | `GET /commission/rules`, bearer header via `auth()` | PASS |
| 5 | API: commissionReport | `web/src/lib/api.ts:2178` | `GET /commission/report` | PASS |
| 6 | API: salesPersons | `web/src/lib/api.ts:2182` | `GET /commission/sales-persons` | PASS |
| 7 | Backend: GET /commission/rules | `backend/src/modules/commission/commission.controller.ts:48-51` | `@Get('rules') → listRules` (C71) | PASS |
| 8 | Backend: GET /commission/report | `commission.controller.ts:85-88` | `@Get('report') → report` (C71/C84) | PASS |
| 9 | Backend: GET /commission/sales-persons | `commission.controller.ts:61-64` | `@Get('sales-persons') → listSalesPersons` (C72) | PASS |
| 10 | Path + verb exact match | api.ts :2174/:2178/:2182 ↔ controller.ts :48/:85/:61 | All three GET routes match exactly (method + path) | PASS |
| 11 | TS types defined | `api.ts:1997` SvCommissionRule, `:2008` SvSalesPerson, `:2015` SvCommissionReport | Types match screen usage (rules/report/persons state) | PASS |
| 12 | Writes NOT executed | `SvV2Screen34.tsx:282-298` (sayGap), `:383-386`, `:502-509` | Write buttons aria-disabled + explain gap on click; POST /commission/rules, /commission/sales-persons, /commission/orders/* declared but never fired (data-safety rule) | PASS |
| 13 | Honest empty `—` | `SvV2Screen34.tsx:68-70` dash(), `:423-430`, `:476-483`, `:540-547` | Absent value → `—` with server meta.reason in title; no sample values | PASS |
| 14 | Errors not swallowed | `SvV2Screen34.tsx:72-82` errText() | Failed call shows HTTP status + server message | PASS |
| 15 | Live: server up | `curl :3000/api/v1/health` → 200 `{"status":"ok","service":"edumid-m1"}` | Both `:3000` and `:3033` respond | PASS |
| 16 | Live: route enforces auth | `curl GET /commission/rules` (no token) → `401 {"code":"NO_TOKEN"}` | Verified on `:3000` and `:3033` — route exists, auth enforced | PASS |
| 17 | Live: vendor token → 200 | — | **UNVERIFIED**: no vendor token obtainable locally. `mainvendor@demo.edumid`+`mID1008` → 401; `subvendor@demo.edumid`+`vendorCode mID9003` → 401. Local DB seed not confirmed loaded. | UNVERIFIED |
| 18 | Live: school token → 403 | — | **UNVERIFIED**: no school token obtainable (`principal@demo.edumid` → 401). | UNVERIFIED |
| 19 | tsc | web tsconfig | `node node_modules/typescript/bin/tsc --noEmit` → exit 0 | PASS |
| 20 | Prototype key `Vendor-Earnings` | `sub_vendor_console_v2.html` | 0 matches — key does NOT exist in SV_PROTO (task claim confirmed) | documented gap |
| 21 | Prototype screen exists | `sub_vendor_console_v2.html:6452`, `:6572-6573` | Route `commission` present; `A.screens.commission` wrapped with `earnCard()` (EdumID print commission card) | PASS (route level) |
| 22 | Stale parity-map ref | `PROJECT_TRACKER/SUB_VENDOR_V2_PARITY_MAP.md:73` | References `commission/page.tsx:62/:63/:64` — that file does NOT exist (0 matches); actual file is `SvV2Screen34.tsx`. Row 34 marked PARTIAL ("aggregates only — per-order commission table has no vendor read"). | discrepancy flagged |
| 23 | Stale "untracked, new" claim | Task file vs `git log c3716a3` + `git status` clean | `SvV2Screen34.tsx` committed in `c3716a3 feat(web): sub-vendor console v2 screen 34`; working tree clean (only `api.ts` modified). | discrepancy flagged |

---

## Detail

### Route wiring
`sv2Routes.ts:73` registers `commission` in `SV2_ROUTES` (visible, not hidden, Finance group). `sv2Visible()`/`sv2Num()` number it among the 41 screens. `SvV2Shell.tsx:38` imports it; `ScreenBody` renders it at line 1747 when `route === 'commission'`. Prototype `sub_vendor_console_v2.html` exposes it via a button `data-r="commission"` (line 6452) and overrides the label to "Earnings and commission" (line 6573). Route is reachable from nav. ✓

### API contract vs real backend
Frontend `svFinanceApi.commissionRules/commissionReport/salesPersons` (api.ts:2174/2178/2182) call `GET /commission/rules`, `GET /commission/report`, `GET /commission/sales-persons` with a Bearer header (`auth()` at api.ts:241). Backend `commission.controller.ts` exposes exactly these three GET routes at :48-51, :85-88, :61-64, guarded server-side (mixed-actor: vendor → own scope, Super Admin → platform; ScopeGuard bypassed because vendor tokens carry `client: null`). Write routes (POST /commission/rules, /commission/sales-persons, /commission/orders/:orderId/attribution, /commission/orders/:orderId/compute) exist in api.ts and the controller but are NOT executed from this screen — write buttons stay disabled and explain the gap (data-safety rule). No fake data: absent values render `—`; empty states surface `meta.reason`. ✓

### Live HTTP
Servers are up (health 200 on :3000; :3033 responds too). Anonymous `GET /commission/rules` → `401 NO_TOKEN` on both ports — proves route exists and auth is enforced. Real vendor token: **could not be obtained locally** (every demo login attempt returned 401 INVALID_CREDENTIALS; local DB seed not confirmed loaded), so vendor→200 and school→403 are UNVERIFIED. This is a local-auth/seed limitation, not a screen defect.

### Honest gaps
- `dash()` (api.ts screen-local, :68-70) renders `—` for null/undefined/''.
- `errText()` (:72-82) surfaces `HTTP <status>` + server message; nothing swallowed.
- Empty tables show `rulesNote`/`reportNote`/`personsNote` with the server's `meta.reason`.
- Row click → `onRowClick` gap note: no commission detail route exists yet (no GET /commission/orders/:id).

### Prototype parity
`SV_PROTO['Vendor-Earnings']` does NOT exist (0 matches) — confirmed. The prototype reaches the commission screen via route `commission` (button data-r="commission") and its `A.screens.commission` is wrapped (line 6572) to append an `earnCard()` showing EdumID print commission from sample orders. Built screen matches intent (commission rules / report / sales persons + KPI totals) but presents it as three real-read tables rather than the prototype's single mock card+table; no sample values are used.

### Discrepancies flagged (not screen defects)
- Task file calls `SvV2Screen34.tsx` "untracked, new" — it is committed (`c3716a3`), working tree clean.
- `SUB_VENDOR_V2_PARITY_MAP.md:73` references nonexistent `commission/page.tsx`; actual file is `SvV2Screen34.tsx`. Row 34 marked PARTIAL due to missing per-order vendor read (aggregate-only API) — that gap is real and honestly shown in the UI.

---

## Live evidence captured

```
GET http://localhost:3000/api/v1/health
→ 200 {"status":"ok","service":"edumid-m1"}

GET http://localhost:3000/api/v1/commission/rules   (no bearer token)
→ 401 {"code":"NO_TOKEN","message":"Missing bearer token"}

GET http://localhost:3033/api/v1/commission/rules   (no bearer token)
→ 401 {"code":"NO_TOKEN","message":"Missing bearer token"}

POST http://localhost:3000/api/v1/auth/login  {"email":"mainvendor@demo.edumid","password":"mID1008"}
→ 401 {"code":"INVALID_CREDENTIALS","message":"Invalid email or password"}
```

tsc: `node node_modules/typescript/bin/tsc --noEmit` → exit 0.