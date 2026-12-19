-- 0033_designer_role_reads.sql — Designer read endpoints for production + change control.
-- The vendor-side `designer` role needs to SEE the batches it creates and the change
-- requests it raises (GET /api/batches, GET /api/change-requests) so the Designer app's
-- production queue and corrections screens can render real data and resolve/handoff with
-- real ids (owner request 4 Dec 2026; follow-up to 0032).
-- Additive only: no existing row altered.
--
-- WHY: 0032 granted the vendor-side WRITE keys (design.batch.create/release,
-- design.change.raise/decide) but the module exposed NO read endpoint for batches or
-- change requests, so the app could create but never list them. This grants the two new
-- vendor-side READ keys the module now serves.

-- 1. Seed the two vendor-side READ permission keys (idempotent).
INSERT INTO permissions (id, key, scope) VALUES
  (gen_random_uuid(), 'design.batch.list', 'vendor'),
  (gen_random_uuid(), 'design.change.list', 'vendor')
ON CONFLICT (key) DO NOTHING;

-- 2. Grant them to the Designer role (idempotent).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r
  JOIN permissions p
    ON p.key IN (
      'design.batch.list',
      'design.change.list'
    )
 WHERE r.key = 'designer'
ON CONFLICT DO NOTHING;
