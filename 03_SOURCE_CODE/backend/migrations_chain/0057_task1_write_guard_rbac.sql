-- 0057_task1_write_guard_rbac.sql
-- TASK-1 BACKEND WRITE-GUARD RBAC (owner permission spec, 2026-12-14).
-- Owner: "Vice Principal = Coordinator: view, edit students, notices, complaint
-- updates, send for printing, approve teacher-fault corrections. NO user or
-- class management, attendance override, proof sign-off, reprint approval,
-- export or checkout."
--
-- This REPAIRS a drift against matrix §4.7 (School Coordinator): the committed
-- grant suite had given `vice_principal` four powers the matrix/owner forbid.
-- The matrix is the authority and the owner's TASK-1 spec is explicit, so the
-- revoke is owner-authorized (not a silent weakening). Also:
--  * Adds `report.export` so EXPORT (GET /school/reports/export) is a
--    Principal / Super Principal / Owner power ONLY, distinct from the report
--    VIEW (`report.view_scoped`) that VP/Coordinator/Staff/Teacher keep.
--  * Grants `student.card.send_print` to `school_coordinator` (VP=Coordinator
--    may send for printing; the grant was missing).
--
-- Idempotent. NO production data touched. Additive grants + targeted revokes.

-- 1. New permission key for report EXPORT (distinct from report.view_scoped).
INSERT INTO permissions (key, scope) VALUES ('report.export', 'tenant')
ON CONFLICT (key) DO NOTHING;

-- 2. Grant report.export to the management set (Principal / Super Principal /
--    Owner [+ platform admin]). These roles already read the same data via
--    report.view_scoped; this only enables the export serialization.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key IN ('school_admin', 'super_principal', 'super_admin', 'admin')
  AND p.key = 'report.export'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 3. REVOKE from `vice_principal` the four powers the owner/matrix §4.7 forbid.
--    (VP keeps student.view/edit, notice, complaint, send-for-printing, and
--    report VIEW via report.view_scoped.)
DELETE FROM role_permissions
WHERE role_id = (SELECT id FROM roles WHERE key = 'vice_principal')
  AND permission_id IN (
    SELECT id FROM permissions
    WHERE key IN ('attendance.override', 'proof.approve', 'reprint.school_approve', 'report.export')
  );

-- 4. Grant `student.card.send_print` to `school_coordinator` (VP=Coordinator
--    send for printing — the grant was missing; matches owner spec + §4.7).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'school_coordinator' AND p.key = 'student.card.send_print'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 5. Defensive: `report.export` must NEVER leak to a non-management school role
--    (teacher/staff/coordinator/student/parent). Idempotent no-op if already clean.
DELETE FROM role_permissions
WHERE permission_id = (SELECT id FROM permissions WHERE key = 'report.export')
  AND role_id IN (
    SELECT id FROM roles
    WHERE key IN ('teacher', 'staff', 'school_coordinator', 'student', 'parent', 'driver',
                  'vice_principal', 'field_executive', 'main_vendor', 'vendor_admin', 'sub_vendor',
                  'production_manager', 'machine_operator', 'pre_press', 'designer', 'accountant')
  );
