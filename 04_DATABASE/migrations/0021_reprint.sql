-- 0021_reprint.sql — Reprint workflow (PRS §3.7 C31/C38/C57, school-side approval C25).
-- Additive + idempotent (0019 style): CREATE TABLE IF NOT EXISTS + guarded indexes.
-- No existing table/column is dropped or altered. NO seed data: reprint rates are
-- Super Admin / Main Vendor configuration entered at runtime, never invented here.
--
-- C31 (QC failure disposition): the Production Manager or an authorised QC
-- Inspector records the failure with reason, affected quantity, evidence and
-- responsible stage; disposition is Rework | Reprint | Scrap | Hold. The
-- Production Manager authorises operational rework; reprint COST + BILLING follow
-- C38. Failed quantities cannot be marked completed or dispatched. Every QC
-- decision and quantity adjustment is audited. -> A reprint REQUEST therefore
-- REFERENCES an already-recorded QC failure (order + original student); it never
-- re-records the QC decision itself. Quantity adjustments are audited
-- (reprint_audit.action = 'adjustment').
--
-- C38 (reprint charges): Printing/production defect = free replacement for the
-- school. EdumID / Vendor / Sub Vendor mistake = the responsible operational
-- party. School/Teacher data error after proof approval = the school. Lost or
-- damaged card, changed photo or duplicate request = school or student. Courier
-- damage or loss = EdumID or the logistics party responsible. Responsibility
-- UNCLEAR = hold for investigation and DO NOT finalise charges. Record reason,
-- quantity, requester and approver; include free replacements in reports; track
-- CUSTOMER BILLING separately from INTERNAL COST LIABILITY.
--
-- C57 (reprint pricing): Super Admin sets platform default rates + pricing rules.
-- A Main Vendor sets its own rates WITHIN Super Admin limits (unit_price <=
-- max_price). A Sub Vendor uses its Main Vendor's approved rates. The school must
-- be told the charge + reason BEFORE confirming a billable reprint. Verified
-- production defects and operational mistakes are NOT charged to the school.
-- Approvals, rate changes and adjustments are audited.
--
-- The BACKEND (reprint.service.ts) enforces every scope/limit here; this migration
-- only stores it.

-- A reprint request. References the ORIGINAL order + student (C31: the QC failure
-- is already recorded in the production module — we reference it, never re-record
-- it). order_id / project_id / original_student_id carry NO FK by design (matches
-- complaints / tasks / commission cross-module references).
CREATE TABLE IF NOT EXISTS reprint_requests (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL,            -- originating print order (referenced, C31)
  project_id            UUID,                     -- originating project (resolved via order when omitted)
  original_student_id   UUID NOT NULL,            -- the affected student's ORIGINAL record (C31)
  reason                VARCHAR(30) NOT NULL,
  quantity              INT NOT NULL CHECK (quantity > 0),   -- affected quantity (C31)
  charge_responsibility VARCHAR(20),              -- set at resolve (C38 cost table)
  rate_source           VARCHAR(20),              -- platform|vendor|mainvendor (C57)
  unit_price            NUMERIC(12,2),            -- from the applicable rate source (C57)
  total_charge          NUMERIC(12,2),            -- unit_price * quantity
  billable              BOOLEAN NOT NULL DEFAULT FALSE,      -- charged to the SCHOOL (customer billing)
  requester_id          UUID REFERENCES users(id),
  approver_id           UUID REFERENCES users(id),           -- set at resolve (C38 records approver)
  status                VARCHAR(20) NOT NULL DEFAULT 'pending',
  reject_reason         TEXT,                     -- required when status='rejected'
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_at           TIMESTAMPTZ,
  billed_at             TIMESTAMPTZ,
  CHECK (reason IN ('production_defect','edumid_mistake','vendor_mistake','subvendor_mistake',
                    'school_data_error','lost_damaged','changed_photo','duplicate_request',
                    'courier_damage','courier_loss','other')),
  CHECK (charge_responsibility IS NULL OR charge_responsibility IN
         ('school','edumid','vendor','subvendor','logistics','held')),
  CHECK (rate_source IS NULL OR rate_source IN ('platform','vendor','mainvendor')),
  CHECK (status IN ('pending','approved','rejected','hold','billed'))
);

-- Reprint rate table (C57). scope: platform (Super Admin default) | vendor (a Main
-- Vendor's own rate for its DIRECT clients) | mainvendor (a Main Vendor's approved
-- rate INHERITED by its Sub Vendors). A Sub Vendor sets NO rate of its own (C57).
-- max_price on a platform row is the Super Admin CAP a vendor rate must respect.
CREATE TABLE IF NOT EXISTS reprint_rates (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope      VARCHAR(20) NOT NULL,
  vendor_id  UUID,                             -- set only when scope='vendor' | 'mainvendor'
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  max_price  NUMERIC(12,2) CHECK (max_price IS NULL OR max_price >= 0),  -- platform cap (C57)
  set_by     UUID REFERENCES users(id),
  active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (scope IN ('platform','vendor','mainvendor')),
  CHECK (scope = 'platform' OR vendor_id IS NOT NULL)   -- a vendor/mainvendor rate names its vendor
);

-- Append-only reprint audit (C31 quantity adjustments, C57 approvals/rate changes/
-- adjustments). reprint_id is NULLABLE so a RATE change (not tied to one reprint)
-- is audited too (C57 "rate changes ... audited").
CREATE TABLE IF NOT EXISTS reprint_audit (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reprint_id  UUID REFERENCES reprint_requests(id) ON DELETE SET NULL,
  action      VARCHAR(40) NOT NULL,   -- approve|reject|hold|adjustment|rate.change|bill
  actor_id    UUID,                   -- no FK, matches audit_events
  from_status VARCHAR(20),
  to_status   VARCHAR(20),
  detail      TEXT,                   -- JSON: reason/quantity/price/responsibility deltas
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reprint_requests_order ON reprint_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_reprint_requests_status ON reprint_requests(status);
CREATE INDEX IF NOT EXISTS idx_reprint_requests_student ON reprint_requests(original_student_id);
CREATE INDEX IF NOT EXISTS idx_reprint_rates_scope ON reprint_rates(scope, vendor_id);
CREATE INDEX IF NOT EXISTS idx_reprint_audit_reprint ON reprint_audit(reprint_id);