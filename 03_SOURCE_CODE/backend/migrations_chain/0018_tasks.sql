-- 0018_tasks.sql — Vendor Tasks + C51 client visibility (PRS §3.8, C51).
-- C51 (approved): the Principal and authorised school users see project
-- milestones, progress and pending actions that need THEM (client_visible =
-- TRUE). Internal Vendor tasks, staff assignments, discussions and
-- confidential notes (notes) stay HIDDEN from a client scope. Main Vendor and
-- Sub Vendor see internal tasks per permissions; Super Admin sees everything.
-- The BACKEND enforces this (tasks.service.ts); this migration only stores it.
--
-- §5.7 notification category "Task deadlines, overdue tasks and blockers" is
-- covered by `deadline`, `is_blocker` and the overdue query (deadline < now()
-- AND status <> 'done').
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0016 style): CREATE TABLE IF NOT EXISTS + guarded indexes.

CREATE TABLE IF NOT EXISTS tasks (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  project_id            UUID REFERENCES projects(id) ON DELETE SET NULL,  -- milestone / progress context
  order_id              UUID REFERENCES print_orders(id) ON DELETE SET NULL,
  title                 VARCHAR(200) NOT NULL,
  detail                TEXT,
  status                VARCHAR(20) NOT NULL DEFAULT 'todo',  -- todo|in_progress|done|blocked
  priority              VARCHAR(10) NOT NULL DEFAULT 'Medium', -- Critical|High|Medium|Low
  deadline              TIMESTAMPTZ,                           -- §5.7 overdue tasks
  client_visible        BOOLEAN NOT NULL DEFAULT FALSE,        -- C51: a milestone / pending action the school may see
  notes                 TEXT,                                  -- INTERNAL — never returned to a client scope (C51)
  assigned_to_vendor_id UUID,                                  -- responsible Vendor / Sub Vendor (no FK, matches complaints)
  assigned_to_user_id   UUID REFERENCES users(id),             -- assigned staff
  created_by            UUID REFERENCES users(id),             -- task author
  is_blocker            BOOLEAN NOT NULL DEFAULT FALSE,        -- §5.7 blockers
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at            TIMESTAMPTZ,
  -- The ONLY approved statuses and priorities (do NOT invent beyond these):
  CHECK (status IN ('todo', 'in_progress', 'done', 'blocked')),
  CHECK (priority IN ('Critical', 'High', 'Medium', 'Low'))
);

CREATE INDEX IF NOT EXISTS idx_tasks_client ON tasks(client_id);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_deadline ON tasks(deadline);
CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
