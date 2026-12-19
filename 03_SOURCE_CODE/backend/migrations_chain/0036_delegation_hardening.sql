-- 0036_delegation_hardening.sql — R-2 delegation security-condition hardening (NEXT_SCOPE_PACKAGE §1).
--
-- WHY: the R-2 owner ruling approved the existing `delegations` table (migration 0012) as the
-- data model SUBJECT to security conditions. The 9-condition audit found 4 NOT MET:
--   #2 time-boxing   — no `expires_at` column, so a never-revoked delegation is valid forever.
--   #5 grant/revoke  — no controller route exposes the grant/revoke lifecycle (endpoints added in
--                      school-proof.controller.ts, see the module).
--   #6 delegator-lapse — the guard never re-verifies the DELEGATOR (principal_id) still natively
--                      holds the authority; a stale delegation survives the delegator's own
--                      permission loss.
--   #7 expiry        — no `expires_at`, so expiry cannot be enforced.
-- This migration is the additive schema half (conditions #2/#7): the `expires_at` column + the
-- indexes the hardened guard + grant/revoke endpoints need. Additive only; idempotent.
--
-- Guard hardening (conditions #2/#6/#7) lives in `abac.service.ts hasDelegation` +
-- `attendance.service.ts canOverride` (expiry check + delegator natively-holds re-verify).
-- The grant/revoke lifecycle (condition #5) is POST /school/delegations +
-- POST /school/delegations/:id/revoke in school-proof.controller.ts, audited.

BEGIN;

-- 1. Time-box: an optional expiry. NULL = no expiry (legacy rows stay valid).
ALTER TABLE delegations ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- 2. Indexes the hardened guard + lifecycle endpoints need.
CREATE INDEX IF NOT EXISTS idx_delegations_principal ON delegations(principal_id);
CREATE INDEX IF NOT EXISTS idx_delegations_active ON delegations(is_active, revoked_at, expires_at);

COMMIT;
