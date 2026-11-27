-- 0006_audit_immutable_and_finance_seq.sql — Audit fixes
-- (1) audit_events is append-only (C6): block UPDATE/DELETE at the DB level.
--     Corrections are expressed as a new compensating event, never an edit.
-- (2) invoice_no comes from a sequence (race-safe under concurrency).

BEGIN;

-- (1) Append-only audit trail (C6). A dedicated function is idempotently created
--     via CREATE OR REPLACE so re-running the migration is safe.
CREATE OR REPLACE FUNCTION audit_events_append_only()
RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_events is append-only (C6): % blocked', TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS audit_events_no_update ON audit_events;
CREATE TRIGGER audit_events_no_update
  BEFORE UPDATE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();

DROP TRIGGER IF EXISTS audit_events_no_delete ON audit_events;
CREATE TRIGGER audit_events_no_delete
  BEFORE DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION audit_events_append_only();

-- (2) Invoice number sequence (atomic, no count(*)+1 race).
DROP SEQUENCE IF EXISTS invoice_no_seq;
CREATE SEQUENCE invoice_no_seq START 100001;

COMMIT;
