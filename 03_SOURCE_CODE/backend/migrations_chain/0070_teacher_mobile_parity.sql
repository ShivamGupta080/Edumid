-- 0070_teacher_mobile_parity.sql — Teacher app prototype parity (2026-12-19)
-- Additive + idempotent. Nothing is dropped/altered destructively.
--
-- 1. Teacher role grants. The teacher role was seeded WITHOUT two keys the
--    documented design already assigns it:
--      * `student.view`      — student.service.ts:21 says the teacher reads the
--                              roster via `/teacher/students` (`student.view`);
--                              `/school/students` keeps its own ROLE gate
--                              (D-105(b)), so this grant cannot open the
--                              school-wide roster.
--      * `report.view_scoped` — school-data.controller.ts:67 says "the report
--                              VIEW is `report.view_scoped` for
--                              VP/Coordinator/Staff/Teacher" (staff already has
--                              it from 0052).
--      * `student.create`    — the prototype's teacher `addstudent` screen
--                              (BR-047: add into an ASSIGNED class only).
--                              SchoolDataService.createStudent already calls
--                              assertTeacherClassScope(), so the grant cannot
--                              let a teacher create into an unassigned class.
--    Measured before this migration (local :3100, teacher@demo.edumid):
--      GET /teacher/classes, /teacher/students, /teacher/timetable,
--      /teacher/reports, /teacher/tickets → 403 "Missing permission".
--
-- 2. No new table is needed: the teacher screens are served by tables that
--    already exist — `class_timetable` (0046), `proof_reviews` (0003),
--    `card_events` (0069), `attendance` — plus `students.profile` JSONB for the
--    data-verification completeness score. Teacher class scope is enforced in
--    TeacherService via `user_classes` (C24 · BR-046/047), not by a new table.
--
-- Rollback: DELETE FROM role_permissions WHERE permission_id IN (...) AND
--           role_id = (SELECT id FROM roles WHERE key='teacher');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key = 'teacher'
  AND p.key IN ('student.view', 'report.view_scoped', 'student.create')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Verify
-- SELECT r.key role, p.key perm FROM role_permissions rp
-- JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id
-- WHERE r.key='teacher' ORDER BY p.key;
