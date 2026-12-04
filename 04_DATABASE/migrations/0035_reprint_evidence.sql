-- 0035_reprint_evidence.sql — Reprint Request & Management System, PHASE-1
-- Dedicated reprint/correction EVIDENCE storage (owner ruling C9 = B, 2026-12-04).
-- Additive + idempotent. No existing table/column dropped or altered.
--
-- C9 = B: a dedicated reprint/correction evidence store, NOT a QC/photo reuse.
-- A caller uploads a file first (POST /reprint/evidence) and receives an opaque
-- `evidence_ref`; that ref is then attached to a reprint (reprint_requests.
-- evidence_ref) or a correction (correction_requests.evidence_ref). The storage
-- path/bytes are NEVER returned to the client (KYC precedent, §5.3).
--
-- The BACKEND (reprint.service.storeEvidence) enforces MIME/size/scope; this
-- migration stores the record. uploaded_by carries NO FK (matches reprint/correction
-- cross-module references). storage_key is server-generated (random), private.

CREATE TABLE IF NOT EXISTS reprint_evidence (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key   TEXT NOT NULL,          -- private path, never returned to the client
  mime          VARCHAR(100) NOT NULL,
  size          INT NOT NULL,
  original_name TEXT,
  kind          VARCHAR(20) NOT NULL DEFAULT 'reprint',   -- reprint|correction
  uploaded_by   UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (kind IN ('reprint','correction'))
);

CREATE INDEX IF NOT EXISTS idx_reprint_evidence_kind ON reprint_evidence(kind);
CREATE INDEX IF NOT EXISTS idx_reprint_evidence_uploader ON reprint_evidence(uploaded_by);
