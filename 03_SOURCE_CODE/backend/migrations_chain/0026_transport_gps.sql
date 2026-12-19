-- 0026_transport_gps.sql — Transport driver registry + LIVE GPS tracking
-- (Principal role: real-time bus/driver location on a map).
--
-- WHY: the backend had NO transport/driver registry at all — the Principal app's
-- driver list was sample data (PrData.drivers). The owner asked for REAL driver
-- GPS tracking, which needs three things the backend lacked:
--   1. a driver registry (who the drivers are, school-scoped),
--   2. a live-location store (latest GPS fix per driver),
--   3. POST (driver device reports a fix) + GET (principal reads latest fixes).
--
-- Tables
--   transport_drivers — the school's driver registry (id, client, name, vehicle,
--                       route, license, status, gps_enabled). School-scoped.
--   driver_locations  — LATEST GPS fix per driver (upsert on driver_id). One row
--                       per driver = the "current" position the map renders. A
--                       separate append-only history table is a documented
--                       follow-up, not built in this slice.
--
-- LIVE MODEL: the driver device POSTs a fix (lat/lng/speed/heading) on an
-- interval; the Principal app GETs all fixes for its school and renders them on
-- a map (flutter_map / OpenStreetMap, no API key). Polling the GET gives the
-- "live" movement. No driver role exists in the backend yet (driver app is a
-- separate prototype), so POST is client-scoped for now — a driver device will
-- post under its school's client context. This is a documented follow-up
-- (driver role + device tokens) when the driver app lands.
--
-- RLS: both tables are school-scoped via app.client_id (ScopeGuard GUC), so a
-- principal only ever reads/writes their OWN school's drivers + fixes — never
-- another tenant's (C59 / empty-not-leak).
--
-- SEED: the demo school's 4 drivers (mirrors PrData.drivers) + an initial GPS
-- fix for the two GPS-enabled drivers near the school. Idempotent
-- (ON CONFLICT DO NOTHING). Demo coordinates are Noida-area (UP-16 plates).
--
-- Additive only: no existing table/column dropped or altered. Idempotent
-- (0024 style): CREATE TABLE IF NOT EXISTS + IF NOT EXISTS indexes + ON CONFLICT.

BEGIN;

-- ---------------------------------------------------------------------------
-- Driver registry (school-scoped). id is a stable TEXT code (e.g. 'd1') so the
-- driver device can report against it without knowing a UUID.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transport_drivers (
  id          TEXT PRIMARY KEY,
  client_id   UUID NOT NULL REFERENCES clients(id),
  name        TEXT NOT NULL,
  driver_code TEXT,
  mobile      TEXT,
  vehicle     TEXT,
  route       TEXT,
  license     TEXT,
  status      TEXT NOT NULL DEFAULT 'Active',
  gps_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transport_drivers_client ON transport_drivers(client_id);

-- ---------------------------------------------------------------------------
-- LIVE GPS — latest fix per driver (upsert on driver_id).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS driver_locations (
  driver_id TEXT PRIMARY KEY REFERENCES transport_drivers(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id),
  lat       DOUBLE PRECISION NOT NULL,
  lng       DOUBLE PRECISION NOT NULL,
  speed     DOUBLE PRECISION,               -- m/s (optional)
  heading   DOUBLE PRECISION,               -- degrees 0-360 (optional)
  ts        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_driver_locations_client ON driver_locations(client_id);
CREATE INDEX IF NOT EXISTS idx_driver_locations_ts     ON driver_locations(ts);

-- RLS — school scope (defense in depth; the service also filters by client_id).
ALTER TABLE transport_drivers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS transport_drivers_client_scope ON transport_drivers;
CREATE POLICY transport_drivers_client_scope ON transport_drivers
  USING (client_id::text = current_setting('app.client_id', true));

ALTER TABLE driver_locations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS driver_locations_client_scope ON driver_locations;
CREATE POLICY driver_locations_client_scope ON driver_locations
  USING (client_id::text = current_setting('app.client_id', true));

-- Seed the demo school's drivers (mirrors PrData.drivers). Idempotent.
-- GUARD: the demo client (db3e60e5-...) is seeded OUTSIDE the migration chain
-- (local-dev seed script); on a fresh DB it does not exist, so the demo data is
-- skipped rather than failing the whole migration with a FK violation (23503).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM clients WHERE id = 'db3e60e5-1a34-4012-bb45-04b5c81aca78') THEN
    INSERT INTO transport_drivers
      (id, client_id, name, driver_code, mobile, vehicle, route, license, status, gps_enabled)
    VALUES
      ('d1','db3e60e5-1a34-4012-bb45-04b5c81aca78','Brijesh Kumar','DRV-0301','+91 98400 30001','UP-16-B-4211','r1','Verified','Active',TRUE),
      ('d2','db3e60e5-1a34-4012-bb45-04b5c81aca78','Ramesh Pal','DRV-0302','+91 98400 30002','UP-16-B-4473','r2','Verified','Active',TRUE),
      ('d3','db3e60e5-1a34-4012-bb45-04b5c81aca78','Sunil Yadav','DRV-0303','+91 98400 30003','UP-16-B-4528','r3','Pending','Active',FALSE),
      ('d4','db3e60e5-1a34-4012-bb45-04b5c81aca78','Dinesh Rawat','DRV-0304','+91 98400 30004',NULL,NULL,'—','On Leave',FALSE)
    ON CONFLICT (id) DO NOTHING;

    -- Initial GPS fix for the two GPS-enabled drivers (Noida area). Idempotent.
    INSERT INTO driver_locations (driver_id, client_id, lat, lng, speed, heading) VALUES
      ('d1','db3e60e5-1a34-4012-bb45-04b5c81aca78',28.5355,77.3910,8.3,45),
      ('d2','db3e60e5-1a34-4012-bb45-04b5c81aca78',28.5420,77.3980,7.1,120)
    ON CONFLICT (driver_id) DO NOTHING;
  END IF;
END $$;

COMMIT;
