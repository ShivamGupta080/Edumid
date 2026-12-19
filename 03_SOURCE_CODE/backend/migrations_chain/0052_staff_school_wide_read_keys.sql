-- Migration 0052: School Staff school-wide READ keys (owner decision 2026-12-09)
-- Promoted from migrations_chain_draft/0040_staff_school_wide_read_keys.sql (run 66 drift finding).
-- Staff currently holds only dispatch.record_courier + production.stage_run.
-- School-wide reads (students roster, teachers/staff list, scoped reports) 403
-- because staff lacks the READ keys that gate GET /school/students (student.view),
-- GET /school/teachers + /school/staff (staff.view), GET /school/reports (report.view_scoped).
-- OWNER DECISION: "Staff ko school-wide read keys grant karo" (deviates from matrix L50
-- OWN/assigned scope — recorded DECISION_REGISTER 2026-12-09).
-- READ-ONLY keys only: NO write/action/approve/delete authority granted
-- (no student.create/edit/soft_delete, no proof.*, no reprint.*, no settings.manage,
--  no complaint.close/reopen, no attendance.override, no school_user.suspend).
-- ADDITIVE ONLY — no rows deleted, no data loss. Idempotent (key-based INSERT..SELECT,
-- ON CONFLICT DO NOTHING).

-- staff role id
-- INSERT staff read keys: student.view, staff.view, report.view_scoped
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.key = 'staff'
  AND p.key IN ('student.view', 'staff.view', 'report.view_scoped')
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp
    WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- Verify
-- SELECT r.key role, p.key perm FROM role_permissions rp
-- JOIN roles r ON r.id=rp.role_id JOIN permissions p ON p.id=rp.permission_id
-- WHERE r.key='staff' ORDER BY p.key;
