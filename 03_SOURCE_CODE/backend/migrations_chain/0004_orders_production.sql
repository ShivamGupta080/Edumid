-- 0004_orders_production.sql — M5 core: quotes, print orders, production jobs (PRS §17, §2.3)
-- Separate state machines (§2.3): Project | Quote | Print Order | Production Job.
-- Four distinct audited actions (§3.7): quote-accept, print-order-confirm,
-- production-release, print-start — each recorded in audit_events by app layer.

BEGIN;

-- Quote (separate state machine). Acceptance is a distinct audited action (C18).
CREATE TABLE IF NOT EXISTS quotes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id),
  version     INTEGER NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'draft',  -- draft|sent|accepted|rejected|expired
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency    TEXT NOT NULL DEFAULT 'INR',
  accepted_at TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quotes_project ON quotes(project_id);
CREATE TABLE IF NOT EXISTS quote_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  quote_id    UUID NOT NULL REFERENCES quotes(id),
  description TEXT NOT NULL,
  qty         INTEGER NOT NULL,
  unit_price  NUMERIC(12,2) NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Print Order (separate state machine; order_no system-generated, versioned).
CREATE TABLE IF NOT EXISTS print_orders (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID NOT NULL REFERENCES projects(id),
  quote_id    UUID REFERENCES quotes(id),
  order_no    TEXT NOT NULL UNIQUE,           -- system-generated (like vendor_code)
  version     INTEGER NOT NULL DEFAULT 1,
  status      TEXT NOT NULL DEFAULT 'draft',  -- draft|confirmed|released|printing|completed|closed
  confirmed_at TIMESTAMPTZ,
  released_at TIMESTAMPTZ,
  render_manifest_url TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_print_orders_project ON print_orders(project_id);

-- Production Job + stage events (separate state machine; stages distinct).
CREATE TABLE IF NOT EXISTS production_jobs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  print_order_id UUID NOT NULL REFERENCES print_orders(id),
  status        TEXT NOT NULL DEFAULT 'pending', -- pending|released|in_progress|qc|completed
  released_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS production_stage_events (
  id           BIGSERIAL PRIMARY KEY,
  job_id       UUID NOT NULL REFERENCES production_jobs(id),
  stage        TEXT NOT NULL,   -- prepress|printing|cutting|lamination|qc|packing|dispatch
  status       TEXT NOT NULL,   -- started|completed|failed
  operator_id  UUID REFERENCES users(id),
  meta         JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_stage_events_job ON production_stage_events(job_id, created_at);

-- QC records (C31).
CREATE TABLE IF NOT EXISTS qc_records (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id       UUID NOT NULL REFERENCES production_jobs(id),
  failure_code TEXT,
  failed_qty   INTEGER,
  evidence     JSONB,
  disposition  TEXT,             -- reprint|accept|scrap
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
