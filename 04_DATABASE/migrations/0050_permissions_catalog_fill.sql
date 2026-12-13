-- 0050_permissions_catalog_fill.sql
-- Prod `permissions` catalog under-seeded vs local :5433: these 6 keys are
-- referenced by backend routes but their permission rows never existed in prod,
-- so those routes 403 for every role (no role_permissions row can reference a
-- nonexistent permission_id). Inserting the rows grants NOBODY anything — it
-- only makes the catalog complete so future grants reference real rows.
-- Additive + idempotent. Scope values mirror local :5433 (source of truth).
INSERT INTO permissions (key, scope) VALUES
  ('client.create',            'tenant'),
  ('client.edit',              'tenant'),
  ('project.create',           'tenant'),
  ('project.edit',             'tenant'),
  ('student.card.send_print',  'client'),
  ('student.photo.upload',     'client')
ON CONFLICT (key) DO NOTHING;
