-- 0058_notices_targeting.sql
-- PR21: targeted school notices. A notice now carries a targeting scope so the
-- audience selection (full school / class-wise / student-wise / teacher-wise /
-- staff-wise) is stored WITH the notice, and every role's notice inbox
-- (GET /school/notices, GET /parent/notices) filters by the caller's identity.
--
-- target_scope ∈ {full_school, class, student, teacher, staff}
--   full_school -> every active member of the school sees it (default, broadcast).
--   class       -> target_ids = classes.id (uuid) the notice is shown to.
--   student     -> target_ids = students.id (uuid).
--   teacher     -> target_ids = users.id of role=teacher.
--   staff       -> target_ids = users.id of role=staff.
-- target_ids is TEXT[] (uuid strings) so it is entity-agnostic (classes,
-- students, users all keyed by uuid but one column serves all scopes).
ALTER TABLE notices
  ADD COLUMN IF NOT EXISTS target_scope TEXT NOT NULL DEFAULT 'full_school',
  ADD COLUMN IF NOT EXISTS target_ids TEXT[] NOT NULL DEFAULT '{}';

-- Index for the visibility join on class scope (common read path).
CREATE INDEX IF NOT EXISTS idx_notices_target_class
  ON notices(target_scope, target_ids) WHERE target_scope = 'class';
