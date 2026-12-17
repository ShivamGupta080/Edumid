import SvShell from '@/components/sub-vendor/SvShell';
import '@/styles/m3_subvendor.css';

/**
 * Sub Vendor console — M3 shell ported from sub_vendor_console.html.
 * Nav = SV_routes (23 items / 7 groups) extracted verbatim from the prototype.
 * Grouping preserved exactly (incl. prototype's profile-in-Finance placement).
 *
 * The shell is a client component (SvShell) because every control in it is live:
 * the real identity comes from GET /vendor/profile, nav badges are computed from
 * the real reads, and the menu / bell / theme / search controls all do something.
 */
export default function SVLayout({ children }: { children: React.ReactNode }) {
  return <SvShell>{children}</SvShell>;
}
