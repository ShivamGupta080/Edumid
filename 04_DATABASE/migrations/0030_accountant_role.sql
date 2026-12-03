-- EdumID M1 — Accountant role (C15, amended by D-ACCOUNTANT-MOBILE, owner 3 Dec 2026).
-- The School Accountant is a school-side (client-scope) billing role served by the
-- mobile app; the backend client finance routes it uses are @RequireScope('client')
-- with NO @RequirePermission key, so a bare client-scope role passes without any
-- grant. NO permission keys are added here — the routes do not check any, and the
-- settlement/expenses/periods/reconcile/profit endpoints are vendor + super_admin
-- only (C83/C85/C77), NOT for this role. Additive only: no existing row is altered.
--
-- Why is_system = TRUE: the role is a product role (C15), created by the platform,
-- not by a tenant admin (C23 role builder). The Principal assigns it to a school
-- finance user; that user carries the school's client_id, so ScopeGuard('client')
-- resolves it and ABAC campus checks apply as for any school-side user.

INSERT INTO roles (key, name, is_system) VALUES
  ('accountant', 'Accountant', TRUE)   -- School-side billing · independent of Vendor Accountant
ON CONFLICT (key) DO NOTHING;
