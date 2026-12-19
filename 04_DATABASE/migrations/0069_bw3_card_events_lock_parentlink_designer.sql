-- 0069_bw3_card_events_lock_parentlink_designer.sql — BW3 (2026-12-18)
-- Additive + idempotent. Nothing existing is dropped/altered destructively.
--
-- 1. card_events            — per-student APPEND-ONLY ID-card stage history
--                             (tracker_mobile.html "Card Status History").
--                             Write path = CardEventsService.recordCardEvent()
--                             called from every card stage/status change.
--                             Backfilled with one synthetic "current stage" event
--                             per existing student (note = 'backfilled').
-- 2. students.profile_locked_at / profile_locked_by
--                             — "Lock Profile · Prevent further edits once
--                             verified". A locked student's PATCH /school/students/:id
--                             and photo update answer 409 PROFILE_LOCKED.
-- 3. sessions.persistent      — C61 persistentLogin is now REAL: the session
--                             (refresh token) lives SESSION_PERSISTENT_LOGIN_DAYS_SCHOOL
--                             (365 d) instead of the 14 d default.
-- 4. design_proof_revisions.rejected_at / rejected_by / rejection_note
--                             — designer proof review REJECT path (POST
--                             /proofs/:id/review decision=reject). The approve
--                             path reuses the existing lock state machine.
--
-- Idempotent style: CREATE TABLE/INDEX IF NOT EXISTS, ALTER TABLE ADD COLUMN IF
-- NOT EXISTS, guarded DO blocks for CHECK constraints.

-- ── 1. card_events (append-only per-student card stage history) ─────────────
CREATE TABLE IF NOT EXISTS card_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL,                 -- students.id (no FK: soft-deleted roster rows keep history)
  client_id   UUID NOT NULL,                 -- school (campus) — scope column for reads
  stage       VARCHAR(32) NOT NULL,          -- data|photo|send_print|receipt|reprint|correction|status
  status      VARCHAR(32) NOT NULL DEFAULT 'done',
  actor_id    UUID,                          -- users.id of the actor (NULL for backfill)
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_card_events_student
  ON card_events (student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_card_events_client
  ON card_events (client_id, created_at DESC);

-- ── 2. Profile lock ("Prevent further edits once verified") ─────────────────
ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_locked_at TIMESTAMPTZ;
ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_locked_by UUID REFERENCES users(id);
CREATE INDEX IF NOT EXISTS idx_students_locked
  ON students (client_id) WHERE profile_locked_at IS NOT NULL;

-- ── 3. Persistent login sessions (C61) ─────────────────────────────────────
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS persistent BOOLEAN NOT NULL DEFAULT FALSE;

-- ── 4. Designer proof review — queue + reject metadata ─────────────────────
-- `created_at`: the 0014 table only had locked_at, but the DS1 proof queue needs
-- the submission time to derive the 48-hour SLA window (and to order oldest-first).
ALTER TABLE design_proof_revisions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE design_proof_revisions ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ;
ALTER TABLE design_proof_revisions ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES users(id);
ALTER TABLE design_proof_revisions ADD COLUMN IF NOT EXISTS rejection_note TEXT;
DO $$
BEGIN
  ALTER TABLE design_proof_revisions
    ADD CONSTRAINT design_proof_revisions_status_check
    CHECK (status IN ('generated','locked','printed','reprinted','rejected'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN check_violation THEN NULL;
END $$;

-- ── 5. Backfill: one synthetic "current stage" card event per live student ──
-- Never touches a student that already has a card_events row (re-run safe).
INSERT INTO card_events (student_id, client_id, stage, status, actor_id, note)
SELECT s.id, s.client_id,
       CASE
         WHEN EXISTS (SELECT 1 FROM shipments sh
                       JOIN print_orders po ON po.id = sh.print_order_id
                       JOIN classes c ON c.project_id = po.project_id
                      WHERE c.id = s.class_id
                        AND (sh.student_id IS NULL OR sh.student_id = s.id)
                        AND (sh.received_qty > 0 OR sh.distributed_qty > 0
                             OR EXISTS (SELECT 1 FROM delivery_receipts dr WHERE dr.shipment_id = sh.id)))
              THEN 'receipt'
         WHEN EXISTS (SELECT 1 FROM shipments sh
                       JOIN print_orders po ON po.id = sh.print_order_id
                       JOIN classes c ON c.project_id = po.project_id
                      WHERE c.id = s.class_id
                        AND (sh.student_id IS NULL OR sh.student_id = s.id)
                        AND sh.status IN ('delivered','closed'))
              THEN 'delivery'
         WHEN s.print_release_status = 'sent' THEN 'send_print'
         WHEN EXISTS (SELECT 1 FROM photo_assets pa
                       WHERE pa.client_id = s.client_id AND pa.match_key = s.id::text
                         AND pa.review_status = 'approved')
              THEN 'photo'
         ELSE 'data'
       END,
       CASE WHEN s.print_release_status = 'sent' THEN 'sent' ELSE 'done' END,
       NULL,
       'backfilled'
  FROM students s
 WHERE s.deleted_at IS NULL
   AND NOT EXISTS (SELECT 1 FROM card_events ce WHERE ce.student_id = s.id);
