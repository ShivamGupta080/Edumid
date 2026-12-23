'use client';

/** Main Vendor Console — default page for /vendor route.
 *
 *  Sub-Vendor Console v2 has been moved to /sub-vendor.  This route now
 *  hosts the Main Vendor Console again.
 */
export default function VendorPage() {
  return (
    <main className="vendor-page">
      <h1>Main Vendor Console</h1>
      <p className="muted">Main vendor dashboard. Sub-vendor console lives at /sub-vendor.</p>
    </main>
  );
}
