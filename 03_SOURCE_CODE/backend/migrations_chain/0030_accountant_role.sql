-- EdumID M1 — School Accountant role (C15, amended by D-ACCOUNTANT-MOBILE, owner 3 Dec 2026).
-- The School Accountant is a school-side (client-scope) billing role served by the
-- mobile app; the backend client finance routes it uses are @RequireScope('client')
-- with NO @RequirePermission key, so a bare client-scope role passes without any
-- grant. NO permission keys are added here — the routes do not check any, and the
-- settlement/expenses/periods/reconcile/profit endpoints are vendor + super_admin
-- only (C83/C85/C77), NOT for this role. Additive only: no existing row is altered.
--
-- KEY: `school_accountant` (NOT `accountant`). The backend reserves the `accountant`
-- key for the C70 VENDOR refund processor (docs-wallet.service.ts
-- REFUND_PROCESSOR_ROLES / isAccountant), which gates processRefund on role alone
-- with no vendor/client scope check — reusing `accountant` for a school-side user
-- (vendor:null) would let a School Accountant process refunds across tenants.
-- `school_accountant` is not in REFUND_PROCESSOR_ROLES and is distinct from it.
--
-- Why is_system = TRUE: the role is a product role (C15), created by the platform,
-- not by a tenant admin (C23 role builder). The Principal assigns it to a school
-- finance user; that user carries the school's client_id, so ScopeGuard('client')
-- resolves it and ABAC campus checks apply as for any school-side user.

INSERT INTO roles (key, name, is_system) VALUES
  ('school_accountant', 'School Accountant', TRUE)   -- School-side billing · distinct from the C70 vendor 'accountant' refund processor
ON CONFLICT (key) DO NOTHING;
