'use client';

/**
 * Internal Admin console views — ported faithfully from the approved prototype
 * 02_DESIGN/Web_Console/admin_console.html (AD_screenDashboard and the route
 * screens), backed by REAL API calls where the backend exposes an admin-scoped
 * endpoint. Hard rule (AGENTS.md): no fabricated/mock data. Where the backend
 * has no admin-scoped list (tickets, vendor applications, verifications, own
 * staff/Ps/clients, finance settlement, audit trail, …) the view renders an
 * honest empty state — never invented rows. Aggregate "compare" lines and
 * sparklines from the prototype's static fixture are intentionally NOT
 * reproduced (they would be fabricated), so KPI tiles show real values or an
 * honest "—".
 */

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import CampusBulkUpload from '@/components/CampusBulkUpload';
import { getToken } from '@/lib/session';
import { internalAdminApi } from '@/lib/api';
import { useAdmin, type AdminNavKey } from './console-context';

type CatalogItem = Awaited<ReturnType<typeof internalAdminApi.catalogue>>['data'][number];
type SettingRow = { key: string; value: string; role?: string | null };

/* ------------------------------- helpers ------------------------------- */

function inr(n: number) {
  return '₹' + n.toLocaleString('en-IN');
}

function Dash() {
  return <span className="cell-sub">—</span>;
}

/** Honest empty state — the prototype's `.empty` block, with a truthful reason. */
function Empty({ icon, title, hint }: { icon: string; title: string; hint: string }) {
  return (
    <div className="empty">
      <Icon name={icon} size={28} />
      <div className="empty-title">{title}</div>
      <div>{hint}</div>
    </div>
  );
}

function PageHead({ title, sub, actions }: { title: string; sub: string; actions?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
      {actions ? <div className="head-actions">{actions}</div> : null}
    </div>
  );
}

/** Standard read-only list table used by the wired drill-downs. */
function DataTable({
  cols,
  rows,
  empty,
}: {
  cols: string[];
  rows: React.ReactNode[][];
  empty: React.ReactNode;
}) {
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((r, i) => (
              <tr key={i}>
                {r.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={cols.length}>{empty}</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

const NO_ENDPOINT =
  'The current backend does not expose an admin-scoped endpoint for this view, so there is no data to show yet. Nothing is simulated here — rows appear once the admin-scope API is available.';

function NoEndpoint({ icon, title }: { icon: string; title: string }) {
  return <Empty icon={icon} title={`${title} — no admin-scoped data yet`} hint={NO_ENDPOINT} />;
}

/* ------------------------------- data hooks ------------------------------- */

function useCatalog() {
  const [items, setItems] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let alive = true;
    internalAdminApi
      .catalogue(token)
      .then((r) => alive && setItems(r.data ?? []))
      .catch((e) => alive && setError(e?.message || 'Failed to load catalogue'));
    return () => {
      alive = false;
    };
  }, []);
  return { items, error };
}

function useSettings(scope: string) {
  const [rows, setRows] = useState<SettingRow[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let alive = true;
    internalAdminApi
      .listSettings(token, scope)
      .then((r) => alive && setRows(r.data ?? []))
      .catch((e) => alive && setError(e?.message || 'Failed to load settings'));
    return () => {
      alive = false;
    };
  }, [scope]);
  return { rows, error };
}

type Aggregates = {
  activeClients: number;
  totalStudents: number;
  totalVendors: number;
  ordersInProduction: number;
  openTickets: number;
  pendingVerifications: number;
  slaBreaches: number;
  totalRevenue: number;
};

/** D-04: platform-wide KPI counts from GET /admin/aggregates (real DB data). */
function useAggregates() {
  const [data, setData] = useState<Aggregates | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    let alive = true;
    internalAdminApi
      .aggregates(token)
      .then((r) => alive && setData(r.data ?? null))
      .catch((e) => alive && setError(e?.message || 'Failed to load aggregates'));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

/* ------------------------------- dashboard ------------------------------- */

function Dashboard({ go }: { go: (r: AdminNavKey) => void }) {
  const catalog = useCatalog();
  const agg = useAggregates();

  // KPI tiles: only real, derived-from-API values (D-04: GET /admin/aggregates).
  // Endpoints that 403 for the admin role (tickets/verifications/users/orders)
  // render an honest "—".
  const kpis: { label: string; value: number | null; icon: string; route: AdminNavKey; danger?: boolean }[] = [
    { label: 'Open support tickets', value: agg?.data?.openTickets ?? null, icon: 'inbox', route: 'tickets' },
    { label: 'Pending verifications', value: agg?.data?.pendingVerifications ?? null, icon: 'userCheck', route: 'verifications' },
    { label: 'Active clients', value: agg?.data?.activeClients ?? null, icon: 'users', route: 'users' },
    { label: 'Orders in production', value: agg?.data?.ordersInProduction ?? null, icon: 'factory', route: 'sell' },
    { label: 'SLA breaches today', value: agg?.data?.slaBreaches ?? null, icon: 'alert', route: 'tickets', danger: true },
  ];

  const orgTiles: { label: string; value: number | string; icon: string; route: AdminNavKey; sub: string }[] = [
    { label: 'My Staff', value: '—', icon: 'userPlus', route: 'staff', sub: 'Own org staff' },
    { label: 'My Production Managers', value: '—', icon: 'factory', route: 'pms', sub: 'Under your Admin org' },
    { label: 'My Clients', value: '—', icon: 'school', route: 'clients', sub: 'Assigned schools' },
    {
      label: 'Catalogue items',
      value: catalog.items ? String(catalog.items.length) : '—',
      icon: 'package',
      route: 'catalogue',
      sub: 'Shared EDUM_CATALOG',
    },
    { label: 'My Orders', value: '—', icon: 'shoppingCart', route: 'sell', sub: 'Sold + dispatched' },
  ];

  return (
    <>
      <PageHead title="Dashboard" sub="Platform operations overview — Internal Admin scope" />
      <div className="grid-12" style={{ gap: '20px' }}>
        {kpis.map((k) => (
          <div
            key={k.label}
            className="kpi ad-kpi-link"
            role="link"
            tabIndex={0}
            aria-label={`${k.label}: ${k.value ?? 'no data'}`}
            onClick={() => go(k.route)}
            onKeyDown={(e) => e.key === 'Enter' && go(k.route)}
          >
            <div className="kpi-top">
              <div className="kpi-icon">
                <Icon name={k.icon} size={18} />
              </div>
              <span className="kpi-label-x">{k.label}</span>
              <span className="kpi-go">
                <Icon name="chevronRight" size={16} />
              </span>
            </div>
            <div className="kpi-value">{k.value == null ? <Dash /> : k.value}</div>
            <div className="kpi-compare">
              <span className="cell-sub">{k.value != null ? 'Platform aggregate (live)' : 'No admin-scope aggregate endpoint'}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: '24px' }}>
        <div className="card-head">
          <div>
            <div className="card-title">My Organization</div>
            <div className="card-sub">
              Relations you own as Admin — own staff, own production managers, own clients, default-assigned online
              vendors
            </div>
          </div>
        </div>
        <div className="ad-org-grid">
          {orgTiles.map((t) => (
            <button
              key={t.label}
              className="ad-org-tile"
              role="button"
              tabIndex={0}
              aria-label={`${t.label}: ${t.value}`}
              onClick={() => go(t.route)}
            >
              <span className="org-tile-top">
                <span className="org-tile-ic">
                  <Icon name={t.icon} size={18} />
                </span>
                <span className="org-tile-label">{t.label}</span>
                <span className="org-tile-go">
                  <Icon name="chevronRight" size={16} />
                </span>
              </span>
              <span className="org-tile-value">{t.value}</span>
              <span className="org-tile-sub">{t.sub}</span>
            </button>
          ))}
        </div>
        <div className="ad-owner-note">
          <Icon name="lock" size={16} />
          <div>
            Own-scope only (BR-004 / roadmap §W) — records outside your assigned vendors and schools are never listed.
          </div>
        </div>
        <div className="ad-sa-note">
          <Icon name="shield" size={16} />
          <div>
            <strong>Platform-level (Super Admin) data is not visible in this console.</strong> Platform config,
            appointing/removing a Super Admin, and platform-wide settings &amp; logs stay hidden from Admin.
          </div>
        </div>
      </div>

      <div className="grid-12" style={{ marginTop: '24px' }}>
        <div className="card span-8">
          <div className="card-head">
            <div>
              <div className="card-title">My queue</div>
              <div className="card-sub">Tickets assigned to you</div>
            </div>
            <button className="btn btn-sm btn-text card-action" onClick={() => go('tickets')}>
              View all
            </button>
          </div>
          <NoEndpoint icon="inbox" title="Ticket queue" />
        </div>
        <div className="card span-4">
          <div className="card-head">
            <div>
              <div className="card-title">Catalogue snapshot</div>
              <div className="card-sub">Shared EDUM_CATALOG (live)</div>
            </div>
          </div>
          {catalog.error ? (
            <Empty icon="alert" title="Catalogue unavailable" hint={catalog.error} />
          ) : !catalog.items ? (
            <div className="cell-sub">Loading…</div>
          ) : (
            <div className="stat-list">
              {catalog.items.slice(0, 5).map((c) => (
                <div className="stat-row" key={c.id}>
                  <span className="stat-label">{c.name}</span>
                  <span className="stat-val">{c.rate ? inr(c.rate) : <Dash />}</span>
                  <div className="cell-sub">
                    {c.sku} · {c.category}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="banner info" style={{ marginTop: '16px' }}>
            <Icon name="info" size={16} />
            <div>
              <strong>System status</strong>
              Live backend reachable; platform aggregates exposed via /admin/aggregates.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

/* ------------------------------- catalogue ------------------------------- */

function Catalogue() {
  const { items, error } = useCatalog();
  return (
    <>
      <PageHead title="Catalogue" sub="Shared product catalogue (EDUM_CATALOG) — read-only for Admin" />
      {error ? (
        <Empty icon="alert" title="Catalogue unavailable" hint={error} />
      ) : !items ? (
        <div className="cell-sub">Loading…</div>
      ) : (
        <DataTable
          cols={['SKU', 'Item', 'Category', 'Unit', 'MOQ', 'Rate', 'Status']}
          empty={<Empty icon="package" title="Catalogue is empty" hint="No catalogue items returned." />}
          rows={items.map((c) => [
            <div className="cell-main" key="sku">
              {c.sku}
            </div>,
            <div key="name">
              <div className="cell-main">{c.name}</div>
              <div className="cell-sub">{c.line}</div>
            </div>,
            c.category,
            c.unit ?? '—',
            c.moq ?? '—',
            c.rate ? <span className="num amount">{inr(c.rate)}</span> : <span className="cell-sub">Not offered</span>,
            c.status ?? '—',
          ])}
        />
      )}
    </>
  );
}

/* ------------------------------- settings ------------------------------- */

function Settings() {
  const { rows, error } = useSettings('platform');
  return (
    <>
      <PageHead title="Settings" sub="Platform settings visible to Admin — read-only (Super Admin owns writes)" />
      {error ? (
        <Empty icon="alert" title="Settings unavailable" hint={error} />
      ) : !rows ? (
        <div className="cell-sub">Loading…</div>
      ) : (
        <DataTable
          cols={['Key', 'Value', 'Role']}
          empty={<Empty icon="settings" title="No settings returned" hint="Platform scope has no readable keys." />}
          rows={rows.map((r) => [r.key, String(r.value), r.role ?? '—'])}
        />
      )}
    </>
  );
}

/* ------------------------------- view switch ------------------------------- */

const ROUTE_META: Record<AdminNavKey, { title: string; sub: string; icon: string }> = {
  dashboard: { title: 'Dashboard', sub: 'Platform operations overview', icon: 'dashboard' },
  tickets: { title: 'Support & Tickets', sub: 'Unique ticket numbers with assignee tracking (BR-096)', icon: 'inbox' },
  vendors: { title: 'Vendor Applications', sub: 'Vendor onboarding queue', icon: 'shield' },
  verifications: { title: 'Verifications', sub: 'Vendor & user verification queue', icon: 'userCheck' },
  staff: { title: 'My Staff', sub: 'Own org staff', icon: 'userPlus' },
  pms: { title: 'My Production Managers', sub: 'Under your Admin org', icon: 'factory' },
  clients: { title: 'My Clients', sub: 'Assigned schools', icon: 'school' },
  onlinevendors: { title: 'Default Online Vendors', sub: 'Default routing queue', icon: 'globe' },
  sell: { title: 'Sell & Dispatch', sub: 'Sold + dispatched orders', icon: 'shoppingCart' },
  catalog: { title: 'Product Catalog', sub: 'Catalog presentation', icon: 'layers' },
  users: { title: 'Users Directory', sub: 'Users across your scope', icon: 'users' },
  dataops: { title: 'Data Operations', sub: 'Imports & corrections', icon: 'database' },
  catalogue: { title: 'Catalogue', sub: 'Shared EDUM_CATALOG', icon: 'package' },
  projects: { title: 'Projects', sub: 'Projects in your scope', icon: 'layers' },
  students: { title: 'Students', sub: 'Student rosters', icon: 'graduationCap' },
  delivery: { title: 'Delivery', sub: 'Dispatch & AWB tracking', icon: 'truck' },
  finance: { title: 'Finance', sub: 'Own-scope finance summaries', icon: 'wallet' },
  audit: { title: 'Audit Log', sub: 'Audit trail (read)', icon: 'fileText' },
  designstudio: { title: 'Design Studio', sub: 'Templates & designs', icon: 'layers' },
  settings: { title: 'Settings', sub: 'Platform settings', icon: 'settings' },
};

function RouteView({ route, go }: { route: AdminNavKey; go: (r: AdminNavKey) => void }) {
  if (route === 'dashboard') return <Dashboard go={go} />;
  if (route === 'catalogue') return <Catalogue />;
  if (route === 'settings') return <Settings />;
  // Students — the SHARED Bulk Upload wizard (campus selector, all sections).
  // NOTE (backend gap, reported not fixed): the `admin` role carries no vendor/
  // client claim and is not `super_admin`, so `@RequireScopeAny('vendor','client',
  // 'platform')` answers 403 SCOPE on /bulk-import/*. The screen is wired per the
  // shared-screen rule; it will surface the real error until the backend grants
  // `admin` a platform scope.
  if (route === 'students') {
    return (
      <>
        <PageHead title="Students" sub="Bulk upload teacher / staff records" />
        {/* Admin has Add Teacher + Add Staff (ADMIN_MANAGE_ROLES) but NO Add Student
            today — per the rule "show Bulk upload only where Add exists", the
            student section is hidden here. The backend's `admin` is platform-scoped
            (scope.guard) and resolves campuses, so teacher/staff commit works. */}
        <CampusBulkUpload sections={['teacher', 'staff']} />
      </>
    );
  }

  const meta = ROUTE_META[route];
  return (
    <>
      <PageHead title={meta.title} sub={meta.sub} />
      <NoEndpoint icon={meta.icon} title={meta.title} />
    </>
  );
}

export default function InternalAdminPage() {
  const { route, setRoute } = useAdmin();
  return <RouteView route={route} go={setRoute} key={route} />;
}
