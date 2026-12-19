-- 0032 — M7 Reports Export (owner-authorized Phase 1, 2026-12-04)
-- C28: exports need EXPLICIT permission + audit. `GET /school/reports/export`
-- is gated by `report.view_scoped` (already seeded) — the Principal
-- (school_admin) is the school's report owner and already reads the same data
-- via the ungated `GET /school/reports`, so this grant does NOT widen what the
-- Principal can SEE; it only enables the export serialization of that same
-- data. Idempotent (ON CONFLICT DO NOTHING). NO existing permission removed,
-- NO other role granted, vendor/client isolation preserved.
--
-- NOTE: `report.view_scoped` was already inserted (RBAC migration 0012); only
-- the school_admin grant is added here.

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r CROSS JOIN permissions p
WHERE r.key = 'school_admin' AND p.key = 'report.view_scoped'
ON CONFLICT (role_id, permission_id) DO NOTHING;
