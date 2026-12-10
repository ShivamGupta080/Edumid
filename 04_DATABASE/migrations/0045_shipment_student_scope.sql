-- G7 (owner-authorized, advance feature): single-student shipment.
-- A shipment can be scoped to ONE student (student_id set) so its delivery /
-- receipt marks only that student's card — batch/client shipments (student_id
-- NULL) keep covering the whole class, as before. Both coexist.
ALTER TABLE shipments ADD COLUMN IF NOT EXISTS student_id uuid NULL REFERENCES students(id);
CREATE INDEX IF NOT EXISTS idx_shipments_student ON shipments(student_id) WHERE student_id IS NOT NULL;
