-- 0022_public_commerce.sql — Public eCommerce (C67 / C79 / C82 / C87, PRS §7/§16).
-- A tiny bridge table between the public website and the internal order
-- (print_orders / projects / clients). The internal tables are REUSED — the
-- public order is a normal print order created under the Default Main Vendor
-- retail subsidiary (C67/C79); this table only carries the public-facing
-- tracking token, payment state and idempotency key.
--
--   • public_ref        — opaque tracking token (never a guessable DB id, §20.2)
--   • order_id          — the internal print_orders row (the handoff target)
--   • vendor_id         — the retail subsidiary (seller of record, C79)
--   • amount_total      — cart total (public rate × qty)
--   • advance_amount    — C82 default 50% advance
--   • payment_status    — Initiated/Pending/Successful/Failed/Cancelled (C87);
--                         the checkout writes 'initiated' ONLY — a payment is
--                         Successful only via the server-verified webhook.
--   • idempotency_key   — §20.1 replay safety (a duplicate checkout is a no-op)
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0018/0019 style): CREATE TABLE IF NOT EXISTS + guarded indexes.

BEGIN;

CREATE TABLE IF NOT EXISTS public_orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  public_ref      TEXT NOT NULL UNIQUE,                 -- opaque tracking token
  order_id        UUID NOT NULL REFERENCES print_orders(id),
  project_id      UUID REFERENCES projects(id),
  client_id       UUID NOT NULL REFERENCES clients(id),
  vendor_id       UUID NOT NULL REFERENCES vendors(id), -- retail subsidiary (C67)
  amount_total    NUMERIC(12,2) NOT NULL DEFAULT 0,
  advance_amount  NUMERIC(12,2) NOT NULL DEFAULT 0,     -- C82 50% advance
  payment_status  TEXT NOT NULL DEFAULT 'initiated',    -- initiated|pending|successful|failed|cancelled (C87)
  payment_link    TEXT,                                 -- C81 Payment Link URL
  payment_ref     TEXT,                                 -- gateway reference (set by webhook)
  idempotency_key TEXT UNIQUE,                          -- §20.1 replay safety
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (payment_status IN ('initiated','pending','successful','failed','cancelled'))
);

CREATE INDEX IF NOT EXISTS idx_public_orders_order ON public_orders(order_id);
CREATE INDEX IF NOT EXISTS idx_public_orders_client ON public_orders(client_id);
CREATE INDEX IF NOT EXISTS idx_public_orders_vendor ON public_orders(vendor_id);
CREATE INDEX IF NOT EXISTS idx_public_orders_status ON public_orders(payment_status);

COMMIT;
