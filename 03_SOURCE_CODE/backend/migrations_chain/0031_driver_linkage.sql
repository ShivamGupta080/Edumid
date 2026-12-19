-- 0031_driver_linkage.sql — Transport driver linkage (NEXT_SCOPE_PACKAGE §5, owner-ruled backend build).
--
-- WHY: migration 0026 created transport_drivers + driver_locations but documented the follow-up:
-- "No driver role exists in the backend yet ... a driver device will post under its school's client
-- context. Documented follow-up (driver role + device tokens) when the driver app lands."
-- This migration is the backend-only half of that follow-up (the owner ruling AUTHORIZES the backend
-- build; the driver mobile app and live GPS stay explicitly excluded):
--   1. Link a users account (role=driver) to a transport_drivers row, so report() can server-resolve
--      the caller's OWN driver (never a body-supplied id for a driver) — no spoofing another's fix.
--   2. Seed driver-scoped permission keys (transport.driver.view_own, transport.fix.report) + grant
--      both to the driver role (task 1) — the role key already exists (0001), the permissions did not.
--
-- RLS / scope: the driver row is school-scoped via client_id (existing policy); the user_id link is
-- what makes a driver's OWN device authoritative. A driver with no link -> 403; linked -> own school.
--
-- Additive only: no existing table/column dropped or altered. Idempotent (0026/0028 style):
-- ADD COLUMN IF NOT EXISTS + IF NOT EXISTS indexes + ON CONFLICT.

BEGIN;

-- 1. Driver -> user identity link (server-resolved own-driver scoping). Nullable: a registry row can
--    exist without a login (a school admin can still report for it on the client-scoped path).
ALTER TABLE transport_drivers ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Partial unique index: at most ONE registry row per login (a driver is one row, one route).
CREATE UNIQUE INDEX IF NOT EXISTS idx_transport_drivers_user ON transport_drivers(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_transport_drivers_client ON transport_drivers(client_id);

-- 2. Driver-scoped permission keys (task 1). client scope = unit-scoped (own school only).
INSERT INTO permissions (key, scope) VALUES
  ('transport.driver.view_own', 'client'),   -- a driver reads their OWN row (route/vehicle/fix)
  ('transport.fix.report',      'client')    -- a driver reports a GPS fix for THEIR OWN registry row
ON CONFLICT (key) DO NOTHING;

-- 3. Grant both to the driver role (0001:194). Idempotent.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.key = 'driver' AND p.key IN ('transport.driver.view_own', 'transport.fix.report')
ON CONFLICT DO NOTHING;

COMMIT;
