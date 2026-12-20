-- 0076 — Parent confirmation of ward data (Proof Verification → "Approve details").
-- Mirror of 04_DATABASE/migrations/0076_parent_verification.sql.
-- See that file for the full rationale; contents are identical.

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
