-- 0082_teacher_student_view.sql
-- Grant `student.view` to the `teacher` role — class-scoped reads only.
--
-- Why: /teacher/classes, /teacher/students and /teacher/timetable are guarded
-- by @RequirePermission('student.view'), but the teacher role was never
-- granted that key, so every teacher console data screen returned
-- 403 "Missing permission: student.view".
--
-- The grant alone does NOT widen access: TeacherService bounds every
-- roster/class/timetable query to the caller's `user_classes` assignment
-- (C24 · BR-046), so a teacher with no assigned class gets 200 + [] — never
-- another class's students. Class-scope enforcement stays in the service
-- (JOIN user_classes on every students/classes/timetable query); this
-- migration only adds the permission key so the guard stops 403ing.
--
-- Idempotent: safe to re-run.

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key = 'teacher'
  AND p.key = 'student.view'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
