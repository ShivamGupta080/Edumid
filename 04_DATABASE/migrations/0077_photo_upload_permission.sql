-- 0077_photo_upload_permission.sql
--
-- BUG FIX (live-audit 2026-12-20): the Phase-1 "Popup photo upload" route
--   POST /school/students/:id/photo  (school-data.controller `uploadStudentPhoto`,
--   @RequirePermission('student.photo.upload'))
-- carried a permission key that was seeded into `permissions` but granted to NO
-- role, so PermissionsGuard answered 403 FORBIDDEN for EVERY caller
-- (student / parent / teacher / principal alike) and the principal app's popup
-- photo upload (mobile/lib/principal/principal_extras.dart ->
-- Api.uploadStudentPhoto) could never work.
--
-- Grant the key to the roles that legitimately upload a student photo:
--   * the school-side authority roles that own the roster write, and
--   * the D8-gated SELF-SERVICE channel (student / parent), whose own-record
--     scope (students.user_id / students.parent_user_id) is enforced in
--     SchoolDataService.uploadOwnStudentPhoto — the grant alone cannot write
--     another family's child.
-- Idempotent: ON CONFLICT DO NOTHING on the (role_id, permission_id) PK.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p ON p.key = 'student.photo.upload'
 WHERE r.key IN ('school_admin', 'super_principal', 'vice_principal',
                 'school_coordinator', 'student', 'parent')
ON CONFLICT DO NOTHING;
