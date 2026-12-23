'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Icon from '@/components/Icon';

/** Main Vendor console shell — ported faithfully from the approved prototype
 *  02_DESIGN/Web_Console/vendor_console.html (M3 sidebar + topbar + content).
 *  Nav items/groups/badges mirror the prototype's VN_routes exactly. */

type NavItem = { id: string; label: string; icon: string; badge?: number; tone?: string; href: string };

const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '/vendor' },
    { id: 'today', label: 'Today Board', icon: 'calendar', href: '/vendor' },
  ]},
  { group: 'Business', items: [
    { id: 'clients', label: 'Clients', icon: 'school', href: '/vendor/schools' },
    { id: 'projects', label: 'Projects', icon: 'layers', href: '/vendor/pipeline' },
    { id: 'quotes', label: 'Quotes', icon: 'receipt', badge: 2, tone: 'warn', href: '/vendor' },
    { id: 'orders', label: 'Print Orders', icon: 'printer', badge: 1, tone: 'info', href: '/vendor' },
    { id: 'online-orders', label: 'Online Orders', icon: 'globe', badge: 3, tone: 'info', href: '/vendor' },
    { id: 'vcard-fee', label: 'V-card Fee / Payment', icon: 'qr', href: '/vendor' },
    { id: 'delivery', label: 'Delivery & Dispatch', icon: 'truck', href: '/vendor' },
  ]},
  { group: 'Production', items: [
    { id: 'data', label: 'Data & Photos', icon: 'database', badge: 3, tone: 'danger', href: '/vendor/photo-studio' },
    { id: 'design', label: 'Design & Proof', icon: 'image', href: '/vendor' },
    { id: 'subs', label: 'Sub Vendors', icon: 'factory', href: '/vendor' },
    { id: 'priority', label: 'Production Priority', icon: 'target', href: '/vendor' },
    { id: 'field', label: 'Field Operations', icon: 'map', href: '/vendor' },
    { id: 'students', label: 'Students & Photos', icon: 'camera', href: '/vendor' },
    { id: 'bulk-upload', label: 'Bulk Upload', icon: 'upload', href: '/vendor/bulk-upload' },
  ]},
  { group: 'Support', items: [
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', badge: 2, tone: 'danger', href: '/vendor' },
    { id: 'reports', label: 'Reports', icon: 'barChart', href: '/vendor' },
  ]},
  { group: 'Finance', items: [
    { id: 'expenses', label: 'Expenses & Profit', icon: 'wallet', href: '/vendor/finance' },
    { id: 'commission', label: 'Commission & Payouts', icon: 'percent', href: '/vendor/finance' },
    { id: 'fdocs', label: 'Financial Documents', icon: 'fileText', href: '/vendor/finance' },
    { id: 'payterms', label: 'Payment Terms', icon: 'percent', href: '/vendor/finance' },
  ]},
  { group: 'Team & Settings', items: [
    { id: 'profile', label: 'My Vendor Profile', icon: 'building', href: '/vendor' },
    { id: 'staff', label: 'My Staff', icon: 'users', href: '/vendor' },
    { id: 'settings', label: 'Settings', icon: 'settings', href: '/vendor' },
    { id: 'audit', label: 'Vendor Audit Logs', icon: 'history', href: '/vendor' },
    { id: 'rates', label: 'Reprint Rates', icon: 'percent', href: '/vendor' },
    { id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', href: '/vendor' },
  ]},
  { group: 'Tools', items: [
    { id: 'designstudio', label: 'Design Studio', icon: 'layers', href: '/design-studio' },
  ]},
];

const TITLES: Record<string, string> = Object.fromEntries(
  NAV.flatMap((g) => g.items.map((it) => [it.id, it.label])),
);

function activeFromPath(pathname: string): string {
  if (pathname.startsWith('/vendor/schools')) return 'clients';
  if (pathname.startsWith('/vendor/pipeline')) return 'projects';
  if (pathname.startsWith('/vendor/finance')) return 'expenses';
  if (pathname.startsWith('/vendor/photo-studio')) return 'data';
  if (pathname.startsWith('/vendor/bulk-upload')) return 'bulk-upload';
  return 'dashboard';
}

export default function VendorLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/vendor';
  const [navOpen, setNavOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const activeId = activeFromPath(pathname);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  }

  // /vendor (root) now hosts the Sub Vendor console v2 shell, which brings its own
  // sidebar + top bar. Rendering it inside this Main Vendor chrome would stack two
  // shells, so that one route renders bare; every other /vendor/* page keeps the
  // chrome exactly as before.
  if (pathname === '/vendor') return <>{children}</>;

  return (
    <div className={`app${navOpen ? ' nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Main Vendor Console</div>
          </div>
        </div>
        <nav className="nav-scroll" id="vn-nav">
          {NAV.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <a
                  key={it.id}
                  href={it.href}
                  className={`nav-item${activeId === it.id ? ' active' : ''}`}
                >
                  <Icon name={it.icon} size={18} />
                  <span className="nav-label">{it.label}</span>
                  {it.badge != null && (
                    <span className={`nav-badge ${it.tone ?? ''}`}>{it.badge}</span>
                  )}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">BP</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Balaji Print Solutions</div>
            <div className="sidebar-foot-role">Main Vendor · mID1008</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation" onClick={() => setNavOpen(!navOpen)}>
          <Icon name="menu" size={22} />
        </button>
        <span className="chip primary">VN1</span>
        <span className="page-title">{TITLES[activeId] ?? 'Dashboard'}</span>
        <span className="vn-scope-chip">Own scope</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search clients, projects, orders…" />
        </div>
        <div className="topbar-actions">
          <button className="icon-btn" aria-label="Notifications"><Icon name="bell" size={20} /></button>
          <button className="icon-btn" aria-label="Toggle theme" onClick={toggleTheme}>
            <Icon name={dark ? 'sun' : 'moon'} size={20} />
          </button>
          <button className="icon-btn" aria-label="Sign out"><Icon name="logout" size={20} /></button>
        </div>
      </header>

      <main className="content" id="view">{children}</main>
    </div>
  );
}