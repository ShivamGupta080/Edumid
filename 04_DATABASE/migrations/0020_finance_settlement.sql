-- 0020_finance_settlement.sql — Vendor Settlement + Expenses + Period Closing
-- (PRS §3.10/§3.11 C77, C83, C85, with C80/C84 scoping).
--
-- C77 (approved): Super Admin defines settlement rules AND minimum payout
-- thresholds. Each Vendor has a SEPARATE settlement ledger. Platform fees,
-- commissions, refunds and adjustments are DEDUCTED before settlement; only
-- verified, eligible funds are payable. Main Vendors request withdrawals; Sub
-- Vendors request THROUGH their Main Vendor. Super Admin approves platform-level
-- settlements and can HOLD disputed amounts. Reports show gross collections,
-- deductions, net payable and history.
--
-- C83 (approved): Main and Sub Vendors record business expenses (materials,
-- labour, electricity, machinery maintenance, courier, packaging, other), each
-- with amount, date, category, description and supporting document. Expenses are
-- visible ONLY to that Vendor and authorised Super Admins; a Main Vendor CANNOT
-- see a Sub Vendor's internal expenses. Expenses do NOT auto-change invoices /
-- commissions / settlements. Profit reports show revenue, direct costs, operating
-- expenses, commissions and net profit SEPARATELY. Entries and edits audited.
--
-- C85 (approved): Periods are financial year and month. Super Admin closes
-- PLATFORM periods; Main Vendors close their OWN; Sub Vendors can close THEIR OWN
-- period ONLY IF their Main Vendor enables it. Closed periods are read-only for
-- ordinary users. Corrections are ADJUSTMENT ENTRIES — NEVER deletion or silent
-- editing — each recording original transaction, reason, amount, requester,
-- approver and timestamp. Reconciliation reports flag unmatched payments, gateway
-- transactions, invoices, refunds and settlements. Reopening needs approval +
-- audit.
--
-- C80/C84 scoping: separate ledgers (customer payments, vendor collections, sub
-- vendor payables, fees, commissions, refunds, adjustments); reports scoped —
-- Main Vendor sees its OWN + permitted Sub Vendor COMMERCIAL transactions but
-- NEVER a Sub Vendor's INTERNAL expenses (C84).
--
-- The BACKEND (src/modules/finance/settlement.service.ts) enforces every scope,
-- category and gate here; this migration only stores it. NO seed data: settlement
-- rules and minimum payout thresholds are Super Admin configuration (the
-- `settings` store, key `finance.settlement.min_payout_threshold`) entered at
-- runtime, never invented in a migration.
--
-- Sub-Vendor-close modelling (C85) — DOCUMENTED ASSUMPTION: the enabling flag
-- `allow_sub_vendor_close` lives on the MAIN VENDOR's OWN period row in
-- `financial_periods` (scope='vendor', vendor_id = the Main Vendor). A Sub Vendor
-- may close its own period for month M only when its Main Vendor's row for M has
-- allow_sub_vendor_close = TRUE. This keeps the flag per-period, auditable, and
-- scoped to exactly the Main Vendor that owns the Sub Vendor (no global switch).
--
-- Additive only: no existing table/column is dropped or altered. Idempotent
-- (0019 style): CREATE TABLE IF NOT EXISTS + guarded indexes.

-- Each Vendor's SEPARATE settlement ledger (C77). `status` open|pending|
-- approved|paid|held; `disputed_amount` is money a Super Admin has held pending
-- investigation (C77 hold).
CREATE TABLE IF NOT EXISTS vendor_settlement_ledgers (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id         UUID NOT NULL,                       -- owning vendor org (no FK, matches complaints/tasks/0019)
  period            VARCHAR(7) NOT NULL,                 -- 'YYYY-MM' (C85 period)
  gross_collections NUMERIC(14,2) NOT NULL DEFAULT 0,    -- verified customer collections
  deductions        NUMERIC(14,2) NOT NULL DEFAULT 0,    -- platform fees + commissions + refunds + adjustments (C77)
  net_payable       NUMERIC(14,2) NOT NULL DEFAULT 0,    -- verified eligible funds payable (gross - deductions)
  status            VARCHAR(20) NOT NULL DEFAULT 'open', -- open|pending|approved|paid|held
  disputed_amount   NUMERIC(14,2) NOT NULL DEFAULT 0,    -- held by Super Admin (C77)
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (status IN ('open', 'pending', 'approved', 'paid', 'held')),
  CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  UNIQUE (vendor_id, period)
);

-- Withdrawal requests (C77). Main Vendor requests for itself (main_vendor_id
-- NULL); Sub Vendor requests THROUGH its Main Vendor (main_vendor_id = parent).
-- min_payout_threshold is a SNAPSHOT of the platform threshold at request time.
-- Only verified eligible funds are payable, so a request is gated on the ledger's
-- net_payable; it stays `pending` until a Super Admin decides (C77).
CREATE TABLE IF NOT EXISTS withdrawal_requests (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id            UUID NOT NULL,
  main_vendor_id       UUID,                             -- Sub Vendor → its Main Vendor (C77)
  requested_by         UUID REFERENCES users(id),
  amount               NUMERIC(14,2) NOT NULL,
  min_payout_threshold NUMERIC(14,2) NOT NULL,
  status               VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|approved|paid|rejected|held
  disputed_amount      NUMERIC(14,2) NOT NULL DEFAULT 0,       -- held by Super Admin (C77)
  approved_by          UUID REFERENCES users(id),
  rejected_reason      TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  decided_at           TIMESTAMPTZ,
  CHECK (status IN ('pending', 'approved', 'paid', 'rejected', 'held')),
  CHECK (amount > 0)
);

-- Vendor business expenses (C83). Category is EXACTLY the approved list; no
-- invented categories. Soft delete (deleted_at) preserves audit history; expenses
-- NEVER auto-change invoices/commissions/settlements (C83). Visibility is
-- vendor_id-scoped in the backend; a Main Vendor NEVER sees a Sub Vendor's rows.
CREATE TABLE IF NOT EXISTS vendor_expenses (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id       UUID NOT NULL,
  main_vendor_id  UUID,                                  -- Sub Vendor → its Main Vendor (C83)
  category        VARCHAR(20) NOT NULL,
  amount          NUMERIC(14,2) NOT NULL,
  exp_date        DATE NOT NULL,
  description     TEXT,
  document_url    TEXT,
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at      TIMESTAMPTZ,                           -- soft delete (audit history kept)
  CHECK (category IN ('material', 'labour', 'electricity', 'machinery', 'courier', 'packaging', 'other')),
  CHECK (amount > 0)
);

-- Financial periods (C85). scope platform|vendor; a period row is UNIQUE per
-- (scope, vendor_id, period). `allow_sub_vendor_close` is the Main Vendor's flag
-- enabling its Sub Vendors to close their own periods (see modelling note above).
CREATE TABLE IF NOT EXISTS financial_periods (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period                VARCHAR(7) NOT NULL,             -- 'YYYY-MM'
  scope                 VARCHAR(20) NOT NULL,            -- platform|vendor
  vendor_id             UUID,                            -- set when scope='vendor'
  allow_sub_vendor_close BOOLEAN NOT NULL DEFAULT FALSE, -- Main Vendor enables Sub Vendor close (C85)
  is_closed             BOOLEAN NOT NULL DEFAULT FALSE,
  closed_by             UUID REFERENCES users(id),
  closed_at             TIMESTAMPTZ,
  reopened_by           UUID REFERENCES users(id),
  reopened_at           TIMESTAMPTZ,
  CHECK (scope IN ('platform', 'vendor')),
  CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  UNIQUE (scope, vendor_id, period)
);

-- Adjustment entries (C85): corrections to a closed period are APPEND-ONLY — the
-- only sanctioned way to change a closed period. NEVER delete / silent edit. Each
-- row records original_transaction, reason, amount, requester and (nullable)
-- approver + timestamp. `amount` is signed (a negative amount is a downward
-- correction; the sign carries the direction — no invented rule).
CREATE TABLE IF NOT EXISTS adjustment_entries (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period               VARCHAR(7) NOT NULL,
  scope                VARCHAR(20) NOT NULL,             -- platform|vendor
  vendor_id            UUID,                             -- set when scope='vendor'
  original_transaction TEXT NOT NULL,                    -- the original transaction being corrected
  reason               TEXT NOT NULL,                    -- why the correction is needed (C85)
  amount               NUMERIC(14,2) NOT NULL,           -- signed correction amount
  requester_id         UUID REFERENCES users(id),
  approver_id          UUID REFERENCES users(id),
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (scope IN ('platform', 'vendor')),
  CHECK (period ~ '^[0-9]{4}-[0-9]{2}$'),
  CHECK (amount <> 0)
);

-- Indexes (guarded, idempotent): vendor_id / period / status lookups.
CREATE INDEX IF NOT EXISTS idx_vendor_settlement_ledgers_vendor ON vendor_settlement_ledgers(vendor_id, period);
CREATE INDEX IF NOT EXISTS idx_vendor_settlement_ledgers_status ON vendor_settlement_ledgers(status);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_vendor ON withdrawal_requests(vendor_id);
CREATE INDEX IF NOT EXISTS idx_withdrawal_requests_status ON withdrawal_requests(status);
CREATE INDEX IF NOT EXISTS idx_vendor_expenses_vendor ON vendor_expenses(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vendor_expenses_category ON vendor_expenses(vendor_id, category);
CREATE INDEX IF NOT EXISTS idx_vendor_expenses_date ON vendor_expenses(vendor_id, exp_date);
CREATE INDEX IF NOT EXISTS idx_financial_periods_scope ON financial_periods(scope, vendor_id, period);
CREATE INDEX IF NOT EXISTS idx_adjustment_entries_period ON adjustment_entries(period);
CREATE INDEX IF NOT EXISTS idx_adjustment_entries_vendor ON adjustment_entries(vendor_id);
