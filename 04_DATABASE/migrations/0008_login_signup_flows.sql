-- EdumID PRS remediation — Login/Signup spec v2 (§6 OTP, §4 login, §10 password,
-- §11 MFA verify-at-signin, §5.3 KYC, §5.4 vendor-code, §7 tracking, §5.2 geo).
-- Additive only: no existing table/column is altered or dropped.

-- ─── §2.2 User ID (login identifier: prefix + 8 Crockford Base32 + check) ─────
ALTER TABLE users ADD COLUMN IF NOT EXISTS user_id VARCHAR(16) UNIQUE;
CREATE INDEX IF NOT EXISTS idx_users_user_id ON users(user_id) WHERE user_id IS NOT NULL;

-- ─── §6 OTP requests (login / recovery / tracking / activation) ───────────────
-- Independent of otp_challenges (which is bound to a *known* user_id for signup
-- verification). otp_requests is bound to a MOBILE + PURPOSE so it can be issued
-- BEFORE an account is resolved (§6.5 OTP login, §7 tracking, §10.2 recovery).
CREATE TABLE otp_requests (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purpose       VARCHAR(20) NOT NULL,          -- login|recovery|tracking|activation
  mobile_e164   VARCHAR(20) NOT NULL,
  otp_hash      TEXT NOT NULL,                 -- per-OTP salt argon2 hash, never plaintext
  salt          TEXT NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,          -- 5 minutes (§6.1)
  attempts      INT NOT NULL DEFAULT 0,        -- 5 wrong entries then invalidated (§6.1)
  consumed_at   TIMESTAMPTZ,                   -- single-use
  invalidated_at TIMESTAMPTZ,                  -- set when attempts exhausted
  session_ref   TEXT,                          -- draft/session binding (§6.1)
  ip            INET,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_otp_requests_lookup ON otp_requests(purpose, mobile_e164, consumed_at, created_at DESC);
-- Resend-cooldown ladder state (30/60/120/300s, §6.1) + rolling send limits.
CREATE TABLE otp_send_state (
  mobile_e164   VARCHAR(20) NOT NULL,
  purpose       VARCHAR(20) NOT NULL,
  resend_count  INT NOT NULL DEFAULT 0,        -- index into the cooldown ladder
  cooldown_until TIMESTAMPTZ NOT NULL DEFAULT now(),
  hour_window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  hour_count    INT NOT NULL DEFAULT 0,        -- 5 per hour (§6.1/§14.1)
  day_window_start  TIMESTAMPTZ NOT NULL DEFAULT now(),
  day_count     INT NOT NULL DEFAULT 0,        -- 10 per day
  ip            INET,                          -- last requesting IP (per-IP cap)
  ip_hour_window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hour_count INT NOT NULL DEFAULT 0,        -- 20 per hour per IP
  PRIMARY KEY (mobile_e164, purpose)
);
CREATE INDEX idx_otp_send_state_ip ON otp_send_state(ip, ip_hour_window_start);

-- ─── §4.4 / §14.1 login failure throttling (password + OTP login) ─────────────
CREATE TABLE login_attempts (
  identifier    VARCHAR(120) NOT NULL,         -- normalised identifier
  kind          VARCHAR(10) NOT NULL DEFAULT 'password', -- password|otp
  failed_count  INT NOT NULL DEFAULT 0,
  window_start  TIMESTAMPTZ NOT NULL DEFAULT now(),      -- 15-minute window
  soft_locks_24h INT NOT NULL DEFAULT 0,
  locked_until  TIMESTAMPTZ,
  last_attempt_at TIMESTAMPTZ,
  PRIMARY KEY (identifier, kind)
);

-- ─── §11/C60 MFA challenge at sign-in (signed, single-use, rate-limited) ──────
CREATE TABLE mfa_login_challenges (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  challenge_hash TEXT NOT NULL,                -- sha256 of the signed challenge token
  verified      BOOLEAN NOT NULL DEFAULT FALSE,
  consumed_at   TIMESTAMPTZ,
  attempts      INT NOT NULL DEFAULT 0,
  locked_until  TIMESTAMPTZ,
  expires_at    TIMESTAMPTZ NOT NULL,
  ip            INET,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_mfa_challenge_hash ON mfa_login_challenges(challenge_hash);

-- ─── §10.2 password reset tokens (issued only after a verified recovery OTP) ──
CREATE TABLE password_resets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash    TEXT NOT NULL,                 -- argon2 hash at rest
  expires_at    TIMESTAMPTZ NOT NULL,          -- 10 minutes, single-use (§10.2)
  used_at       TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_password_resets_user ON password_resets(user_id, used_at);

-- ─── §5.3 KYC business documents (server-side, never returned to client) ──────
CREATE TABLE application_documents (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id     UUID NOT NULL REFERENCES vendor_applications(id) ON DELETE CASCADE,
  type               VARCHAR(40) NOT NULL,      -- pan_card|gst_certificate|business_proof|owner_photo_id|shop_photo
  storage_key        TEXT NOT NULL,             -- random name, private, not a public path
  mime               VARCHAR(60) NOT NULL,
  size               INT NOT NULL,
  original_name      TEXT,
  scan_status        VARCHAR(20) NOT NULL DEFAULT 'pending',
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_application_documents_app ON application_documents(application_id, type);

-- ─── §7 application tracking throttle (5 / hour per Application ID) ───────────
CREATE TABLE application_track_attempts (
  application_code VARCHAR(24) NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL DEFAULT now(),
  count         INT NOT NULL DEFAULT 0,
  PRIMARY KEY (application_code)
);

-- ─── §5.4 vendor-code validation throttle (10 / hour per IP) ──────────────────
CREATE TABLE vendor_code_attempts (
  ip            INET NOT NULL,
  window_start  TIMESTAMPTZ NOT NULL DEFAULT now(),
  count         INT NOT NULL DEFAULT 0,
  PRIMARY KEY (ip)
);

-- ─── §7 Application ID (VA-YYMM-XXXXXX) on vendor applications ────────────────
ALTER TABLE vendor_applications
  ADD COLUMN IF NOT EXISTS application_code VARCHAR(24) UNIQUE,
  ADD COLUMN IF NOT EXISTS mobile_e164 VARCHAR(20),
  ADD COLUMN IF NOT EXISTS vendor_code_entered VARCHAR(24),
  ADD COLUMN IF NOT EXISTS linked_main_vendor_id UUID REFERENCES vendors(id),
  ADD COLUMN IF NOT EXISTS route_type VARCHAR(20),   -- code | default | override
  ADD COLUMN IF NOT EXISTS business_name VARCHAR(200);
CREATE INDEX IF NOT EXISTS idx_vendor_applications_code ON vendor_applications(application_code);

-- ─── §5.2 state → district lookup (server-side, filtered by State) ────────────
CREATE TABLE geo_locations (
  id         SERIAL PRIMARY KEY,
  state      VARCHAR(80) NOT NULL,
  district   VARCHAR(80) NOT NULL,
  UNIQUE (state, district)
);
CREATE INDEX idx_geo_state ON geo_locations(state);
