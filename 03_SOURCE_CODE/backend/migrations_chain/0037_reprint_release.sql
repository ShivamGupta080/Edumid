-- 0037_reprint_release.sql — Reprint Request & Management System, PHASE-1
-- Owner ruling (2026-12-04): after school-approve (C1) + vendor resolve (C38/C57),
-- the reprint is RELEASED to production as a LINKED REPRINT SUB-BATCH (C8=A). The
-- production side creates a production_jobs row tagged with the reprint id (the
-- sub-batch), links reprint_requests.linked_order_id → the ORIGINAL print_order and
-- reprint_requests.linked_subbatch_id → that job, and moves the reprint status to
-- `in_production`. The print route (routing_target, migration 0036) decides whether
-- the assigned vendor's OWN print manager or the ADMIN Print Manager prints it.
-- Additive + idempotent. No existing table/column dropped or altered.

-- 1) reprint status gains `in_production` (released to the print pipeline).
ALTER TABLE reprint_requests DROP CONSTRAINT IF EXISTS reprint_requests_status_check;
ALTER TABLE reprint_requests ADD CONSTRAINT reprint_requests_status_check CHECK (
  status IN ('pending','approved','rejected','hold','billed','cancelled','in_production')
);

-- 2) a production job may be a reprint sub-batch (linked reprint id).
ALTER TABLE production_jobs ADD COLUMN IF NOT EXISTS reprint_id UUID REFERENCES reprint_requests(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_production_jobs_reprint ON production_jobs(reprint_id);
COMMENT ON COLUMN production_jobs.reprint_id IS
  'When set, this production job is a LINKED REPRINT SUB-BATCH (C8=A) for the reprint; print_order_id is the original order.';
