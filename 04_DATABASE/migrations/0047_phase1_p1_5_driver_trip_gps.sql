-- EDUMID Phase 1, P1-5: Driver trip operations + GPS (owner D4 "b").
-- AUTHORIZED: owner ODR-2 (a) YES + retention 14 days — 2026-12-10 (directive §17.4
--   pack → owner approval). ADDITIVE ONLY. Idempotent (CREATE IF NOT EXISTS).
-- Applied to local :5433 (REAL_DATA_LOADED: NO). Prod Railway NEVER.
-- Rollback: DROP TABLE IF EXISTS student_transport_assignments; DROP TABLE IF EXISTS trip_locations;
--           DROP TABLE IF EXISTS trips; DROP TABLE IF EXISTS driver_consents;
-- Note: driver_locations + transport_drivers are UNTOUCHED (additive only). No purge job here —
--   retention (14 days) is a separate owner-approved scheduled job, built later.

-- (a) driver_consents — safeguard (1): explicit in-app consent record (timestamp + notice version).
--   One row per (driver, notice_version). No location sharing until a consent row exists for the
--   CURRENT notice version with consent_given = TRUE.
CREATE TABLE IF NOT EXISTS driver_consents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL REFERENCES clients(id),      -- tenant isolation (C22)
  driver_id      TEXT NOT NULL REFERENCES transport_drivers(id) ON DELETE CASCADE,
  consent_given  BOOLEAN NOT NULL,                          -- TRUE = consented; FALSE = withdrawn
  notice_version VARCHAR(20) NOT NULL,                      -- consent screen version shown
  recorded_at    TIMESTAMPTZ NOT NULL DEFAULT now(),        -- timestamp (safeguard 1)
  withdrawn_at   TIMESTAMPTZ NULL,                          -- set when consent_given flips to FALSE
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_driver_consents_driver
  ON driver_consents (client_id, driver_id, notice_version);

-- (b) trips — safeguard (2): the Start→End trip lifecycle gate.
--   The trip is the ONLY window during which a driver may share location.
CREATE TABLE IF NOT EXISTS trips (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id),       -- tenant isolation
  driver_id    TEXT NOT NULL REFERENCES transport_drivers(id) ON DELETE CASCADE,
  vehicle      TEXT,
  route        TEXT,
  started_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at     TIMESTAMPTZ NULL,
  end_reason   VARCHAR(20) NULL CHECK (end_reason IN ('driver','auto_app_close','consent_withdrawn','admin')),
  status       VARCHAR(20) NOT NULL DEFAULT 'active'
                 CHECK (status IN ('active','ended')),
  -- safeguard (5): retained trip summary (survives raw-point purge)
  points_count INTEGER NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- a driver runs at most ONE active trip at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_trips_one_active
  ON trips (driver_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_trips_client ON trips (client_id, driver_id, started_at);

-- (c) trip_locations — safeguards (2) + (5): append-only trip-bounded raw points.
--   Raw points are appended per trip; the trip summary (points_count, start/end) survives a purge.
CREATE TABLE IF NOT EXISTS trip_locations (
  id         BIGSERIAL PRIMARY KEY,
  client_id  UUID NOT NULL REFERENCES clients(id),        -- tenant isolation
  trip_id    UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  driver_id  TEXT NOT NULL REFERENCES transport_drivers(id) ON DELETE CASCADE,
  lat        DOUBLE PRECISION NOT NULL,
  lng        DOUBLE PRECISION NOT NULL,
  speed      DOUBLE PRECISION,
  heading    DOUBLE PRECISION,
  ts         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_trip_locations_trip ON trip_locations (client_id, trip_id, ts);

-- (d) student_transport_assignments — safeguard (3): parent sees only their own child's bus.
--   The parent's "my child's bus" read resolves ONLY through this table (parent → linked child →
--   the child's ONE active route/driver). Returns bus/route identity + trip status — never another
--   bus, and never the child's own GPS coordinates.
CREATE TABLE IF NOT EXISTS student_transport_assignments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id),        -- tenant isolation
  student_id  UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  route       TEXT NOT NULL,                               -- the bus/route the child rides
  driver_id   TEXT NULL REFERENCES transport_drivers(id),  -- assigned driver (may be null)
  active      BOOLEAN NOT NULL DEFAULT TRUE,               -- current assignment
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- at most one active assignment per student
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_transport_one_active
  ON student_transport_assignments (student_id) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_student_transport_route
  ON student_transport_assignments (client_id, route, active);
