-- 0051_campus_cross_read_owner_sp.sql
-- Owner decision (2026-12-11, run 64; confirms 2026-12-09 decision #6): the
-- platform Owner (super_admin) and Super Principal may read data across their
-- OWN campuses (projects + design studio); every other role stays denied
-- cross-campus (403, C22 preserved).
--
-- Adds ONE new cross-campus READ key `campus.read` (tenant scope) as the gate
-- for cross-campus projects + design-studio reads, and completes the design
-- read-key set for Owner + SP (listBatches/listChangeRequests/listDesigns were
-- 403'ing Owner/SP on missing permission rows).
--
-- Additive only, idempotent. Scope values mirror local :5433 (source of truth).
INSERT INTO permissions (key, scope) VALUES
  ('campus.read', 'tenant')
ON CONFLICT (key) DO NOTHING;

-- super_admin (platform Owner): cross-campus read + design batch/change lists.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key = 'super_admin' AND p.key IN (
  'campus.read',
  'design.batch.list',
  'design.change.list'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- super_principal: cross-campus read + all three design-read lists.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key = 'super_principal' AND p.key IN (
  'campus.read',
  'design.list',
  'design.batch.list',
  'design.change.list'
)
ON CONFLICT (role_id, permission_id) DO NOTHING;
