# AUDIT FINDINGS — Screen 29 (Wallet & Payments, SvV2Screen29.tsx)

**Repo:** `D:/_edumid_main_all` (branch `feat/main-consolidated`)
**Screen file:** `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Screen29.tsx` (466 lines, untracked/new)
**Route:** `wallet` — `SvV2Shell.tsx`
**Verdict:** PARTIAL (see §Verdict)

Servers: `:3000` Express backend UP (404 on `/`), `:3033` Next.js web UP (200 on `/`).
tsc: `node node_modules/typescript/bin/tsc --noEmit` → **exit 0** (clean compile).

---

## 1. Route wiring — REACHABLE FROM NAV ✓

| Item | Evidence | file:line |
|---|---|---|
| Route registered | `{ id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Finance' }` | `sv2Routes.ts:68` |
| Shell dispatches route | `if (route === 'wallet') return <SvV2Screen29 onNav={onNav} />;` | `SvV2Shell.tsx:1727` |
| Rendered in left-menu nav | `SV_renderNav` maps `g.items` → `<button data-nav={it.id}>`; `wallet` is a Finance-group item | `SvV2Shell.tsx:657-684` |
| Back navigation | `onClick={() => onNav('dashboard')}` with chevron-left icon | `SvV2Screen29.tsx:268-278` |
| Live nav number | `sv2Num('wallet')` = 29 | `SvV2Screen29.tsx:14` |

**Finding:** Route `wallet` is fully wired: registered → nav menu → shell dispatch → screen component. No gap.

---

## 2. API contract vs real backend — EXACT MATCH ✓

### Frontend API definition
| Item | Evidence | file:line |
|---|---|---|
| Method defined | `svFinanceApi.wallet: (token, clientId) => request<...>('/finance/wallet/${clientId}', { headers: auth(token) })` | `api.ts:2122-2126` |
| API base prefix | `const API_BASE = '/api/v1'` → real HTTP path `/api/v1/finance/wallet/:clientId` | `api.ts:12` |
| Bearer header | `function auth(token) { return { Authorization: 'Bearer ' + token }; }` | `api.ts:241-243` |
| Response type | `{ data: { client_id: string; balance: number; ledger: SvWalletLedgerRow[] } }` | `api.ts:2123` |
| Ledger row type | `SvWalletLedgerRow { id, client_id, vendor_id, direction, source, amount, transaction_reference, verification_status, running_balance, created_by, created_at }` | `api.ts:1911-1923` |
| Call site | `const res = await svFinanceApi.wallet(token, id);` | `SvV2Screen29.tsx:162` |
| Client resolution | `subVendorApi.listClients(token)` → `GET /clients` (own clients only) | `api.ts:582-585` + `SvV2Screen29.tsx:144` |

### Backend controller
| Item | Evidence | file:line |
|---|---|---|
| Route + verb | `@Get('wallet/:clientId)` | `docs-wallet.controller.ts:146` |
| Handler method | `async walletLedger(@Req() req, @Param('clientId') clientId, @Query() query)` | `docs-wallet.controller.ts:147` |
| Delegate | `return this.docsWallet.walletLedger(req.user as AuthedUser, clientId, query);` | `docs-wallet.controller.ts:148` |
| Scope enforcement | `await this.resolveClient(user, clientId);` before any query | `docs-wallet.service.ts:789` |
| Query | `SELECT * FROM wallet_ledgers WHERE client_id = $1 ... ORDER BY created_at ASC` | `docs-wallet.service.ts:801-803` |
| Balance | `this.balanceOf(clientId)` (COALESCE credit-debit sum) | `docs-wallet.service.ts:805, 780-784` |
| Response shape | `{ data: { client_id, balance, ledger: r.rows.map(projectLedger) } }` | `docs-wallet.service.ts:806-812` |

**Finding:** Frontend path `/api/v1/finance/wallet/:clientId` (GET, Bearer auth) exactly matches backend `@Get('wallet/:clientId)` under `/api/v1`. Response shape `{data:{client_id, balance, ledger[]}}` is verbatim on both sides. Scope enforced server-side via `resolveClient`. Zero gaps in the read contract.

---

## 3. Live HTTP — 401 without token VERIFIED; vendor-token call UNVERIFIED

| Call | Status | Body | Evidence |
|---|---|---|---|
| `GET /api/v1/finance/wallet/test-client-123` (no Authorization header) | **401 Unauthorized** | `{"code":"NO_TOKEN","message":"Missing bearer token"}` | `curl -D - http://localhost:3000/api/v1/finance/wallet/test-client-123` (2026-12-25 07:49 GMT) |
| `GET /finance/wallet/test-client-123` (direct, no /api/v1) | 404 Not Found | `{"message":"Cannot GET /finance/wallet/...","error":"Not Found","statusCode":404}` | route mounted only under `/api/v1` |
| `GET /api/v1/finance/wallet/:clientId` (real vendor token) | **NOT TESTED** | — | No vendor credentials available; refused to guess per security rules |
| `GET /api/v1/finance/wallet/:clientId` (school token → expect 403) | **NOT TESTED** | — | No school token available |

**Finding:** The route exists, is mounted under `/api/v1`, and enforces bearer auth (401 `NO_TOKEN` without a token) — verified live on `:3000`. The authenticated-call status/body with a real vendor token could not be obtained because no vendor credentials were available and guessing credentials is prohibited. School-token → 403 also unverified for the same reason.

---

## 4. Honest gaps — all render `—` + reason, no fake values ✓

| Gap | Render | Reason (in `title`/banner) | file:line |
|---|---|---|---|
| Credit limit | `—` | "no credit-limit column on GET /finance/wallet/:clientId (backend ask)" | `SvV2Screen29.tsx:358-366` |
| Zero clients in scope | `—` + error banner | "GET /clients returned no client in your vendor scope — the wallet needs a :clientId..." | `SvV2Screen29.tsx:317-321`, `147-151` |
| Empty ledger | "This client has no wallet movement yet." | real empty list, not a sample; amounts straight from GET /finance/wallet/:clientId | `SvV2Screen29.tsx:412-428` |
| Balance null | `—` | `balance === null ? (walletLoading ? 'Loading…' : '—') : inr(balance, 0)` | `SvV2Screen29.tsx:354` |
| Ledger row click | honest inline note, nothing opens | "no ledger-detail route exists in sv2Routes yet" | `SvV2Screen29.tsx:241-247` |
| Withdrawal (POST) | honest-disabled button | POST declared in api.ts but success path NOT executed (data-safety rule) | `SvV2Screen29.tsx:437-454`, `252-257` |
| Wallet 200 without data | error banner | "answered 200 without data — this client's wallet renders —." | `SvV2Screen29.tsx:164-168` |

**Finding:** Every absent/missing datum renders `—` with an honest reason in `title`; no sample or fake values anywhere in the screen.

---

## 5. Prototype parity — `Vendor-Wallet` key does NOT exist ✓ documented

| Check | Result | Evidence |
|---|---|---|
| Prototype key `Vendor-Wallet` in `D:/EDUMID/02_DESIGN/Web_Console/*_console.html` | **0 hits** (does not exist) | `grep Vendor-Wallet` → complete, 0 result rows |
| Screen's claimed prototype file | `sub_vendor_console_v2.html` | `SvV2Screen29.tsx:16` |
| Route in prototype cluster | route `{ id: 'wallet', ... }` at sv2Routes.ts:68; screen 28 renders through `SV_PROTO['Vendor-Finance']`; screen 29 is the dedicated wallet view of that finance cluster | `SvV2Screen29.tsx:13-24` |

**Finding:** The extracted prototype key `Vendor-Wallet` does not exist in the web-console prototype — documented per the task. The screen itself is a dedicated wallet view of the finance cluster (screen 28's `Vendor-Finance`), which is an honest design decision noted in the screen header comment. Not a code defect.

---

## 6. TypeScript compile ✓

`cd D:/_edumid_main_all/03_SOURCE_CODE/web && node node_modules/typescript/bin/tsc --noEmit` → **exit 0** (no errors).

---

## Verdict: PARTIAL

| Area | Status |
|---|---|
| Route wiring (nav → shell → screen) | DONE |
| API contract vs backend controller (path/verb/shape/scope) | DONE — exact match |
| Live HTTP without token (401) | VERIFIED live on :3000 |
| Live HTTP with real vendor token | UNVERIFIED — no vendor credentials available, refused to guess |
| School token → 403 | UNVERIFIED — no school token available |
| Honest gaps (`—` + reason, no fakes) | DONE |
| Prototype parity (Vendor-Wallet absent) | DOCUMENTED gap |
| tsc compile | DONE — exit 0 |

**Summary:** Screen 29 is fully implemented and correctly wired: the `wallet` route is registered in `sv2Routes.ts:68`, dispatched in `SvV2Shell.tsx:1727`, and reachable from the left-menu nav. `svFinanceApi.wallet` (`api.ts:2122`) calls `GET /api/v1/finance/wallet/:clientId` with a Bearer token, exactly matching backend `@Get('wallet/:clientId)` (`docs-wallet.controller.ts:146`) with server-side scope enforcement (`docs-wallet.service.ts:789`). tsc passes clean. All absent data renders `—` with an honest reason; no fake values. Live verification confirmed 401 without a token on `:3000`. The authenticated vendor-token call and the school-token → 403 case could not be tested because no vendor/school credentials were available (credentials were not guessed, per security rules). The prototype key `Vendor-Wallet` does not exist in the web-console prototype — documented, not a defect.

**Evidence file:** `D:/_edumid_main_all/AUDIT_S29_FINDINGS.md` (this document). All citations are `file:line` and verified against on-disk sources; live HTTP status observed directly from `localhost:3000`.
