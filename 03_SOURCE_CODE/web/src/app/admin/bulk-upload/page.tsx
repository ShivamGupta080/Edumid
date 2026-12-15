'use client';

/**
 * Super Admin (Owner) — Bulk Upload.
 *
 * Wires the ONE shared `BulkUploadWizard` for the platform Owner: every campus
 * is selectable (campus list from `GET /projects`), all three sections are
 * offered. Scope + permission are still enforced server-side per call.
 */

import CampusBulkUpload from '@/components/CampusBulkUpload';

export default function AdminBulkUploadPage() {
  return <CampusBulkUpload />;
}
