-- 0056: vendor_staff role (PRS §9 / C-4; 05_USER_ROLES: "Create vendor staff — Main Vendor
-- (own staff); Super Admin (internal staff and Admins)"; 14_LOGIN: "Vendor staff: invited
-- by vendor admin"). A vendor-scoped staff member invited by a vendor admin. Carries
-- owner_vendor_id like vendor_admin, so the §D-021 vendor-code login authenticator
-- (owner_vendor_id-scoped, role-agnostic) applies identically.
INSERT INTO roles (key, name, is_system) VALUES
  ('vendor_staff', 'Vendor Staff', TRUE)
ON CONFLICT (key) DO NOTHING;
