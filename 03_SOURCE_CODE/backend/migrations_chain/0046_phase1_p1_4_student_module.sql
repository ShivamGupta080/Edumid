-- EDUMID Phase-1 P1-4 — Student attendance / timetable / documents module (D3 "c").
-- AUTHORIZED: owner ODR-1 (a) YES — 2026-12-10 (directive §17.4 pack → owner approval).
-- ADDITIVE ONLY. Idempotent. Applied to local :5433 (REAL_DATA_LOADED: NO). Prod NEVER.
-- Rollback: DROP TABLE IF EXISTS student_documents; DROP TABLE IF EXISTS class_timetable;
--   (both new, unreferenced until the P1-4 service wiring lands in the same batch).
-- No existing table is altered, dropped, or rewritten. No data migration, no backfill.

-- (a) class_timetable — the student's OWN class/section timetable.
--     Owner-recorded default (§20.3): shows the student's own class and section,
--     configured by the school (Principal or Coordinator). Read-only for students.
CREATE TABLE IF NOT EXISTS class_timetable (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id),      -- tenant isolation (C22)
  class_id     UUID NOT NULL REFERENCES classes(id),      -- own-class scope
  day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),  -- 0=Sun..6=Sat
  period       SMALLINT,                                  -- nullable = single/session entry
  start_time   TIME NULL,
  end_time     TIME NULL,
  subject      TEXT NOT NULL,
  teacher_id   UUID NULL REFERENCES users(id),
  room         TEXT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_class_timetable_class
  ON class_timetable (client_id, class_id, day_of_week, COALESCE(period, -1));

-- (b) student_documents — school-permissioned documents + ID-card digital copy.
--     Owner-recorded default (§20.3): ID-card digital copy (with QR) + other
--     documents with school-controlled permission (Authorised = student may view;
--     Restricted = hidden). Uploaded by authorized school staff. Transfer
--     Certificate stays Restricted (directive §14 K13).
CREATE TABLE IF NOT EXISTS student_documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES clients(id),     -- tenant isolation
  student_id    UUID NOT NULL REFERENCES students(id),    -- own-record scope
  doc_kind      VARCHAR(40) NOT NULL,                     -- id_card|circular|certificate|report_card|transfer_certificate|other
  title         TEXT NOT NULL,
  visibility    VARCHAR(20) NOT NULL DEFAULT 'restricted'
                  CHECK (visibility IN ('authorised','restricted')),
  file_url      TEXT NOT NULL,                            -- stored upload path
  uploaded_by   UUID NULL REFERENCES users(id),           -- authorized school staff
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ NULL                          -- soft delete only
);
CREATE INDEX IF NOT EXISTS idx_student_documents_student
  ON student_documents (client_id, student_id, visibility)
  WHERE deleted_at IS NULL;
