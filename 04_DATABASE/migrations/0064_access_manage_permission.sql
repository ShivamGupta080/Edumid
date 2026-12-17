-- 0064_access_manage_permission.sql
--
-- RECONSTRUCTION — the original 0064 file is lost. This is NOT the original text;
-- it is rebuilt from the live schema and proved against a full replay.
--
-- WHY THIS FILE EXISTS
--   Prod `pgmigrations` has row id=67 `0064_access_manage_permission` (run_on
--   2026-12-15 07:12:52), but its .sql existed nowhere: not in this folder, not in
--   `backend/migrations_chain/`, not in any git branch or commit, not on disk.
--   Without it the tracked folder could not reproduce prod.
--
-- HOW IT WAS REBUILT (evidence, 2026-12-17)
--   1. Restored the prod dump into a local UTF8 DB (`edumid_restore_test`).
--   2. Replayed this whole folder onto a fresh empty DB (`edumid_replay`).
--   3. Diffed normalized catalogs (tables, columns, constraints, triggers, indexes,
--      functions, sequences, types) — ZERO differences, so 0064 changed NO schema.
--   4. Diffed the data by business key (never by uuid, which differs per DB). The only
--      unexplained delta was exactly:
--         permissions:  access.manage | scope client      (present in prod only)
--         role_permissions: admin, school_admin, super_principal -> access.manage
--      Everything else matched except 0066's own grants.
--
-- WHAT IT DOES NOT DO
--   Prod also carries 3 role rows `auditor_ok`, `auditor_no`, `auditor_list`
--   (is_system=false, created 2026-11-27 03:53:18–19, ~18 days BEFORE 0064 ran, no
--   grants). They are manual test rows, not migration output, so they are deliberately
--   NOT created here — recreating them on every fresh DB would pollute the seed.
--   Cleaning them out of prod is a separate owner decision.
--
-- Idempotent. Data only (no DDL). Safe to re-run.

-- 1. The permission key the client (school) side gates access management on.
INSERT INTO permissions (key, scope)
VALUES ('access.manage', 'client')
ON CONFLICT (key) DO NOTHING;

-- 2. Who holds it: platform admin + the two school-side admin roles.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key IN ('admin', 'school_admin', 'super_principal')
  AND p.key = 'access.manage'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Revert (run by hand if this ever has to be undone):
--   DELETE FROM role_permissions rp USING roles r, permissions p
--    WHERE rp.role_id=r.id AND rp.permission_id=p.id AND p.key='access.manage'
--      AND r.key IN ('admin','school_admin','super_principal');
--   DELETE FROM permissions WHERE key='access.manage';
