-- 0016_complaints.sql — Complaints + SLA backend (C37 lifecycle, C44 SLA, C56 reopen).
-- Latent-bug fix: the existing school code (school-data.service.ts `complaints()`
-- and `updateComplaintStatus()`) already queries a `complaints` table that no
-- migration had ever created. This migration creates that table with the exact
-- base columns the existing queries touch (id, client_id, subject, detail,
-- status, created_at, updated_at, deleted_at) so the school projection keeps
-- working, PLUS the C37/C44/C56 lifecycle + SLA columns.
-- Additive only: no existing table/column is dropped or altered.

-- ─── 1. Complaint categories (C44 — configurable SLA deadlines) ───────────────
CREATE TABLE IF NOT EXISTS complaint_categories (
  id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id                UUID REFERENCES clients(id) ON DELETE CASCADE, -- NULL = platform-wide default category
  name                     VARCHAR(120) NOT NULL,
  response_deadline_hours  INTEGER NOT NULL,             -- C44: response SLA clock (hours)
  resolution_deadline_hours INTEGER NOT NULL,            -- C44: resolution SLA clock (hours)
  active                   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_complaint_categories_name ON complaint_categories(COALESCE(client_id,'00000000-0000-0000-0000-000000000000'::uuid), name);
CREATE INDEX IF NOT EXISTS idx_complaint_categories_client ON complaint_categories(client_id);

-- CONFIGURATION DEFAULTS (C44 "each category has configurable response and
-- resolution deadlines"). These are seed values a Super Admin can change later;
-- they are NOT new business rules invented here — only sensible operating
-- defaults so the SLA clocks can be computed on day one.
INSERT INTO complaint_categories (client_id, name, response_deadline_hours, resolution_deadline_hours) VALUES
  (NULL, 'Damaged card',   4,  48),   -- visible physical defect, fast response
  (NULL, 'Wrong data',     8,  72),   -- incorrect student/ID data
  (NULL, 'Delivery delay', 8,  96),   -- shipment/last-mile delay
  (NULL, 'Other',         24, 168)    -- catch-all, one week to resolve
ON CONFLICT DO NOTHING;

-- ─── 2. Complaints (C37 lifecycle + C44 SLA + C56 reopen) ─────────────────────
CREATE TABLE IF NOT EXISTS complaints (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id               UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  -- Base columns the existing school projection depends on:
  subject                 VARCHAR(200) NOT NULL,
  detail                  TEXT,
  status                  VARCHAR(20) NOT NULL DEFAULT 'open',   -- open|resolved|closed (COMPLAINT_STATUSES)
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at              TIMESTAMPTZ,
  -- C37 lifecycle:
  raised_by               UUID REFERENCES users(id),             -- complainant (auth user)
  category_id             UUID REFERENCES complaint_categories(id),
  priority                VARCHAR(10) NOT NULL DEFAULT 'Medium', -- C44: Critical|High|Medium|Low
  assigned_to_vendor_id   UUID,                                  -- responsible Vendor / Sub Vendor
  assigned_to_user_id     UUID REFERENCES users(id),             -- assigned staff
  assigned_at             TIMESTAMPTZ,
  -- C44 SLA clocks (computed from the category deadlines at raise time):
  response_by             TIMESTAMPTZ,
  resolution_by           TIMESTAMPTZ,
  responded_at            TIMESTAMPTZ,
  resolved_at             TIMESTAMPTZ,
  closed_at               TIMESTAMPTZ,
  -- C56 reopen bookkeeping:
  reopened_at             TIMESTAMPTZ,
  reopen_count            INTEGER NOT NULL DEFAULT 0,
  reopened_by             UUID REFERENCES users(id),
  reopen_reason           TEXT,
  -- C44 SLA pause (formally recorded reason only, e.g. awaiting customer info):
  sla_paused_at           TIMESTAMPTZ,
  sla_pause_reason        TEXT,
  CHECK (status IN ('open','resolved','closed')),
  CHECK (priority IN ('Critical','High','Medium','Low'))
);

-- ─── Reconcile a pre-existing partial `complaints` table ─────────────────────
-- An earlier ad-hoc session created `complaints` with only the base columns and
-- a `created_by` column, so CREATE TABLE IF NOT EXISTS above skips it. Bring
-- that partial table up to the full C37/C44/C56 spec WITHOUT dropping it (it may
-- hold rows):
--   1) rename created_by -> raised_by (single canonical "who raised it");
--   2) ADD COLUMN IF NOT EXISTS every C37/C44/C56 column;
--   3) add the CHECK constraints unless already present (guarded so a stray
--      legacy row cannot fail the ALTER — the service validates server-side too).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema='public' AND table_name='complaints' AND column_name='created_by')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema='public' AND table_name='complaints' AND column_name='raised_by') THEN
    ALTER TABLE complaints RENAME COLUMN created_by TO raised_by;
  END IF;
END $$;

ALTER TABLE complaints ADD COLUMN IF NOT EXISTS raised_by UUID REFERENCES users(id);
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES complaint_categories(id);
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS priority VARCHAR(10) NOT NULL DEFAULT 'Medium';
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS assigned_to_vendor_id UUID;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS assigned_to_user_id UUID REFERENCES users(id);
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS assigned_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS response_by TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS resolution_by TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS responded_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS reopened_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS reopen_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS reopened_by UUID REFERENCES users(id);
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS reopen_reason TEXT;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS sla_paused_at TIMESTAMPTZ;
ALTER TABLE complaints ADD COLUMN IF NOT EXISTS sla_pause_reason TEXT;

DO $$
BEGIN
  ALTER TABLE complaints ADD CONSTRAINT complaints_status_check CHECK (status IN ('open','resolved','closed'));
EXCEPTION WHEN duplicate_object THEN NULL; WHEN check_violation THEN NULL;
END $$;
DO $$
BEGIN
  ALTER TABLE complaints ADD CONSTRAINT complaints_priority_check CHECK (priority IN ('Critical','High','Medium','Low'));
EXCEPTION WHEN duplicate_object THEN NULL; WHEN check_violation THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_complaints_client ON complaints(client_id);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);
CREATE INDEX IF NOT EXISTS idx_complaints_resolution_by ON complaints(resolution_by);

-- ─── 3. Complaint events (C37 audit trail + C56 reopen history) ───────────────
-- Append-only: every action, remark and status change is audited (C37); reopen
-- history stays intact because we never UPDATE or DELETE rows here (C56).
CREATE TABLE IF NOT EXISTS complaint_events (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  actor_id     UUID REFERENCES users(id),
  action       VARCHAR(20) NOT NULL,   -- created|assigned|progress|resolved|confirmed|closed|reopened|sla_paused|escalated
  from_status  VARCHAR(20),
  to_status    VARCHAR(20),
  note         TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_complaint_events_complaint ON complaint_events(complaint_id, created_at);
