-- 0040_super_principal_proof_delegate.sql — Phase 1 (§20.11) P1-1 RBAC parity.
-- Owner-authorized (Directive §20.6 D6, owner 9 Dec 2026): "Super principal ko
-- utne hi permission hai jitne principal ko hai bus wo multi campus work kar
-- sakta hai." = the Super Principal holds EXACTLY the Principal's (school_admin)
-- permission key-set, plus multi-campus reach.
--
-- ADDITIVE ONLY, idempotent. No existing grant is revoked, no scope widened
-- beyond the SP's own institution/campus assignment (ABAC user_campuses), no
-- deletion-safeguard or proof-lock touched.
--
-- Set-diff (live :5433, 9 Dec 2026) of super_principal vs school_admin:
--   - super_principal correctly holds 'campus.report.view' (school_admin does
--     not) — that is the intended multi-campus ADDITION, kept.
--   - the ONLY missing key was 'proof.delegate' (proof-approval delegation,
--     C36) which school_admin holds. Grant it so SP can delegate proof approval
--     on any campus it is assigned to, exactly as a Principal can.
-- 'proof.delegate' already exists in `permissions` (0012, scope client) and is
-- granted to school_admin; this migration only links it to super_principal.
-- Guarded by WHERE NOT EXISTS so re-runs are a safe no-op (matches the
-- established CROSS JOIN / conflict-guard convention of 0012 / 0033 / 0036).

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p ON p.key = 'proof.delegate'
 WHERE r.key = 'super_principal'
   AND NOT EXISTS (
     SELECT 1 FROM role_permissions rp
      WHERE rp.role_id = r.id AND rp.permission_id = p.id
   );
