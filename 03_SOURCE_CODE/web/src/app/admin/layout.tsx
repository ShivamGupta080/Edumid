'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Icon from '@/components/Icon';
import '@/styles/m3_superadmin.css';

/** Super Admin console shell — ported faithfully from the approved prototype
 *  02_DESIGN/Web_Console/super_admin_console.html (M3 sidebar + topbar + content).
 *  Nav items/groups mirror the prototype's SA_routes exactly. */

type NavItem = { id: string; label: string; icon: string; badge?: number; tone?: string; href: string };

const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Overview', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '/admin' },
  ]},
  { group: 'My Organization', items: [
    { id: 'mystaff', label: 'My Staff', icon: 'userCheck', href: '/admin' },
    { id: 'subvendors', label: 'My Sub Vendors', icon: 'factory', href: '/admin' },
    { id: 'orders', label: 'Print Orders', icon: 'printer', href: '/admin' },
    { id: 'sell', label: 'Products & Dispatch', icon: 'shoppingCart', href: '/admin' },
    { id: 'catalog', label: 'Product Catalog', icon: 'package', href: '/admin' },
    { id: 'projects', label: 'Projects', icon: 'clipboard', href: '/admin' },
    { id: 'production', label: 'Production (oversight)', icon: 'factory', href: '/admin' },
    { id: 'students', label: 'Student & Staff Data', icon: 'upload', href: '/admin/bulk-upload' },
    { id: 'designs', label: 'Designs & Templates', icon: 'layers', href: '/admin' },
  ]},
  { group: 'Onboarding', items: [
    { id: 'applications', label: 'Vendor Applications', icon: 'clipboard', href: '/admin/applications' },
    { id: 'vendors', label: 'Vendors & Hierarchy', icon: 'layers', href: '/admin' },
  ]},
  { group: 'Platform', items: [
    { id: 'clients', label: 'Clients (Schools)', icon: 'school', href: '/admin' },
    { id: 'users', label: 'Users & Staff', icon: 'users', href: '/admin' },
    { id: 'pms', label: 'Production Managers', icon: 'userCheck', href: '/admin' },
  ]},
  { group: 'Operations', items: [
    { id: 'complaints', label: 'Complaints', icon: 'messageSquare', href: '/admin' },
  ]},
  { group: 'Finance', items: [
    { id: 'finance', label: 'Finance & Payouts', icon: 'wallet', href: '/admin' },
    { id: 'rates', label: 'Reprint Rates', icon: 'percent', href: '/admin' },
    { id: 'expenses', label: 'Vendor Expenses', icon: 'receipt', href: '/admin' },
    { id: 'commission', label: 'Commission & Payouts', icon: 'percent', href: '/admin' },
    { id: 'financedocs', label: 'Financial Documents', icon: 'fileText', href: '/admin' },
    { id: 'paymentterms', label: 'Payment Terms', icon: 'creditCard', href: '/admin' },
    { id: 'walletpolicy', label: 'Wallet & Credit Policy', icon: 'wallet', href: '/admin' },
  ]},
  { group: 'Governance', items: [
    { id: 'audit', label: 'Audit Log', icon: 'database', href: '/admin/audit' },
    { id: 'reports', label: 'Reports', icon: 'barChart', href: '/admin' },
    { id: 'platformhealth', label: 'Platform Health', icon: 'activity', href: '/admin' },
    { id: 'saadmin', label: 'Super Admin Management', icon: 'shieldCheck', href: '/admin' },
    { id: 'dataquality', label: 'Data Quality & Corrections', icon: 'database', href: '/admin' },
    { id: 'helpcontent', label: 'Help & Content', icon: 'bookOpen', href: '/admin' },
    { id: 'ticketconfig', label: 'Ticket Configuration', icon: 'sliders', href: '/admin' },
    { id: 'settings', label: 'Settings & Security', icon: 'shield', href: '/admin/settings' },
  ]},
  { group: 'Tools', items: [
    { id: 'designstudio', label: 'Design Studio', icon: 'layers', href: '/design-studio' },
  ]},
];

const TITLES: Record<string, string> = Object.fromEntries(
  NAV.flatMap((g) => g.items.map((it) => [it.id, it.label])),
);

function activeFromPath(pathname: string): string {
  if (pathname.startsWith('/admin/applications')) return 'applications';
  if (pathname.startsWith('/admin/audit')) return 'audit';
  if (pathname.startsWith('/admin/settings')) return 'settings';
  if (pathname.startsWith('/admin/bulk-upload')) return 'students';
  return 'dashboard';
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const [navOpen, setNavOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const activeId = activeFromPath(pathname);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  }

  return (
    <div className={`app${navOpen ? ' nav-open' : ''}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Super Admin Console</div>
          </div>
        </div>
        <nav className="nav-scroll" id="sa-nav">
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
          <div className="avatar">SK</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Sunita Krishnan</div>
            <div className="sidebar-foot-role">Super Admin · Platform</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation" onClick={() => setNavOpen(!navOpen)}>
          <Icon name="menu" size={22} />
        </button>
        <span className="chip primary">SA1</span>
        <span className="page-title">{TITLES[activeId] ?? 'Dashboard'}</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search vendors, schools, users…" />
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