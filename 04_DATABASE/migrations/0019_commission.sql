-- 0019_commission.sql — Commission + Sales Person (PRS §3.11 C71/C72, C84).
-- C71 (approved): Super Admin defines platform commission rules AND maximum
-- rates; Main Vendors configure Sales Person commissions WITHIN those limits
-- (percentage or fixed per product). Commission EXCLUDES GST, cancelled items
-- and refunded amounts, and becomes PAYABLE only after delivery AND verified
-- customer payment. Refunds reverse/adjust commission. Super Admin approves
-- platform payouts; Main Vendors approve their Sales Persons' payouts within
-- limits. Reports cover Sales Person earnings, Vendor commissions, pending
-- payouts and completed settlements.
-- C72 (approved): every Sales Person is linked to a specific Main Vendor or an
-- authorised Sub Vendor. Commission is earned ONLY on orders ATTRIBUTED to that
-- person; attribution is recorded at order creation/assignment. Unattributed
-- orders earn NONE. Reassignment keeps the ORIGINAL attribution unless an
-- authorised change is approved with a reason + audit history. Main Vendors see
-- their OWN Sales Persons; Super Admin sees all.
--
-- The BACKEND (commission.service.ts) enforces every scope/limit here; this
-- migration only stores it. NO seed data: commission rules are Super Admin
-- configuration entered at runtime, never invented in a migration.
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0018 style): CREATE TABLE IF NOT EXISTS + guarded indexes.

-- Super Admin platform rules + max rates, and a Main Vendor's own rule overrides
-- (scope = 'vendor'), each within the platform max_rate (C71).
CREATE TABLE IF NOT EXISTS commission_rules (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope      VARCHAR(20) NOT NULL,             -- platform|vendor
  vendor_id  UUID,                             -- set only when scope='vendor'
  type       VARCHAR(10) NOT NULL,             -- percent|fixed
  rate       NUMERIC(12,4) NOT NULL,           -- percent value OR fixed amount (excl. GST)
  max_rate   NUMERIC(12,4),                    -- platform cap; a vendor rate must not exceed it (C71)
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  set_by     UUID REFERENCES users(id),        -- Super Admin (platform) / vendor admin (vendor)
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (scope IN ('platform', 'vendor')),
  CHECK (type IN ('percent', 'fixed')),
  CHECK (rate >= 0),
  CHECK (max_rate IS NULL OR max_rate >= 0)
);

-- A Sales Person linked to a specific Main Vendor or authorised Sub Vendor (C72).
CREATE TABLE IF NOT EXISTS sales_persons (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id      UUID NOT NULL,                 -- owning vendor org (main or sub) — no FK, matches complaints/tasks
  main_vendor_id UUID,                          -- resolved Main Vendor (NULL when the person IS on a Main Vendor)
  name           VARCHAR(200) NOT NULL,
  email          VARCHAR(200),
  status         VARCHAR(20) NOT NULL DEFAULT 'active', -- active|inactive
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at     TIMESTAMPTZ,
  CHECK (status IN ('active', 'inactive'))
);

-- A Main Vendor's Sales Person commission config, WITHIN the platform limits (C71).
CREATE TABLE IF NOT EXISTS sales_person_commissions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id       UUID NOT NULL,
  sales_person_id UUID NOT NULL REFERENCES sales_persons(id) ON DELETE CASCADE,
  type            VARCHAR(10) NOT NULL,          -- percent|fixed
  rate            NUMERIC(12,4) NOT NULL,
  max_rate        NUMERIC(12,4),                 -- cap inherited/overridden from the platform rule
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (type IN ('percent', 'fixed')),
  CHECK (rate >= 0),
  CHECK (max_rate IS NULL OR max_rate >= 0)
);

-- Per-order commission. amount_excl_gst EXCLUDES GST; cancelled items and
-- refunded amounts are removed BEFORE the rate is applied; status becomes
-- 'payable' ONLY once the order is delivered AND the customer payment is
-- verified (C71). Attribution is recorded at order creation/assignment (C72):
-- an order with NO attribution row earns none, and a reassignment records the
-- reason + attributed_by + attribution_changed_at (audited).
CREATE TABLE IF NOT EXISTS order_commissions (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id               UUID NOT NULL,          -- print_orders / ecommerce order (no FK; matches complaints/tasks)
  client_id              UUID,                   -- school tenant of the order, when known
  sales_person_id        UUID REFERENCES sales_persons(id) ON DELETE SET NULL,
  amount_excl_gst        NUMERIC(12,2) NOT NULL DEFAULT 0, -- GST removed, cancelled + refunded excluded
  commission_amount      NUMERIC(12,2) NOT NULL DEFAULT 0,
  status                 VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|payable|paid|reversed
  computed_at            TIMESTAMPTZ,
  paid_at                TIMESTAMPTZ,
  reversed_at            TIMESTAMPTZ,
  attribution_reason     TEXT,
  attributed_by          UUID REFERENCES users(id),
  attribution_changed_at TIMESTAMPTZ,            -- set ONLY on an approved reassignment (C72)
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status IN ('pending', 'payable', 'paid', 'reversed')),
  -- C72: an unattributed order cannot carry a commission amount.
  CHECK (sales_person_id IS NOT NULL OR commission_amount = 0)
);

CREATE INDEX IF NOT EXISTS idx_order_commissions_order ON order_commissions(order_id);
CREATE INDEX IF NOT EXISTS idx_order_commissions_sales_person ON order_commissions(sales_person_id);
CREATE INDEX IF NOT EXISTS idx_order_commissions_status ON order_commissions(status);
CREATE INDEX IF NOT EXISTS idx_sales_persons_vendor ON sales_persons(vendor_id);
CREATE INDEX IF NOT EXISTS idx_commission_rules_scope ON commission_rules(scope, vendor_id);
CREATE INDEX IF NOT EXISTS idx_sales_person_commissions_sp ON sales_person_commissions(sales_person_id);
