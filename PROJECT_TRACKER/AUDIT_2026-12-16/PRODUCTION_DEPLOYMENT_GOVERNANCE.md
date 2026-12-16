# PRODUCTION DEPLOYMENT GOVERNANCE — EdumID (PROPOSAL)
**Date:** 2026-12-16 · Owner approval required before enforcement.

## 1. Authority
- One designated deployment authority (owner or a named agent). No other agent may `railway up` / restart / migrate without it.
- A deployment request must reference the exact source commit + task ID (see `PROJECT_TRACKER/DEPLOYMENT_REQUEST_2026-12-12.md` pattern).

## 2. Deployment lock
- A single lock (file/env) blocks concurrent deploys to the same service. Acquire before, release after.

## 3. Commit verification
- `railway up` from a worktree at a **known SHA**; write that SHA into the deployment metadata/log immediately. This closes the current gap (Railway records no SHA for local uploads).

## 4. Pre-deployment backup
- DB: `pg_dump` to a timestamped backup before any migration-bearing deploy.
- Frontend: keep the previous `build/web` (and previous deploy ID) for rollback.

## 5. Post-deployment smoke tests
- Backend: `/api/v1/health` 200 + representative scoped reads (e.g. `/school/students`, `/school/overview`) + `pgmigrations` matches the chain.
- Flutter-web: HTTP 200 + `main.dart.js` expected size/bytes.

## 6. Rollback
- Redeploy the prior known-good SHA (from deployment history). For DB, restore the pre-deploy snapshot. Never roll forward past an un-recovered migration.

## 7. Anti-downgrade rule
- A deployment whose source is **older** than the current live commit (by SHA ancestry or migration state) is **blocked unless the owner explicitly approves** a rollback.

## 8. History
- `PROJECT_TRACKER/DEPLOYMENT_HISTORY.md`: timestamp · service · deploy ID · SHA · initiator · build status · smoke result · previous SHA. This file currently does not exist as a single authoritative ledger (evidence is in Railway CLI) — create it.

---

# REFRESH — 2026-12-16 15:25 IST

## §8 is now satisfied
`PROJECT_TRACKER/DEPLOYMENT_HISTORY.md` was created this pass with every deployment ID recoverable from Railway, the SHA column filled with the truth (`NOT RECORDED — railway up`), and the live verification probes appended. From here on, each deploy appends a row **before** it runs.

## The anti-downgrade rule needed a second half
§7 blocks *older code replacing newer code*. Today's real failure was the mirror image and §7 did not catch it: **newer approved code was never shipped at all.** Five P1 authorization fixes (`8da9fdb`, `43cac39`, `c56913a`, `ace253f`, `da28c0c`) sat undeployed for hours while prod stayed on a build from 00:57. Add:

> **§7b Ship-lag rule.** Any commit classified as a security fix must have a deployment row within the same working day, or an explicit owner-approved deferral recorded in `OWNER_DECISIONS_REQUIRED.md`. "Committed and merged" is not a terminal state for a security fix.

## Deploy-source rule (new)
> **§9 Deploy from `main` only.** A deploy whose source tree is a feature branch must first merge `main` into that branch and re-verify the migration directory — today's checkout was missing three migrations that `main` has (`0058_notices_targeting`, `0058_rbac_master_audit_grants`, `0059_vendor_staff_bundle`). Deploying that tree would have shipped an incomplete migration set while the DB stayed ahead of it.

## Smoke-test additions
- `pgmigrations` row count must be **>=** the count recorded in the previous deploy row, never fewer (catches a downgrade at deploy time).
- Probe one endpoint per gate shipped since the last deploy (e.g. a student token must get 403 on `/school/delegations`) — a health 200 does not prove the fix is live.
