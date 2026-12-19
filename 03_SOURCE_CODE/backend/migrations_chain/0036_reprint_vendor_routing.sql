-- 0036_reprint_vendor_routing.sql — Reprint Request & Management System, PHASE-1
-- Owner ruling (2026-12-04): reprint APPROVAL = Principal / Vice-Principal / Super
-- Principal / Owner (already granted via reprint.school_approve on school_admin,
-- super_principal, vice_principal + super_admin). After approval the reprint is
-- routed to the ASSIGNED (producing) vendor, which is one of TWO kinds:
--   • Type-1 MANUFACTURER  — has its own hardware (can_print_self=TRUE), prints
--     the job at its OWN print manager.
--   • Type-2 SERVICE PROVIDER — no hardware (can_print_self=FALSE), sends every
--     job to the ADMIN (platform) Print Manager for printing.
-- `routing_target` is decided at resolve time (the producing vendor is known) and
-- stored so a later capability change never rewrites history.
-- Additive + idempotent. No existing table/column dropped or altered.

ALTER TABLE vendors ADD COLUMN IF NOT EXISTS can_print_self BOOLEAN NOT NULL DEFAULT FALSE;
COMMENT ON COLUMN vendors.can_print_self IS
  'Type-1 manufacturer (TRUE: own hardware, prints self at own print manager) vs Type-2 service provider (FALSE: routes all jobs to the Admin Print Manager)';

ALTER TABLE reprint_requests ADD COLUMN IF NOT EXISTS routing_target VARCHAR(20)
  CHECK (routing_target IS NULL OR routing_target IN ('vendor_self_print','admin_print'));
COMMENT ON COLUMN reprint_requests.routing_target IS
  'Production route decided at resolve: vendor_self_print (assigned vendor has hardware) | admin_print (service provider -> Admin/Platform Print Manager)';

CREATE INDEX IF NOT EXISTS idx_reprint_requests_routing ON reprint_requests(routing_target);
