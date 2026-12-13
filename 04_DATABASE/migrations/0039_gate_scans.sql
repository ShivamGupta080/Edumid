-- 0039: Staff gate-scan persistence (owner decision D-03, 2026-12-07).
-- PRS §15.3 API contract row 1011: POST /api/staff/gate-scan — entry/exit scanner
-- for school Staff. The scan was previously audited only (audit_events); this
-- adds the dedicated queryable table so a Principal can see who scanned in/out.
-- Append-only by convention (security event, C16). The canonical chain is
-- 04_DATABASE/migrations/ (see 0016_complaints.sql, 0028_notices_read_at.sql).

CREATE TABLE IF NOT EXISTS gate_scans (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   UUID NOT NULL REFERENCES students(id),
  client_id    UUID NOT NULL REFERENCES clients(id),   -- tenant (school)
  actor_id     UUID NOT NULL REFERENCES users(id),     -- staff who scanned
  direction    VARCHAR(8)  NOT NULL CHECK (direction IN ('in','out')),
  gate         VARCHAR(64),
  admission_no VARCHAR(64),                            -- C28: identification field only
  scanned_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Query patterns: school-wide "who scanned today", per-student scan history.
CREATE INDEX IF NOT EXISTS ix_gate_scans_client_time
  ON gate_scans (client_id, scanned_at DESC);
CREATE INDEX IF NOT EXISTS ix_gate_scans_student_time
  ON gate_scans (student_id, scanned_at DESC);
