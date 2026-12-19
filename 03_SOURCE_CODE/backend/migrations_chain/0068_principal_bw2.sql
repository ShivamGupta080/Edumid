-- 0068 — Principal app BW2 — additive, idempotent. Schema-neutral for the form
-- fields themselves; adds only the indexes the new BW2 reads need.
--
-- WHY NO NEW TABLES/COLUMNS: every New Student / New Teacher / New Staff form
-- field the prototype collects already has a home in the schema —
--   * personal/school details  -> students.profile JSONB (0002)
--   * school-defined extra     -> students.custom_fields JSONB NOT NULL '{}' (0002)
--   * teacher/staff extra      -> users.profile JSONB (0053), nested under
--                                 profile.customFields so it can never shadow
--                                 the real profile keys (designation, dept, ...)
--   * transport route labels   -> transport_drivers.route (0026) +
--                                 student_transport_assignments.route (0047)
-- So 0068 does NOT alter any table. It only indexes the two read paths that
-- BW2 introduces, so they stay cheap as a school's roster grows:
--
--   1. students.custom_fields — the Additional Details group the New Student
--      form now persists and the roster / detail reads project back.
--   2. transport_drivers.route — the route list derives distinct labels from
--      the driver registry (GET /transport/routes); without this, every call
--      is a sequential scan of the registry.
--
-- Rollback: DROP INDEX IF EXISTS idx_students_custom_fields_gin;
--           DROP INDEX IF EXISTS idx_transport_drivers_route;

-- 1. GIN on the school-defined custom fields (key lookups + containment).
CREATE INDEX IF NOT EXISTS idx_students_custom_fields_gin
  ON students USING GIN (custom_fields jsonb_path_ops);

-- 2. Route label lookups for the derived route list (distinct labels + per
--    route aggregation). Partial: only rows that actually carry a label.
CREATE INDEX IF NOT EXISTS idx_transport_drivers_route
  ON transport_drivers (client_id, route)
  WHERE route IS NOT NULL;
