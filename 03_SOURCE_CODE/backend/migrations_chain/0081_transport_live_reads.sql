-- 0081_transport_live_reads.sql
-- LIVE bus tracking read surface (owner request 2026-12-21): parent/student
-- own-child bus + school authority fleet overview.
--
-- ADDITIVE ONLY, IDEMPOTENT (CREATE TABLE IF NOT EXISTS / ADD COLUMN IF NOT
-- EXISTS / CREATE INDEX IF NOT EXISTS). No existing object dropped or altered.
--
-- Why these objects:
--  1. route_stops — the ETA / next-stop surface. The prototype's route screen
--     renders an ordered stop list (name, lat, lng, pickup, drop, count). No
--     route table existed (transport_drivers.route / student_transport_assignments
--     .route carry a TEXT label only), so a per-route ordered stop list is the
--     additive home for that data. Lat/lng make the ETA honest (haversine);
--     a school with no rows gets etaSeconds = null (never guessed).
--  2. clients.lat / clients.lng — the school's own coordinates for the map.
--     Nullable; no coordinate source existed until now, so a null is honest.
--  3. driver_locations / trip_locations retention indexes + purge function —
--     the idempotent prune helper (retention read from the platform setting
--     `transport.location.retention_days`, default 7; never hardcoded).
--
-- Applied to local :5433 (demo). Prod Railway NEVER (owner rule).

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. route_stops — ordered per-route stop list (name + coordinates).
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS route_stops (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  UUID NOT NULL REFERENCES clients(id),      -- tenant isolation (C22)
  route      TEXT NOT NULL,                             -- the route label (matches transport_drivers.route / student_transport_assignments.route)
  name       TEXT NOT NULL,                             -- stop display name
  stop_order INTEGER NOT NULL DEFAULT 0,                -- 0-based order along the route
  lat        DOUBLE PRECISION,                          -- nullable — a stop may be un-geocoded
  lng        DOUBLE PRECISION,
  pickup     TEXT,                                      -- HH:MM (prototype shape)
  drop_time  TEXT,                                      -- HH:MM
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT route_stops_order_uniq UNIQUE (client_id, route, stop_order)
);

CREATE INDEX IF NOT EXISTS idx_route_stops_route
  ON route_stops (client_id, route, stop_order);

-- ---------------------------------------------------------------------------
-- 2. clients.lat / clients.lng — school coordinates (nullable).
-- ---------------------------------------------------------------------------
ALTER TABLE clients ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION;
ALTER TABLE clients ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION;

-- ---------------------------------------------------------------------------
-- 3. Retention: driver_locations already has idx_driver_locations_ts (0026).
--    trip_locations gets its own ts index for the prune. The purge helper is a
--    plain function (idempotent CREATE OR REPLACE); the runtime helper reads
--    the retention from the platform setting, never this default.
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_trip_locations_ts ON trip_locations (ts);

CREATE OR REPLACE FUNCTION prune_transport_locations(retention_days INTEGER DEFAULT 7)
RETURNS TABLE (driver_locations_pruned BIGINT, trip_locations_pruned BIGINT)
LANGUAGE plpgsql AS $$
DECLARE
  dl BIGINT;
  tl BIGINT;
BEGIN
  DELETE FROM driver_locations WHERE ts < now() - (retention_days * interval '1 day');
  GET DIAGNOSTICS dl = ROW_COUNT;
  DELETE FROM trip_locations WHERE ts < now() - (retention_days * interval '1 day');
  GET DIAGNOSTICS tl = ROW_COUNT;
  RETURN QUERY SELECT dl, tl;
END;
$$;

-- Default retention platform setting (7 days) — idempotent, never overwrites a
-- Super Admin's configured value.
INSERT INTO settings (scope, scope_id, role_key, key, value)
SELECT 'platform', NULL, NULL, 'transport.location.retention_days', '{"days": 7}'::jsonb
WHERE NOT EXISTS (
  SELECT 1 FROM settings
   WHERE scope = 'platform' AND scope_id IS NULL AND role_key IS NULL
     AND key = 'transport.location.retention_days'
);

COMMIT;
