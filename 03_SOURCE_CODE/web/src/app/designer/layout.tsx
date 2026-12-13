import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_designer.css';

/**
 * Staff Designer console — M3 shell ported from staff_designer_console.html.
 * Nav = STF_routesBy.designer (Pre-Press + Activity & Support), verbatim.
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string; badge?: number; href: string }[] }[] = [
  { group: 'Pre-Press', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', href: '/designer' },
    { id: 'designstudio', label: 'Design Studio', icon: 'layers', href: '/design-studio' },
    { id: 'queue', label: 'Work Queue', icon: 'clipboard', badge: 2, href: '/designer/queue' },
    { id: 'templates', label: 'Template Library', icon: 'layers', href: '/designer/templates' },
    { id: 'binding', label: 'Variable Binding', icon: 'link', href: '/designer/binding' },
    { id: 'proofs', label: 'Proofs & Versions', icon: 'history', href: '/designer/proofs' },
    { id: 'corrections', label: 'Corrections', icon: 'undo', href: '/designer/corrections' },
    { id: 'export', label: 'Export & Handoff', icon: 'package', href: '/designer/export' },
  ]},
  { group: 'Activity & Support', items: [
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', href: '/designer/support' },
  ]},
];

export default async function DesignerLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/designer';
  const active = pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Staff Designer</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link key={it.id} href={it.href} className={`nav-item${active === it.id ? ' active' : ''}`}>
                  <Icon name={it.icon} size={20} />
                  <span className="nav-label">{it.label}</span>
                  {it.badge ? <span className="nav-badge warn">{it.badge}</span> : null}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">AP</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Anita Sharma</div>
            <div className="sidebar-foot-role">Pre-Press · mID1008</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">STF1.1</span>
        <span className="page-title">Dashboard</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search jobs, templates, proofs…" aria-label="Search designer records" />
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
