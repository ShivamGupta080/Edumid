import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_pm.css';

/**
 * Production Manager console — M3 shell ported from production_manager_console.html.
 * Nav = PM_routes (19 items / 4 groups) extracted verbatim from the prototype.
 * The shell IS the design source; content views reuse api.ts / real data.
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string; badge?: number; tone?: string }[] }[] = [
  { group: 'Shop Floor', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'queue', label: 'Production Queue', icon: 'inbox', badge: 2, tone: 'info' },
    { id: 'active', label: 'Active Jobs', icon: 'printer' },
    { id: 'schedule', label: 'Schedule & Plan', icon: 'calendar' },
    { id: 'tasks', label: 'Task Management', icon: 'clipboard' },
    { id: 'execution', label: 'Print Execution', icon: 'zap' },
    { id: 'qc', label: 'QC', icon: 'checkCircle', badge: 1, tone: 'warn' },
    { id: 'stages', label: 'Stages & Operators', icon: 'users' },
    { id: 'dispatch', label: 'Dispatch', icon: 'truck' },
    { id: 'operator', label: 'Operator View', icon: 'userCheck' },
    { id: 'students', label: 'Student Cards', icon: 'userCheck' },
  ]},
  { group: 'Exceptions', items: [
    { id: 'reprints', label: 'Reprints', icon: 'refresh' },
    { id: 'holds', label: 'Holds & Exceptions', icon: 'flag', badge: 2, tone: 'danger' },
    { id: 'machines', label: 'Machines', icon: 'server' },
    { id: 'materials', label: 'Materials & Stock', icon: 'layers' },
  ]},
  { group: 'Reports & Support', items: [
    { id: 'reports', label: 'Reports', icon: 'barChart' },
    { id: 'tickets', label: 'Support Tickets', icon: 'messageSquare', badge: 2, tone: 'warn' },
    { id: 'locked', label: 'Locked Approvals', icon: 'lock' },
  ]},
  { group: 'Tools', items: [
    { id: 'designstudio', label: 'Design Studio', icon: 'layers' },
  ]},
];

export default async function PMLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/production-manager';
  const active = pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Production Manager</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link
                  key={it.id}
                  href={`/production-manager/${it.id}`}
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
          <div className="avatar">RS</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">R. Shinde</div>
            <div className="sidebar-foot-role">Production Manager · Shop Floor</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">PM1</span>
        <span className="page-title">Dashboard</span>
        <span className="pm-scope-chip" hidden></span>
        <div className="topbar-search">
          <input type="search" placeholder="Search jobs, QC, operators, machines…" aria-label="Search production records" />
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
