-- 0055_students_user_id_link.sql
-- Owner-approved (13 Dec 2026, Option A): student login must resolve the EXACT
-- child by (school_code + admission_no), because one phone can be shared by
-- several children (e.g. 5 siblings on a parent's mobile — confirmed live in
-- demo data: SI-1001..SI-5002 all carry +919****3210). admission_no is already
-- unique per client (uq_students_admission_client), so adding this roster→account
-- link lets the login SELECT the specific child instead of the arbitrary
-- `WHERE phone = $1 LIMIT 1` pick in flows.service lookupByIdentifier.
--
-- Additive + idempotent + re-runnable. Column is NULLABLE: rows without a
-- linked login account still work (login falls back to the identifier lookup
-- until the link is provisioned), so this never blocks an existing login.

ALTER TABLE students ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);

-- Best-effort backfill: link a student-role user to its roster row ONLY when the
-- match is unambiguous in the same client (same phone on profile.phone). The
-- 5-siblings-one-phone case is deliberately NOT auto-linked (count <> 1) — those
-- must be linked explicitly (via the admission key at provisioning).
UPDATE students s
SET user_id = u.id
FROM users u
JOIN user_roles ur ON ur.user_id = u.id
JOIN roles r ON r.id = ur.role_id
WHERE r.key = 'student'
  AND u.deleted_at IS NULL
  AND s.deleted_at IS NULL
  AND s.user_id IS NULL
  AND s.client_id = u.client_id
  AND s.profile->>'phone' = u.phone
  AND (SELECT count(*) FROM students s2
       WHERE s2.client_id = s.client_id
         AND s2.profile->>'phone' = u.phone
         AND s2.deleted_at IS NULL) = 1;

-- Established convention users.id == students.id: the roster row id IS the login
-- account id, so link those directly (unambiguous by construction).
UPDATE students s
SET user_id = s.id
WHERE s.deleted_at IS NULL
  AND s.user_id IS NULL
  AND EXISTS (SELECT 1 FROM users u
              JOIN user_roles ur ON ur.user_id = u.id
              JOIN roles r ON r.id = ur.role_id
              WHERE r.key = 'student' AND u.id = s.id AND u.deleted_at IS NULL);

-- One login account per roster student (partial index: only linked rows).
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_user_id
  ON students(user_id) WHERE user_id IS NOT NULL AND deleted_at IS NULL;
