-- 0067_missing_role_grants.sql
--
-- WHY THIS FILE EXISTS
--   The product's role gates admit these roles, but the TRACKED migration chain
--   (04_DATABASE/migrations, 0001..0066) never granted the permission keys those
--   gates require. Consequence on a CLEAN DB (measured on a full 69-file replay):
--     teacher           student.view, staff.view, report.view_scoped  -> MISSING
--     vice_principal    staff.view, report.view_scoped                -> MISSING
--     school_coordinator staff.view, report.view_scoped               -> MISSING
--     vendor_admin      client.create, client.edit                    -> MISSING
--   so a clean DB 403'd at the PERMISSION guard before the service-level role gate
--   was ever reached. Seven e2e specs had compensated by inserting these grants
--   in-test, which is a leak: the clean chain stayed wrong while the test DB ended
--   up right. This migration is the permanent fix (owner decision 2026-12-18:
--   "asli DB me permission add karo (permanent fix, prod bhi theek hoga)"); the
--   in-test grants are removed and the specs now prove the REAL state.
--
--   Each key is the one its route already declares, and each grant only reaches a
--   surface the role is already admitted to by a service-level role gate:
--     GET /school/students|teachers|staff -> student.view / staff.view
--         (SCHOOL_ROSTER_READ_ROLES admits teacher/VP/Coordinator; the shipped
--          web /school/team page whitelists teacher+staff for the directory)
--     GET /school/reports, /school/tracking/exceptions -> report.view_scoped
--         (D-84/D-85 gate admits VP + Coordinator as school-wide read roles and
--          REFUSES teacher/staff with NOT_AUTHORISED — the grant only lets them
--          reach that refusal instead of dying at the permission guard)
--     POST /clients, PATCH /clients/:id -> client.create / client.edit
--         (Sub-Vendor console writes; already vendor-isolated by owner_vendor_id)
--   No new data surface is opened: every read is campus/vendor scoped in its
--   service, exactly as it is for the roles that already hold the key.
--
-- DELIBERATELY NOT GRANTED
--   parent -> student.photo.upload. The self-service route is designed for the
--   parent/student own-profile case (school-data.service.ts uploadOwnStudentPhoto,
--   gated by the school's parents.photo_upload setting), but the service resolves
--   the target with `WHERE id = $1 AND client_id = $2` ONLY — it never checks that
--   the student is the parent's own ward. Granting the key today would let any
--   parent of a school upload a photo asset for ANY student in that school. The
--   ward-scoping fix in school-data.service.ts is owner WIP; the grant follows it,
--   not the other way round. school-p1-3 therefore keeps asserting the honest 403
--   FORBIDDEN (permission guard fires first) and says so in the spec.
--   staff -> report.view_scoped is NOT here: 0052_staff_school_wide_read_keys.sql
--   already grants it (verified on the clean replay).
--
-- Idempotent. Data only (no DDL). Safe to re-run.
--
-- ROLLBACK (exact; reverses ONLY what this file adds):
--   DELETE FROM role_permissions
--    WHERE role_id = (SELECT id FROM roles WHERE key = 'teacher')
--      AND permission_id IN (SELECT id FROM permissions
--                             WHERE key IN ('student.view', 'staff.view', 'report.view_scoped'));
--   DELETE FROM role_permissions
--    WHERE role_id = (SELECT id FROM roles WHERE key = 'vice_principal')
--      AND permission_id IN (SELECT id FROM permissions
--                             WHERE key IN ('staff.view', 'report.view_scoped'));
--   DELETE FROM role_permissions
--    WHERE role_id = (SELECT id FROM roles WHERE key = 'school_coordinator')
--      AND permission_id IN (SELECT id FROM permissions
--                             WHERE key IN ('staff.view', 'report.view_scoped'));
--   DELETE FROM role_permissions
--    WHERE role_id = (SELECT id FROM roles WHERE key = 'vendor_admin')
--      AND permission_id IN (SELECT id FROM permissions
--                             WHERE key IN ('client.create', 'client.edit'));

-- 1. Teacher — class-scoped reads: the class roster needs `student.view`, the
--    /school/team directory needs `staff.view`, the scoped report/tracking doors
--    need `report.view_scoped` (the D-74 console is an owner-approved surface).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'teacher'
  AND p.key IN ('student.view', 'staff.view', 'report.view_scoped')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 2. Vice Principal — school-wide read role: directory + report/tracking doors.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'vice_principal'
  AND p.key IN ('staff.view', 'report.view_scoped')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 3. School Coordinator — same school-wide read role as the VP.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'school_coordinator'
  AND p.key IN ('staff.view', 'report.view_scoped')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- 4. Sub-Vendor admin (web console) — client (school) writes on its own vendor
--    scope; isolation is owner_vendor_id in clients.service.ts, unchanged.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'vendor_admin'
  AND p.key IN ('client.create', 'client.edit')
ON CONFLICT (role_id, permission_id) DO NOTHING;
