-- 0074_student_parent_user.sql
-- Parent ↔ ward link stored ON the student record (school-managed), additive.
--
-- Until now the ONLY parent→child link in the schema was the phone contract
--     students.custom_fields->>'parent_phone' = users.phone
-- which cannot represent the very common case where the parent's mobile is
-- ALREADY held by the child's own login account: `users.phone` is UNIQUE and
-- the D-021 provisioning puts the registered parent mobile on the student's
-- users row (it doubles as the student's alternate password). A separate
-- parent account therefore has no phone to match on, so every /parent/* read
-- resolved zero wards, and a parent could not open their child's ID card
-- (GET /student/id-card?student_id= → 404 STUDENT_NOT_FOUND).
--
-- `students.parent_user_id` is the school-managed link the parent prototype
-- already describes ("the actual ward–parent linkage is managed by the school
-- on the student record"). It is ADDITIVE: the phone contract keeps working,
-- and every resolver accepts EITHER predicate (parent_user_id OR phone match),
-- so no existing tenant or flow changes behaviour.
--
-- Idempotent: ADD COLUMN IF NOT EXISTS + a backfill guarded on NULL.

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS parent_user_id UUID REFERENCES users(id);

CREATE INDEX IF NOT EXISTS idx_students_parent_user
  ON students(parent_user_id) WHERE parent_user_id IS NOT NULL;

-- Backfill from the existing phone contract, only where a parent-role account
-- already holds that (unique) phone. Nothing is invented: a row is linked only
-- when the school's own data already named that phone on the student record.
UPDATE students s
   SET parent_user_id = u.id,
       updated_at = now()
  FROM users u
 WHERE s.parent_user_id IS NULL
   AND s.deleted_at IS NULL
   AND u.deleted_at IS NULL
   AND NULLIF(u.phone, '') IS NOT NULL
   AND s.custom_fields->>'parent_phone' = u.phone
   AND EXISTS (
     SELECT 1
       FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = u.id AND r.key = 'parent'
   );
