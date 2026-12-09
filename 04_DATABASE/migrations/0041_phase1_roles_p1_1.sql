-- 0041_phase1_roles_p1_1.sql — Phase 1 (§20.11) P1-1 RBAC role/permission parity.
-- Owner GATE-authorized. ADDITIVE ONLY: grants two permission keys to two
-- existing campus roles. NO existing grant is revoked, NO scope is widened
-- beyond a role's own institution/campus set, NO deletion-safeguard is touched.
--
-- Two parity fixes:
--   (a) super_principal (Principal-equivalent multi-campus overseer, ADR-004)
--       currently holds the SAME key-set as school_admin (Principal) MINUS
--       'attendance.override'. Grant it so its key-set is EXACTLY school_admin's.
--   (b) vice_principal (campus deputy, C88) is Coordinator-equivalent but lacks
--       the ONE school_coordinator key 'coordination.view'. Grant it.
--
-- Both permission keys ALREADY EXIST in `permissions` (0012) and are granted to
-- OTHER roles; this migration only links them. Roles already exist (0012) and
-- are referenced by `key`. Idempotent: guarded by WHERE NOT EXISTS so re-runs
-- are a safe no-op (matches the established CROSS JOIN + conflict-guard convention).

-- (a) super_principal → 'attendance.override'
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p ON p.key = 'attendance.override'
 WHERE r.key = 'super_principal'
   AND NOT EXISTS (
     SELECT 1 FROM role_permissions rp
      WHERE rp.role_id = r.id AND rp.permission_id = p.id
   );

-- (b) vice_principal → 'coordination.view'
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p ON p.key = 'coordination.view'
 WHERE r.key = 'vice_principal'
   AND NOT EXISTS (
     SELECT 1 FROM role_permissions rp
      WHERE rp.role_id = r.id AND rp.permission_id = p.id
   );