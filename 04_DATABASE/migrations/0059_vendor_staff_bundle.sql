-- 0059_vendor_staff_bundle.sql
-- D-47 (RBAC gap): vendor_staff role (migration 0056) held ZERO role_permissions
-- -> every @RequirePermission-gated route 403'd it. Owner decision 2026-12-14
-- (bundle defined in chat): grant the vendor-portal + assigned-school data
-- bundle. ADDITIVE + idempotent (ON CONFLICT DO NOTHING) — nothing removed.
-- Group B (vendor_application.*, design.change.decide, design.proof.lock,
-- design.instance.proof.generate) EXCLUDED per owner ("skip group b").
-- NOTE: student.* / photo / send_print routes are @RequireScope('client') —
-- usable only when a vendor_staff user carries client scope (assigned school);
-- that scoping is a SEPARATE item (owner, "assigned school data completion"),
-- NOT part of this grant. dispatch/project/client/design routes are
-- @RequireScope('vendor') — covered by the vendor_staff user's vendor scope.

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key = 'vendor_staff'
  AND p.key IN (
    'dispatch.mark_ready',
    'dispatch.record_courier',
    'project.create',
    'project.edit',
    'client.create',
    'client.edit',
    'student.view',
    'student.create',
    'student.edit',
    'student.soft_delete',
    'student.card.send_print',
    'student.photo.upload',
    'design.create',
    'design.list',
    'design.batch.create',
    'design.batch.list',
    'design.batch.release',
    'design.job.enqueue',
    'design.revision.publish',
    'design.change.raise',
    'design.change.list'
  )
ON CONFLICT (role_id, permission_id) DO NOTHING;
