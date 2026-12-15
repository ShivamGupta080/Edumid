import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_subvendor.css';

/**
 * Sub Vendor console — M3 shell ported from sub_vendor_console.html.
 * Nav = SV_routes (23 items / 7 groups) extracted verbatim from the prototype.
 * Grouping preserved exactly (incl. prototype's profile-in-Finance placement).
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string; badge?: number; tone?: string }[] }[] = [
  { group: 'Overview', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'today', label: 'Today Board', icon: 'calendar' },
  ]},
  { group: 'Operations', items: [
    { id: 'clients', label: 'My School', icon: 'school', badge: 1 },
    { id: 'projects', label: 'Projects', icon: 'layers' },
    { id: 'data', label: 'Data & Photos', icon: 'database', badge: 2, tone: 'warn' },
    { id: 'students', label: 'Students & Photos', icon: 'graduationCap', badge: 3, tone: 'warn' },
    { id: 'bulk-upload', label: 'Bulk Upload', icon: 'upload' },
    { id: 'proof', label: 'Design & Proof', icon: 'image' },
    { id: 'vcard-fee', label: 'V-card Fee / Payment', icon: 'qrCode' },
    { id: 'production', label: 'Production & Delivery', icon: 'truck' },
  ]},
  { group: 'Commercial', items: [
    { id: 'quotes', label: 'Quotes', icon: 'receipt', badge: 1 },
    { id: 'orders', label: 'Print Orders', icon: 'printer', badge: 1, tone: 'warn' },
    { id: 'my-orders', label: 'My Orders', icon: 'shoppingCart' },
    { id: 'support', label: 'Support', icon: 'messageSquare', badge: 1, tone: 'warn' },
  ]},
  { group: 'Finance', items: [
    { id: 'rates', label: 'Reprint Rates', icon: 'percent' },
    { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet' },
    { id: 'settlement', label: 'Settlement', icon: 'creditCard' },
    { id: 'expenses', label: 'Expenses & Profit', icon: 'receipt' },
    { id: 'commission', label: 'Commission', icon: 'percent' },
    { id: 'fin-docs', label: 'Financial Documents', icon: 'fileText' },
    { id: 'profile', label: 'My Profile', icon: 'building' },
  ]},
  { group: 'Insights', items: [
    { id: 'reports', label: 'Reports', icon: 'barChart' },
  ]},
  { group: 'Tools', items: [
    { id: 'designstudio', label: 'Design Studio', icon: 'layers' },
  ]},
  { group: 'Account', items: [
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ]},
];

export default async function SVLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/sub-vendor';
  const active = pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Sub Vendor Console</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link
                  key={it.id}
                  href={`/sub-vendor/${it.id}`}
                  className={`nav-item${active === it.id ? ' active' : ''}`}
                >
                  <Icon name={it.icon} size={20} />
                  <span className="nav-label">{it.label}</span>
                  {it.badge != null && (
                    <span className={`nav-badge ${it.tone === 'warn' ? 'warn' : it.tone === 'danger' ? 'danger' : ''}`}>
                      {it.badge}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">AK</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Anand Kulkarni</div>
            <div className="sidebar-foot-role">Sub Vendor · mID1013 · single-user</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">SV1</span>
        <span className="page-title">Dashboard</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search schools, projects, orders…" aria-label="Search sub-vendor records" />
        </div>
        <div className="topbar-actions">
          <button className="icon-btn" aria-label="Notifications"><Icon name="bell" size={22} /></button>
          <button className="icon-btn" aria-label="Dark mode"><Icon name="moon" size={22} /></button>
          <a className="icon-btn" href="/api/logout" aria-label="Log out"><Icon name="logout" size={22} /></a>
        </div>
      </header>

      <main className="content">{children}</main>
    </div>
  );
}
