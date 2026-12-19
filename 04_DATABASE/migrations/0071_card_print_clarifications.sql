-- 0071_card_print_clarifications.sql — SEND-TO-PRINT VALIDATION + CLARIFICATIONS (2026-12-20)
-- Additive + idempotent. Nothing existing is dropped/altered destructively.
--
-- Owner rules (2026-12-20):
--  1. "form setting me jo bhi field required marked hai — teacher ya koi staff us
--     incomplete record ko print par nahi bhej sakta."  → enforced server-side by
--     POST /school/students/:id/send-print (400 REQUIRED_FIELDS_MISSING).
--  2. "principal, vice principal, co-ordinator bhej sakte hain, par har blank
--     required field ke liye clarification dena hoga — jaise 'father name not
--     printed because divorce case', 'dob not printed, not provided by parents'."
--     → 400 CLARIFICATION_REQUIRED until every blank required field has a reason;
--       the reasons are PERSISTED here and read back by the tracking / card-payload
--       reads.
--
-- Design notes:
--  * One row per (student, blank required field, send-print act) — an append-only
--    trail, like card_events (migration 0069); never UPDATEd or DELETEd by the app.
--  * `field_key` / `field_label` come from the school's own Form Settings document
--    (students entity) at send time, so a later Form Settings edit cannot rewrite
--    history.
--  * `client_id` is the campus scope column every read filters on (tenant
--    isolation, same rule as card_events / parent_links).
--  * No FK on student_id / actor_user_id: a soft-deleted roster row keeps its
--    send history (mirrors card_events 0069 and parent_links 0070).
--  * `card_events.meta` carries the same clarifications on the `send_print` row,
--    so the per-student stage history can show them without a join.
--
-- Idempotent style: CREATE TABLE/INDEX IF NOT EXISTS, ALTER TABLE ADD COLUMN IF
-- NOT EXISTS; safe to re-run.

CREATE TABLE IF NOT EXISTS card_print_clarifications (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL,                 -- school (campus) — scope column for reads
  student_id     UUID NOT NULL,                 -- students.id (no FK: soft-delete keeps history)
  field_key      VARCHAR(64) NOT NULL,          -- Form Settings key, e.g. 'father', 'dob'
  field_label    VARCHAR(120),                  -- Form Settings label at send time
  reason         TEXT NOT NULL,                 -- 3..500 chars, validated by the service
  actor_user_id  UUID,                          -- users.id of the sender
  actor_role     VARCHAR(32),                   -- role of the sender at send time
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Per-student read (tracking / card-payload) is the hot path.
CREATE INDEX IF NOT EXISTS idx_card_print_clarifications_student
  ON card_print_clarifications (student_id, created_at DESC);
-- Campus-scoped listing / audit joins.
CREATE INDEX IF NOT EXISTS idx_card_print_clarifications_client
  ON card_print_clarifications (client_id, created_at DESC);

-- The send_print card event carries the clarifications as metadata.
ALTER TABLE card_events ADD COLUMN IF NOT EXISTS meta JSONB;
