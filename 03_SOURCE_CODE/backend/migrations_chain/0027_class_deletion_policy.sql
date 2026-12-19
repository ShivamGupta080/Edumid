-- 0027_class_deletion_policy.sql — Class & Student Deletion Policy (final).
--
-- WHY: the owner's final deletion policy requires a class to be soft-deletable
-- ONLY when it has ZERO active students, and every deletion/restoration must be
-- attributable (who did it, when) and auditable. The `classes` table had only a
-- `deleted_at` timestamp — no actor, no restore metadata.
--
-- Changes (additive — no existing column or constraint is touched):
--   classes.deleted_by  uuid   — user who soft-deleted the class.
--   classes.restored_at tstz   — when the class was restored.
--   classes.restored_by uuid   — user who restored the class.
--
-- Independent lifecycles (policy §3): class deletion NEVER soft-deletes or
-- modifies students. Student deletion remains its own soft-delete flow.
--
-- No hard deletion is introduced. Historical references keep their original id.

ALTER TABLE classes
  ADD COLUMN IF NOT EXISTS deleted_by  uuid,
  ADD COLUMN IF NOT EXISTS restored_at timestamptz,
  ADD COLUMN IF NOT EXISTS restored_by uuid;
