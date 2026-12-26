# AUDIT — Sub-vendor console v2: screen 35 (Financial Documents / `fin-docs`)

**Repo:** `D:/_edumid_main_all` (branch `feat/main-consolidated`). `D:/EDUMID` read-only — no code edited, nothing committed.
**Screen file:** `03_SOURCE_CODE/web/src/components/sub-vendor/v2/SvV2Screen35.tsx` (untracked, new), 465 lines.
**Route:** `fin-docs` — `SvV2Shell.tsx`, Finance group, live number 35 via `sv2Num('fin-docs')`.
**Skills used:** `edumid-prototype-parity`, `superpowers:verification-before-completion`.
**Verdict: PARTIAL** — code is complete and correct; only the live vendor-token / school-token HTTP flows are UNVERIFIED (local `:3000` auth returns `INVALID_CREDENTIALS` for every demo login — seed not loaded — an environment/seed limitation, NOT a screen defect). Anonymous `401` IS verified (route mounted + auth enforced).

---

## Findings table (`file:line` → evidence)

| # | Check | file:line | Evidence | Result |
|---|-------|-----------|----------|--------|
| 1 | Route registered in nav table | `sv2Routes.ts:74` | `{ id: 'fin-docs', label: 'Financial Documents', icon: 'fileText', group: 'Finance' }` — no `hidden` flag → visible in Finance group | PASS |
| 2 | Live number = 35 | `sv2Routes.ts:168-177` | `sv2Visible()` filters hidden routes; `sv2Num()` numbers visible routes 01..41 in array order → `fin-docs` is #35 | PASS |
| 3 | Nav reachable from shell | `SvV2Shell.tsx:39` import; `:1758` `if (route === 'fin-docs') return <SvV2Screen35 onNav={onNav} />;`; nav click → `navTo(it.id)` at `:691` | Sidebar items come from `sv2Groups()` → `sv2Visible()` which includes `fin-docs` | PASS |
| 4 | API list method + path | `api.ts:2186-2187` | `svFinanceApi.docs` → `GET /finance/docs` (`API_BASE = '/api/v1'` at `api.ts:12`) | PASS |
| 5 | Backend list route exact match | `docs-wallet.controller.ts:60,81` | `@Controller('finance')` + `@Get('docs')` → `listDocuments` → `docsWallet.listDocuments` → `GET /api/v1/finance/docs`. Verb + path identical to `api.ts`. | PASS |
| 6 | API detail method + path | `api.ts:2190-2193` | `svFinanceApi.doc(token, id)` → `GET /finance/docs/${id}`, response `{ data: SvFinancialDoc; events }` | PASS |
| 7 | Backend detail route exact match | `docs-wallet.controller.ts:86-90` | `@Get('docs/:id')` → `getDocument` → detail + C81 event history. Exact match. | PASS |
| 8 | Role/scope enforcement (code) | `docs-wallet.controller.ts:80-84` | Doc comment: "client own; vendor own + view-only subs; SA all" → school token is NOT in scope ⇒ expected `403`; vendor token ⇒ expected `200`. Server-side re-check (AGENTS.md rule). | CODE OK · live UNVERIFIED |
| 9 | Live HTTP — anonymous | `curl` vs `http://127.0.0.1:3000/api/v1/finance/docs` | Health `{"status":"ok","service":"edumid-m1"}` → server UP. Anonymous `GET /finance/docs` → `401` (route mounted, auth enforced). | VERIFIED |
| 10 | Live HTTP — vendor token → 200 | — | Could not obtain: `POST /auth/login` `subvendor@demo.edumid` → `401 INVALID_CREDENTIALS`; `principal@demo.edumid` → same. Local DB seed not confirmed loaded (same limitation as `AUDIT_SV2SCREEN26`, `AUDIT_SV2SCREEN34`). | UNVERIFIED (env) |
| 11 | Live HTTP — school token → 403 | — | No obtainable school token locally (principal login also 401). | UNVERIFIED (env) |
| 12 | Honest gaps — `—` never sample | `SvV2Screen35.tsx:78-80` `dash()`, `:95-101` `inr()`, `:103-108` `fmtDate()` | Every absent value renders `—` with `title` carrying the reason; empty list shows honest empty-state at `:429-437` ("real empty list, not a sample"); `meta.reason` read via defensive cast `:168-174`; `events` read defensively `:252-253`, absent history note `:304`. | PASS |
| 13 | No write from screen (known-correct) | `SvV2Screen35.tsx:44-46` header note + code | Only `svFinanceApi.docs` (`:165`) and `svFinanceApi.doc` (`:252`) are called. POST /finance/docs + POST /finance/docs/tax-invoice exist in backend (`controller.ts:67,74`) but are never invoked here. | PASS |
| 14 | Prototype key `Vendor-FinancialDocuments` | `D:/EDUMID/02_DESIGN/Web_Console/sub_vendor_console_v2.html` | 0 hits — key does NOT exist in `SV_PROTO` (documented as required by the task) | DOCUMENTED |
| 15 | Prototype parity — screen exists inline | Prototype `:5495` `'fin-docs': SV_screenFinDocs`; `:3596` `SV_screenFinDocs()`; `:3597` header "Financial documents · Six-document set (C81)"; `:3545` `SV_FIN_DOCS` mock rows; `:3578-3581` six-kind counts; `:3560` `SV_findocTone`; `:3685-3711` drill detail | Built file mirrors it: six-kind cards `SvV2Screen35.tsx:360-376`; table columns identical (Document/Type/Issued/Customer-GSTIN/Taxable/GST/Total/Status/References) `:390-398`; tone mapping identical (`accepted/issued/paid`=success etc.) `:69-75`; row click → shell drawer `window.SV_openDrill` (`SvV2Shell.tsx:389`, drawer block `:1208-1306`) opened after `GET /finance/docs/:id` (`:252-308`). Difference: prototype shows mock `SV_FIN_DOCS`, built reads the real backend and renders honest `—` for missing values — the intended pattern, not a defect. | PASS (key absent — documented) |
| 16 | TypeScript compile | `node node_modules/typescript/bin/tsc --noEmit` in `03_SOURCE_CODE/web` | `TSC_EXIT:0` | PASS |

---

## Live HTTP evidence (fresh, this session)

```
GET http://127.0.0.1:3000/api/v1/health   → 200  {"status":"ok","service":"edumid-m1"}
GET http://127.0.0.1:3000/api/v1/finance/docs (no token) → 401
POST /auth/login subvendor@demo.edumid / EdumidDemo@123 → 401 INVALID_CREDENTIALS
POST /auth/login principal@demo.edumid / EdumidDemo@123 → 401 INVALID_CREDENTIALS
```

`:3000` is up (contrary to the task's "may be down" note), but no vendor or school token can be obtained locally, so items 10-11 are UNVERIFIED — environment/seed limitation, not a screen defect. Prior audits (`AUDIT_SV2SCREEN26_STAFF_JOBS.md`, `AUDIT_SV2SCREEN34_COMMISSION.md`) record the same local-auth failure.

---

## Verdict

**PARTIAL**

- Screen code: complete, wired, prototype-parallel, honest-gap compliant, `tsc` exit 0 → DONE-class.
- Overall: PARTIAL solely because live `vendor → 200` and `school → 403` cannot be executed on local `:3000` (no obtainable token; seed not loaded). Anonymous `401` confirms the route exists and auth is enforced.

**No code was edited and nothing was committed.** Report only.
