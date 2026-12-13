-- 0042_correction_teacher_fault.sql — Corrections Flow B, teacher-fault escalation
-- (owner decision D1 §20.1 + D9 §20.9, recorded 9 Dec 2026). Additive + idempotent.
-- No existing table/column is dropped or altered. NO seed data.
--
-- Owner (D1 §20.1, verbatim): "jab student se correction request aayegi to teacher
-- usko approve karega, if teacher se fault hui hai to teacher correct karega aur
-- higher authority principal, vice principal, coordinator ko bhejega aur wo approve
-- karke usko vendor ko bhejega."
-- Owner (D9 §20.9): "...if a teachers fault then principal, cordinator and vice
-- principal are approver." and "A Teacher can never approve a correction of their
-- own fault."
--
-- GAP this closes: the corrections module had NO way to attribute a correction's
-- fault to the teacher, so a teacher could review + APPROVE their own data fault
-- (corrections.service.ts reviewed by the same teacher). D1 forbids that: a
-- teacher-fault correction must ESCALATE to a higher authority (Principal / VP /
-- Coordinator) for approval before it reaches the vendor.
--
-- This migration ONLY adds the fault-attribution column the service needs to route
-- a teacher-fault correction to the higher-authority approver set. It grants no
-- permission and weakens nothing: the higher-authority approval is a STRICTER gate
-- than the teacher self-approval it replaces (D1).
--
-- The BACKEND (corrections.service.ts) enforces the routing; this migration stores it.

-- fault_party: who is responsible for the incorrect data. NULL = not attributed
-- (the normal student/parent data correction, approved by the class teacher).
-- 'teacher' = the class teacher's own data fault → must escalate to the higher
-- authority approver set; the teacher cannot approve their own fault (D1/D9).
ALTER TABLE correction_requests ADD COLUMN IF NOT EXISTS fault_party VARCHAR(20);

DO $$ BEGIN
  ALTER TABLE correction_requests ADD CONSTRAINT correction_requests_fault_party_check
    CHECK (fault_party IS NULL OR fault_party IN ('student','parent','teacher','school','other'));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_correction_requests_fault ON correction_requests(fault_party);
