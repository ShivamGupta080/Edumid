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
