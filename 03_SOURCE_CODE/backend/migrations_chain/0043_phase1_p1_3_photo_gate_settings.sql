-- 0043 — Phase 1 P1-3 (photo approval gate + parent/student settings)
-- Owner decision §20.8 / D8 + §20.12(3). Additive only (no drop/delete/rewrite).
--
-- (a) Photo approval gate — "hard gate: card+photo go to vendor only after
--     send-for-printing". Records on the STUDENT whether the school has released
--     that student's ID-card data for printing. Defaults to 'not_sent' so every
--     existing student is NOT released (safe default). The vendor card build is
--     denied until a school-side role sends it for printing.
-- (b) Parent/student settings — owner-recorded defaults: ON (C23/C29 + D6=A).
--     Toggled by the Principal; stored in the existing `settings` table as
--     client-scoped KV ({enabled:true|false}); no migration needed for values.
--     New permission key below allows school roles to send-for-printing.

-- ---------- (a) students.print_release_status ----------
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS print_release_status VARCHAR(20) NOT NULL DEFAULT 'not_sent';
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS sent_for_printing_by UUID NULL REFERENCES users(id);
ALTER TABLE students
  ADD COLUMN IF NOT EXISTS sent_for_printing_at TIMESTAMPTZ NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'students'::regclass AND conname = 'students_print_release_status_check'
  ) THEN
    ALTER TABLE students
      ADD CONSTRAINT students_print_release_status_check
      CHECK (print_release_status IN ('not_sent','sent'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_students_print_release
  ON students (client_id, print_release_status);

-- ---------- (b) new permission key: send-for-printing (client scope) ----------
INSERT INTO permissions (key, scope)
VALUES ('student.card.send_print', 'client')
ON CONFLICT (key) DO NOTHING;

-- School-side roles that may release a student's card data for printing
-- (owner §20.8: teacher, staff, or above — VP / Principal; + Super Principal
-- as Principal-equivalent per §20.6).
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r, permissions p
WHERE r.key IN ('school_admin','super_principal','vice_principal','teacher','staff')
  AND p.key = 'student.card.send_print'
ON CONFLICT DO NOTHING;