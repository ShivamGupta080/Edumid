-- 0059_vp_proof_approve_regrant.sql
-- OWNER DECISION (2026-12-14, run after run-160): Vice Principal has NO proof
-- sign-off by default. VP signs off proofs ONLY while the Principal's delegation
-- is active; an expired, revoked or lapsed delegation = 403 NOT_DELEGATED; every
-- delegated approval is audited. This does NOT cover reprint approval, receipt
-- confirmation or anything else.
--
-- WHY THIS REGRANT: 0057 (owner TASK-1 write-guard) removed `proof.approve` from
-- `vice_principal` because the matrix/owner forbid a bare VP proof sign-off. But
-- that removal ALSO disabled the R-2 delegation mechanism: PermissionsGuard now
-- hard-403s FORBIDDEN BEFORE the AbacGuard's delegation check can allow a
-- DELEGATED VP. The owner decision requires a delegated VP to sign off (only
-- while the delegation is active), so `proof.approve` is restored on the role so
-- the AbacGuard (which enforces the active-delegation requirement and returns
-- NOT_DELEGATED) is actually reached. The guard remains the decision-maker:
--   - no delegation / expired / revoked / lapsed  -> 403 NOT_DELEGATED
--     (abac.service.hasDelegation: is_active AND un-revoked AND un-expired AND
--      delegator still natively holds the authority — cond #2/#6/#7)
--   - active delegation -> allowed (201), audited (proof_reviews + audit_events)
-- A bare VP is still denied (NOT_DELEGATED) — this regrant grants NO unguarded
-- power; it only restores the role permission so the delegation guard runs.
--
-- SCOPED: `school_coordinator` is NOT granted — Coordinator has no proof sign-off
-- at all (C89; the committed spec asserts 0 grants, unchanged). No other
-- permission is touched: reprint approval stays removed (C1 item 6), receipt
-- confirmation stays Principal/Super Principal/Owner only (item 2), report.export
-- stays management-only (0057).
--
-- Idempotent. Additive grant only. NO production data touched.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'vice_principal' AND p.key = 'proof.approve'
ON CONFLICT (role_id, permission_id) DO NOTHING;
