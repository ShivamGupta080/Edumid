-- 0028_notices_read_at.sql — Notice read/unread state (principal "Mark all read").
--
-- WHY: the principal prototype exposes a "Mark all as read" action on the
-- notices screen, but the `notices` table carried no read state, so the
-- prototype action had no backing. This adds a nullable `read_at` so a notice
-- is "read" once stamped; unread = read_at IS NULL. Additive — no existing
-- column or constraint is touched.
--
-- Changes:
--   notices.read_at  timestamptz NULL  — when the school/owner last saw the
--                                        notice; NULL = unread.
--
ALTER TABLE notices
  ADD COLUMN IF NOT EXISTS read_at timestamptz;

-- Backfill: pre-existing notices are treated as already seen (they predate the
-- read/unread model, so they should not flood the principal's unread badge).
UPDATE notices SET read_at = created_at WHERE read_at IS NULL;
