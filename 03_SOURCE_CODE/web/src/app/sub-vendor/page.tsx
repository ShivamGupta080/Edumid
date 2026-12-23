'use client';

import SvV2Shell from '@/components/sub-vendor/v2/SvV2Shell';

/** Sub Vendor Console v2 — Phase A shell.
 *
 * Prototype truth: 02_DESIGN/Web_Console/sub_vendor_console_v2.html (window.SV_API).
 * This is the correct home for the Sub-Vendor v2 console: /sub-vendor route.
 * (The /vendor route hosts the Main Vendor Console.)
 *
 * Zero backend calls — no api.ts method is used here on purpose. The reads the
 * screens need do not exist for a vendor token yet (see
 * PROJECT_TRACKER/SUB_VENDOR_V2_PARITY_MAP.md §3 M1-M10 / W1-W11); every one of
 * those places renders an honest "—", never sample data.
 */
export default function SubVendorPage() {
  return <SvV2Shell />;
}
