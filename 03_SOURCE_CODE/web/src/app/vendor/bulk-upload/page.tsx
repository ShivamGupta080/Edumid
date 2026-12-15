'use client';

/**
 * Main Vendor / Vendor Admin — Bulk Upload (SHARED wizard, Student only).
 *
 * Vendor roles get the Student section only: the backend rejects teacher/staff
 * writes from a vendor caller with `VENDOR_NO_TEACHER_STAFF` (bulk-import
 * service `writeRow`), so no tab is offered. The school (clientId) is required
 * for vendor scope — the wizard loads the vendor's own `/clients` and passes it.
 * Vendor roles are LOCKED to their own scope; the server re-checks ownership.
 */

import BulkUploadWizard from '@/components/BulkUploadWizard';

export default function VendorBulkUploadPage() {
  return (
    <BulkUploadWizard
      section="student"
      sections={['student']}
      scope="vendor"
      lockedLabel="Own scope"
    />
  );
}
