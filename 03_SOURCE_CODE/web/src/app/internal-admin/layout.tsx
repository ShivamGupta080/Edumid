'use client';

/**
 * Internal Admin console shell — ported faithfully from the approved prototype
 * 02_DESIGN/Web_Console/admin_console.html (`.app` grid → `.sidebar` +
 * `.topbar` + `.content` + `.sidebar-foot`; `AD_routes` nav with groups and
 * badges; `AD1` scope chip; search + theme toggle + avatar in the topbar).
 *
 * Nav state lives here and is provided to the page via AdminCtx (the page
 * renders the active view), mirroring the Reprint console's context pattern.
 * Styling is the prototype's verbatim <style> block (m3_admin.css) — no
 * Tailwind re-expression, per the fidelity-restoration contract.
 */

import { useState } from 'react';
import Icon from '@/components/Icon';
import { AdminCtx, type AdminNavKey } from './console-context';
import '@/styles/m3_admin.css';

type NavItem = { id: AdminNavKey; label: string; icon: string; badge?: number };

/** The prototype's AD_routes (admin_console.html ~1526), exact order/labels/
 *  icons/groups/badges. designstudio is grouped under 'Tools' in the source. */
const AD_ROUTES: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'tickets', label: 'Support & Tickets', icon: 'inbox', badge: 4 },
  { id: 'vendors', label: 'Vendor Applications', icon: 'shield', badge: 3 },
  { id: 'verifications', label: 'Verifications', icon: 'userCheck', badge: 4 },
  { id: 'staff', label: 'My Staff', icon: 'userPlus' },
  { id: 'pms', label: 'My Production Managers', icon: 'factory' },
  { id: 'clients', label: 'My Clients', icon: 'school' },
  { id: 'onlinevendors', label: 'Default Online Vendors', icon: 'globe', badge: 2 },
  { id: 'sell', label: 'Sell & Dispatch', icon: 'shoppingCart' },
  { id: 'catalog', label: 'Product Catalog', icon: 'layers' },
  { id: 'users', label: 'Users Directory', icon: 'users' },
  { id: 'dataops', label: 'Data Operations', icon: 'database', badge: 2 },
  { id: 'catalogue', label: 'Catalogue', icon: 'package' },
  { id: 'projects', label: 'Projects', icon: 'layers' },
  { id: 'students', label: 'Students', icon: 'graduationCap' },
  { id: 'delivery', label: 'Delivery', icon: 'truck' },
  { id: 'finance', label: 'Finance', icon: 'wallet' },
  { id: 'audit', label: 'Audit Log', icon: 'fileText' },
  { id: 'designstudio', label: 'Design Studio', icon: 'layers' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

/** Prototype group order (AD_buildNav derives groups from first appearance). */
const GROUP_ORDER = ['Monitoring', 'Organisation', 'Governance', 'Tools'];
const GROUP_OF: Record<AdminNavKey, string> = {
  dashboard: 'Monitoring',
  tickets: 'Monitoring',
  vendors: 'Monitoring',
  verifications: 'Monitoring',
  staff: 'Organisation',
  pms: 'Organisation',
  clients: 'Organisation',
  onlinevendors: 'Organisation',
  sell: 'Organisation',
  catalog: 'Organisation',
  users: 'Organisation',
  dataops: 'Organisation',
  catalogue: 'Organisation',
  projects: 'Organisation',
  students: 'Organisation',
  delivery: 'Organisation',
  finance: 'Governance',
  audit: 'Governance',
  settings: 'Governance',
  designstudio: 'Tools',
};

const TITLES: Record<AdminNavKey, string> = Object.fromEntries(
  AD_ROUTES.map((r) => [r.id, r.label]),
) as Record<AdminNavKey, string>;

export default function InternalAdminLayout({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<AdminNavKey>('dashboard');
  const [search, setSearch] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  const [dark, setDark] = useState(false);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  }

  const groups = GROUP_ORDER.map((g) => ({
    group: g,
    items: AD_ROUTES.filter((r) => GROUP_OF[r.id] === g),
  })).filter((g) => g.items.length > 0);

  return (
    <AdminCtx.Provider value={{ route, setRoute, search, setSearch, dark, toggleTheme }}>
      <div className={`app${navOpen ? ' nav-open' : ''}`}>
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">E</div>
            <div className="brand-text">
              <div className="brand-name">EdumID</div>
              <div className="brand-sub">Admin Console</div>
            </div>
          </div>
          <nav className="nav-scroll" id="AD_nav">
            {groups.map((g) => (
              <div key={g.group}>
                <div className="nav-group-title">{g.group}</div>
                {g.items.map((r) => (
                  <button
                    key={r.id}
                    className={`nav-item${route === r.id ? ' active' : ''}`}
                    data-nav={r.id}
                    title={r.label}
                    onClick={() => setRoute(r.id)}
                  >
                    <Icon name={r.icon} size={18} />
                    <span className="nav-label">{r.label}</span>
                    {r.badge != null && <span className="nav-badge warn">{r.badge}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>
          <div className="sidebar-foot">
            <div className="avatar">RA</div>
            <div className="sidebar-foot-text">
              <div className="sidebar-foot-name">Rohit Anand</div>
              <div className="sidebar-foot-role">Internal Admin</div>
            </div>
            <button
              className="icon-btn"
              title="Sign out"
              aria-label="Sign out"
              style={{ marginLeft: 'auto' }}
              onClick={() => {
                if (typeof window !== 'undefined') window.location.href = '/login';
              }}
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </aside>

        <header className="topbar">
          <button
            className="icon-btn"
            title="Menu"
            aria-label="Toggle navigation"
            onClick={() => setNavOpen(!navOpen)}
          >
            <Icon name="menu" size={22} />
          </button>
          <span className="chip">AD1</span>
          <div className="page-title">{TITLES[route] ?? 'Dashboard'}</div>
          <div className="topbar-search">
            <span id="AD_searchIcon">
              <Icon name="search" size={20} />
            </span>
            <input
              type="search"
              placeholder="Search tickets, vendors, users…"
              aria-label="Search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="topbar-actions">
            <span className="chip clickable ad-scope-chip" title="Context switcher — vendor / school / project / academic year">
              <span className="dot"></span>
              <span className="chip-label">Scope</span>
            </span>
            <button className="icon-btn ad-tb-btn" title="Context switcher" aria-label="Context switcher">
              <Icon name="sliders" size={20} />
            </button>
            <button className="icon-btn ad-tb-btn" title="Task center" aria-label="Task center">
              <Icon name="clipboard" size={20} />
            </button>
            <button className="icon-btn ad-tb-btn" title="Notifications" aria-label="Notifications">
              <Icon name="bell" size={20} />
            </button>
            <button className="icon-btn" title="Toggle theme" aria-label="Toggle theme" onClick={toggleTheme}>
              <Icon name={dark ? 'sun' : 'moon'} size={20} />
            </button>
            <div className="avatar sm">RA</div>
          </div>
        </header>

        <main className="content" id="view">{children}</main>
      </div>
    </AdminCtx.Provider>
  );
}
