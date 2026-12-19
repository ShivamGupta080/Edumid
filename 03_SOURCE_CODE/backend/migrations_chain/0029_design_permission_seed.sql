-- 0029 — Design Seed (owner-authorized 2026-12-03)
-- Additive permission seeding + role grants for the existing design module.
-- Idempotent (ON CONFLICT DO NOTHING). NO existing permission removed,
-- NO scope widened, vendor/client isolation preserved (per owner: "Do not
-- widen existing access"). The 12 design.* keys are exactly the ones the
-- DesignController requires via @RequirePermission.
--
-- NOTE (reported to owner, NOT fixed here): the design module's Layer-2 schema
-- (migration 0014_design_vdp.sql) is uncommitted/unapplied — Layer-2 routes
-- (instances/batches/jobs/change) have no backing tables in the live DB. This
-- seed is additive and independent; Layer-2 end-to-end verification requires a
-- separate owner decision on that migration. Layer-1 (designs on templates/
-- template_versions, migration 0003) is live and verified by the e2e suite.

-- 1. Permission keys (scope mirrors the route's @RequireScope).
INSERT INTO permissions (key, scope) VALUES
  ('design.create', 'vendor'),
  ('design.revision.publish', 'vendor'),
  ('design.list', 'vendor'),
  ('design.batch.create', 'vendor'),
  ('design.batch.release', 'vendor'),
  ('design.change.raise', 'vendor'),
  ('design.change.decide', 'vendor'),
  ('design.job.enqueue', 'vendor'),
  ('design.instance.create', 'client'),
  ('design.instance.map', 'client'),
  ('design.instance.proof.generate', 'client'),
  ('design.proof.lock', 'client')
ON CONFLICT (key) DO NOTHING;

-- 2. Role grants. Mirrors the established matrix (vendor perms → vendor roles,
--    client perms → school hierarchy, super_admin → everything).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE (r.key = 'super_admin')
   OR (r.key IN ('main_vendor', 'vendor_admin', 'production_manager')
       AND p.scope = 'vendor' AND p.key LIKE 'design.%')
   OR (r.key IN ('school_admin', 'super_principal', 'vice_principal')
       AND p.scope = 'client' AND p.key LIKE 'design.%')
ON CONFLICT (role_id, permission_id) DO NOTHING;
