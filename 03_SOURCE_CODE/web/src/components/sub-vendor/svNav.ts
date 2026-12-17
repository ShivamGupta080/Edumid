/**
 * Sub Vendor nav — SV_routes (23 items / 7 groups) extracted verbatim from
 * 02_DESIGN/Web_Console/sub_vendor_console.html (incl. the prototype's
 * profile-in-Finance placement).
 *
 * NO badges here: the prototype's badge numbers are mockup literals, so the
 * shell computes every badge from the real API (GET /vendor/overview,
 * /vendor/quotes, /vendor/tickets) and renders nothing when the number is 0 or
 * the endpoint is unavailable — never a fabricated count.
 */
export interface SvNavItem {
  id: string;
  label: string;
  icon: string;
}

export const NAV_GROUPS: { group: string; items: SvNavItem[] }[] = [
  {
    group: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
      { id: 'today', label: 'Today Board', icon: 'calendar' },
    ],
  },
  {
    group: 'Operations',
    items: [
      { id: 'clients', label: 'My School', icon: 'school' },
      { id: 'projects', label: 'Projects', icon: 'layers' },
      { id: 'data', label: 'Data & Photos', icon: 'database' },
      { id: 'students', label: 'Students & Photos', icon: 'graduationCap' },
      { id: 'bulk-upload', label: 'Bulk Upload', icon: 'upload' },
      { id: 'proof', label: 'Design & Proof', icon: 'image' },
      { id: 'vcard-fee', label: 'V-card Fee / Payment', icon: 'qrCode' },
      { id: 'production', label: 'Production & Delivery', icon: 'truck' },
    ],
  },
  {
    group: 'Commercial',
    items: [
      { id: 'quotes', label: 'Quotes', icon: 'receipt' },
      { id: 'orders', label: 'Print Orders', icon: 'printer' },
      { id: 'my-orders', label: 'My Orders', icon: 'shoppingCart' },
      { id: 'support', label: 'Support', icon: 'messageSquare' },
    ],
  },
  {
    group: 'Finance',
    items: [
      { id: 'rates', label: 'Reprint Rates', icon: 'percent' },
      { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet' },
      { id: 'settlement', label: 'Settlement', icon: 'creditCard' },
      { id: 'expenses', label: 'Expenses & Profit', icon: 'receipt' },
      { id: 'commission', label: 'Commission', icon: 'percent' },
      { id: 'fin-docs', label: 'Financial Documents', icon: 'fileText' },
      { id: 'profile', label: 'My Profile', icon: 'building' },
    ],
  },
  { group: 'Insights', items: [{ id: 'reports', label: 'Reports', icon: 'barChart' }] },
  { group: 'Tools', items: [{ id: 'designstudio', label: 'Design Studio', icon: 'layers' }] },
  { group: 'Account', items: [{ id: 'settings', label: 'Settings', icon: 'settings' }] },
];
