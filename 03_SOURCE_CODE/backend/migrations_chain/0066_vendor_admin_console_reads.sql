-- 0066_vendor_admin_console_reads.sql
-- NUMBERING: 0066 is the next free number — prod `pgmigrations` and
-- `backend/migrations_chain/` both end at 0065_bulk_import. This file was briefly
-- numbered 0060, which collides with `migrations_chain/0060_vp_proof_approve_regrant.sql`
-- (the migration prod actually ran as 0060) — that collision is why it was renumbered.
--
-- Sub-Vendor web console (role `vendor_admin`) is wired, but three READ keys the
-- console calls were never granted to the role, so the reads 403 FORBIDDEN:
--   GET /api/v1/api/change-requests -> design.change.list  (vendor-isolated list)
--   GET /api/v1/api/batches         -> design.batch.list   (vendor-isolated list)
--   GET /api/v1/audit               -> report.view_scoped  (permission only — the route is
--                                      ALSO @RequireScope('platform'), so a vendor token is
--                                      still 403 SCOPE; see NOTE at the bottom)
-- Both design lists are already vendor-isolated in design.service.ts
-- (owner_vendor_id / servicing_vendor_id on the proof -> instance -> project -> client
-- chain), so granting them to a vendor-side role leaks nothing cross-tenant.
-- Additive only: no existing row altered, no grant removed.
-- Idempotent: safe to re-apply.

-- 1. Seed the two vendor-side design READ keys if this DB's chain predates 0033
--    (full chain seeds them in 0033_designer_role_reads.sql; ON CONFLICT = no-op there).
INSERT INTO permissions (id, key, scope) VALUES
  (gen_random_uuid(), 'design.batch.list', 'vendor'),
  (gen_random_uuid(), 'design.change.list', 'vendor')
ON CONFLICT (key) DO NOTHING;

-- 2. Grant exactly these three keys to `vendor_admin` (idempotent).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p
    ON p.key IN (
      'design.batch.list',
      'design.change.list',
      'report.view_scoped'
    )
 WHERE r.key = 'vendor_admin'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- NOTE (out of scope of this migration, needs an owner ruling):
--   GET /api/v1/audit is `@RequireScope('platform')` and AuditService.recent() has NO
--   tenant filter (returns every tenant's rows). Granting report.view_scoped therefore
--   does NOT open it for a vendor token, and widening the scope decorator without a
--   vendor/client filter in recent() would be a cross-tenant audit leak. Left untouched.

-- DOWN (this chain is applied with `psql -f <file>`; it has no runner-managed down()).
-- Removes ONLY these three grants from vendor_admin; the permission rows stay because
-- designer/vendor_staff/super_principal already hold them on a full chain.
--   DELETE FROM role_permissions rp
--     USING roles r, permissions p
--    WHERE rp.role_id = r.id AND rp.permission_id = p.id
--      AND r.key = 'vendor_admin'
--      AND p.key IN ('design.batch.list', 'design.change.list', 'report.view_scoped');
