-- 0087_teacher_profile_backfill.sql
-- Backfill REAL employment profile fields (memberId = Employee ID, designation)
-- for the demo teacher so GET /school/overview and GET /teacher/home render
-- designation + employeeId from users.profile (added by 0053) instead of
-- honest null. Stored keys match createRoleUser()/roleUsers() (memberId,
-- designation) — never a hardcoded API value.
--
-- Scope: ONLY the demo tenant's teacher user (client 33ab380a-...). Any other
-- DB (fresh clone / production) is a no-op — the EXISTS(clients) guard plus
-- the WHERE NOT NULL keys make this idempotent and safe to re-run.
-- Recorded in pgmigrations like every other chain migration.
UPDATE users u
SET profile = COALESCE(u.profile, '{}'::jsonb)
              || jsonb_build_object(
                    'memberId', 'EMP-GVPS-0421',
                    'designation', 'Senior Teacher')
WHERE u.id = '3f765d12-5f96-4295-b80f-09e97699e338'
  AND (u.profile IS NULL
       OR u.profile->>'memberId' IS NULL
       OR u.profile->>'designation' IS NULL)
  AND EXISTS (
    SELECT 1 FROM clients c
    WHERE c.id = u.client_id
      AND c.id = '33ab380a-ee95-4d08-9049-e66ea1a5cb20');
