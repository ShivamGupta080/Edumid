-- 0075 — Student/parent ID-card self-service: an APP-originated reprint request
-- may have no originating print order yet, and the reprint ledger must record
-- WHO raised it (student vs parent vs the school office).
--
-- Why (owner rule: every prototype action must really work):
--   student_app_prototype.html → Reprint Requests → "New reprint request"
--   (reason / quantity / notes) posts to POST /student/id-card/reprint. The
--   prototype offers that action to a STUDENT, whose card may not be part of a
--   print order yet (orders are created per project/class by the school).
--   reprint_requests.order_id was NOT NULL, so the request could not be stored
--   and the button could only ever be a fake success.
--
-- Effects (all additive / widening — no data is dropped or rewritten):
--   * reprint_requests.order_id        : NOT NULL → NULL
--   * reprint_requests.requester_role  : new column ('student' | 'parent' | NULL)
--   * index on original_student_id so the student/parent "my reprints" read
--     stays cheap.
--
-- The reprint ledger (reprint.service BASE_FROM) now LEFT JOINs print_orders so
-- an order-less request still appears under its project/client, and
-- POST /reprint/:id/release-production refuses an order-less row honestly
-- (REPRINT_ORDER_REQUIRED) instead of inserting a null print_order_id.
--
-- Idempotent style: ALTER TABLE ... DROP NOT NULL / ADD COLUMN IF NOT EXISTS /
-- CREATE INDEX IF NOT EXISTS; safe to re-run.

ALTER TABLE reprint_requests ALTER COLUMN order_id DROP NOT NULL;

ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS requester_role VARCHAR(32);

COMMENT ON COLUMN reprint_requests.requester_role IS
  'App-originated requester: student | parent | NULL (school office / vendor / legacy)';

DO $$ BEGIN
  ALTER TABLE reprint_requests ADD CONSTRAINT reprint_requests_requester_role_check
    CHECK (requester_role IS NULL OR requester_role IN ('student','parent','staff','teacher','school_admin'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_reprint_requests_original_student
  ON reprint_requests (original_student_id);
