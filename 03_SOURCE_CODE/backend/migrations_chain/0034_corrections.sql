-- 0034_corrections.sql — Reprint Request & Management System, PHASE-1
-- Type-2 data-correction module (owner ruling D6 = A, 2026-12-04).
-- Additive + idempotent. No existing table/column dropped or altered.
--
-- Correction flow (owner design, docs/reprint §2.4 + DB/API spec §3.3):
--   • A student / parent / teacher raises a correction against an ON-RECORD
--     field: the UI shows the OLD data, a checkbox selects the field, the correct
--     data is filled below, and evidence is attached.
--   • The CLASS-SCOPED teacher reviews + approves (C24); a teacher self-raise on
--     their own data fault is reviewed by the same teacher.
--   • FINAL sign-off = ANY of {Principal, Vice Principal, Super Principal,
--     Coordinator}, NO threshold. After sign-off, if the locked proof is invalid
--     (C7/C36), the proof is revised → the correction becomes a Type-2 reprint.
--   • `PUT /api/corrections/:id` updates the corrected data / a revised proof
--     while the request is still open (C7/C36).
--
-- The BACKEND (corrections.service.ts) enforces every role/scope rule; this
-- migration stores it. client_id / class_id / project_id are carried directly for
-- clean client + teacher class scoping (student → class → project → client).
-- student_id / raised_by / teacher_id / signed_off_by carry NO FK by design
-- (matches reprint_requests / complaints / tasks cross-module references).

CREATE TABLE IF NOT EXISTS correction_requests (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id         UUID NOT NULL,             -- the student whose record is wrong
  class_id           UUID NOT NULL,             -- student's class (teacher class-scope, C24)
  project_id         UUID,                      -- derived via class
  client_id          UUID NOT NULL,             -- school (client scope)
  field              VARCHAR(50) NOT NULL,      -- the on-record field that is wrong
  old_value          TEXT,                      -- ON-RECORD data (shown, C7)
  new_value          TEXT,                      -- CORRECT data (filled below)
  evidence_ref       TEXT,                      -- C9=B dedicated correction evidence
  raised_by          UUID,                      -- requester (student/parent/teacher)
  raised_by_role     VARCHAR(20) NOT NULL DEFAULT 'parent',  -- student|parent|teacher
  note               TEXT,
  teacher_id         UUID,                      -- reviewer (class-scoped teacher)
  teacher_approved_at TIMESTAMPTZ,
  teacher_note       TEXT,
  status             VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|teacher_approved|signed_off|rejected
  signed_off_by      UUID,                      -- final approver (Principal/VP/SuperP/Coordinator)
  signed_off_at      TIMESTAMPTZ,
  reject_reason      TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (raised_by_role IN ('student','parent','teacher')),
  CHECK (status IN ('pending','teacher_approved','signed_off','rejected'))
);

-- Append-only correction audit (create / teacher.approve / sign_off / update / reject).
CREATE TABLE IF NOT EXISTS correction_audit (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correction_id UUID REFERENCES correction_requests(id) ON DELETE SET NULL,
  action        VARCHAR(40) NOT NULL,
  actor_id      UUID,
  from_status   VARCHAR(20),
  to_status     VARCHAR(20),
  detail        TEXT,                    -- JSON: field/value/evidence deltas
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_correction_requests_client ON correction_requests(client_id);
CREATE INDEX IF NOT EXISTS idx_correction_requests_student ON correction_requests(student_id);
CREATE INDEX IF NOT EXISTS idx_correction_requests_status ON correction_requests(status);
CREATE INDEX IF NOT EXISTS idx_correction_requests_class ON correction_requests(class_id);
CREATE INDEX IF NOT EXISTS idx_correction_audit_correction ON correction_audit(correction_id);
