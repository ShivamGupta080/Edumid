-- 0054_super_principal_parity_school_admin_grants.sql
-- §20.6 EXACT-PARITY REPAIR (owner, verbatim 9 Dec 2026): "Super principal ko
-- utne hi permission hai jitne principal ko hai bus wo multi campus work kar
-- sakta hai." = the Super Principal (roles.key 'super_principal') holds EXACTLY
-- the Principal's permission set; its ONLY extra reach is multi-campus.
--
-- DRIFT FOUND (run 90, 2026-12-12): the committed default suite
-- `phase1-roles-p1-1.grants.spec.ts` (§20.6 exact-parity + additive-only
-- invariant) went RED on committed HEAD da0b6fa — `school_admin` (= the
-- Principal role in this codebase, see migration 0010 header) had drifted to
-- hold FOUR keys that `super_principal` lacked, breaking SP ≡ Principal:
--   report.view_scoped  (granted to school_admin by 0032_reports_export_permission.sql)
--   staff.view          (granted to school_admin by 0049_school_admin_school_wide_grants.sql,
--                        owner decision 2026-12-10)
--   student.create      (granted to school_admin by 0049, owner decision 2026-12-10)
--   student.soft_delete (granted to school_admin by 0010/0049)
-- Those migrations widened the Principal WITHOUT carrying SP along, so SP went
-- stale relative to the role it must exactly mirror. This is the
-- edumid-rbac-audit pitfall-10 SEED-gap class (the matrix + §20.6 authorize SP
-- to hold everything the Principal holds; the seed simply omitted SP) — the fix
-- is an idempotent grant to SP, NEVER a guard change and NEVER removing a key
-- from school_admin.
--
-- SP still holds its OWN §20.6 extra reach (campus.read, campus.report.view,
-- design.list, design.batch.list, design.change.list from 0040/0041/0051) —
-- this migration only ADDS the 4 Principal keys SP was missing. Nothing is
-- removed; nothing is weakened.
--
-- Additive + idempotent (ON CONFLICT DO NOTHING) — re-runnable, never removes a
-- grant. Commit order: migration FIRST, then any dependent code (none here —
-- the keys already exist; only SP's grant rows were missing).

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.key IN (
  'report.view_scoped',
  'staff.view',
  'student.create',
  'student.soft_delete'
)
WHERE r.key = 'super_principal'
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  )
ON CONFLICT DO NOTHING;
