/**
 * Sub Vendor Console v2 — the 41 numbered screens, extracted from the prototype's
 * OWN route table, not from the spec.
 *
 * Source: 02_DESIGN/Web_Console/sub_vendor_console_v2.html
 *   · base array            SV_routes          :2502-2537   (34 entries)
 *   · splice after my-orders                   :6326-6331   (+ Product Rates, Supplies Shop, Assign Jobs)
 *   · splice after ao-jobs                     :6575-6576   (+ Staff and jobs, Credits and plans)
 *   · splice after p-projects                  :6981-6982   (+ Data hub)
 *   · splice at index 1                        :7258-7259   (+ All Screens)
 *   · label/hidden overrides                   :6573        (commission → "Earnings and commission",
 *                                                           ao-jobs hidden + redirected to ao-staff)
 *   · School hub moved + Notifications added    :7571-7578  (clients unhidden as "School hub" after
 *                                                           "schools"; ao-notif after p-settings)
 *   · numbering                                :7244-7246, 7259-7270  (01..41 over visible routes)
 *
 * 41 visible routes → numbering 1..41. `ao-jobs` stays in the table with hidden:true
 * because the prototype keeps it as a redirect stub (navTo('ao-jobs') → screen 26).
 *
 * Icons are the prototype's own lucide names; src/components/lucide_icons.json has all of them.
 */

export interface Sv2Route {
  id: string;
  label: string;
  icon: string;
  group: string;
  hidden?: boolean;
}

export const SV2_ROUTES: Sv2Route[] = [
  /* ---- Overview ---- */
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Overview' },
  { id: 'ao-index', label: 'All Screens', icon: 'dashboard', group: 'Overview' },
  { id: 'today', label: 'Today Board', icon: 'calendar', group: 'Overview' },

  /* ---- Schools and projects ---- */
  { id: 'schools', label: 'Schools', icon: 'school', group: 'Schools and projects' },
  { id: 'clients', label: 'School hub', icon: 'school', group: 'Schools and projects' },
  { id: 'p-projects', label: 'Project workspace', icon: 'layers', group: 'Schools and projects' },
  { id: 'ao-data', label: 'Data hub', icon: 'database', group: 'Schools and projects' },
  { id: 'students', label: 'Students & Photos', icon: 'graduationCap', group: 'Schools and projects' },
  { id: 'import', label: 'Student data import', icon: 'upload', group: 'Schools and projects' },
  { id: 'formsettings', label: 'Form settings', icon: 'settings', group: 'Schools and projects' },
  { id: 'photostudio', label: 'AI Photo Studio', icon: 'camera', group: 'Schools and projects' },
  { id: 'templates', label: 'Templates', icon: 'layers', group: 'Schools and projects' },
  { id: 'proofs', label: 'Proofs', icon: 'image', group: 'Schools and projects' },
  { id: 'tasks', label: 'Tasks', icon: 'checkCircle', group: 'Schools and projects' },

  /* ---- Commercial ---- */
  { id: 'p-quotes', label: 'Quote builder', icon: 'receipt', group: 'Commercial' },
  { id: 'printorder', label: 'Print order wizard', icon: 'printer', group: 'Commercial' },
  { id: 'p-orders', label: 'Print orders', icon: 'printer', group: 'Commercial' },
  { id: 'p-production', label: 'Production floor', icon: 'settings', group: 'Commercial' },
  { id: 'operator', label: 'Operator stage screen', icon: 'layers', group: 'Commercial' },
  { id: 'dispatch', label: 'Dispatch and delivery', icon: 'truck', group: 'Commercial' },
  { id: 'reprints', label: 'Reprint requests', icon: 'refresh', group: 'Commercial' },
  { id: 'publicorders', label: 'Public orders (Retail)', icon: 'shoppingCart', group: 'Commercial' },
  { id: 'my-orders', label: 'My Orders', icon: 'shoppingCart', group: 'Commercial' },
  { id: 'ao-rates', label: 'Product Rates', icon: 'percent', group: 'Commercial' },
  { id: 'ao-shop', label: 'Supplies Shop', icon: 'shoppingCart', group: 'Commercial' },
  { id: 'ao-jobs', label: 'Assign Jobs', icon: 'truck', group: 'Commercial', hidden: true },
  { id: 'ao-staff', label: 'Staff and jobs', icon: 'users', group: 'Commercial' },

  /* ---- Finance ---- */
  { id: 'ao-credits', label: 'Credits and plans', icon: 'wallet', group: 'Finance' },
  { id: 'finance', label: 'Finance', icon: 'wallet', group: 'Finance' },
  { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Finance' },
  { id: 'vcard-fee', label: 'V-card Fee / Payment', icon: 'qrCode', group: 'Finance' },
  { id: 'rates', label: 'Reprint Rates', icon: 'percent', group: 'Finance' },
  { id: 'p-expenses', label: 'Expenses', icon: 'receipt', group: 'Finance' },
  { id: 'settlements', label: 'Settlements', icon: 'creditCard', group: 'Finance' },
  { id: 'commission', label: 'Earnings and commission', icon: 'percent', group: 'Finance' },
  { id: 'fin-docs', label: 'Financial Documents', icon: 'fileText', group: 'Finance' },
  { id: 'p-reports', label: 'Reports and commission', icon: 'barChart', group: 'Finance' },

  /* ---- Support ---- */
  { id: 'complaints', label: 'Complaints', icon: 'messageSquare', group: 'Support' },

  /* ---- Tools ---- */
  { id: 'designstudio', label: 'Design Studio', icon: 'layers', group: 'Tools' },

  /* ---- Account ---- */
  { id: 'profile', label: 'My Profile', icon: 'building', group: 'Account' },
  { id: 'p-settings', label: 'Vendor settings', icon: 'settings', group: 'Account' },
  { id: 'ao-notif', label: 'Notifications & activity', icon: 'settings', group: 'Account' },
];

/** SV_rid alias map (:2539) — short ids and legacy ids resolve to the real route. */
export const SV2_REDIRECTS: Record<string, string> = {
  projects: 'p-projects',
  quotes: 'p-quotes',
  orders: 'p-orders',
  production: 'p-production',
  expenses: 'p-expenses',
  reports: 'p-reports',
  settings: 'p-settings',
  data: 'photostudio',
  proof: 'proofs',
  support: 'complaints',
  settlement: 'settlements',
  /* screen 02 aliases — the task's own names for the All Screens index */
  'all-screens': 'ao-index',
  screens: 'ao-index',
  /* screen 07 aliases — the task's names for the Data hub (prototype id ao-data).
     NOTE `data` itself stays mapped to photostudio: that is the prototype's own
     legacy alias (:2539), and changing it would silently re-point the AI Photo
     Studio links. */
  datahub: 'ao-data',
  'data-hub': 'ao-data',
  /* screen 08 aliases — the task's own name for Students & Photos (prototype id `students`) */
  'students-photos': 'students',
  'students_photos': 'students',
  /* screen 09 aliases — the task's own names for Student data import (prototype id `import`).
     NOTE the live nav number of `import` is 09 (…08 Students & Photos), so Go-to
     box `9` opens it; `8` stays Students & Photos, exactly as in the prototype. */
  'student-import': 'import',
  'students-import': 'import',
  'import-students': 'import',
  'studentdataimport': 'import',
  /* screen 41 aliases — the prototype's HIDDEN route `clients`
     (`{ id: 'clients', label: 'My School', group: 'Hidden', hidden: true }`,
     :2536). ADD-ON 8 unhides it as "School hub" (:7571-7573), so the real
     route id in the live nav is `clients` (#5). `myschool` / `my-school` are
     the task's names for the same screen; they resolve here, never to a new
     route (adding a 42nd route would break the prototype's 01..41 numbering). */
  myschool: 'clients',
  'my-school': 'clients',
  /* hidden stub → screen 26 (prototype :6574) */
  'ao-jobs': 'ao-staff',
  /* screen 15 alias — the task's own name for the Print order wizard; the
     prototype's real route id is `printorder` (:52), so this resolves there
     instead of opening a 42nd route. */
  'p-order-wizard': 'printorder',
};

/**
 * Related-screens strip — the prototype's raw map from ADD-ON 3 (:7276).
 *
 * Kept with the prototype's ORIGINAL ids on purpose: the prototype never rewrote
 * this list after its own add-ons renamed routes (projects→p-projects,
 * data→photostudio, orders→p-orders, proof→proofs, quotes→p-quotes, …), so its
 * renderer (`num(id)` at :7246 returns '' for an unknown id) silently drops those
 * entries. Reproducing that is what makes the strip read "03 Today Board ·
 * 05 School hub" on the Dashboard exactly like the running prototype. Inventing
 * new links here would be a redesign, not a port.
 */
export const SV2_RELATED: Record<string, string[]> = {
  dashboard: ['today', 'clients', 'projects', 'data', 'orders'],
  today: ['data', 'proof', 'orders'],
  clients: ['projects', 'data', 'quotes', 'orders'],
  projects: ['clients', 'data', 'proof', 'quotes'],
  data: ['students', 'proof', 'projects', 'clients'],
  students: ['data', 'proof', 'projects'],
  proof: ['projects', 'data', 'quotes'],
  quotes: ['orders', 'clients', 'fin-docs'],
  orders: ['production', 'my-orders', 'wallet'],
  production: ['orders', 'my-orders'],
  'my-orders': ['ao-shop', 'orders', 'wallet'],
  wallet: ['settlement', 'fin-docs', 'ao-shop'],
  settlement: ['wallet', 'expenses'],
  expenses: ['wallet', 'reports'],
  'ao-rates': ['quotes', 'ao-shop'],
  'ao-shop': ['wallet', 'expenses', 'my-orders'],
  'ao-jobs': ['projects', 'orders', 'production'],
};

export function sv2Visible(): Sv2Route[] {
  return SV2_ROUTES.filter((r) => !r.hidden);
}

/** Two-digit screen number, '' when the route is hidden (prototype num(), :7246). */
export function sv2Num(id: string): string {
  const i = sv2Visible().findIndex((r) => r.id === id);
  if (i < 0) return '';
  return (i + 1 < 10 ? '0' : '') + (i + 1);
}

export function sv2Lab(id: string): string {
  return SV2_ROUTES.find((r) => r.id === id)?.label ?? id;
}

export function sv2Resolve(id: string): string {
  const real = SV2_REDIRECTS[id] ?? id;
  return SV2_ROUTES.some((r) => r.id === real && !r.hidden) ? real : 'dashboard';
}

/** Consecutive grouping — exactly how SV_renderNav emits group titles (:2558-2569). */
export function sv2Groups(): { group: string; items: Sv2Route[] }[] {
  const out: { group: string; items: Sv2Route[] }[] = [];
  for (const r of sv2Visible()) {
    const last = out[out.length - 1];
    if (!last || last.group !== r.group) out.push({ group: r.group, items: [r] });
    else last.items.push(r);
  }
  return out;
}
