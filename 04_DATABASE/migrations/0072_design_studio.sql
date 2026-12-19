-- 0072_design_studio.sql — DESIGN & PROOF STUDIO (PR3), school-scoped (2026-12-20)
-- Additive + idempotent. Nothing existing is dropped/altered destructively.
--
-- Owner ruling (2026-12-20): a Principal selects ONE design per project and it
-- applies to the WHOLE tenant (campus). Assignment rules (design + one Form
-- Setting field + operator + values) refine per-student. A student matching
-- exactly one rule gets that rule's design; matching none falls back to the
-- project's tenant-wide selection; matching 2+ rules = Conflict (never silently
-- prioritized). A locked project is immutable — changes go through a change
-- request. Proof-reading PDF is generated on demand (pdfkit), never stored here.
--
-- Design notes:
--  * `client_id` is the campus scope column every read filters on (tenant
--    isolation, same rule as card_events / parent_links / 0071).
--  * `design_selections` holds the ONE active tenant-wide selection per project
--    (partial unique index on project_id WHERE active) — the "no default
--    design" rule means a project starts with NO selection row.
--  * `design_rules` are append/update per project; a rule's `field` must be a
--    key of the school's Form Settings `students` document (service-enforced).
--  * `design_projects_meta` carries the project's lock/version/confirmation
--    state (locked project = immutable, change-request only).
--  * `design_change_requests` is the post-lock change channel (school side).
--
-- Idempotent style: CREATE TABLE/INDEX IF NOT EXISTS, ALTER TABLE ADD COLUMN IF
-- NOT EXISTS; safe to re-run.

-- ── One tenant-wide design selection per project ────────────────────────────
CREATE TABLE IF NOT EXISTS design_selections (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL,                 -- campus scope column for reads
  project_id  UUID NOT NULL,                 -- projects.id
  design_id   UUID NOT NULL,                 -- templates.id (the chosen design)
  scope       JSONB NOT NULL DEFAULT '{}'::jsonb,  -- {classes?:[], students?:[]} narrows application
  active      BOOLEAN NOT NULL DEFAULT TRUE,
  selected_by UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_design_selections_client ON design_selections (client_id, project_id);
-- Exactly one ACTIVE selection per project (tenant-wide).
CREATE UNIQUE INDEX IF NOT EXISTS uq_design_selections_project
  ON design_selections (project_id) WHERE active;

-- ── Assignment rules (design + one Form Setting field + op + values) ────────
CREATE TABLE IF NOT EXISTS design_rules (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL,
  project_id  UUID NOT NULL,
  design_id   UUID NOT NULL,
  field       VARCHAR(64) NOT NULL,          -- Form Settings `students` field key
  op          VARCHAR(16) NOT NULL,          -- in | eq | neq | has | empty
  values      JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_design_rules_client ON design_rules (client_id, project_id);
CREATE INDEX IF NOT EXISTS idx_design_rules_project ON design_rules (project_id) WHERE deleted_at IS NULL;

-- ── Project lock / version / confirmation state ────────────────────────────
CREATE TABLE IF NOT EXISTS design_projects_meta (
  project_id    UUID PRIMARY KEY,
  client_id     UUID NOT NULL,
  locked        BOOLEAN NOT NULL DEFAULT FALSE,
  version       INTEGER NOT NULL DEFAULT 1,
  confirmations JSONB NOT NULL DEFAULT '{}'::jsonb,   -- {source,photos,layout} booleans
  locked_at     TIMESTAMPTZ,
  locked_by     UUID,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_design_projects_meta_client ON design_projects_meta (client_id);

-- ── Post-lock change requests (school side) ────────────────────────────────
CREATE TABLE IF NOT EXISTS design_change_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL,
  project_id    UUID NOT NULL,
  design_id     UUID,                       -- requested new design (null = layout/field tweak)
  reason        TEXT NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  decision_note TEXT,
  created_by    UUID,
  decided_by    UUID,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at    TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_design_change_requests_client ON design_change_requests (client_id, project_id, created_at DESC);
