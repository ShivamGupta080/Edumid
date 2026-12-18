-- 0067 — Principal app BW1 (school / principal scope) — additive, idempotent.
--
-- Serves the 6 blocking gaps the Principal prototype exposes (matrix §9 rows
-- 10 attalerts · 19 formset · 28 social · 30 activity · 34 requests ·
-- 35 newrequest · 39 checkout):
--
--   1. client_order_requests   — school-raised order requests
--                                (GET/POST /client/requests). Pending until a
--                                Principal approves it into a print order.
--   2. client_order_checkouts  — school checkout orders (POST /client/orders):
--                                the cart + delivery address + payment method
--                                that the prototype's 5-step flow collects, next
--                                to the real projects/print_orders row it creates.
--   3. attendance_alert_settings — per-campus SMS/call alert configuration
--                                (GET/PUT /school/attendance-alerts).
--   4. attendance_alert_log    — the send log behind
--                                GET /school/attendance-alerts/log. No sender
--                                writes here yet, so the read is honestly empty
--                                until an SMS/call integration exists.
--   5. client_request_no_seq   — race-safe OR-<n> request numbers.
--
-- Recognition (GET /school/recognition) gets NO table: no achievement/recognition
-- data source exists in EdumID today, so the route answers an explicit
-- honest-empty (meta.available = false) instead of inventing a feed. The route
-- already reads `school_recognitions` when such a table is ever approved, so no
-- migration is needed on that day.
--
-- Nothing here alters an existing object; every statement is CREATE ... IF NOT
-- EXISTS / guarded DO blocks, so a re-run is a no-op.

-- ── 1. School-raised order requests (GET/POST /client/requests) ─────────────
CREATE TABLE IF NOT EXISTS client_order_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES clients(id),
  request_no    TEXT NOT NULL,
  status        VARCHAR(16) NOT NULL DEFAULT 'pending',
  items         JSONB NOT NULL DEFAULT '[]'::jsonb,
  note          TEXT,
  total_amount  NUMERIC(12,2),
  currency      VARCHAR(3) NOT NULL DEFAULT 'INR',
  raised_by     UUID REFERENCES users(id),
  decided_by    UUID REFERENCES users(id),
  decided_at    TIMESTAMPTZ,
  decision_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- status set widened only through this guarded ADD (a stray legacy row cannot
-- abort the migration: check_violation is swallowed).
DO $$
BEGIN
  ALTER TABLE client_order_requests
    ADD CONSTRAINT client_order_requests_status_check
    CHECK (status IN ('pending','approved','rejected','cancelled'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN check_violation THEN NULL;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_client_order_requests_no
  ON client_order_requests (request_no);
CREATE INDEX IF NOT EXISTS idx_client_order_requests_client
  ON client_order_requests (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_order_requests_status
  ON client_order_requests (client_id, status);

-- Race-safe request numbers (OR-1001, OR-1002, ...), mirroring invoice_no_seq.
CREATE SEQUENCE IF NOT EXISTS client_request_no_seq START 1001;

-- ── 2. School checkout orders (POST /client/orders) ────────────────────────
CREATE TABLE IF NOT EXISTS client_order_checkouts (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id      UUID NOT NULL REFERENCES clients(id),
  project_id     UUID REFERENCES projects(id),
  print_order_id UUID REFERENCES print_orders(id),
  order_no       TEXT NOT NULL,
  status         VARCHAR(16) NOT NULL DEFAULT 'draft',
  items          JSONB NOT NULL DEFAULT '[]'::jsonb,
  address        JSONB NOT NULL DEFAULT '{}'::jsonb,
  payment_method VARCHAR(16) NOT NULL DEFAULT 'cod',
  subtotal       NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount   NUMERIC(12,2) NOT NULL DEFAULT 0,
  currency       VARCHAR(3) NOT NULL DEFAULT 'INR',
  note           TEXT,
  created_by     UUID REFERENCES users(id),
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

DO $$
BEGIN
  ALTER TABLE client_order_checkouts
    ADD CONSTRAINT client_order_checkouts_payment_method_check
    CHECK (payment_method IN ('upi','card','netbank','cod'));
EXCEPTION
  WHEN duplicate_object THEN NULL;
  WHEN check_violation THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_client_order_checkouts_client
  ON client_order_checkouts (client_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_client_order_checkouts_order
  ON client_order_checkouts (print_order_id);

-- ── 3. Attendance alert settings (GET/PUT /school/attendance-alerts) ───────
-- One configuration row per campus (prototype: master + per-status toggles +
-- channels + SMS/summary time + quiet hours + SMS branding).
CREATE TABLE IF NOT EXISTS attendance_alert_settings (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id  UUID NOT NULL REFERENCES clients(id),
  settings   JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_attendance_alert_settings_client
  ON attendance_alert_settings (client_id);

-- ── 4. Attendance alert send log (GET /school/attendance-alerts/log) ───────
-- Append-only record of what a future SMS/call sender actually sent. Empty
-- today — the read must therefore answer honestly (0 rows), never a sample.
CREATE TABLE IF NOT EXISTS attendance_alert_log (
  id           BIGSERIAL PRIMARY KEY,
  client_id    UUID NOT NULL REFERENCES clients(id),
  student_id   UUID REFERENCES students(id),
  status       VARCHAR(16),
  channel      VARCHAR(16),
  phone_masked TEXT,
  sent_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  meta         JSONB
);

CREATE INDEX IF NOT EXISTS idx_attendance_alert_log_client
  ON attendance_alert_log (client_id, sent_at DESC);
