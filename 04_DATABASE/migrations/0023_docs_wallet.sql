-- 0023_docs_wallet.sql — Financial Documents + Refunds + Client Wallet
-- (PRS §3.11 C81, §3.10 C70/C76; GST invoice timing/treatment C8/C50/C86 still
-- needs professional validation — amounts are RECORDED here, never filed.)
--
-- Additive + idempotent (0019/0021 style): CREATE TABLE IF NOT EXISTS + guarded
-- indexes. No existing table or column is dropped or altered. NO SEED DATA:
-- wallet/credit limits and refund caps are Super Admin + Main Vendor policy
-- entered at RUNTIME (C76), never invented here.
--
-- C81 (financial documents): SIX distinct document types, each with a UNIQUE
-- number + ISSUE DATE, naming its LEGAL ISSUER + CUSTOMER, keeping its HISTORY.
--   quotation      — commercial offer
--   proforma       — payment request issued AFTER quote acceptance (NOT a tax invoice)
--   tax_invoice    — official sales invoice under the SELLER's own GST rules (C78/C86)
--   payment_receipt— receipt for a VERIFIED advance/partial/final payment (NOT a tax invoice)
--   credit_note    — approved refund/reduction; ALWAYS references the original invoice
--   payment_link   — collection of a specified amount
-- Quotations, proformas and receipts are NEVER substitutes for a tax invoice
-- (C81); the BACKEND (docs-wallet.service.ts) enforces this — a tax_invoice row
-- is only ever created through the tax-invoice path and a credit_note must point
-- at an existing invoice document. Issued documents are never overwritten (C81);
-- corrections go through credit/debit notes (C8/C85).
--
-- C70 (refund + credit-note authority): Super Admin approves refunds of ANY
-- amount. A Main Vendor approves refunds for its DIRECT clients WITHIN Super
-- Admin limits (wallet_policies.max_refund_limit). A Sub Vendor SUBMITS its
-- refund requests to its Main Vendor. An ACCOUNTANT prepares/processes approved
-- refunds but CANNOT approve their own requests. Approved reasons only:
--   cancellation | duplicate_payment | overpayment | defective_service | undelivered_order
-- Credit notes reference the original invoice; ONLINE refunds need gateway
-- verification before they may be marked processed. Requester, approver, amount,
-- reason, transaction reference and status are all recorded.
--
-- C76 (client wallet / credit): each client has a SEPARATE wallet LEDGER. Top-ups
-- come from online payments, AUTHORISED manual entries and APPROVED advance /
-- excess payments, each carrying a transaction reference + verification status.
-- Approved orders/invoices can DEDUCT from the wallet. Super Admin sets the
-- PLATFORM wallet/credit policy; Main Vendors set CLIENT limits WITHIN it; Sub
-- Vendors follow their Main Vendor. Orders above available balance + permitted
-- credit are BLOCKED from production until paid/authorised (enforced server-side
-- by DocsWalletService.check). The wallet is an ACCOUNTING LEDGER, NOT
-- withdrawable cash — there is no withdrawal path from wallet_ledgers.
--
-- Cross-module references (clients/vendors/users/invoices) carry NO FK by design,
-- matching the complaints / tasks / commission / reprint precedent (0016/0018/
-- 0019/0021): these modules must stay independently deployable.

-- ─── C81 financial documents (six types, unique number, issuer+customer, history) ──
CREATE TABLE IF NOT EXISTS financial_documents (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id              UUID NOT NULL,                 -- the customer tenant (clients.id)
  vendor_id              UUID,                          -- the LEGAL SELLER (vendors.id), per C78/C81
  type                   VARCHAR(20) NOT NULL,
    CHECK (type IN ('quotation','proforma','tax_invoice','payment_receipt','credit_note','payment_link')),
  doc_no                 VARCHAR(60) NOT NULL UNIQUE,   -- C81: unique number, never reused
  issue_date             DATE NOT NULL,                 -- C81: issue date
  legal_issuer_name      VARCHAR(200) NOT NULL,         -- C81/C78: names its legal issuer
  legal_issuer_gstin     VARCHAR(20),                   -- seller GSTIN (GST pending CA validation, C50)
  customer_name          VARCHAR(200) NOT NULL,         -- C81: names its customer
  customer_gstin         VARCHAR(20),                   -- buyer GSTIN (nullable)
  amount_excl_gst        NUMERIC(14,2) NOT NULL DEFAULT 0,
  gst_amount             NUMERIC(14,2) NOT NULL DEFAULT 0,  -- GST design pending CA (C8/C50)
  total_amount           NUMERIC(14,2) NOT NULL DEFAULT 0,  -- amount_excl_gst + gst_amount
  currency               VARCHAR(8) NOT NULL DEFAULT 'INR',
  references_document_id UUID,                          -- C81: a credit_note references the ORIGINAL invoice
  status                 VARCHAR(20) NOT NULL DEFAULT 'issued',
    CHECK (status IN ('draft','issued','accepted','paid','partially_paid','cancelled','adjusted','expired')),
  created_by             UUID,                          -- users.id (issuing user)
  created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at             TIMESTAMPTZ                    -- soft delete; an issued doc is never silently removed (C81)
);

-- C81 history: every action on a document (issue/accept/pay/adjust/credit/cancel)
-- is appended, never edited. actor_id carries no FK (matches audit_events).
CREATE TABLE IF NOT EXISTS financial_document_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL,                -- financial_documents.id
  action      VARCHAR(30) NOT NULL,         -- issue|view|accept|pay|adjust|credit_note|cancel|expire
  actor_id    UUID,                         -- users.id
  detail      TEXT,                         -- JSON: deltas, gateway ref, credit-note linkage, remarks
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── C70 refund requests (authority + gateway verification + credit-note linkage) ──
CREATE TABLE IF NOT EXISTS refund_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL,                  -- the client being refunded (clients.id)
  invoice_id            UUID NOT NULL,                  -- the ORIGINAL invoice being refunded (invoices.id)
  document_id           UUID,                           -- financial_documents.id (tax invoice) when issued there
  requested_by          UUID NOT NULL,                  -- users.id (C70 records the requester)
  amount                NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  reason                VARCHAR(30) NOT NULL,
    CHECK (reason IN ('cancellation','duplicate_payment','overpayment','defective_service','undelivered_order')),
  transaction_reference VARCHAR(120),                   -- C70: gateway / payment reference
  status                VARCHAR(20) NOT NULL DEFAULT 'pending',
    CHECK (status IN ('pending','approved','rejected','processed','reversed')),
  prepared_by           UUID,                           -- Accountant who PREPARES (C70) — never the approver of their own
  approved_by           UUID,                           -- Super Admin (any amount) | Main Vendor (within limits)
  approved_amount       NUMERIC(14,2),                  -- amount as APPROVED (may be reduced within limits)
  gateway_verified      BOOLEAN NOT NULL DEFAULT FALSE, -- C70: ONLINE refunds need gateway verification
  gateway_ref           VARCHAR(120),                   -- verified gateway refund reference (C70/C87)
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at           TIMESTAMPTZ,
  processed_at          TIMESTAMPTZ
);

-- ─── C76 client wallet ledger (append-only ACCOUNTING ledger, not withdrawable cash) ──
CREATE TABLE IF NOT EXISTS wallet_ledgers (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id             UUID NOT NULL,                  -- the client whose wallet this is (clients.id)
  vendor_id             UUID,                           -- owning/servicing vendor context (vendors.id)
  direction             VARCHAR(10) NOT NULL,
    CHECK (direction IN ('credit','debit')),
  source                VARCHAR(20) NOT NULL,
    CHECK (source IN ('online_payment','manual_entry','advance','excess_payment',
                      'order_deduction','invoice_deduction','refund')),
  amount                NUMERIC(14,2) NOT NULL CHECK (amount > 0),
  transaction_reference VARCHAR(120) NOT NULL,          -- C76: every entry carries a reference
  verification_status   VARCHAR(20) NOT NULL DEFAULT 'pending',
    CHECK (verification_status IN ('pending','verified')),  -- C76: verification status per entry
  running_balance       NUMERIC(14,2) NOT NULL DEFAULT 0,  -- balance AFTER this entry (append-only)
  created_by            UUID,                           -- users.id for authorised manual entries (C76)
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
  -- NOTE: no UPDATE/DELETE path is provided by the service — the ledger is append-only.
);

-- ─── C76 wallet/credit POLICY (Super Admin platform policy; Main Vendor client limits within it) ──
-- scope 'platform' = the Super Admin ceiling; scope 'vendor' = a Main Vendor's
-- client limit, which may NEVER exceed the active platform credit_limit (C76).
-- max_refund_limit is the C70 Super Admin refund cap a Main Vendor must respect.
CREATE TABLE IF NOT EXISTS wallet_policies (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope             VARCHAR(20) NOT NULL,
    CHECK (scope IN ('platform','vendor')),
  vendor_id         UUID,                            -- set only when scope='vendor'
  credit_limit      NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (credit_limit >= 0),
  max_manual_topup  NUMERIC(14,2),                   -- C76 authorised manual entry cap (nullable = unset)
  max_refund_limit  NUMERIC(14,2),                   -- C70 refund cap for a Main Vendor (nullable = unset)
  active            BOOLEAN NOT NULL DEFAULT TRUE,
  set_by            UUID,                            -- users.id (Super Admin for platform, Main Vendor for vendor)
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (scope = 'platform' OR vendor_id IS NOT NULL)  -- a vendor policy names its vendor (C76)
);

-- ─── Indexes (client_id / vendor_id / status / doc_no per task spec + lookups) ──
CREATE INDEX IF NOT EXISTS idx_financial_documents_client ON financial_documents(client_id);
CREATE INDEX IF NOT EXISTS idx_financial_documents_vendor ON financial_documents(vendor_id);
CREATE INDEX IF NOT EXISTS idx_financial_documents_status ON financial_documents(status);
CREATE INDEX IF NOT EXISTS idx_financial_documents_doc_no ON financial_documents(doc_no);
CREATE INDEX IF NOT EXISTS idx_financial_documents_type ON financial_documents(type);
CREATE INDEX IF NOT EXISTS idx_financial_documents_reference ON financial_documents(references_document_id);

CREATE INDEX IF NOT EXISTS idx_financial_document_events_document ON financial_document_events(document_id);
CREATE INDEX IF NOT EXISTS idx_financial_document_events_actor ON financial_document_events(actor_id);

CREATE INDEX IF NOT EXISTS idx_refund_requests_client ON refund_requests(client_id);
CREATE INDEX IF NOT EXISTS idx_refund_requests_invoice ON refund_requests(invoice_id);
CREATE INDEX IF NOT EXISTS idx_refund_requests_status ON refund_requests(status);
CREATE INDEX IF NOT EXISTS idx_refund_requests_prepared_by ON refund_requests(prepared_by);
CREATE INDEX IF NOT EXISTS idx_refund_requests_approved_by ON refund_requests(approved_by);

CREATE INDEX IF NOT EXISTS idx_wallet_ledgers_client ON wallet_ledgers(client_id);
CREATE INDEX IF NOT EXISTS idx_wallet_ledgers_vendor ON wallet_ledgers(vendor_id);
CREATE INDEX IF NOT EXISTS idx_wallet_ledgers_created ON wallet_ledgers(client_id, created_at);
CREATE INDEX IF NOT EXISTS idx_wallet_ledgers_verification ON wallet_ledgers(verification_status);

CREATE INDEX IF NOT EXISTS idx_wallet_policies_scope ON wallet_policies(scope, vendor_id);
CREATE INDEX IF NOT EXISTS idx_wallet_policies_active ON wallet_policies(active);
