-- 0033_reprint_school_side.sql — Reprint Request & Management System, PHASE-1
-- school-side build (owner rulings 2026-12-04). Additive + idempotent.
--
-- Implemented rulings (docs/reprint/EDUMID_REPRINT_PRS_CONFLICT_REPORT.md §C1..C9):
--   C1 = A  Two-stage approval: school-side approval is a DISTINCT step
--           (POST /reprint/:id/school-approve, permission reprint.school_approve
--           for school_admin / vice_principal / super_principal). `resolve`
--           (C38/C57 charge assignment) stays vendor/Super-Admin-only.
--   C2 = A  Backend keeps the 11 C38 reason keys; a UI sub-reason is stored in
--           `sub_reason` (read-only catalog, never a new backend key).
--   C6 = A  `cancelled` terminal state + POST /reprint/:id/cancel — requester
--           only, while pending|hold, before production release; records
--           cancelled_at / cancel_reason.
--   C8 = A  A reprint is produced via the existing production pipeline as a
--           LINKED reprint sub-batch (linked_order_id / linked_subbatch_id).
--   C9 = B  Dedicated reprint/correction EVIDENCE storage (evidence_ref); no
--           QC/photo reuse.
--   D6 = A  Corrections module + Type-2 reprint built together with Type-1
--           (correction_requests / correction_audit tables in 0034).
--
-- The status CHECK is EXTENDED (not replaced) to admit 'cancelled' — this is the
-- only alteration of an existing object, required by ruling C6. Everything else
-- is purely additive. No seed data beyond the permission grant (C73 matrix).
--
-- The BACKEND (reprint.service.ts) enforces every rule; this migration stores it.

-- ─── Two-stage school approval (C1=A) ────────────────────────────────────────
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS school_approved_by UUID REFERENCES users(id);
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS school_approved_at TIMESTAMPTZ;
-- request_channel: 'app' | 'portal' (school-origin, Type-1/Type-2) | 'vendor'
-- (vendor-origin, existing C31/C38 path). NULL only for pre-0033 rows.
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS request_channel VARCHAR(20);
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS sub_reason TEXT;               -- C2=A UI sub-reason (read-only catalog)
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS evidence_ref TEXT;             -- C9=B dedicated reprint evidence
-- Linked reprint sub-batch (C8=A): the reprint is produced through the existing
-- production pipeline, linked by order/subbatch — no separate child order.
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS linked_order_id UUID;
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS linked_subbatch_id UUID;
-- Links a Type-2 (data-correction) reprint to its source correction request.
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS correction_id UUID;

-- ─── Cancel (C6=A) ───────────────────────────────────────────────────────────
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS cancel_reason TEXT;

-- ─── Status: admit 'cancelled' (C6=A) ────────────────────────────────────────
ALTER TABLE reprint_requests DROP CONSTRAINT IF EXISTS reprint_requests_status_check;
ALTER TABLE reprint_requests ADD CONSTRAINT reprint_requests_status_check
  CHECK (status IN ('pending','approved','rejected','hold','billed','cancelled'));

-- request_channel is nullable only for legacy rows.
DO $$ BEGIN
  ALTER TABLE reprint_requests ADD CONSTRAINT reprint_requests_request_channel_check
    CHECK (request_channel IS NULL OR request_channel IN ('app','portal','vendor'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_reprint_requests_school_approval ON reprint_requests(school_approved_at);
CREATE INDEX IF NOT EXISTS idx_reprint_requests_channel ON reprint_requests(request_channel);
CREATE INDEX IF NOT EXISTS idx_reprint_requests_correction ON reprint_requests(correction_id);

-- ─── §9 permission matrix: reprint.school_approve (C1=A) ────────────────────
-- Scope 'client' (school grain). Granted to the school roles that may approve a
-- school-side reprint before vendor charge assignment (C25/C88): school_admin
-- (Principal), vice_principal, super_principal; super_admin keeps the platform
-- bypass. `reprint.approve` (existing) retains its C38/C57 charge semantics.
INSERT INTO permissions (key, scope) VALUES ('reprint.school_approve', 'client')
  ON CONFLICT (key) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE (r.key = 'super_admin')
   OR (r.key = 'school_admin'   AND p.key = 'reprint.school_approve')
   OR (r.key = 'vice_principal' AND p.key = 'reprint.school_approve')
   OR (r.key = 'super_principal'AND p.key = 'reprint.school_approve')
ON CONFLICT (role_id, permission_id) DO NOTHING;
