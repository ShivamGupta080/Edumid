-- 0028_notices_read_at.sql — Notice read/unread state (principal "Mark all read").
--
-- WHY: the principal prototype exposes a "Mark all as read" action on the
-- notices screen, but the `notices` table carried no read state, so the
-- prototype action had no backing. This adds a nullable `read_at` so a notice
-- is "read" once stamped; unread = read_at IS NULL. Additive — no existing
-- column or constraint is touched.
--
-- SELF-CONTAINED: the `notices` table is created by a separate dev-only file
-- (03_SOURCE_CODE/backend/migrations/2026-12-01-school-notices-complaints.sql,
-- applied via psql to the dev DB), NOT by this migration chain. On a fresh
-- database the chain must be able to run alone, so the table is created here
-- too (idempotent). The dev-only file keeps its IF NOT EXISTS guard and does
-- not conflict.
--
CREATE TABLE IF NOT EXISTS notices (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  uuid NOT NULL REFERENCES clients(id),
  title      text NOT NULL,
  body       text,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_notices_client_live
  ON notices (client_id) WHERE deleted_at IS NULL;

-- Changes:
--   notices.read_at  timestamptz NULL  — when the school/owner last saw the
--                                        notice; NULL = unread.
--
ALTER TABLE notices
  ADD COLUMN IF NOT EXISTS read_at timestamptz;

-- Backfill: pre-existing notices are treated as already seen (they predate the
-- read/unread model, so they should not flood the principal's unread badge).
UPDATE notices SET read_at = created_at WHERE read_at IS NULL;
