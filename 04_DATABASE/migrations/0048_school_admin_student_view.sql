-- 0048_school_admin_student_view.sql
-- Owner decision (2026-12-10): principal app "Class students" roster 403s on
-- GET /school/students because role school_admin (Principal) lacks student.view.
-- Migration 0012 granted student.view to super_principal / vice_principal /
-- school_coordinator but omitted school_admin; master matrix (05_USER_ROLES_PERMISSIONS.md §6)
-- and C28 authorize Principal roster view. Additive only — no existing grant removed,
-- no guard weakened. Idempotent: re-run safe.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key = 'school_admin' AND p.key = 'student.view'
ON CONFLICT (role_id, permission_id) DO NOTHING;
