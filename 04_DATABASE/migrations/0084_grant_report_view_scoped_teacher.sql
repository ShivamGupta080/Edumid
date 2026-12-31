-- 0084_grant_report_view_scoped_teacher.sql
-- Grant `report.view_scoped` to the `teacher` role — class-scoped reads only.
--
-- Why: /teacher/reports and /teacher/tickets are guarded by
-- @RequirePermission('report.view_scoped'), but the teacher role was never
-- granted that key, so every teacher Reports/Tickets screen returned
-- 403 "Missing permission: report.view_scoped".
--
-- The grant alone does NOT widen access: TeacherService.reports()/tickets()
-- bound every aggregate to the caller's `user_classes` assignment (C24 ·
-- BR-046), so a teacher with no assigned class gets 200 + [] — never another
-- class's data. Class-scope enforcement stays in the service; this migration
-- only adds the permission key so the guard stops 403ing.
--
-- Idempotent: safe to re-run.

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key = 'teacher'
  AND p.key = 'report.view_scoped'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
