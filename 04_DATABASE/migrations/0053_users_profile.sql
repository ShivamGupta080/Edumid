-- 0053_users_profile.sql
-- Teacher / Staff profile fields (designation, qualification, experience,
-- date of joining, blood group, address, emergency contact, etc.) — stored as
-- a jsonb `profile` column on `users`, mirroring `students.profile`.
-- Additive + nullable: existing rows keep NULL (no data migration needed).
-- Tenant isolation unchanged: callers only read their OWN school's users
-- (client_id scoped) — profile fields are never returned for a foreign school.
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile JSONB;
