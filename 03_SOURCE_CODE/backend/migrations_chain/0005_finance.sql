-- 0005_finance.sql — M6 core: invoices + payments + wallet (PRS §17, C8/C81/C87)
-- Issued invoices never silently overwritten (C8/C81). Payment is Successful
-- ONLY on server-verified gateway confirmation; duplicate callbacks ignored (C87).

BEGIN;

-- Invoices (advance | final | partial | credit-note) per triggers in C8.
CREATE TABLE IF NOT EXISTS invoices (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID REFERENCES projects(id),
  client_id    UUID NOT NULL REFERENCES clients(id),
  invoice_no   TEXT NOT NULL UNIQUE,           -- system-generated, never reused
  kind         TEXT NOT NULL,                  -- advance|final|partial|credit_note
  status       TEXT NOT NULL DEFAULT 'draft',  -- draft|issued|paid|partially_paid|void
  amount       NUMERIC(12,2) NOT NULL DEFAULT 0,
  gst_amount   NUMERIC(12,2) NOT NULL DEFAULT 0, -- GST design pending CA (C8/C50)
  currency     TEXT NOT NULL DEFAULT 'INR',
  issued_at    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_invoices_client ON invoices(client_id);

-- Payments (C87 states). gateway_ref dedupes callbacks.
CREATE TABLE IF NOT EXISTS payments (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id   UUID NOT NULL REFERENCES invoices(id),
  amount       NUMERIC(12,2) NOT NULL,
  status       TEXT NOT NULL DEFAULT 'initiated', -- initiated|pending|successful|failed|cancelled
  gateway      TEXT,
  gateway_ref  TEXT UNIQUE,                    -- idempotent callback dedupe
  paid_at      TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_invoice ON payments(invoice_id);

-- Wallet + credit (client balance).
CREATE TABLE IF NOT EXISTS wallets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id   UUID NOT NULL UNIQUE REFERENCES clients(id),
  balance     NUMERIC(12,2) NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMIT;
