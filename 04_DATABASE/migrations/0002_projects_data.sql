-- 0002_projects_data.sql — M3 core: Clients → Projects → Classes → Students (PRS §17, M3 scope)
-- Tenant-scoped: every client belongs to an owning vendor (C53); every project/class/student
-- belongs to a client; all access is derived server-side (never trust client IDs).
-- Soft delete (C6): students/projects use deleted_at, never hard DELETE of records.

BEGIN;

-- ── Clients (schools/companies). school_code typed by School Admin, normalised
--    server-side, unique across all schools (C22: every campus = independent school).
CREATE TABLE IF NOT EXISTS clients (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_code     TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  owner_vendor_id UUID NOT NULL REFERENCES vendors(id),
  servicing_vendor_id UUID REFERENCES vendors(id), -- may differ from owner (C53)
  status          TEXT NOT NULL DEFAULT 'active', -- active | suspended
  locked_at       TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ                        -- soft delete (C6)
);
CREATE INDEX IF NOT EXISTS idx_clients_owner ON clients(owner_vendor_id);

-- ── Projects (a print job umbrella per client)
CREATE TABLE IF NOT EXISTS projects (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id),
  name        TEXT NOT NULL,
  product_kind TEXT NOT NULL DEFAULT 'id_card', -- id_card | certificate | marksheet | ...
  status      TEXT NOT NULL DEFAULT 'draft',     -- separate state machine (draft|active|locked|archived)
  created_by  UUID NOT NULL REFERENCES users(id),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ                        -- soft delete (C6)
);
CREATE INDEX IF NOT EXISTS idx_projects_client ON projects(client_id) WHERE deleted_at IS NULL;

-- ── Classes (a class/section within a project, e.g. "Class 5-A")
CREATE TABLE IF NOT EXISTS classes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id),
  name        TEXT NOT NULL,        -- "5-A"
  class_scope TEXT,                 -- §25 admission-number/class scope note
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_classes_project ON classes(project_id) WHERE deleted_at IS NULL;

-- ── Students (roster). admission_no unique within a client (C6). custom_fields JSON (§17).
CREATE TABLE IF NOT EXISTS students (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES clients(id),
  class_id      UUID REFERENCES classes(id),
  admission_no  TEXT NOT NULL,      -- unique per client, §25 class-scope aware
  roll_no       INTEGER,
  full_name     TEXT NOT NULL,
  profile       JSONB NOT NULL DEFAULT '{}',   -- dob, gender, guardian, phone, ...
  custom_fields JSONB NOT NULL DEFAULT '{}',   -- §17 custom fields
  photo_asset_id UUID,                         -- FK added in M4 (photo_assets)
  status        TEXT NOT NULL DEFAULT 'active', -- active|graduated|left
  verified_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ                     -- soft delete (C6)
);
-- admission_no unique within client among non-deleted (C6)
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_admission_client
  ON students(client_id, admission_no) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id) WHERE deleted_at IS NULL;

-- Form settings (§17) — per-client import/mapping configuration
CREATE TABLE IF NOT EXISTS form_settings (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL REFERENCES clients(id),
  settings    JSONB NOT NULL DEFAULT '{}',
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_form_settings_client ON form_settings(client_id);

-- Offline sync receipts (M7 mobile, C43/C68) — idempotency + conflict tracking
CREATE TABLE IF NOT EXISTS sync_receipts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key TEXT NOT NULL UNIQUE,
  client_id       UUID NOT NULL REFERENCES clients(id),
  server_id       UUID,                        -- resulting students.id (if any)
  status          TEXT NOT NULL,               -- Synced | Conflict | Failed
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sync_receipts_client ON sync_receipts(client_id);

-- Import batches (M3 §17) — bulk student import with mapping + validation
CREATE TABLE IF NOT EXISTS import_batches (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id       UUID NOT NULL REFERENCES clients(id),
  file_hash       TEXT,                        -- sha256 of source file (dedupe)
  mapping_profile JSONB NOT NULL DEFAULT '{}', -- column → field mapping
  total_rows      INTEGER NOT NULL DEFAULT 0,
  valid_rows      INTEGER NOT NULL DEFAULT 0,
  error_rows      INTEGER NOT NULL DEFAULT 0,
  error_file      JSONB,                       -- per-row errors
  idempotency_key TEXT UNIQUE,                 -- resumable/safe retry
  status          TEXT NOT NULL DEFAULT 'pending', -- pending|completed|failed
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_import_batches_client ON import_batches(client_id);

-- append-only audit hook for sensitive data mutations is handled in app layer (audit trail M1-T07).

COMMIT;
