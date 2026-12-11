# EdumID RBAC Audit & Repair — E2E Test Report (Report 6/6)

**Date:** 2026-12-09 | **Status:** BLOCKED (documented, not failed)

## Scope
End-to-end workflow verification with role-specific accounts: verify allowed actions succeed AND unauthorized actions are rejected, against the live backend with real role accounts.

## Files/modules inspected
Backend :3000 (local NestJS), DB local :5433, prod Railway `https://edumid-production.up.railway.app/api/v1`.

## Roles/actions covered
All 18 roles (intended). Not executed — see blocker.

## Changes made
None (this is a verification report; the repair itself is Reports 2-4).

## Tests actually run and results
| Check | Result |
|---|---|
| Backend :3000 probe | **BLOCKED** — HTTP 000, no listener (backend not running this session) |
| Prod Railway health | **PASS** — HTTP 200 (read-only health, no writes) |
| Safe test DB | **BLOCKED** — no safe test DB exists (§17.3 client-only mode; local :5433 holds demo data — treat as possibly real per §17.3.1, never write) |
| Role-account logins | VERIFIED previously (11 demo `@demo.edumid` users; DEMO100/DEMOV1) — but no live workflow run this session. Credentials are NOT recorded here (guardrail 1.9: no credentials in artifacts) — they are seeded by `03_SOURCE_CODE/backend/seed-mc-demo.js` + `03_SOURCE_CODE/backend/scripts/seed-demo-*.js`, which are the single source of truth for the demo logins. |

**E2E workflows: BLOCKED 0 PASS / N NOT RUN.** Not a code failure — a prerequisite blocker (backend start + safe test DB).

## Remaining gaps
- **Phase F live e2e** — needs: (1) backend :3000 started (or live Railway with migration 0038 applied), (2) a safe test DB / test tenant (never the demo DB). Then run role-account positive + negative workflows.

## Exact unresolved PRS/owner decisions
Same as Report 2 items 1-9. Plus: prod deploy note — owner must add migration 0038 to prod `migrations_chain/` before deploying Phase B code to Railway (else prod 403 regression). **No Phase F e2e run this session.**

## Evidence links/paths
Health probe result (200 prod, 000 local) recorded in session; demo logins verified in prior sessions.

## Commit hash
None (no code change; verification-only report). Blocked prerequisite recorded in `PROJECT_TRACKER/DECISION_REGISTER.md` (Phase F note).

---

## LIVE RUN ADDENDUM — 2026-12-12 (run 87): prerequisite blockers RESOLVED, Phase F live E2E EXECUTED

The **BLOCKED 0 PASS / N NOT RUN** verdict in the sections above is the record of the EARLIER session and is PRESERVED (never erase). This addendum records that both prerequisite blockers have since been resolved and the Phase F live role E2E was actually RUN and PASSED.

### Blockers resolved (per owner decision, not assumed)
- **Backend :3000** — STARTED: `node dist/src/main.js` from the committed-HEAD `dist/` (no rebuild; avoids compiling a co-worker's in-flight source). Health `GET /api/v1/health` → `200 {"status":"ok","service":"edumid-m1"}`; listener PID confirmed owner of :3000 before any test.
- **Safe test DB** — the earlier "local :5433 holds demo data, never write per §17.3.1" caution is SUPERSEDED by the owner's recorded answer **§20.10 Q1** + **§21.2(1)**: the live DB has NO real school data, `REAL_DATA_LOADED: NO`, and synthetic-data writes with unique IDs + cleanup are authorized. CONFIRMED before any write: portable PG `data` cluster on :5433, `SELECT count(*) FROM users WHERE email LIKE '%@demo.edumid'` = **16** (all synthetic demo accounts); the demo school + `@demo.edumid` users are synthetic. NO production/Railway DB was written.
- **Prod Railway** — read-only health probe only (`200`), per §21.2(3). No prod writes.

### Live E2E result (fresh, this session)
- **Command:** `./node_modules/.bin/jest --config test/jest-e2e.json --runInBand` (all 42 e2e specs, one uninterrupted isolated loop vs live PG :5433 + local backend :3000).
- **Window:** 04:25:48 → 04:28:41 IST (162.8s). **HEAD SHA: `2b92bf3392a57ec0e25eff57bc4689293f1c0b62`** (branch `main`).
- **Result: Test Suites 42 passed / 42 total · Tests 232 passed / 232 total · 0 FAIL · ZERO in-sweep failures (no shared-DB pollution this pass).**

### §21.2(2) required coverage — all GREEN live
- **Negative cross-tenant** (`negative-cross-tenant.e2e-spec`): NEG-1 foreign-tenant scoped route returns ONLY own data (never another vendor's) · NEG-2 unauthenticated → 401 · NEG-3 restricted/pending token cannot reach a data route · NEG-4 invalid/expired bearer → 401 · NEG-5 client-supplied role rejected (400, backend resolves role) · NEG-6 reused/rotated refresh token → 401 · NEG-7 wrong credentials fail uniformly (no user enumeration).
- **Role + ABAC + settings** (`rbac-abac-settings.e2e-spec`): role-escalation denied, permission-key denials, settings scoping.
- **Tenant isolation** (`tasks-tenant.e2e-spec`): cross-tenant task isolation.
- **Own-record** (`student-identity-staff-finance.e2e-spec`): student A cannot read student B (own-record isolation); `parent-transport` / `student-transport` / `transport-driver-linkage`: own-child / own-trip isolation (parent sees only own child's bus; student own-bus only; driver own-scoped trip).
- **Positive role workflows** (the J1–J10 journey constituents, all GREEN): approvals (vendor→main-vendor→super-admin two-stage) · reprint-journey · corrections-journey · orders (quote→accept→confirm→release→print) · delivery (dispatch→receipt→distribute→close) · finance (invoice→signed webhook→paid, idempotent) · id-card-pdf (single + class-wise, real `%PDF-1.4`) · complaints-journey (C37 lifecycle) · bulk-sign-off · cards.

### Honest scope notes
- This run executed the EXISTING committed e2e suite as the Phase F live evidence tier; it authored NO new test and made NO code/schema/RBAC/02_DESIGN change. It does not by itself flip any frozen-denominator row to §23.9 UI-complete (that gate needs per-screen interaction+API+responsive+screenshot evidence).
- The `232` test count is the suite total at HEAD `2b92bf3`; it supersedes the "0 PASS / N NOT RUN" figure above. Re-derive from a fresh run before quoting in future — do not hardcode.
- Credential guardrail 1.9 honored: no demo password is recorded in this report (see the seed-script reference in the sections above).
