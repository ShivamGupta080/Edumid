import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_dataclerk.css';

/**
 * Staff Data Clerk console — M3 shell ported from staff_dataclerk_console.html.
 * Nav = STF_routesBy.dataclerk (Data Cell), verbatim.
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string; badge?: number; href?: string }[] }[] = [
  { group: 'Data Cell', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'import', label: 'Bulk Import', icon: 'upload', href: '/data-clerk/imports' },
    { id: 'batches', label: 'Import Batches', icon: 'database', href: '/data-clerk/imports' },
    { id: 'photos', label: 'Bulk Photo Match', icon: 'image', badge: 1 },
    { id: 'profiles', label: 'Mapping Profiles', icon: 'sliders' },
  ]},
];

export default async function DataClerkLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/data-clerk';
  const active = pathname.startsWith('/data-clerk/imports') ? 'import' : pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Data Clerk</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link key={it.id} href={it.href ?? `/data-clerk/${it.id}`} className={`nav-item${active === it.id ? ' active' : ''}`}>
                  <Icon name={it.icon} size={20} />
                  <span className="nav-label">{it.label}</span>
                  {it.badge != null && <span className="nav-badge warn">{it.badge}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">PS</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Priya Nair</div>
            <div className="sidebar-foot-role">Data Cell · mID1008</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">STF1.1</span>
        <span className="page-title">Dashboard</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search records…" aria-label="Search data records" />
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
