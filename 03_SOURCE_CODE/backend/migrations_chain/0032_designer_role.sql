-- 0032_designer_role.sql — Designer / Pre-Press role (C15, vendor-side; owner request 4 Dec 2026).
-- The Designer is a VENDOR-side (vendor-scope) design/pre-press role: it prepares master
-- designs, publishes revisions, runs print batches, raises/decides change requests and
-- enqueues background jobs. It does NOT touch the school-side (client-scope) instance/
-- mapping/proof-lock cycle — those stay school_admin / vendor-admin-tier only.
-- Additive only: no existing row is altered (CREATE ... IF NOT EXISTS + ON CONFLICT DO NOTHING).
--
-- WHY this migration: the `designer` role was a role-router key (mobile DesignerApp) but was
-- NEVER seeded in the DB, so a designer login had no grants and the app honest-blocked every
-- action. This seeds the role and grants the VENDOR-side design.* permission keys it needs.
--
-- SCOPE (owner decision 4 Dec 2026): vendor-side. The design module's endpoints are split:
--   vendor-scoped  — design.create, design.revision.publish, design.batch.create/release
--   unscoped       — design.list, design.change.raise/decide, design.job.enqueue
--   client-scoped  — design.instance.create/map, design.instance.proof.generate, design.proof.lock
-- A vendor designer carries a vendor claim (no client), so the client-scoped keys are NOT
-- granted — granting them would be unusable (ScopeGuard('client') rejects a null client) and
-- would widen the surface for nothing. The school-side cycle stays where it is.
--
-- Key is NOT reserved: `designer` appears in no privileged role-set (REFUND_PROCESSOR_ROLES,
-- isApprover, isAccountant are separate keys) — verified before seeding.

-- 1. The Designer role (product role, is_system = TRUE — created by the platform, C15).
INSERT INTO roles (key, name, is_system) VALUES
  ('designer', 'Designer / Pre-Press', TRUE)
ON CONFLICT (key) DO NOTHING;

-- 2. Grant the VENDOR-side design.* permissions to the Designer role (idempotent).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p
    ON p.key IN (
      'design.create',
      'design.list',
      'design.revision.publish',
      'design.batch.create',
      'design.batch.release',
      'design.change.raise',
      'design.change.decide',
      'design.job.enqueue'
    )
 WHERE r.key = 'designer'
ON CONFLICT DO NOTHING;
