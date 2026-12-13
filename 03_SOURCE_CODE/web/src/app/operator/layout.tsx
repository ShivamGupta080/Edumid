import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_operator.css';

/**
 * Machine Operator console — M3 shell ported from staff_operator_console.html.
 * Nav = STF_routesBy.operator (Production Floor), verbatim.
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string }[] }[] = [
  { group: 'Production Floor', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'stages', label: 'My Tasks', icon: 'factory' },
    { id: 'execution', label: 'Execution', icon: 'play' },
    { id: 'issues', label: 'Issues', icon: 'alert' },
    { id: 'output', label: 'Activity', icon: 'checkCircle' },
    { id: 'print', label: 'Print Control', icon: 'printer' },
    { id: 'floorhelp', label: 'Floor Notes', icon: 'messageSquare' },
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare' },
  ]},
];

export default async function OperatorLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/operator';
  const active = pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Machine Operator</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link key={it.id} href={`/operator/${it.id}`} className={`nav-item${active === it.id ? ' active' : ''}`}>
                  <Icon name={it.icon} size={20} />
                  <span className="nav-label">{it.label}</span>
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">MD</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Mohan Das</div>
            <div className="sidebar-foot-role">Production Floor · mID1008</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">STF1.1</span>
        <span className="page-title">Dashboard</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search records…" aria-label="Search operator records" />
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
