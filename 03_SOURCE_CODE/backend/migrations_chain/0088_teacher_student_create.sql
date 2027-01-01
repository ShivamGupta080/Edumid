-- 0088_teacher_student_create.sql
-- Grant `student.create` to the `teacher` role — class-scoped create only.
--
-- Why: the teacher app's Add Student screen (teacher prototype BR-047 · C24,
-- teacher_ops.dart AddStudentScreen) posts to POST /school/students, which is
-- guarded by @RequirePermission('student.create'). The teacher role was never
-- granted that key (0038/0049 grant it to school_admin / super_principal only),
-- so every teacher Add Student returned 403 "Missing permission: student.create".
--
-- The grant alone does NOT widen access: SchoolDataService.createStudent already
-- enforces
--   • assertSchoolAuthority(user)  — SCHOOL_AUTHORITY_ROLES includes 'teacher'
--   • assertTeacherClassScope(user, dto.classId) — a teacher may only create
--     into one of their OWN assigned classes (user_classes)
--   • resolveWriteCampus(user, dto.campusId) — client scope
-- so a teacher with no assigned class cannot create anything.
--
-- Idempotent: safe to re-run.

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key = 'teacher'
  AND p.key = 'student.create'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
