-- 0058_rbac_master_audit_grants.sql
-- MASTER RBAC AUDIT (Phase A/B) — permission grant alignment (owner permission
-- spec 2026-12-14 + master matrix 05_USER_ROLES_PERMISSIONS.md, audit 2026-12-14).
--
-- CLEAR findings only (owner spec AND master matrix agree). Conflicts
-- (teacher/VP/coordinator student.create/edit/soft_delete — matrix grants
-- assigned-scope student mgmt, owner TASK-1 spec says NO user management) are
-- DOCUMENTED in PROJECT_TRACKER/RBAC/ROLE_PERMISSION_GAP_AUDIT.md as
-- UNRESOLVED — NOT repaired here (owner decision required).
--
-- 1. GRANT student.photo.upload to Principal (school_admin) + Super Principal:
--    matrix D "Upload / update student photos: Yes"; the permission was missing
--    so POST /school/students/:id/photo (gated @RequirePermission('student.photo.upload'))
--    returned 403 for the Principal.
-- 2. GRANT complaint.close/reopen to school_coordinator (VP=Coordinator per
--    owner spec "complaint updates"); the coordinator role lacked them (only
--    vice_principal held them) -> coordinator could not update complaints.
-- 3. REVOKE from vice_principal the design-instance / proof-lock / receipt
--    powers the owner spec §TASK-1 forbids ("NO proof sign-off, NO checkout"):
--    design.instance.create, design.instance.map, design.instance.proof.generate,
--    design.proof.lock, receipt.confirm. (school_admin KEEPS design.proof.lock +
--    design.instance.* — Principal locking proof is matrix-D authorized.)
-- 4. REVOKE complaint.reopen from teacher (teacher handles no complaints;
--    TASK-1 role-gate already 403s it; this clears the vestigial grant).
--
-- Idempotent. Additive grants + targeted revokes. NO production data touched.

-- 1. Principal + Super Principal: student photo upload.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key IN ('school_admin', 'super_principal')
  AND p.key = 'student.photo.upload'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 2. Coordinator (VP=Coordinator): complaint updates.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'school_coordinator'
  AND p.key IN ('complaint.close', 'complaint.reopen')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 3. Revoke VP proof-sign-off / checkout powers.
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE key = 'vice_principal')
  AND permission_id IN (
    SELECT id FROM permissions
    WHERE key IN ('design.instance.create', 'design.instance.map',
                  'design.instance.proof.generate', 'design.proof.lock',
                  'receipt.confirm')
  );

-- 4. Revoke teacher complaint.reopen.
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE key = 'teacher')
  AND permission_id = (SELECT id FROM permissions WHERE key = 'complaint.reopen');
