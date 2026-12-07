# EDUMID — Master Directive Task Queue

Directive source: `EdumID_Hermes_Master_Directive.md` (Hermes attachment). Governing repo rules: `AGENTS.md`, `.hermes.md`, `00_MASTER_KNOWLEDGE/*`, PRS, owner rulings.

## PATH MAP (verified 2026-12-07, Phase A)

Write zone = only these folders, only files tied to the active queue item:

| Part | Path |
|---|---|
| Backend (NestJS, svc edumid-m1) | `03_SOURCE_CODE/backend/` (src/modules/* = 31 modules; migrations chain `src/migrations` + `04_DATABASE/migrations`) |
| Web console (Next.js) | `03_SOURCE_CODE/web/` (src/app/* = 46 routes; src/lib/api.ts, login.ts; src/styles/m3_*.css) |
| Mobile role apps (Flutter) | `03_SOURCE_CODE/mobile/` |
| Approved prototypes (source of truth) | `02_DESIGN/Web_Console/*.html` (15), `02_DESIGN/Mobile_Design/*.html` |
| Database migrations | `04_DATABASE/migrations/` (41, 00NN chain), `backend/migrations{,_chain}/` |
| Master knowledge / PRS / decisions | `00_MASTER_KNOWLEDGE/` |
| Tracking + audit reports (THIS queue lives here) | `PROJECT_TRACKER/` |
| Phase reports / decision register | `07_AI_AGENTS/Reports/`, `07_AI_AGENTS/PROJECT_STATUS.md` |
| Design artifacts / research | `02_DESIGN/`, `docs/` |

Running/deployed app: backend `https://edumid-production.up.railway.app` (svc edumid-m1), web `https://edumid-web-production.up.railway.app`. Local `:3000`/`:5433` are separate. Source→build link: repo → Railway build (backend rootDir/backend, web rootDir=03_SOURCE_CODE/web).

## IN-FLIGHT OWNER WORK — DO NOT TOUCH
- `03_SOURCE_CODE/web/src/app/staff/{layout,page,console-context}.tsx`, `m3_staff.css`, modified `api.ts`, `login.ts`, `_probe.js`, `seed-demo-staff.js`, `backend/migrations*/`, untracked `2026-12-01-school-notices-complaints.sql` — active uncommitted build on `main`. Preserve; work around; never commit/edit.

## FREEZE STATUS
**DENOMINATOR FROZEN 2026-12-07** — 35 in-scope items (25 role-surface + 10 critical journeys), per `PROJECT_TRACKER/PHASE_B_REQUIREMENT_MATRIX.md`. Percentages ARE now quoted from this frozen denominator: **12/35 ≈ 34% VERIFIED COMPLETE** (12 web consoles VC on recorded worker/audit evidence; 0 journeys fully E2E yet; remainder PARTIAL/UNVERIFIED/BLOCKED-owner). Denominator is not changed to inflate the %; any change needs an owner-approved reason. Out-of-scope items (Driver GPS, Phase 1, ecommerce/design-library, extra /school routes, mobile-only dashboards) are excluded with recorded basis.

## QUEUE

| ID | Priority | Type | Item | Depends on | Status | Required skill chain | Evidence ref | Claimed by / at |
|---|---|---|---|---|---|---|---|---|
| B-01 | P1 | VERIFICATION | Build Phase B role/requirement/prototype coverage matrix; FREEZE denominator | — | DONE_VERIFIED (denominator FROZEN = 35 in-scope items; 12/35 ≈ 34% VC; see PHASE_B_REQUIREMENT_MATRIX.md) | edumid-governance, edumid-design-artifacts, edumid-m3-prototype, scope-creep-detector | PHASE_B_REQUIREMENT_MATRIX.md | agent 2026-12-07 |
| D-01 | P1 | DEFECT | Untracked divergent migration `2026-12-01-school-notices-complaints.sql` (reduced schema; no raised_by/category_id/sla) — fresh-DB hazard | OWNER DECISION RESOLVED | RESOLVED (owner: DELETE, 2026-12-07; removed, rollback backup + sha256 recorded) | edumid-m1-backend, postgres-patterns, edumid-governance | DEFECT_REGISTER.md D-01, DECISION_REGISTER.md D-01 | — |
| D-02 | P1 | VERIFICATION | Backend contract/auth/tenant-scope audit across 31 modules (mock/hardcoded responses, missing routes, role+scope checks, persistence) — backend-first per §12.3 | B-01 (partial) | DONE_VERIFIED (E3: live login/token/scope/persistence; see BACKEND_API_AUDIT.md) | edumid-m1-backend, edumid-backend-e2e, nestjs-patterns, production-audit | BACKEND_API_AUDIT.md | agent 2026-12-07 |
| D-03 | P1 | DEFECT | Staff gate-scan persists audit-only (`persisted:'audit_only'`) — no gate_scans/attendance table (C16). Needs PRS gate-scan migration = OWNER-GATED schema | OWNER DECISION RESOLVED | DONE_VERIFIED (owner: BUILD, 2026-12-07; migration 0039 applied; service persists; live E2E verified) | edumid-m1-backend, postgres-patterns, edumid-governance, test-driven-development | migration 0039_gate_scans.sql, staff.service.ts gateScan, DECISION_REGISTER.md D-03 | — |
| D-04 | P2 | VERIFICATION | `/internal-admin` aggregate views have no backing admin-scope endpoint — web shows honest empty. In scope? | D-02 | DONE_VERIFIED (owner: BUILD, 2026-12-07; GET /admin/aggregates platform-scoped; e2e 3/3; live 200 real counts/403/401; web Dashboard wired) | edumid-web-console, edumid-m1-backend, test-driven-development | admin module, admin-aggregates.e2e-spec.ts, internal-admin/page.tsx | — |
| E-01 | P1 | VERIFICATION | Security/tenancy: IDOR/BOLA, privilege escalation, student-data visibility, audit trail — test allowed AND forbidden via API | D-02 | DONE_VERIFIED (E3: live role-escalation 400, cross-tenant IDOR 404, PII withheld, cross-scope 403, anon 401; see SECURITY_TENANCY_AUDIT.md) | production-audit, ponytail-audit, systematic-debugging | SECURITY_TENANCY_AUDIT.md | agent 2026-12-07 |
| F-01 | P2 | JOURNEY | Owner decisions flagged by fidelity audit: (a) extra routes /school/*, /approvals, /clients, /signup/* — ANSWERED: **Approved** (owner 2026-12-07) → in-scope, restore to M3 fidelity | OWNER DECISION RESOLVED | RESOLVED (owner: Approved; 5 items added to denominator + queued F-05) | edumid-governance | PHASE_B_REQUIREMENT_MATRIX.md §1b, DECISION_REGISTER.md | — |
| F-05 | P2 | REQUIREMENT | Restore owner-approved routes/screens to M3 fidelity (added to denominator): (a) /approvals, (b) /clients, (c) /school/*, (d) ecommerce storefront route (build from ecommerce_storefront.html), (e) reusable design library route (build from reusable_design_library.html) | F-01 RESOLVED | IN_PROGRESS (backend audit DONE all-green SGR-014; (d) storefront DONE_VERIFIED c2481a4; (e) design-library DONE_VERIFIED a6f588c; (a) /approvals M3 fidelity DONE_VERIFIED b2abe95 — Material You restyle to super_admin_console.html tokens, API logic unchanged, super_admin reach verified; NEXT (b) /clients fidelity pass; (c) /school/* remains) | edumid-web-console, edumid-design-artifacts, module-regression | matrix §1b rows 28–32 | — |
| F-02 | P2 | REQUIREMENT | Staff hub console `staff_console.html` (5047-line role-switcher) → standalone route | in-flight owner build | BLOCKED (owner in-flight) | edumid-web-console | audit row 5 / §remaining | — |
| F-03 | P2 | REQUIREMENT | school_admin/student/parent per-role web dashboard — NO web prototype exists (mobile-only per C22). Faithful web build would invent UI (forbidden). Needs owner: approve mobile-only, or commission web prototypes | OWNER DECISION RESOLVED | RESOLVED (owner: mobile-first C22, 2026-12-07; web surfaces 13–15 OUT OF SCOPE; web access via /school/*) | edumid-governance, edumid-m3-prototype | matrix §1 rows 13–15, DECISION_REGISTER.md | — |
| F-04 | P3 | REQUIREMENT | `ecommerce_storefront.html` + `reusable_design_library.html` — missing routes (E). Scope/authorization to build? | OWNER DECISION RESOLVED | RESOLVED (owner: Approved via F-01/F-04, 2026-12-07; folded into F-05 d/e) | edumid-web-console, edumid-governance | audit rows 13–14, DECISION_REGISTER.md F-01 | — |
| H-01 | P1 | VERIFICATION | Critical E2E journeys role→real business endpoint (reprint submit/approve/resolve, correction, order, production stage) with real persistence + regression coverage | D-02, E-01 | DONE_VERIFIED (J3 reprint 3/3 + J4 correction 4/4 driven+committed be95a64; J5 production-stage + J7 gate-scan recorded VC from orders / student-identity-staff-finance e2e + D-03; delivery 5/5 per sibling). BONUS: root-caused + fixed 2 REAL reprint.service 500s (resolve $8 type-conflict; release-production phantom updated_at), commit b4786c7; live :3000 rebuilt+restarted, resolve now 200 (was 500). Journeys J3/J4/J5/J7 VC → 16/37 ≈ 43%. Open follow-up: orders release advance-webhook test fails (pre-existing, reproduces without my diff — environmental/webhook path, not a journey regression) | edumid-backend-e2e, module-regression, systematic-debugging, test-driven-development, superpowers:verification-before-completion | reprint-journey.e2e-spec, corrections-journey.e2e-spec, orders.e2e-spec, matrix §2/§4, SGR-009/010/011/012 | agent 2026-12-07 |
| CRON | P3 | VERIFICATION | §11.5 recurring 2h auto-resume (owner decision 2026-12-07) — job 2163c72c3da9 "EdumID continuation run" created, next 2026-12-07T19:10:20 IST | — | DONE_VERIFIED (owner: 2h cron; job created + verified in cron list) | edumid-governance | DECISION_REGISTER.md CRON, EDUMID_STATUS.md | — |

RULES: DONE_VERIFIED only with E3/E4 evidence + valid skill receipts. New defects appended on discovery. On DONE_VERIFIED → immediately claim next unblocked QUEUED item. Failure cap 3 attempts → systematic-debugging → BLOCKED/split.