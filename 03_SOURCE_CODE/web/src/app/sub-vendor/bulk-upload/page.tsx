'use client';

/**
 * Sub Vendor — Bulk Upload (SHARED wizard, Student only).
 *
 * Same SHARED component as every other surface; only the scope differs. Sub
 * vendor users carry the parent Main Vendor's `vendor` claim, so `/clients`
 * returns the schools they may service and the server asserts ownership on
 * every call. Teacher/staff are not offered (backend `VENDOR_NO_TEACHER_STAFF`).
 */

import BulkUploadWizard from '@/components/BulkUploadWizard';

export default function SubVendorStudentsPage() {
  return (
    <BulkUploadWizard
      section="student"
      sections={['student']}
      scope="vendor"
      lockedLabel="My school only"
    />
  );
}
