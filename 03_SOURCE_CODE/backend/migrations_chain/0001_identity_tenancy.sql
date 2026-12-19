-- EdumID M1 — Identity & Tenancy foundation (PRS §17, ADR-001)
-- App-layer scoping is PRIMARY (C59/C-1); RLS policies are the SECOND line and are
-- enabled here but every query is additionally scoped in the NestJS ScopeGuard.
-- Tenant columns: owner_vendor_id (vendor-owned), client_id (school-owned).

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- gen_random_uuid()

-- ─── Vendors (Main Vendor / Sub Vendor hierarchy, C53/C54) ───────────────────
CREATE TABLE vendors (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_code     VARCHAR(24) NOT NULL UNIQUE,      -- MR-7: mID1008+, unique, never reused
  name            VARCHAR(200) NOT NULL,
  kind            VARCHAR(20) NOT NULL DEFAULT 'sub_vendor', -- 'main_vendor' | 'sub_vendor'
  parent_vendor_id UUID REFERENCES vendors(id),      -- Main Vendor → Sub Vendors
  is_default      BOOLEAN NOT NULL DEFAULT FALSE,   -- Default Vendor (school admin sign-up)
  status          VARCHAR(20) NOT NULL DEFAULT 'active', -- separate state machine per entity (MR-5)
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by      UUID,
  deleted_at      TIMESTAMPTZ
);
CREATE UNIQUE INDEX idx_vendors_code_live ON vendors(vendor_code) WHERE deleted_at IS NULL;

-- ─── Clients (= school/tenant, C22/C53) ─────────────────────────────────────
CREATE TABLE clients (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_code        VARCHAR(24) NOT NULL,           -- MR-7/C22: normalized + unique per campus
  name               VARCHAR(200) NOT NULL,
  owner_vendor_id    UUID NOT NULL REFERENCES vendors(id),
  servicing_vendor_id UUID REFERENCES vendors(id),   -- C53
  status             VARCHAR(20) NOT NULL DEFAULT 'active',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by         UUID,
  deleted_at         TIMESTAMPTZ
);
-- C22: every campus an independent school → normalized code unique among live clients
CREATE UNIQUE INDEX idx_clients_school_code_live ON clients(school_code) WHERE deleted_at IS NULL;
CREATE INDEX idx_clients_owner ON clients(owner_vendor_id);

-- ─── Roles & permissions (PRS §9 / C-4: enumerate ALL actions) ───────────────
CREATE TABLE roles (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key         VARCHAR(60) NOT NULL UNIQUE,           -- 'super_admin', 'vendor_admin', ...
  name        VARCHAR(120) NOT NULL,
  is_system   BOOLEAN NOT NULL DEFAULT FALSE,        -- built-in roles immutable
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key   VARCHAR(80) NOT NULL UNIQUE,                 -- e.g. 'student.soft_delete'
  scope VARCHAR(20) NOT NULL DEFAULT 'tenant'        -- 'platform'|'vendor'|'client'|'assignment'
);

CREATE TABLE role_permissions (
  role_id       UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- ─── Users ──────────────────────────────────────────────────────────────────
CREATE TABLE users (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email             VARCHAR(255) UNIQUE,
  phone             VARCHAR(20) UNIQUE,
  password_hash     TEXT,                            -- argon2, never plaintext
  full_name         VARCHAR(200),
  status            VARCHAR(20) NOT NULL DEFAULT 'pending', -- pending|active|suspended|deactivated
  email_verified    BOOLEAN NOT NULL DEFAULT FALSE,  -- BR-021: email + OTP both required
  phone_verified    BOOLEAN NOT NULL DEFAULT FALSE,
  owner_vendor_id   UUID REFERENCES vendors(id),     -- vendor-side tenant scope
  client_id         UUID REFERENCES clients(id),     -- school-side tenant scope
  is_super_admin    BOOLEAN NOT NULL DEFAULT FALSE,  -- C1: one platform Primary Owner
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by        UUID,
  deleted_at        TIMESTAMPTZ
);
CREATE INDEX idx_users_owner_vendor ON users(owner_vendor_id);
CREATE INDEX idx_users_client ON users(client_id);

CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, role_id)
);

-- ─── OTP challenges (BR-021/030) ────────────────────────────────────────────
CREATE TABLE otp_challenges (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  channel     VARCHAR(10) NOT NULL,                  -- 'sms' | 'email'
  purpose     VARCHAR(30) NOT NULL,                  -- 'signup'|'login'|'reset_password'
  code_hash   TEXT NOT NULL,                         -- never store plaintext OTP
  expires_at  TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,                           -- single-use (BR-030)
  attempts    INT NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_otp_user_purpose ON otp_challenges(user_id, purpose, consumed_at);

-- ─── Vendor applications (C2/C41 approval chain) ────────────────────────────
CREATE TABLE vendor_applications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_user_id UUID NOT NULL REFERENCES users(id),
  requested_role    VARCHAR(60) NOT NULL,            -- MR-3: pending gets restricted token
  final_role        VARCHAR(60),
  status            VARCHAR(20) NOT NULL DEFAULT 'pending', -- separate state machine (MR-5)
  reviewed_by       UUID REFERENCES users(id),
  reviewed_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Sessions (rotating refresh, hashed at rest, C61) ───────────────────────
CREATE TABLE sessions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,                  -- full token hashed (argon2)
  token_prefix       VARCHAR(32) NOT NULL,           -- O(1) lookup index (first 32 hex chars)
  revoked_at         TIMESTAMPTZ,
  expires_at         TIMESTAMPTZ NOT NULL,
  user_agent         TEXT,
  ip                 INET,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_prefix ON sessions(token_prefix);

-- ─── MFA (C60) + trusted devices ────────────────────────────────────────────
CREATE TABLE mfa_enrollments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method          VARCHAR(20) NOT NULL,              -- 'totp' | 'email_otp'
  secret          TEXT,                              -- TOTP secret (encrypted at rest)
  enabled         BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE trusted_devices (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_hash  TEXT NOT NULL,
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked_at   TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─── Audit events (append-only, MR-6 pattern; §17/§5.6) ─────────────────────
CREATE TABLE audit_events (
  id         BIGSERIAL PRIMARY KEY,
  actor_id   UUID,
  action     VARCHAR(80) NOT NULL,
  target     VARCHAR(120),
  tenant     VARCHAR(120),                          -- vendor/client scope snapshot
  meta       JSONB,
  request_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Append-only: no UPDATE/DELETE path in the application; enforce via revoke (below).
CREATE INDEX idx_audit_actor ON audit_events(actor_id, created_at);
CREATE INDEX idx_audit_action ON audit_events(action, created_at);

-- ─── RLS (SECOND line of defence; app-layer is primary per C59/C-1) ─────────
-- Enabled on tenant-owned tables. Policies use session GUCs set per-request by ScopeGuard.
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE users   ENABLE ROW LEVEL SECURITY;

CREATE POLICY clients_vendor_scope ON clients
  USING (owner_vendor_id = current_setting('app.vendor_id', true)::UUID
         OR current_setting('app.is_platform', true)::BOOLEAN);
CREATE POLICY users_vendor_scope ON users
  USING ((owner_vendor_id = current_setting('app.vendor_id', true)::UUID
          OR client_id IN (SELECT id FROM clients
                           WHERE owner_vendor_id = current_setting('app.vendor_id', true)::UUID))
         OR current_setting('app.is_platform', true)::BOOLEAN);

-- Append-only guard for audit_events
REVOKE UPDATE, DELETE ON audit_events FROM PUBLIC;

-- ─── Role seed (idempotent) — roles referenced by RBAC + tests (M1-T05/M3) ──
-- Permission bundles (C73); role keys are stable identifiers used app-wide.
INSERT INTO roles (key, name, is_system) VALUES
  ('super_admin',       'Super Admin',       TRUE),
  ('main_vendor',       'Main Vendor',       TRUE),
  ('vendor_admin',      'Vendor Admin',      TRUE),
  ('school_admin',      'School Admin',      TRUE),
  ('teacher',           'Teacher',           TRUE),
  ('student',           'Student',           TRUE),
  ('production_manager','Production Manager',TRUE),
  ('staff',             'Staff',             TRUE),
    ('parent',            'Parent',            TRUE),
    ('driver',            'Driver',            TRUE)
  ON CONFLICT (key) DO NOTHING;
