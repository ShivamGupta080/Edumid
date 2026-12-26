# AUDIT — Sub-vendor console v2: screen 33 (Settlements) — SvV2Screen33.tsx

**Auditor:** edumid-auditor (no code edit, no commit — read-only audit)
**Skills used:** edumid-prototype-parity, superpowers:verification-before-completion
**Repo:** `D:/_edumid_main_all` (branch `feat/main-consolidated`); `D:/EDUMID` is read-only source.

## Verdict: PARTIAL

Implemented + wired to real backend endpoints (GET ledger/withdrawals — live 401 proves route+guard; POST declared-not-executed by data-safety rule). `tsc --noEmit` exit 0. Honest `—` for absent data; empty lists rendered as real empty, never sample.

**Not DONE** because prototype parity was NOT established side by side: the prototype file cited in the screen's doc comment (`sub_vendor_console_v2.html`, doc key `"Vendor-Settlements"`) does not exist; the real prototype (`sub_vendor_console.html`) differs in route id, labels, columns, and has mock data — so the "compared against the prototype" gate for DONE is unmet.
**Not FAIL** because wiring, contract, honest gaps, and live auth enforcement are all correct.

---

## 1. Route wiring — reachable from nav

| # | Check | Evidence (file:line) | Result |
|---|-------|----------------------|--------|
| 1 | Route `settlements` registered | `sv2Routes.ts:72` — `{ id: 'settlements', label: 'Settlements', icon: 'creditCard', group: 'Finance' }`, visible (no `hidden`) | PASS |
| 2 | Live nav number = 33 | `sv2Routes.ts:173-177` `sv2Num()` counts `sv2Visible()`; `settlements` is the 33rd visible route (Finance group) | PASS |
| 3 | Nav renders it | `SvV2Shell.tsx:162-163` — `groups = sv2Groups()`, `visible = sv2Visible()` both include `settlements`; shell renders nav from these groups | PASS |
| 4 | Shell mounts the screen | `SvV2Shell.tsx:1736` — `if (route === 'settlements') return <SvV2Screen33 onNav={onNav} />;` | PASS |
| 5 | Backend module registered | `backend/src/app.module.ts:41` — `import { SettlementModule } from './modules/finance/settlement.module';` | PASS |
| 6 | Legacy alias | `sv2Routes.ts:101` — `settlement: 'settlements'` (prototype's singular id redirects to v2 id) | PASS |

## 2. API contract vs real backend (not prototype's mock api.js)

Global prefix: `api.ts:12` `API_BASE = '/api/v1'` ↔ `backend/src/main.ts:29` `app.setGlobalPrefix('api/v1')`. Full path = `/api/v1/finance/settlement/...`

| Screen call (api.ts) | Method+path | Backend controller | Match | Notes |
|---|---|---|---|---|
| `svFinanceApi.settlementLedger` | `GET /finance/settlement/ledger` api.ts:2129-2133 | `settlement.controller.ts:45` `@Get('settlement/ledger')` | EXACT | Response `{data:{scope, vendor_id?, ledgers[]}}` ↔ service.ts:204-210 ✓ fields id/vendor_id/period/gross_collections/deductions/net_payable/status/disputed_amount/updated_at ↔ `SvSettlementLedger` api.ts:1925-1935 ✓ |
| `svFinanceApi.settlementWithdrawals` | `GET /finance/settlement/withdrawals` api.ts:2136-2139 | `settlement.controller.ts:58` `@Get('settlement/withdrawals')` | EXACT | Response `{data:{requests[]}}` ↔ service.ts:270-295 ✓ ↔ `SvWithdrawal` api.ts:1937-1950 ✓ |
| `svFinanceApi.requestWithdrawal` | `POST /finance/settlement/withdrawal` api.ts:2142-2147 (201) | `settlement.controller.ts:51-52` `@Post` + `@HttpCode(CREATED)` | EXACT | Declared only; success path NOT executed from screen (data-safety rule), disclosed at screen:301-309, :360 |
| Auth | `request()` sends Bearer token + httpOnly cookie | `api.ts:21-46` | — | Scope enforced server-side: vendor callers pinned to `user.vendor`, no scope decorator (documented C77 precedent) `controller.ts:18-23`, `service.ts:110-122, 204` |
| POST withdrawal business gates | — | `service.ts:223-263` | — | amount>0, threshold configured, amount>=threshold, net_payable>0, amount<=net_payable, main_vendor_id for sub-vendors, status `pending` until Super Admin decides |

Verdict on contract: every method, path, verb, request/response shape and scope rule matches the real controller. No endpoint copied from prototype mock.

## 3. Live HTTP (backend `:3033` UP, NestJS; web `:3000` is the Next.js frontend)

| Call | Status | Body | Evidence |
|---|---|---|---|
| `GET http://127.0.0.1:3033/api/v1/finance/settlement/ledger` (NO token) | **HTTP 401** | `{"code":"NO_TOKEN","message":"Missing bearer token"}` | curl, real server. Proves: route is MOUNTED under `/api/v1`, controller+guard active, anonymous access rejected. |
| `GET .../ledger` without `/api/v1` prefix | HTTP 404 | Next.js frontend 404 page | Confirms `/api/v1` prefix is the only real path — matches api.ts:12 |
| `GET .../ledger` with REAL vendor token | UNVERIFIED | — | No vendor token available; credentials not guessed (data-safety). Task rule: "No token → 401" — satisfied above. |
| `GET .../ledger` with SCHOOL token → expect 403 | UNVERIFIED | — | No school token available. |

Server ports: `:3000` = Next.js console (UP), `:3033` = NestJS backend (UP, JSON 404 on root). Postgres status not checked locally — not needed since :3033 answered.

## 4. Honest gaps (absent data → `—` + reason, never sample values)

| Gap | Where | Handling | Honest? |
|---|---|---|---|
| Balance column | screen:250, 474 | `—`, title `SvSettlementLedger has no running-balance field (backend ask)` | YES |
| Minimum payout | screen:237-242, 422-433 | `—` when no withdrawal requests; derived from per-request `min_payout_threshold`; no vendor-level payout-threshold READ endpoint | YES (note: backend HAS the setting `service.ts:149` but exposes no GET for it) |
| Empty ledger / empty withdrawals | screen:478-484, 534-540 | "real empty list, not a sample" messages | YES |
| POST withdrawal / close period | screen:354-364, 584-594 | Buttons honest-disabled (`aria-disabled`, opacity, reason in `title`); success path not executed | YES |
| Row click → no detail route | screen:293-299 | Honest inline note; nothing opens | YES |
| Prototype four deduction columns (fees/commission/refunds/adjustments) | screen:234-236 | Backend returns one `deductions` total; itemised rows not reproduced; noted inline | YES |

## 5. Findings that PREVENT DONE (prototype parity + accuracy)

| # | file:line | Finding | Severity |
|---|-----------|---------|----------|
| F1 | `SvV2Screen33.tsx:16` | Doc comment cites prototype `02_DESIGN/Web_Console/sub_vendor_console_v2.html` — **file does not exist**. Real prototype: `02_DESIGN/Web_Console/sub_vendor_console.html`. Side-by-side comparison vs the cited prototype is impossible. | High |
| F2 | `SvV2Screen33.tsx:18` | Doc key `"Vendor-Settlements"` claimed — **0 hits** anywhere in repo. Prototype's actual route id: `settlement`, label "Settlement" (`sub_vendor_console.html:2361`, `:5011`). | High |
| F3 | `SvV2Screen33.tsx:311-316, :590` | Claim "No close-period route exists in this backend" is **FALSE**. `POST /finance/periods/:period/close` exists at `settlement.controller.ts:84` (`service.ts:468 closePeriod`). The write is correctly not executed from the screen (data-safety/C85), but the stated reason is wrong. | Medium |
| F4 | `SvV2Screen33.tsx:552-598` | "Period closing" section + "Close November" button **not in prototype** at all (`sub_vendor_console.html` has no such section/button). Prototype-wins rule: invented UI section, albeit honest-disabled. | Medium |
| F5 | `SvV2Screen33.tsx` vs `sub_vendor_console.html:3087-3097` | Prototype withdrawal flow is a MODAL with **Amount + Destination note** fields ("Bank / settlement reference for the Main Vendor"). v2 inline form has no Destination note field. | Low |
| F6 | `SvV2Screen33.tsx:509-512` vs prototype `:3054-3060` | Prototype withdrawal table has **Via** column (`Request | Amount | Via | Requested | Decided | Status | Note`). v2 table: Ref | Amount | Status | Requested | Decided | Note — **Via missing**. | Low |
| F7 | `SvV2Screen33.tsx:218-236` vs prototype `:3066-3072` | Prototype ledger card itemises Platform fees / Commission / Refunds / Adjustments separately. v2 shows one aggregate `deductions` total + wallet tiles (Collected/Deductions/Available now/Minimum payout) — disclosed as honest gap, but not prototype-exact. | Low |
| F8 | `SvV2Screen33.tsx:449-453` vs prototype `:3049-3051` | Prototype ledger table: Period | Gross | Deductions | Net payable | Status | Updated. v2: Date | Entry | Amount | Balance(—). Re-layed out, not element-absent. | Low |

Element check against REAL prototype (`sub_vendor_console.html`):
- Header 'Settlement & withdrawal' + C77 sub → v2 'Settlements' + reworded sub: cosmetic difference, acceptable.
- 'Requested through my Main Vendor … decided by Super Admin' banner → present (`screen:140-144`): MATCH.
- 'Request withdrawal' button → present but honest-disabled (prototype executes it via mock): FUNCTIONALITY REMOVED by design, disclosed.
- Eligibility card (threshold / eligible funds / above threshold / period status) → present (`screen:243-266`): MATCH (threshold renders `—` honestly).
- Withdrawal requests table + Settlement ledger history table → present: MATCH (columns differ, see F5-F7).
- `SvLocked('Approve a payout', … 'Super Admin only')` → present (`screen:563-567`): MATCH.
- Prototype data is MOCK (`SV_SETTLE`/`SV_WITHDRAWALS`, `:3027` "Mock data only"); v2 uses real API: v2 is better, no sample values anywhere.

## 6. tsc

`cd D:/_edumid_main_all/03_SOURCE_CODE/web && node node_modules/typescript/bin/tsc --noEmit` → **exit 0** (clean). Local binary used per parity skill (npm wrapper `npx tsc` is broken in this tree).

## 7. Informational — duplicate implementation

`app/sub-vendor/settlement/page.tsx` (Next.js app router) is a SECOND implementation of Settlement & withdrawal, also calling `svFinanceApi.settlementLedger/settlementWithdrawals/requestWithdrawal`. The audited, shell-routed screen is `SvV2Screen33.tsx` (route `settlements`, #33). Two implementations of one screen may confuse which is canonical — flagged only, not part of verdict.

## 8. Live verification summary

| Item | Status | Evidence |
|---|---|---|
| Route `settlements` in nav | VERIFIED | sv2Routes.ts:72 + SvV2Shell.tsx:162-163, :1736 |
| GET ledger endpoint mounted + auth guards | VERIFIED | curl → HTTP 401 `{"code":"NO_TOKEN",…}` on :3033/api/v1/finance/settlement/ledger |
| GET withdrawals endpoint mounted | CODE-ONLY | contract matches controller.ts:58; not hit live (same guard as ledger) |
| POST withdrawal executed | NOT EXECUTED (by design) | data-safety rule; task says do not execute success path |
| Real vendor token call | UNVERIFIED | no token available |
| School token → 403 | UNVERIFIED | no school token available |
| tsc | PASS | exit 0 |

## Bottom line

Screen 33 is **wired correctly to real C77 backend endpoints**, compiles clean, uses honest `—`/empty states with no sample data, and marks unwritten writes (POST withdrawal, close period) as honest-disabled. **PARTIAL** — blocked from DONE by prototype-parity provenance issues (cited prototype file + doc key don't exist; real prototype differs; one false backend-route claim; prototype-invented "Close November" section). No fake data, no fake success. No code edited, nothing committed.
