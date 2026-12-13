-- 0049_school_admin_school_wide_grants.sql
-- Owner decision (2026-12-10): principal (school_admin) app screens — Data tab
-- (staff list), reports, correction-review, and student create/edit — will 403
-- for the same class of seed gap as 0048 (migration 0012 omitted school_admin
-- from the school-wide read keys). Draft 0038_phase_b_rbac_repair intended
-- exactly this set for school_admin. Verified on prod: the permissions table
-- lacks staff.view / report.view_scoped / student.create rows, so the grant
-- INSERT is a no-op until they exist. Additive only, idempotent.
INSERT INTO permissions (key, scope) VALUES
  ('staff.view',            'client'),
  ('report.view_scoped',    'tenant'),
  ('student.create',        'client')
ON CONFLICT (key) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key = 'school_admin' AND p.key IN (
  'staff.view',
  'report.view_scoped',
  'proof.review',
  'student.create',
  'student.edit'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;
