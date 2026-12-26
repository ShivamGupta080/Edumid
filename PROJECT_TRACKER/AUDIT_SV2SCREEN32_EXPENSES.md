# AUDIT — Sub-vendor console v2: screen 32 (Expenses)

**Screen:** 32 Expenses — `SvV2Screen32.tsx` — route `p-expenses`
**Repo:** `D:/_edumid_main_all` (branch `feat/main-consolidated`). `D:/EDUMID` read-only.
**Skills applied:** edumid-prototype-parity, superpowers:verification-before-completion
**Verdict: PARTIAL** (see below — nothing broken/wrong; prototype parity cannot be established because the claimed prototype file does not exist; live vendor-token 200 / school-token 403 not executable — no credentials available to auditor)

---

## 1. Route wiring — VERIFIED (reachable from nav)

| file:line | evidence |
|---|---|
| `03_SOURCE_CODE/web/src/components/sub-vendor/v2/sv2Routes.ts:71` | `{ id: 'p-expenses', label: 'Expenses', icon: 'receipt', group: 'Finance' }` — in `SV2_ROUTES`, visible (not hidden), Finance group |
| `03_SOURCE_CODE/web/src/components/sub-vendor/v2/sv2Routes.ts:95` | `expenses: 'p-expenses'` — redirect alias resolves `expenses` → `p-expenses` |
| `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Shell.tsx:35` | `import SvV2Screen32 from './SvV2Screen32';` |
| `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Shell.tsx:162` | `visible = sv2Visible()` — includes `p-expenses` → renders in left nav (Finance group) |
| `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Shell.tsx:1762` | `if (route === 'p-expenses') return <SvV2Screen32 onNav={onNav} onSheet={onSheet} />;` — route → screen mapping |

**Verdict: DONE** — route `p-expenses` registered in nav table, alias present, imported, and rendered by the shell. Reachable from nav.

---

## 2. API contract vs real backend — VERIFIED (exact match)

### Client contract (`svFinanceApi`)
| file:line | evidence |
|---|---|
| `03_SOURCE_CODE/web/src/lib/api.ts:12` | `API_BASE = '/api/v1'` — so real paths are `/api/v1/finance/expenses` |
| `03_SOURCE_CODE/web/src/lib/api.ts:2149-2154` | `svFinanceApi.expenses(token)` → `GET /finance/expenses` + `auth(token)` header → `{ data: { scope?, vendor_id?, expenses: SvExpense[] } }` |
| `03_SOURCE_CODE/web/src/lib/api.ts:2156-2167` | `svFinanceApi.createExpense(token, body)` → `POST /finance/expenses`, body `{ category, amount, exp_date, description? }` |
| `03_SOURCE_CODE/web/src/lib/api.ts:1952-1963` | `SvExpense` interface: `id, vendor_id, main_vendor_id, category, amount (string\|number), exp_date, description, document_url, created_by, created_at` — matches DB columns |
| `SvV2Screen32.tsx:5` | `import { svFinanceApi, type SvExpense } from '@/lib/api';` — `api.` hits present → wired (per parity rule: hits = wired, honest empty fallback) |
| `SvV2Screen32.tsx:189` | `await svFinanceApi.expenses(token);` — the GET IS executed (real read) |
| `SvV2Screen32.tsx:294-296,298` | POST `createExpense` declared but NOT executed — Save only states the gap (data-safety rule, same as screen 28's requestWithdrawal) |

### Backend controller + service
| file:line | evidence |
|---|---|
| `03_SOURCE_CODE/backend/src/modules/finance/settlement.controller.ts:30-32` | Route→actor contract: `POST /finance/expenses` Main/Sub Vendor; `GET /finance/expenses` ONLY that vendor + Super Admin (C83); Main Vendor NEVER sees Sub Vendor's expenses |
| `03_SOURCE_CODE/backend/src/modules/finance/settlement.controller.ts:70-75` | `@Post('expenses')` → `createExpense` (`@HttpCode 201`) |
| `03_SOURCE_CODE/backend/src/modules/finance/settlement.controller.ts:77-81` | `@Get('expenses')` → `listExpenses` |
| `03_SOURCE_CODE/backend/src/modules/finance/settlement.service.ts:375-422` | `createExpense`: asserts vendor, validates category ∈ EXPENSE_CATEGORIES + amount > 0, inserts `vendor_expenses` with `main_vendor_id` (never trusted from body) + `audit_events` row in one transaction, returns `{ data: expense }` |
| `03_SOURCE_CODE/backend/src/modules/finance/settlement.service.ts:431-454` | `listExpenses`: Super Admin sees all (+ optional `vendor_id` filter); vendor caller **pinned** to `vendor_id = user.vendor` (equality, no cross-vendor leak); returns `{ data: { scope: 'vendor', vendor_id, expenses: res.rows } }` — **exactly** the `api.ts:2151` response shape |

**Verdict: DONE** — client method, path, verb, headers, request/response shape all match the real NestJS controller (`settlement.controller.ts:71` POST, `:78` GET) and service (`listExpenses :431`, `createExpense :375`). C83 scope enforced server-side.

---

## 3. Live HTTP — PARTIALLY VERIFIED

| check | result | evidence |
|---|---|---|
| Server reachable | YES | Both `:3000` and `:3033` answered (HTTP, not connection refused) |
| `GET /api/v1/finance/expenses` **no token** | **HTTP 401** | `{"code":"NO_TOKEN","message":"Missing bearer token"}` — on BOTH ports |
| → proves route exists (not 404) | YES | 401 = route matched, auth guard fired |
| `GET` with **real vendor token** → 200 + body | UNVERIFIED | No vendor credentials available to auditor; will not guess credentials |
| `GET` with **school token** → 403 | UNVERIFIED | No school token available to auditor |

**Verdict: UNVERIFIED (live token paths)** — route existence + auth guard proven via 401 on both ports. Vendor-token 200 and school-token 403 cannot be executed without credentials (data-safety / no-guessing rule). Per task note this is not a FAIL.

---

## 4. Honest gaps — VERIFIED (`—` + reason, no fake values)

| file:line | gap | how rendered |
|---|---|---|
| `SvV2Screen32.tsx:44-46` | `dash()` — absent/null/empty → `—` | used for description, dates |
| `SvV2Screen32.tsx:381,386` | KPI cards | `anyRow ? inr(total) : '—'` — `—` when no rows, never sample ₹ |
| `SvV2Screen32.tsx:448-457` | Empty table state | "GET /finance/expenses returned no expense for your vendor scope (C83) — a real empty list, not a sample." |
| `SvV2Screen32.tsx:237-246` | Receipt attach | `document_url` absent → "Missing" chip, title says no upload endpoint exists, never a fake file/link |
| `SvV2Screen32.tsx:277-304` | Save / create expense | POST not executed; `doAdd` confirms only names the gap; body shown is "the exact body ... would send" |
| `SvV2Screen32.tsx:306-310` | Attach receipt button | `doAttach` states gap; button styled `OFF` (opacity 0.55, not-allowed) |
| `SvV2Screen32.tsx:436` | Description | `dash(r.description)` |
| `SvV2Screen32.tsx:56-62` | `inr()` money format | returns `—` for non-finite |
| `SvV2Screen32.tsx:410-415` | Table heads | Date | Category | Description | Amount | Receipt (matches claimed prototype) |

**Verdict: DONE** — every absent datum renders `—` with a reason in `title`; zero fake/sample values; write path explicitly not executed (data-safety).

---

## 5. Prototype parity — CANNOT BE ESTABLISHED (prototype file absent)

The screen file's own header comment (`SvV2Screen32.tsx:8-13`) declares the UI truth as:
- `02_DESIGN/Web_Console/sub_vendor_console_v2.html` — embedded document `Vendor-Expenses`
- extracted to `proto_Vendor-Expenses.html`

**None of these exist:**
- Content search `sub_vendor_console_v2 \| proto_Vendor-Expenses \| Vendor-Expenses` across ALL of `02_DESIGN` → **0 hits**
- Filename search `*expenses*` across `02_DESIGN` → **0 files**
- Web_Console directory listing (55 entries) contains only `sub_vendor_console.html` (v1) — no `_v2` variant

What DOES exist: v1 `sub_vendor_console.html:3198` `SV_screenExpenses()` — "Expenses & profit" with entries/profit tabs + Record expense button. That is **v1**, not the v2 prototype the screen claims to port from. Per the parity skill, the prototype is the contract and a side-by-side comparison is required for DONE; with no v2 prototype file, parity cannot be verified against the claimed UI truth. The screen's header comment documents the claimed prototype UI (header, KPI strip, table, aside form, note) but that is self-documentation, not an independent prototype to diff against.

**Verdict: NOT VERIFIABLE** — prototype file absent → side-by-side parity comparison impossible.

---

## 6. TypeScript compile — VERIFIED

| check | result |
|---|---|
| `tsc --noEmit` (web) | **exit 0** |
| command | `cd D:/_edumid_main_all/03_SOURCE_CODE/web && node node_modules/typescript/bin/tsc --noEmit` |

**Verdict: DONE** — compiles clean (ran the local binary directly, per parity-skill rule that `npx <bin>` is broken in this tree).

---

## 7. Tracker / status discrepancies (stale records, not code bugs)

| item | finding |
|---|---|
| `SUB_VENDOR_V2_PARITY_MAP.md:71` | Tracks screen 32 as `expenses/page.tsx:72` + `createExpense (api.ts:1652)`. `expenses/page.tsx` does **not exist** (0 files). `api.ts:1652` is a `chargeResponsibility` union member (`| 'subvendor' |`), **not** createExpense. Real file: `SvV2Screen32.tsx`; real createExpense: `api.ts:2157`. Tracker row is stale. |
| `SCREEN_NUMBER_INDEX.json:28` | Indexes `"expenses"` for screen 32 — consistent. |
| Task file claims `SvV2Screen32.tsx` is "untracked, new" | Inaccurate — `git log` shows commit `b6b6741 feat(web): sub-vendor console v2 screen 32 Expenses`; working tree clean (no uncommitted changes). It is committed, not untracked. |

---

## Verdict: PARTIAL

| Dimension | Status |
|---|---|
| Route wiring (`p-expenses` reachable from nav) | DONE |
| API contract vs real backend (`svFinanceApi` ↔ `settlement.controller.ts:71/:78`) | DONE |
| Live HTTP (route+auth proven via 401; vendor-token 200 / school-token 403) | UNVERIFIED (no credentials) |
| Honest gaps (`—` + reason, no fake values, write not executed) | DONE |
| Prototype parity vs claimed v2 prototype | NOT VERIFIABLE (prototype file `sub_vendor_console_v2.html` / `proto_Vendor-Expenses.html` absent from `02_DESIGN`) |
| `tsc --noEmit` exit 0 | DONE |

**Overall: PARTIAL.** The screen is fully wired to real endpoints, enforces C83 server-side, renders honest empties (`—` + reason), never executes the write path (data-safety), and compiles clean. It is **not DONE** because (a) prototype parity cannot be established — the v2 prototype document the screen cites does not exist anywhere in `02_DESIGN` (a hard requirement of the parity skill), and (b) live vendor-token 200 / school-token 403 could not be executed (no credentials available to the auditor; will not guess). It is **not FAIL** because nothing is broken, mismatched, or fake.

**Recommended next steps (for the owner):**
1. Provide/produce the v2 prototype `sub_vendor_console_v2.html` (embedded `Vendor-Expenses` doc) so parity can be side-by-side compared; until then mark screen 32 parity as `UI ONLY` / prototype-absent in the matrix.
2. Refresh `SUB_VENDOR_V2_PARITY_MAP.md:71` — it points to non-existent `expenses/page.tsx:72` and `api.ts:1652` (which is unrelated); re-point to `SvV2Screen32.tsx` + `svFinanceApi` (api.ts:2150/2157) ↔ `settlement.controller.ts:71/:78`.
3. Execute live vendor-token 200 and school-token 403 checks with real credentials to close out the live-HTTP dimension.

**No code edited, no commit made.** Evidence: file:line citations above; tsc exit 0; curl HTTP 401 on :3000/:3033.
