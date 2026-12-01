-- 0025_ops_sla_stages.sql — C44 SLA config/timers/escalation + C45 finishing
-- stages + C46 dispatch authority/readiness (gap-fill for the existing
-- complaints / orders / delivery modules).
--
-- GAP THIS FILLS (read from the existing code, not invented):
--   • complaints.service.ts computes the C44 clocks from `complaint_categories`
--     (per-CATEGORY deadlines) and exposes pause columns + an SLA report, but
--     there is NO per category+PRIORITY configurable deadline table, NO SLA
--     pause/resume/escalate endpoint state and NO escalation-history store.
--   • orders.service.ts records only the `printing` stage; there is NO operator
--     assignment or progress record for the four finishing stages lamination /
--     cutting / assembly / packing (C45).
--   • deliveries.service.ts marks ready-for-dispatch and records shipments, but
--     stores neither the C46 readiness verification (QC approved / packed qty /
--     docs ok) nor an explicit dispatched-vs-pending dispatch record keyed on
--     the order (C46).
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0016/0022 style): CREATE TABLE IF NOT EXISTS + guarded indexes/constraints.

BEGIN;

-- ─── 1. complaint_sla_configs (C44 — deadlines per category + priority) ───────
-- The approved rule: "Each category has configurable response and resolution
-- deadlines. Priorities: Critical, High, Medium, Low." This table is the
-- category×priority matrix those deadlines live in. No default deadlines are
-- seeded here — C44 does not specify numeric per-priority values and inventing
-- them is out of scope (the existing complaint_categories defaults remain the
-- day-one source until a Super Admin configures this matrix).
CREATE TABLE IF NOT EXISTS complaint_sla_configs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category                VARCHAR(50) NOT NULL,
  priority                VARCHAR(20) NOT NULL,
  response_deadline_h     INTEGER NOT NULL,
  resolution_deadline_h   INTEGER NOT NULL,
  active                  BOOLEAN NOT NULL DEFAULT TRUE,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (priority IN ('critical','high','medium','low')),
  CHECK (response_deadline_h >= 0),
  CHECK (resolution_deadline_h >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_complaint_sla_configs_cat_pri
  ON complaint_sla_configs(category, priority);
CREATE INDEX IF NOT EXISTS idx_complaint_sla_configs_category
  ON complaint_sla_configs(category);

-- ─── 2. complaint_sla_state (C44 — timers + pause + escalation) ───────────────
-- One row per complaint. `paused_at` / `pause_reason` / `pause_started_at` /
-- `resumed_at` implement the C44 rule that timers pause only for a FORMALLY
-- RECORDED reason (e.g. awaiting customer information) — pause without a reason
-- is rejected in the service, not by the schema. Escalation history is JSONB so
-- the append-only audit trail stays queryable without a join.
CREATE TABLE IF NOT EXISTS complaint_sla_state (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id         UUID NOT NULL REFERENCES complaints(id) ON DELETE CASCADE,
  response_deadline_at TIMESTAMPTZ,
  resolution_deadline_at TIMESTAMPTZ,
  paused_at            TIMESTAMPTZ,
  pause_reason         TEXT,
  pause_started_at     TIMESTAMPTZ,
  resumed_at           TIMESTAMPTZ,
  is_overdue           BOOLEAN NOT NULL DEFAULT FALSE,
  escalated_to         UUID,
  escalated_at         TIMESTAMPTZ,
  escalation_history   JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_complaint_sla_state_complaint
  ON complaint_sla_state(complaint_id);
CREATE INDEX IF NOT EXISTS idx_complaint_sla_state_complaint
  ON complaint_sla_state(complaint_id);
CREATE INDEX IF NOT EXISTS idx_complaint_sla_state_overdue
  ON complaint_sla_state(is_overdue);

-- ─── 3. stage_assignments (C45 — PM assigns an operator to a stage) ───────────
CREATE TABLE IF NOT EXISTS stage_assignments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID NOT NULL REFERENCES print_orders(id) ON DELETE CASCADE,
  stage        VARCHAR(20) NOT NULL,
  operator_id  UUID NOT NULL REFERENCES users(id),
  assigned_by  UUID REFERENCES users(id),   -- the Production Manager (C45)
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (stage IN ('lamination','cutting','assembly','packing'))
);
CREATE INDEX IF NOT EXISTS idx_stage_assignments_order
  ON stage_assignments(order_id);
CREATE INDEX IF NOT EXISTS idx_stage_assignments_stage
  ON stage_assignments(stage);
CREATE INDEX IF NOT EXISTS idx_stage_assignments_operator
  ON stage_assignments(operator_id);

-- ─── 4. stage_progress (C45 — operator records start/completion/qty/remarks/
--      wastage). Each progress row belongs to exactly one assignment; the
--      service enforces that only the ASSIGNED operator can write it.
CREATE TABLE IF NOT EXISTS stage_progress (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES stage_assignments(id) ON DELETE CASCADE,
  started_at    TIMESTAMPTZ,
  completed_at  TIMESTAMPTZ,
  quantity      INTEGER,
  remarks       TEXT,
  wastage       INTEGER,
  recorded_by   UUID REFERENCES users(id),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (quantity IS NULL OR quantity >= 0),
  CHECK (wastage IS NULL OR wastage >= 0)
);
CREATE INDEX IF NOT EXISTS idx_stage_progress_assignment
  ON stage_progress(assignment_id);

-- ─── 5. dispatch_readiness (C46 — Ready for Dispatch verification) ────────────
-- Only an authorised Production Manager marks an order ready, after verifying
-- QC approval + packed quantity + dispatch documents (C46).
CREATE TABLE IF NOT EXISTS dispatch_readiness (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          UUID NOT NULL REFERENCES print_orders(id) ON DELETE CASCADE,
  marked_ready_by   UUID REFERENCES users(id),
  marked_ready_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  qc_approved       BOOLEAN NOT NULL DEFAULT FALSE,
  packed_quantity   INTEGER,
  dispatch_docs_ok  BOOLEAN NOT NULL DEFAULT FALSE,
  CHECK (packed_quantity IS NULL OR packed_quantity >= 0)
);
CREATE INDEX IF NOT EXISTS idx_dispatch_readiness_order
  ON dispatch_readiness(order_id);

-- ─── 6. dispatch_records (C46 — courier/tracking/date/parcel + partial qty) ───
-- Partial dispatch records dispatched + pending quantities SEPARATELY (C46).
CREATE TABLE IF NOT EXISTS dispatch_records (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             UUID NOT NULL REFERENCES print_orders(id) ON DELETE CASCADE,
  courier              TEXT,
  tracking_number      TEXT,
  dispatch_date        DATE,
  parcel_details       TEXT,
  dispatched_quantity  INTEGER,
  pending_quantity     INTEGER,
  recorded_by          UUID REFERENCES users(id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (dispatched_quantity IS NULL OR dispatched_quantity >= 0),
  CHECK (pending_quantity IS NULL OR pending_quantity >= 0)
);
CREATE INDEX IF NOT EXISTS idx_dispatch_records_order
  ON dispatch_records(order_id);

COMMIT;
