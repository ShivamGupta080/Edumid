-- 0038: School signup requests routed to a Main Vendor (owner ruling 2026-12-05)
-- In-app signup for Principal / Super Principal / Vice Principal.
-- The applicant submits a request carrying the MAIN VENDOR CODE; the request
-- lands in that vendor's approval queue. The vendor approves -> school (clients)
-- + school-side account created. No account exists until vendor approval.

CREATE TABLE IF NOT EXISTS school_signup_requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_name      VARCHAR(200) NOT NULL,
  school_code      VARCHAR(24)  NOT NULL,
  admin_name       VARCHAR(120),
  email            VARCHAR(255) NOT NULL,
  phone            VARCHAR(24),
  password_hash    TEXT         NOT NULL,
  intended_role    VARCHAR(32)  NOT NULL DEFAULT 'school_admin'
                   CHECK (intended_role IN ('school_admin','vice_principal','super_principal')),
  vendor_code      VARCHAR(24),                       -- main vendor code entered by applicant
  owner_vendor_id  UUID REFERENCES vendors(id),       -- resolved main vendor (approval queue)
  status           VARCHAR(20) NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending','approved','rejected')),
  reject_reason    VARCHAR(500),
  approved_at      TIMESTAMPTZ,
  approved_by      UUID REFERENCES users(id),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One pending/active request per email (a rejected request may re-apply).
CREATE UNIQUE INDEX IF NOT EXISTS ux_school_signup_requests_email
  ON school_signup_requests (LOWER(email));
CREATE INDEX IF NOT EXISTS ix_school_signup_requests_vendor_status
  ON school_signup_requests (owner_vendor_id, status);
