-- 0003_photos_design_proofs.sql — M4 core: photo assets, templates, groups, proofs (PRS §17)
-- Photos: originals never altered/deleted during processing (C33/C29); output 1:1 square (C3).
-- AI runs async (queue); uncertain results → Needs Review, never applied unapproved (C20/C29).

BEGIN;

-- Photo assets. A student references photo_asset_id (added here as FK).
CREATE TABLE IF NOT EXISTS photo_assets (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL REFERENCES clients(id),
  source         TEXT NOT NULL DEFAULT 'upload',    -- upload | teacher_capture
  original_url   TEXT NOT NULL,                     -- object-storage key (private)
  processed_url  TEXT,                              -- 1:1 square result (C3)
  match_key      TEXT,                              -- bulk-match key (admission_no/roll)
  version        INTEGER NOT NULL DEFAULT 1,
  review_status  TEXT NOT NULL DEFAULT 'pending',   -- pending|approved|rejected
  ai_status      TEXT NOT NULL DEFAULT 'pending',   -- queued|processing|success|failed|needs_review
  ai_error       TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_photo_assets_client ON photo_assets(client_id);
CREATE INDEX IF NOT EXISTS idx_photo_assets_match ON photo_assets(client_id, match_key);

-- Templates + immutable approved versions (history preserved, C8/C81).
CREATE TABLE IF NOT EXISTS templates (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID REFERENCES clients(id),        -- NULL = global template
  name        TEXT NOT NULL,
  product_kind TEXT NOT NULL DEFAULT 'id_card',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS template_versions (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id  UUID NOT NULL REFERENCES templates(id),
  version      INTEGER NOT NULL,
  design_json  JSONB NOT NULL,                     -- approved design (immutable)
  approved_at  TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (template_id, version)
);

-- Project groups (§17) — grouping students for a proof/order.
CREATE TABLE IF NOT EXISTS project_groups (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id),
  name        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Proofs + reviews (C36) — proof send/review lifecycle.
CREATE TABLE IF NOT EXISTS proofs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id),
  version     INTEGER NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'draft',       -- draft|sent|approved|changes_requested
  watermarked_pdf_url TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS proof_reviews (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  proof_id    UUID NOT NULL REFERENCES proofs(id),
  reviewer_id UUID REFERENCES users(id),
  decision    TEXT NOT NULL,                       -- approved|changes_requested
  tags        JSONB,
  remarks     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Link students to their photo asset (FK now that photo_assets exists).
ALTER TABLE students ADD COLUMN IF NOT EXISTS photo_asset_id UUID REFERENCES photo_assets(id);

COMMIT;
