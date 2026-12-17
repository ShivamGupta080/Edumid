'use client';

import { usePathname } from 'next/navigation';

/**
 * Top-bar title — the prototype's SV_render() sets `#sv-badge` = "SV<index>"
 * and `#sv-title` = the active route label on every render (sub_vendor_console
 * .html, SV_routes line ~2345). The server layout can't read the pathname, so
 * this small client component does it: the id order below mirrors SV_routes
 * exactly, which keeps the "SV<n>" badge truthful.
 */

const ROUTES: { id: string; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'today', label: 'Today Board' },
  { id: 'clients', label: 'My School' },
  { id: 'projects', label: 'Projects' },
  { id: 'data', label: 'Data & Photos' },
  { id: 'students', label: 'Students & Photos' },
  { id: 'proof', label: 'Design & Proof' },
  { id: 'vcard-fee', label: 'V-card Fee / Payment' },
  { id: 'production', label: 'Production & Delivery' },
  { id: 'quotes', label: 'Quotes' },
  { id: 'orders', label: 'Print Orders' },
  { id: 'my-orders', label: 'My Orders' },
  { id: 'support', label: 'Support' },
  { id: 'rates', label: 'Reprint Rates' },
  { id: 'wallet', label: 'Wallet & Payments' },
  { id: 'settlement', label: 'Settlement' },
  { id: 'expenses', label: 'Expenses & Profit' },
  { id: 'commission', label: 'Commission' },
  { id: 'fin-docs', label: 'Financial Documents' },
  { id: 'profile', label: 'My Profile' },
  { id: 'reports', label: 'Reports' },
  { id: 'designstudio', label: 'Design Studio' },
  { id: 'settings', label: 'Settings' },
];

export default function SvTopBarTitle() {
  const pathname = usePathname() ?? '';
  const id = pathname.replace(/^\/sub-vendor\/?/, '').split('/')[0] || 'dashboard';
  const idx = ROUTES.findIndex((r) => r.id === id);
  const route = ROUTES[idx >= 0 ? idx : 0];
  return (
    <>
      <span className="chip primary">{`SV${(idx >= 0 ? idx : 0) + 1}`}</span>
      <span className="page-title">{route.label}</span>
    </>
  );
}
