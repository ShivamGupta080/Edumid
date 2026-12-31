-- 0085_teacher_student_verify.sql
-- Persist the class teacher's data-verification verdict on a student row
-- (POST /teacher/students/:id/verify, audit P0-7).
--
-- verdict: 'verified' | 'needs_fix' | 'rejected', plus a free-text note and the
-- deciding teacher. verified_at is set ONLY when verdict = 'verified', so the
-- verify-queue (students where verified_at IS NULL) keeps showing
-- needs_fix/rejected students until the class teacher marks them verified.
--
-- Class-scope stays in TeacherService.verifyStudent (scopedStudent joins
-- user_classes + filters client_id/deleted_at): a teacher can only record a
-- verdict for a student in one of their own assigned classes; anything else 404s
-- before any write. No cross-class oracle, no other-school write.
--
-- Idempotent: safe to re-run (columns guarded, constraint dropped+re-added).

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'students' AND column_name = 'verification_verdict'
  ) THEN
    ALTER TABLE students ADD COLUMN verification_verdict text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'students' AND column_name = 'verification_note'
  ) THEN
    ALTER TABLE students ADD COLUMN verification_note text;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'students' AND column_name = 'verification_by'
  ) THEN
    ALTER TABLE students ADD COLUMN verification_by uuid REFERENCES users(id);
  END IF;
END $$;

ALTER TABLE students DROP CONSTRAINT IF EXISTS students_verification_verdict_check;
ALTER TABLE students
  ADD CONSTRAINT students_verification_verdict_check
  CHECK (verification_verdict IS NULL OR verification_verdict IN ('verified', 'needs_fix', 'rejected'));

COMMENT ON COLUMN students.verification_verdict IS 'Class-teacher data-verification verdict: verified | needs_fix | rejected (POST /teacher/students/:id/verify)';
COMMENT ON COLUMN students.verification_note IS 'Free-text note captured with the verification verdict';
COMMENT ON COLUMN students.verification_by IS 'users.id of the teacher who recorded the verdict';
