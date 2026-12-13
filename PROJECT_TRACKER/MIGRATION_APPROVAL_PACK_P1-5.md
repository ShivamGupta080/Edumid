# EDUMID — Migration Approval Pack: P1-5 Driver trip operations + GPS (D4)

**Status:** DRAFT — awaiting ONE owner approval before any SQL is applied.
**Directive basis:** §17.4 (Migration Approval Pack — draft all needed tables at once, one owner approval), §20.4 / D4 (owner chose "b": GPS only during a trip with the driver's consent, and the parent sees only their own child's bus), §20.12(5) build order.
**Queue item:** `P1-5` in `PROJECT_TRACKER/EDUMID_TASK_QUEUE.md`.
**Prepared:** 2026-12-09, directive run 31.
**Renumbered reservation (2026-12-10, ODR-4):** migration `0046` is reserved for P1-4 (student timetable/documents) and `0047` for P1-5 — see the banner below.

> **RENUMBERED 2026-12-10 (directive run 44) — `0045` → `0047` (ODR-4).** The owner landed the ID-card tracking migrations as committed+applied `0044_delivery_receipt_recipient.sql` + `0045_shipment_student_scope.sql` (commits `5855ce3`/`ab2fe45`, applied to `:5433`). `0044`/`0045` are therefore TAKEN; per the standing flag (runs 41/42) and directive §20.12 the P1-4 pack reserves **`0046`** and this P1-5 pack reserves **`0047`** (below, `0045` now reads `0047`). No SQL applied by this renumber — planning artifact only. Awaiting ONE owner approval (ODR-2) + the retention period before any SQL.

---

## Why this pack exists

The owner approved Driver GPS (D4 "b") **with safeguards**. The existing transport backend does NOT yet implement those safeguards — it is a **continuous-fix** model that predates the trip/consent decision:

| Safeguard (§20.4, owner D4 "b") | Backing today | Needs new table? |
|---|---|---|
| (1) Explicit in-app driver consent record (timestamp + notice version) before first use | **None** — no consent is recorded anywhere | **YES — `driver_consents`** |
| (2) Location shared only between Start trip and End trip; auto-stops on trip end / app close | **NO** — `TransportService.report()` upserts a fix **unconditionally**, with no trip boundary. A driver could report 24/7 | **YES — `trips`** (the Start→End gate) + `trip_locations` |
| (3) Parent sees only the bus/route their linked child is assigned to — never other buses, never the child's own location | **Partial** — students carry transport fields in `students.profile` JSONB, but there is **no student→route/bus assignment** and no parent-scoped "my child's bus" read | **YES — `student_transport_assignments`** |
| (4) No location exposed to any role beyond what the role matrix allows | Enforced per-endpoint (scope/permission guards) — no new table | No |
| (5) Raw location points kept only for a retention period the owner sets (PROVISIONAL: purge raw points, keep trip summaries) | **NO** — `driver_locations` holds ONE "latest fix" row per driver forever (upsert), no history, no purge, no summary | **YES — `trip_locations`** (append-only, purgeable) + summaries in `trips` |
| (6) Meet platform rules for background location permission | Client config (Android/iOS manifest) — not a DB concern | No (client config) |
| (7) Build/test on fake drivers + test data; `gps-simulator.mjs` stays in scripts/test | `gps-simulator.mjs` already exists (untracked, scripts/test) — listed, not run in prod | No |
| (8) Replace Student bus-screen demo ETA/speed/capacity/driver with real trip data | Demo values — needs the `trips` read | No (reads `trips`) |

Per directive §17.4, new tables require ONE owner approval and a rollback plan before application. This pack is that request. **No SQL has been applied.** Nothing in the working tree references these tables yet.

---

## Proposed migration `0047_phase1_p1_5_driver_trip_gps.sql` (ADDITIVE ONLY)

### (a) `driver_consents` — safeguard (1), the explicit consent record

One row per (driver, notice version). A driver cannot share location until a consent row exists for the CURRENT notice version.

```sql
CREATE TABLE IF NOT EXISTS driver_consents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL REFERENCES clients(id),      -- tenant isolation (C22)
  driver_id      TEXT NOT NULL REFERENCES transport_drivers(id) ON DELETE CASCADE,
  consent_given  BOOLEAN NOT NULL,                          -- TRUE = consented; FALSE = withdrawn
  notice_version VARCHAR(20) NOT NULL,                      -- the consent screen version shown
  recorded_at    TIMESTAMPTZ NOT NULL DEFAULT now(),        -- timestamp (safeguard 1)
  withdrawn_at   TIMESTAMPTZ NULL,                          -- set when consent_given flips to FALSE
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_driver_consents_driver
  ON driver_consents (client_id, driver_id, notice_version);
```

Rule: the driver app records consent **before the first Start-trip**. The service refuses `POST /trips/:id/start` (and refuses any fix) while the driver's latest consent for the current `notice_version` is missing or `FALSE`. Withdrawal (`consent_given=FALSE`) immediately blocks further fixes and, if a trip is active, ends it.

### (b) `trips` — safeguard (2), the Start→End trip lifecycle gate

The trip is the ONLY window during which a driver may share location.

```sql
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
```

Rule: `POST /trips/start` (driver, own registry row, consent required) opens ONE `active` trip; `POST /trips/:id/end` closes it. **Location is accepted only while the driver's own trip is `active`** — the service resolves the driver's active trip and rejects any fix with `NO_ACTIVE_TRIP` otherwise. This is the hard Start→End boundary the owner demanded ("location is shared only between Start trip and End trip").

### (c) `trip_locations` — safeguards (2) + (5), append-only trip-bounded raw points

Replaces the continuous upsert for the trip model: raw points are appended **per trip** and are the ONLY location rows that can be purged, while the trip summary (`points_count`, start/end) survives.

```sql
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
```

Rule: fixes are appended to `trip_locations` only for the driver's own `active` trip; each append increments `trips.points_count`. Safeguard (5) retention: a scheduled purge deletes `trip_locations` rows older than the owner-set window **but never `trips`** (the summary). **PROVISIONAL default (owner to set the period): purge raw `trip_locations` after 14 days, keep `trips` summaries indefinitely.** The purge is a separate owner-approved job, NOT part of this migration.

Existing `driver_locations` (migration 0026, single "latest fix" upsert) is **left in place, additive-only — not dropped or altered.** Once the trip model is live, the driver fix path writes to `trip_locations` (trip-bounded) and `driver_locations` becomes legacy; its removal is a separate owner decision, out of scope here.

### (d) `student_transport_assignments` — safeguard (3), parent sees only their own child's bus

```sql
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
```

Rule: the parent's "my child's bus" read resolves ONLY through this table (parent → linked child → the child's ONE active route/driver). It returns the **bus/route identity and trip status** — never another bus, and **never the child's own GPS coordinates** (safeguard 3: "never the child's own location"). Maintained by school staff (Principal/Coordinator/transport staff).

---

## Result on the test/dev database (`:5433`, REAL_DATA_LOADED: NO)

- All four tables `CREATE TABLE IF NOT EXISTS` → idempotent, safe to re-run.
- No existing table is altered, dropped, or rewritten. **`driver_locations` and `transport_drivers` are untouched** (additive only). No data migration, no backfill.
- Rollback = `DROP TABLE IF EXISTS student_transport_assignments; DROP TABLE IF EXISTS trip_locations; DROP TABLE IF EXISTS trips; DROP TABLE IF EXISTS driver_consents;` (all four are new, unreferenced by existing code until P1-5 wiring lands in the same batch).

## Risk

LOW–MEDIUM. Additive-only; new tables are unreferenced until the P1-5 trip/consent service + client wiring is committed in the same batch. Tenant isolation (`client_id`) is enforced in every service query mirroring the audited `transport.service.ts` pattern (ScopeGuard + RLS). The one behavioural change — gating the driver fix path on an active trip — is exactly the owner's safeguard (2), implemented in the service layer, never by weakening RBAC.

## Explicitly EXCLUDED (scope guard, §1 / §20.4)

- **Live GPS is NOT activated for real use by this build.** PRS C75: bus tracking/live GPS is release scope per D-018, but **"live GPS activation remains subject to legal/privacy approval (B3)."** Build + test on fake drivers/test data only.
- **No purge job is created by this migration** — retention (safeguard 5) is a separate owner-approved scheduled job, built only after the owner sets the period.
- **No child location is ever exposed to the parent** (safeguard 3) and no location is exposed to any role beyond the role matrix (safeguard 4).

## Owner decision requested (answer once)

- **Approve all four tables** (`driver_consents`, `trips`, `trip_locations`, `student_transport_assignments`) as specified → next run applies `0047` to `:5433`, then builds the trip lifecycle + consent gate + parent own-bus read (TDD, tenant + own-record isolated), and replaces the Student bus-screen demo values with real trip data.
- Or **approve a subset / amend columns** — name the change (e.g. drop `driver_consents` if consent is handled client-side only).
- Or **set the retention period** for raw `trip_locations` (PROVISIONAL default above = 14 days) — this only gates the later purge job, not the tables.
- Or **defer P1-5** — leave the driver trip/GPS safeguards unbuilt and the Student bus screen demo-labelled (it is honest "Phase 2 / demo" today, never fabricated live values).

*Until approved, no `0047` SQL is applied and no trip/consent/parent-bus endpoint is built. The Student bus-tracking screen stays clearly labelled (demo / Phase-2-per-C75). This pack is not an approval.*

## Open release gate (logged, not a build blocker)

Owner should obtain legal advice on consent + privacy rules for children's transport data before REAL use (directive §20.4 safeguard 8 / B3). Recorded in the blocker register.
