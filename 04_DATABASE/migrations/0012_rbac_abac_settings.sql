-- EdumID M1 — RBAC + ABAC + custom settings for school/vendor roles.
-- Owner-approved roles added: Admin (web, C23/§5.1 "Admin staff"), Super Principal
-- (ADR-004/D-019, multi-campus), Vice Principal (C88/D-020), School Coordinator
-- (C89/D-020). school_admin remains the campus Principal (existing convention).
-- Additive only: no existing table/column is dropped.

-- ─── 1. New roles (idempotent) ───────────────────────────────────────────────
INSERT INTO roles (key, name, is_system) VALUES
  ('admin',             'Admin',              TRUE),   -- web internal admin staff (Super Admin creates, C1/C23)
  ('super_principal',   'Super Principal',    TRUE),   -- multi-campus oversight (ADR-004)
  ('vice_principal',    'Vice Principal',     TRUE),   -- campus deputy (C88)
  ('school_coordinator','School Coordinator', TRUE)    -- campus operational coordination (C89)
ON CONFLICT (key) DO NOTHING;

-- ─── 2. New permission keys (idempotent) ─────────────────────────────────────
INSERT INTO permissions (key, scope) VALUES
  ('role.grant',              'platform'),  -- Admin grants roles, never beyond own (BR-012)
  ('student.view',            'client'),    -- Coordinator: identifiers only by default (C28)
  ('attendance.override',     'client'),    -- Vice Principal delegated attendance oversight (C16/C88)
  ('proof.delegate',          'client'),    -- Principal delegates proof approval (C36)
  ('coordination.view',       'client'),    -- Coordinator: cross class/section/vendor/activity logs (C89)
  ('campus.report.view',      'assignment'), -- Super Principal: scoped cross-campus reports (ADR-004/C28)
  ('settings.view',           'platform'),  -- read settings for an owned scope
  ('settings.manage',         'platform')   -- upsert settings for an owned scope
ON CONFLICT (key) DO NOTHING;

-- ─── 3. role_permissions for the new + existing roles (idempotent) ───────────
-- Principal (school_admin) additionally delegates proofs.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
 WHERE (r.key = 'super_admin')
    OR (r.key = 'admin' AND p.key IN (
       'role.grant','vendor_staff.create','student.edit','billing.view',
       'platform.manage','campus.report.view','settings.view','settings.manage'))
OR (r.key = 'school_admin' AND p.key IN (
       'proof.delegate','attendance.override','settings.view','settings.manage'))
OR (r.key = 'super_principal' AND p.key IN (
       'student.edit','proof.approve','proof.review','receipt.confirm',
       'distribution.confirm','reprint.approve','complaint.close',
       'complaint.reopen','school_user.suspend','campus.report.view','student.view',
       'settings.view','settings.manage'))
OR (r.key = 'vice_principal' AND p.key IN (
       'student.edit','proof.approve','proof.review','attendance.override',
       'complaint.close','complaint.reopen','receipt.confirm','student.view',
       'settings.view'))
OR (r.key = 'school_coordinator' AND p.key IN (
       'coordination.view','student.view','student.edit','settings.view'))
OR (r.key = 'main_vendor' AND p.key IN ('settings.view','settings.manage'))
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ─── 4. ABAC — attribute tables ──────────────────────────────────────────────
-- Campus assignment (ABAC attribute: which campuses a school-side user may act on).
-- Super Principal → multiple campuses (ADR-004); VP/Coordinator/Principal → own campus.
CREATE TABLE IF NOT EXISTS user_campuses (
  user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, client_id)
);
CREATE INDEX IF NOT EXISTS idx_user_campuses_client ON user_campuses(client_id);

-- Class assignment (ABAC attribute: which classes a Teacher/Coordinator may touch).
CREATE TABLE IF NOT EXISTS user_classes (
  user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_id  UUID NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, class_id)
);
CREATE INDEX IF NOT EXISTS idx_user_classes_class ON user_classes(class_id);

-- Delegation (ABAC attribute: Principal delegates specific authority to VP/Coordinator).
CREATE TABLE IF NOT EXISTS delegations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  principal_id UUID NOT NULL REFERENCES users(id),
  delegate_id UUID NOT NULL REFERENCES users(id),
  authority   VARCHAR(60) NOT NULL,          -- 'proof.approve' | 'attendance.override' | 'complaint.close' | 'delivery.coordinate'
  client_id   UUID REFERENCES clients(id),   -- campus the delegation is scoped to
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  granted_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at  TIMESTAMPTZ,
  CHECK (principal_id <> delegate_id)
);
CREATE INDEX IF NOT EXISTS idx_delegations_delegate ON delegations(delegate_id, authority, is_active);

-- ─── 5. Custom settings (per-role + per-tenant, C23 role builder) ────────────
CREATE TABLE IF NOT EXISTS settings (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope      VARCHAR(20) NOT NULL,            -- 'platform'|'vendor'|'client'|'role'
  scope_id   UUID,                            -- NULL for platform/role; vendor_id / client_id / role_id otherwise
  role_key   VARCHAR(60),                     -- for scope='role' (and 'platform' role-scoped overrides)
  key        VARCHAR(120) NOT NULL,
  value      JSONB NOT NULL,
  updated_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_settings_scope ON
  settings(scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid), COALESCE(role_key,''), key);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS settings_tenant_scope ON settings;
CREATE POLICY settings_tenant_scope ON settings
  USING (
    scope = 'platform'
    OR (scope = 'vendor'   AND scope_id::text = current_setting('app.vendor_id', true))
    OR (scope = 'client'   AND scope_id::text = current_setting('app.client_id', true))
  );

-- ─── 6. Campus-scope RLS (second line) ───────────────────────────────────────
-- Super Principal sets app.client_ids (CSV) for multi-campus; others single campus.
-- RLS for clients themselves: only touch existing policies, don't recreate here.
