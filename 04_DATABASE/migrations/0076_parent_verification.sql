-- 0076 — Parent confirmation of ward data (Proof Verification → "Approve details").
--
-- Why (owner rule: every prototype action must really work):
--   parent_app_prototype.html → Verify screen → "Approve details" / "Confirm
--   information". The parent reviews the ward's data made available under the
--   EdumID project, then confirms or requests a correction. There was NO table
--   to record that confirmation, so "Approve details" could only ever be a
--   fake success / honest block.
--
-- What this records (kaun / kab / kya version+fields):
--   * WHO confirmed           → parent_user_id (the authenticated parent)
--   * WHEN                   → created_at
--   * WHAT version/fields    → proof_version (latest proofs.version for the
--                              ward's class→project, honest null when none)
--                              + fields (JSONB snapshot of the confirmed
--                              card-payload field key/label/value).
--
-- Append-only history: the LATEST row per student is the current verification
-- state (GET /parent/wards/:id/verification reads it). The service also appends
-- a `parent_verified` card_events row so the card tracker's stage history shows
-- the parent's confirmation.
--
-- Effects (all additive — no data is dropped or rewritten):
--   * NEW table parent_verifications + indexes.
--
-- Idempotent style: CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS.

CREATE TABLE IF NOT EXISTS parent_verifications (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL REFERENCES clients(id),
  student_id     UUID NOT NULL,                 -- students.id (no FK: soft-deleted roster rows keep history)
  parent_user_id UUID NOT NULL REFERENCES users(id),
  proof_version  INTEGER,                       -- latest proofs.version for the ward's class→project (honest null)
  fields         JSONB NOT NULL DEFAULT '[]',   -- confirmed field snapshot [{key,label,value}]
  note           TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_parent_verifications_student
  ON parent_verifications (student_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_parent_verifications_client
  ON parent_verifications (client_id, created_at DESC);
