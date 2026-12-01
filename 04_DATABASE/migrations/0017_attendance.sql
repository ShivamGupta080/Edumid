-- 0017_attendance.sql — Daily / period-wise attendance (PRS §17 data model,
-- decisions C16 + C34).
--
-- C16/C34 (approved, verbatim intent):
--   • Class Teacher marks DAILY attendance for ASSIGNED classes.
--   • Subject Teacher marks only ASSIGNED SUBJECT PERIODS when period-wise
--     attendance is enabled.
--   • Principal views school-wide attendance and performs AUDITED overrides.
--   • Unassigned Teachers have NO roster / attendance access.
--   • Every override records timestamp, previous value, new value and reason.
--
-- §17 attendance key fields: period, status, marked_by, overridden_by,
-- override_reason (extended below with the C16 override-audit columns).
--
-- Additive only: no existing table/column is dropped or altered.

-- ─── Attendance marks (one row per student / date / period) ──────────────────
CREATE TABLE IF NOT EXISTS attendance (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       UUID NOT NULL REFERENCES clients(id),      -- tenant owner (school)
  student_id      UUID NOT NULL REFERENCES students(id),
  class_id        UUID NOT NULL REFERENCES classes(id),
  att_date        DATE NOT NULL,
  -- NULL period = a DAILY mark (C16 Class Teacher); a number = a period-wise
  -- mark (C34 Subject Teacher). COALESCE(period,-1) makes the two disjoint in
  -- the uniqueness key so a daily mark and a period mark can coexist.
  period          INTEGER,
  -- Only the three approved states — nothing beyond present|absent|late.
  status          VARCHAR(10) NOT NULL CHECK (status IN ('present','absent','late')),
  marked_by       UUID NOT NULL REFERENCES users(id),        -- who recorded the mark
  marked_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- C16 override audit trail: the value before the override, who overrode it,
  -- why, and when. previous_status is NULL for a first-time mark (not an override).
  previous_status VARCHAR(10),
  overridden_by   UUID REFERENCES users(id),
  override_reason TEXT,
  overridden_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ
);

-- Idempotency: one live mark per student / date / period (NULL period folded to
-- -1 so the COALESCE matches the ON CONFLICT target used by the service upsert).
CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_student_date_period
  ON attendance (student_id, att_date, COALESCE(period, -1))
  WHERE deleted_at IS NULL;

-- Tenant + read-path indexes (summary queries filter by school, class and date).
CREATE INDEX IF NOT EXISTS idx_attendance_client ON attendance(client_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_class  ON attendance(class_id)  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_date   ON attendance(att_date)  WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id, att_date) WHERE deleted_at IS NULL;
