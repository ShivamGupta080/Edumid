-- M3 bulk upload wizard (student/teacher/staff). One shared batch-audit table
-- for ALL roles (SHARED SCREEN RULE): school-side (Principal/Super Principal/
-- Owner/Super Admin/Admin) and vendor-side (Vendor Staff/Main Vendor/Vendor/
-- Sub Vendor, students only). Preview never writes; commit records one batch.
CREATE TABLE IF NOT EXISTS bulk_import_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  section TEXT NOT NULL CHECK (section IN ('student', 'teacher', 'staff')),
  file_hash TEXT,
  mapping_profile JSONB,
  total_rows INTEGER NOT NULL DEFAULT 0,
  imported_rows INTEGER NOT NULL DEFAULT 0,
  skipped_rows INTEGER NOT NULL DEFAULT 0,
  auto_fixed INTEGER NOT NULL DEFAULT 0,
  error_file JSONB,
  idempotency_key TEXT UNIQUE,
  status TEXT NOT NULL DEFAULT 'completed',
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_bulk_import_batches_client ON bulk_import_batches (client_id, created_at DESC);
