-- 0014_design_vdp.sql — Reusable Design Library (Design Studio VDP v1.0, spec §19)
-- Extends the existing design/proof layer (0003 templates/template_versions/proofs) with
-- the 3-layer architecture: Master Design (templates) → Project Design Instance (Layer 2)
-- → Locked Proof (design_proof_revisions). Adds the global field registry (Zero-Mapping),
-- print batches, change control, background job queue and validation log.
-- All tables use CREATE TABLE IF NOT EXISTS (idempotent; safe to re-run).

BEGIN;

-- Layer 2 · snapshot of a master template version for one project (immutable bindings).
CREATE TABLE IF NOT EXISTS project_design_instances (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id            UUID NOT NULL REFERENCES projects(id),
  template_version_id   UUID NOT NULL REFERENCES template_versions(id),
  source_revision       INTEGER NOT NULL,               -- template_versions.version snapshotted
  instance_revision     INTEGER NOT NULL DEFAULT 1,
  status                TEXT NOT NULL DEFAULT 'configured', -- configured|proof_pending|proof_locked
  form_settings_snapshot JSONB,                         -- Form Settings version captured at use (Part 9)
  applicability         JSONB,                          -- per-class/per-record assignment result
  created_by            UUID NOT NULL REFERENCES users(id),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_pdi_project ON project_design_instances(project_id);

-- Layer 2 · stable field-ID mapping (immutable field_id, never label/name).
CREATE TABLE IF NOT EXISTS project_field_mappings (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id          UUID NOT NULL REFERENCES project_design_instances(id),
  template_field_key   TEXT NOT NULL,                   -- canonical field_id from global_field_registry
  project_field_key    TEXT NOT NULL,
  match_source         TEXT NOT NULL DEFAULT 'manual',  -- exact|alias|manual|system
  status               TEXT NOT NULL DEFAULT 'mapped',  -- mapped|missing|type_mismatch
  UNIQUE (instance_id, template_field_key)
);

-- Assignment rules (RDL-011..013 — no priority, no implicit default, exactly-one).
CREATE TABLE IF NOT EXISTS design_assignment_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id       UUID NOT NULL REFERENCES project_design_instances(id),
  conditions        JSONB NOT NULL,
  logic             TEXT NOT NULL DEFAULT 'and',        -- and|or
  conflict_detected BOOLEAN NOT NULL DEFAULT false,
  assigned_count    INTEGER NOT NULL DEFAULT 0,
  unassigned_count  INTEGER NOT NULL DEFAULT 0,
  created_by        UUID REFERENCES users(id),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Rule result · per-class/per-record assignment coverage.
CREATE TABLE IF NOT EXISTS assignment_coverage (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id  UUID NOT NULL REFERENCES project_design_instances(id),
  scope_key    TEXT NOT NULL,                           -- e.g. class '7-A'
  matched      INTEGER NOT NULL DEFAULT 0,
  explicit     INTEGER NOT NULL DEFAULT 0,
  unassigned   INTEGER NOT NULL DEFAULT 0,
  conflict     INTEGER NOT NULL DEFAULT 0
);

-- Zero-Mapping · per-project Form Settings version snapshot (Part 9).
CREATE TABLE IF NOT EXISTS form_settings_versions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id       UUID NOT NULL REFERENCES projects(id),
  version          INTEGER NOT NULL,
  form_json        JSONB NOT NULL,
  is_current       BOOLEAN NOT NULL DEFAULT false,
  snapshotted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (project_id, version)
);

-- Zero-Mapping · ONE source of field identity feeding Designer + Form Settings + CSV + Rules + PDF.
CREATE TABLE IF NOT EXISTS global_field_registry (
  field_id      TEXT PRIMARY KEY,                       -- e.g. student_name, father_name, blood_group
  label_en      TEXT NOT NULL,
  label_hi      TEXT,
  field_type    TEXT NOT NULL DEFAULT 'text',           -- text|number|date|photo|enum
  aliases       JSONB NOT NULL DEFAULT '[]',            -- CSV header aliases
  sensitivity   TEXT NOT NULL DEFAULT 'standard',       -- standard|sensitive (never in QR)
  source        TEXT NOT NULL DEFAULT 'global',         -- global|system|derived
  available_in  JSONB NOT NULL DEFAULT '[]',            -- form_settings|designer|csv_import|rule_builder|pdf_generation
  max_length    INTEGER,
  req           BOOLEAN NOT NULL DEFAULT false,
  active        BOOLEAN NOT NULL DEFAULT true
);
CREATE INDEX IF NOT EXISTS idx_gfr_alias ON global_field_registry USING GIN (aliases);

-- Zero-Mapping · CSV header text → canonical field_id.
CREATE TABLE IF NOT EXISTS project_field_aliases (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID NOT NULL REFERENCES projects(id),
  csv_header   TEXT NOT NULL,
  field_id     TEXT NOT NULL REFERENCES global_field_registry(field_id),
  match_kind   TEXT NOT NULL DEFAULT 'alias',           -- exact|alias|manual|system
  UNIQUE (project_id, csv_header)
);

-- Gallery · favourite / recommended / recently used metadata.
CREATE TABLE IF NOT EXISTS template_gallery_meta (
  design_id     UUID NOT NULL REFERENCES templates(id),
  project_type  TEXT,
  fav           BOOLEAN NOT NULL DEFAULT false,
  recommended   BOOLEAN NOT NULL DEFAULT false,
  last_used_at  TIMESTAMPTZ,
  use_count     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (design_id)
);

-- Rule builder conditions (multi-condition per instance).
CREATE TABLE IF NOT EXISTS template_rules (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id    UUID NOT NULL REFERENCES project_design_instances(id),
  condition_type TEXT NOT NULL,                         -- field|class|section|house|transport|...
  field_id       TEXT REFERENCES global_field_registry(field_id),
  operator       TEXT NOT NULL,
  value          TEXT,
  logic          TEXT NOT NULL DEFAULT 'and'
);

-- Layer 3 · immutable locked proofs (print source). Distinct from existing proofs (photo flow).
CREATE TABLE IF NOT EXISTS design_proof_revisions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  instance_id   UUID NOT NULL REFERENCES project_design_instances(id),
  revision      INTEGER NOT NULL,
  status        TEXT NOT NULL DEFAULT 'generated',      -- generated|locked|printed|reprinted
  proof_json    JSONB NOT NULL,
  data_ref      JSONB,                                  -- student data snapshot used
  card_count    INTEGER NOT NULL DEFAULT 0,
  batch_no      TEXT,
  locked_at     TIMESTAMPTZ,
  locked_by     UUID REFERENCES users(id),
  UNIQUE (instance_id, revision)
);

-- Render Core (DV1) · byte-identical guarantee — hash per proof.
CREATE TABLE IF NOT EXISTS proof_checksums (
  proof_id       UUID NOT NULL REFERENCES design_proof_revisions(id),
  core_version   TEXT NOT NULL,
  render_hash    TEXT NOT NULL,
  data_ref_hash  TEXT NOT NULL,
  validated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (proof_id)
);

-- Print · batch + QC + release.
CREATE TABLE IF NOT EXISTS print_batches (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id     UUID NOT NULL REFERENCES design_proof_revisions(id),
  batch_no     TEXT NOT NULL UNIQUE,
  status       TEXT NOT NULL DEFAULT 'created',         -- created|qced|released|printed
  sheet_count  INTEGER NOT NULL DEFAULT 0,
  card_count   INTEGER NOT NULL DEFAULT 0,
  qced_by      UUID REFERENCES users(id),
  checksum     TEXT,
  released_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Print · A4 imposition (3mm bleed + cut marks).
CREATE TABLE IF NOT EXISTS print_sheets (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id   UUID NOT NULL REFERENCES print_batches(id),
  sheet_no   INTEGER NOT NULL,
  cell_map   JSONB NOT NULL,                            -- 10-up cell positions
  side       TEXT NOT NULL DEFAULT 'front',             -- front|back
  UNIQUE (batch_id, sheet_no, side)
);

-- Change control · post-lock correction (A-32/33, MSG-47/48).
CREATE TABLE IF NOT EXISTS change_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id      UUID NOT NULL REFERENCES design_proof_revisions(id),
  raised_by     UUID NOT NULL REFERENCES users(id),
  reason        TEXT NOT NULL,
  scope         TEXT,                                   -- design|mapping|rule|text
  status        TEXT NOT NULL DEFAULT 'raised',         -- raised|approved|rejected
  decision_by   UUID REFERENCES users(id),
  decision_at   TIMESTAMPTZ,
  new_proof_rev INTEGER
);

-- ABAC · role → capability grant (server-side policy, never menu-only).
CREATE TABLE IF NOT EXISTS design_permissions (
  role       TEXT NOT NULL,
  capability TEXT NOT NULL,                             -- design.create|proof.lock|batch.release|...
  scope      TEXT NOT NULL DEFAULT 'none',              -- all|own|project|none
  granted    BOOLEAN NOT NULL DEFAULT false,
  PRIMARY KEY (role, capability)
);

-- QA · VAL-E/W run log per instance/proof/batch.
CREATE TABLE IF NOT EXISTS validation_runs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL,                            -- instance|proof|batch
  target_id   UUID NOT NULL,
  code        TEXT NOT NULL,                            -- VAL-E01..08 / W01..04
  severity    TEXT NOT NULL,                            -- error|warn
  result      TEXT NOT NULL,                            -- pass|fail
  run_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Background workers · bulk assignment / render / print (never request-time).
CREATE TABLE IF NOT EXISTS job_queue (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type    TEXT NOT NULL,                            -- bulk_assign|render_proof|print_batch|reprint
  payload     JSONB NOT NULL,
  status      TEXT NOT NULL DEFAULT 'queued',           -- queued|running|done|failed
  retries     INTEGER NOT NULL DEFAULT 0,
  worker      TEXT,
  started_at  TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_job_queue_status ON job_queue(status);

COMMIT;
