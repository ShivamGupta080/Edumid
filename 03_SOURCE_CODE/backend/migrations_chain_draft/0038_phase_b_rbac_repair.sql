-- ═══════════════════════════════════════════════════════════════════════════════
-- EdumID M1 — Phase B RBAC repair (DRAFT — NOT APPLIED).
--
-- STATUS: ★ DRAFT ONLY — DO NOT RUN against any environment ★
-- This file is NOT part of the applied migrations_chain (which is frozen for
-- this Phase B pass). It is drafted here for OWNER REVIEW and must be applied
-- by the owner in a separate, reviewed change. Applying it is out of scope for
-- Phase B (task: "DRAFT a migration — do NOT apply; flag for owner").
--
-- WHY: the Phase B backend repair ADDS route-level @RequirePermission gates to
-- routes that were previously scope=client/vendor with NO permission key. For
-- those gates to function (PermissionsGuard resolves the role and checks the
-- role_permissions join), the permission keys must EXIST in `permissions` and
-- be GRANTED to the roles that legitimately hold them. This migration:
--   1. Inserts the new permission keys used by the Phase B route gates.
--   2. Grants the school-authority roles the roster/read/write keys they need
--      (so the tightened routes do not 403 legitimate school users).
--   3. Grants the vendor roles the client/project create/edit keys.
--   4. Grants the self-service student/parent own-photo key.
--   5. SEEDS the three referenced-but-unseeded roles (operator, field_executive,
--      photographer) and grants their production/photo keys.
--
-- ADDITIVE ONLY: no existing row is altered (ON CONFLICT DO NOTHING / INSERT..
-- SELECT ... ON CONFLICT DO NOTHING). No grant is REMOVED — this never weakens
-- tenant isolation, proof-lock, approval gates, privacy or deletion.
--
-- Owner-approval points (flagged, not resolved here):
--   • operator / field_executive / photographer are NEW product roles — is_system
--     TRUE (platform-created, C15). Their task-scoped routes (collection, photo
--     task assignment) are Phase C, NOT built here — only the roles + grants.
--   • The grant set below is the MINIMUM that makes the Phase B gates work; the
--     field-executive/photographer task-scoped route grants may need extending
--     when those routes are built (Phase C), subject to owner review.
-- ═══════════════════════════════════════════════════════════════════════════════

-- ─── 1. New permission keys (idempotent) ─────────────────────────────────────
-- scope mirrors the tenant grain the action operates on (0001:53).
INSERT INTO permissions (key, scope) VALUES
  -- School student surface (Phase B §3.2/§3.7/§3.8)
  ('student.create',          'client'),   -- school-authority roster create
  ('staff.view',              'client'),   -- school teachers/staff roster read
  ('student.photo.upload',    'client'),   -- self-service own-profile photo
  -- Vendor client/project surface (Phase B §3.1)
  ('client.create',           'tenant'),   -- vendor creates a client it owns
  ('client.edit',             'tenant'),   -- vendor edits a client it owns
  ('project.create',          'tenant'),   -- vendor creates a project
  ('project.edit',            'tenant'),   -- vendor edits a project
  -- Machine Operator (matrix §6 production job keys; role was code-only)
  ('production.job.view_assigned',   'vendor'),
  ('production.job.start',           'vendor'),
  ('production.job.progress.update', 'vendor'),
  ('production.job.complete',        'vendor'),
  ('production.issue.report',        'vendor'),
  ('production.reprint_reason.submit','vendor'),
  -- Photographer (vendor-side photo capture surface; Phase C routes)
  ('photo.capture',           'vendor'),
  ('photo.upload',            'vendor'),
  ('photo.replace',           'vendor')
ON CONFLICT (key) DO NOTHING;

-- ─── 2. Grants for the Phase B route gates (idempotent) ──────────────────────
-- school-authority roles: the roster READ + student WRITE keys. Every role in
-- the matrix's school-authority set (Principal=school_admin, super_principal,
-- vice_principal, school_coordinator, teacher) is granted the full set so the
-- tightened routes do not 403 a legitimate school user. `student.edit` /
-- `student.soft_delete` / `proof.review` already exist and are granted here to
-- the roles missing them (super_principal/VP/coordinator/teacher), additively.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key IN ('school_admin','super_principal','vice_principal','school_coordinator','teacher')
   AND p.key IN (
     'student.view','student.create','student.edit','student.soft_delete',
     'staff.view','proof.review','report.view_scoped')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Vendor roles: client + project create/edit (main_vendor and sub-vendor
-- vendor_admin both operate their OWN clients/projects — own-vendor scope).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key IN ('main_vendor','vendor_admin')
   AND p.key IN ('client.create','client.edit','project.create','project.edit')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- Self-service own-profile photo (student / parent own-client scope).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key IN ('student','parent') AND p.key = 'student.photo.upload'
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- ─── 3. Seed the referenced-but-unseeded roles (is_system TRUE) ──────────────
-- operator (Machine Operator, C45 — code-only before), field_executive (Field
-- Exec / Data Collector — no role at all), photographer (no role at all).
INSERT INTO roles (key, name, is_system) VALUES
  ('operator',         'Machine Operator',     TRUE),  -- C45 finishing stages
  ('field_executive',  'Field Exec / Data Collector', TRUE),
  ('photographer',     'Photographer',         TRUE)
ON CONFLICT (key) DO NOTHING;

-- operator → production job keys (C45; super_admin also via guard-level bypass).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key = 'operator' AND p.key IN (
   'production.job.view_assigned','production.job.start','production.job.progress.update',
   'production.job.complete','production.issue.report','production.reprint_reason.submit')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- field_executive → data-collection student keys (vendor-side collection; the
-- task-scoped collection ROUTES are Phase C — the role + grants are seeded now).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key = 'field_executive' AND p.key IN (
   'student.view','student.create','student.edit','student.soft_delete')
ON CONFLICT (role_id, permission_id) DO NOTHING;

-- photographer → vendor-side photo keys (assigned-task photo routes are Phase C).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM roles r CROSS JOIN permissions p
 WHERE r.key = 'photographer' AND p.key IN ('photo.capture','photo.upload','photo.replace')
ON CONFLICT (role_id, permission_id) DO NOTHING;
