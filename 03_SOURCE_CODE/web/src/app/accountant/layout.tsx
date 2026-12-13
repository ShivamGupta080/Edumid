import Link from 'next/link';
import { headers } from 'next/headers';
import Icon from '@/components/Icon';
import '@/styles/m3_accountant.css';

/**
 * Staff Accountant console — M3 shell ported from staff_accountant_console.html.
 * Nav = STF_routesBy.accountant (Billing + Activity & Support), verbatim.
 */

const NAV_GROUPS: { group: string; items: { id: string; label: string; icon: string; badge?: number }[] }[] = [
  { group: 'Billing', items: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
    { id: 'invoices', label: 'Invoices', icon: 'receipt', badge: 2 },
    { id: 'documents', label: 'Financial Docs', icon: 'fileText' },
    { id: 'wallet', label: 'Payments & Ledger', icon: 'wallet' },
    { id: 'clientwallet', label: 'Client Wallet', icon: 'wallet' },
    { id: 'refunds', label: 'Refund Requests', icon: 'undo', badge: 2 },
    { id: 'periods', label: 'Periods & Ledgers', icon: 'calendar' },
    { id: 'reports', label: 'Reports & GST', icon: 'barChart' },
  ]},
  { group: 'Activity & Support', items: [
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare' },
  ]},
];

export default async function AccountantLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const pathname = h.get('x-pathname') ?? '/accountant';
  const active = pathname.split('/')[2] || 'dashboard';

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Accountant / Billing Clerk</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => (
                <Link key={it.id} href={`/accountant/${it.id}`} className={`nav-item${active === it.id ? ' active' : ''}`}>
                  <Icon name={it.icon} size={20} />
                  <span className="nav-label">{it.label}</span>
                  {it.badge != null && <span className="nav-badge warn">{it.badge}</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">RV</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name">Rakesh Verma</div>
            <div className="sidebar-foot-role">Billing · mID1008</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button className="icon-btn" aria-label="Toggle navigation"><Icon name="menu" size={22} /></button>
        <span className="chip primary">STF1.1</span>
        <span className="page-title">Dashboard</span>
        <div className="topbar-search">
          <input type="search" placeholder="Search records…" aria-label="Search billing records" />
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
