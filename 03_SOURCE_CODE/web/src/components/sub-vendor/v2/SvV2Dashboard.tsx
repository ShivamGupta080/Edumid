'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { mapLimit, sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — screen 01 Dashboard (Phase B body).
 *
 * Ported 1:1 from the prototype's own dashboard screen
 * `02_DESIGN/Web_Console/sub_vendor_console_v2.html` → `SV_PROTO["Vendor-Dashboard"]`
 * (the screen 01 body is an iframe srcdoc, mounted by `SV_screens.dashboard`
 * at :5485 and routed by `SV_PROTO_ROUTE["Vendor-Dashboard"] = "dashboard"` :2538).
 * Prototype blocks, in order:
 *   1. head — date line + "Good morning, Kunal" + [Add school] [New project]
 *   2. 5 KPI cards — Active projects / Proofs with schools / In production /
 *      Collected · <month> / Receivables
 *   3. 3 shortcut cards — Supplies shop / Credits and plans / Staff and jobs
 *   4. grid 7+5 — "Needs you today" (rows with Review/Release/Confirm/Open) and
 *      "Collections · <month>" (Finance →)
 *   5. grid 7+5 — "Projects in flight" table (School/Stage/Students/Due, All N →)
 *      and "How a Sub Vendor account differs" (role boundary copy)
 *
 * DATA — every number below comes from a real vendor-scoped read (parity map
 * screen-01 row + §3); nothing is sampled:
 *   GET /vendor/overview  → clients / students / projects / open_orders /
 *                           awaiting_confirm / in_production   (vendor.service.ts:529)
 *   GET /vendor/print-jobs→ order rows + status (draft = awaiting confirm,
 *                           confirmed = releasable)             (vendor.service.ts:318)
 *   GET /vendor/proofs    → proof version/status per school       (vendor.controller.ts:136)
 *   GET /vendor/projects  → project name + stage per school       (vendor.controller.ts:122)
 *   GET /vendor/profile   → greeting name (user.full_name)        (vendor.service.ts:77)
 *   GET /clients/:id/students/roster-counts → the Students column  (clients.controller)
 * Money (Collected / Receivables) has NO vendor read today — `GET /finance/*` is
 * client-scoped, so those two cards render "—" with the reason, never a sample
 * figure. Same for the credits balance and the staff list (parity map M1/M2).
 *
 * ACTIONS — no fake success. Every button either navigates to the screen that
 * owns the real write (Print orders → POST /print-orders/:id/release, Proofs,
 * Production floor, Supplies shop, Credits, Staff, Schools, Project workspace,
 * Finance, School hub) or runs the shell's real CSV download
 * (`window.SV_act` → sv2-view table → file). Nothing here pretends to have
 * written to the server.
 */

interface Overview {
  clients: number;
  students: number;
  projects: number;
  open_orders: number;
  awaiting_confirm: number;
  in_production: number;
}

interface Job {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_name: string | null;
  client_id: string | null;
  client_name: string | null;
  created_at: string | null;
  job_count: number;
}

interface Proof {
  id: string;
  client_name: string | null;
  project_name: string | null;
  version: number;
  status: string | null;
}

interface Proj {
  id: string;
  client_id: string | null;
  client_name: string | null;
  name: string | null;
  status: string | null;
  updated_at: string | null;
}

type Tone = 'warn' | 'success' | 'info' | 'danger' | 'mute';

type ActionRow = {
  tone: Tone;
  icon: string;
  title: string;
  sub: string;
  btn: string;
  go: string;
};

const EMPTY_OV: Overview = {
  clients: 0,
  students: 0,
  projects: 0,
  open_orders: 0,
  awaiting_confirm: 0,
  in_production: 0,
};

/** Prototype's own role-boundary copy (Vendor-Dashboard, last card). The sample
 *  Main Vendor name ("PrintNest Jaipur") is dropped — it is not real data. */
const DIFFERS: [string, string][] = [
  ['Your own staff', 'Add workers under Staff and jobs, then assign jobs to them.'],
  ['No Sub Vendors of your own', 'A Sub Vendor cannot create another Sub Vendor (BR-001).'],
  ['Only your own schools and data', 'You never see Main Vendor clients or other Sub Vendors (BR-004).'],
  ['Refunds are requests', 'Your Main Vendor approves them (C70).'],
  ['Sales staff and payouts', 'Managed by your Main Vendor (C71, C72).'],
];

function fmtDay(d: Date): string {
  return d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
}
function fmtMonth(d: Date): string {
  return d.toLocaleDateString('en-IN', { month: 'long' });
}
function fmtDate(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export default function SvV2Dashboard({ onNav }: { onNav: (id: string) => void }) {
  const [ov, setOv] = useState<Overview>(EMPTY_OV);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [projects, setProjects] = useState<Proj[]>([]);
  const [roster, setRoster] = useState<Record<string, number | null>>({});
  const [name, setName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Set when GET /vendor/overview fails — the KPI strip then shows "—", never 0. */
  const [ovReason, setOvReason] = useState<string | null>(null);
  /** Set when a list read fails — that panel states it, never renders as empty. */
  const [jobsReason, setJobsReason] = useState<string | null>(null);
  const [proofsReason, setProofsReason] = useState<string | null>(null);
  const [projectsReason, setProjectsReason] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your dashboard.');
      setLoading(false);
      return;
    }
    let dead = false;

    (async () => {
      // Identity for the greeting (real read, same call the old console used).
      const pf = await Promise.allSettled([subVendorApi.profile(token)]);
      if (!dead && pf[0].status === 'fulfilled') {
        const d = pf[0].value?.data as
          | { user?: { full_name?: string | null }; vendor?: { name?: string | null } }
          | null;
        setName(d?.user?.full_name?.split(' ')[0] ?? d?.vendor?.name ?? null);
      }

      // ONE aggregate call for the KPI strip (owner OR servicing, C53).
      const ovRes = await Promise.allSettled([subVendorApi.overview(token)]);
      if (!dead) {
        if (ovRes[0].status === 'fulfilled' && ovRes[0].value.data) {
          setOv({ ...EMPTY_OV, ...ovRes[0].value.data });
        } else if (ovRes[0].status === 'rejected') {
          const e = ovRes[0].reason;
          setOvReason(e instanceof Error ? e.message : 'GET /vendor/overview unavailable');
        }
      }

      // The three lists, in parallel — each panel owns its own failure text.
      const lists = await Promise.allSettled([
        subVendorApi.printJobs(token),
        subVendorApi.proofs(token),
        subVendorApi.projects(token),
      ]);
      if (dead) return;

      if (lists[0].status === 'fulfilled') setJobs((lists[0].value.data ?? []) as Job[]);
      else setJobsReason(lists[0].reason instanceof Error ? lists[0].reason.message : 'GET /vendor/print-jobs unavailable');

      if (lists[1].status === 'fulfilled') setProofs((lists[1].value.data ?? []) as Proof[]);
      else setProofsReason(lists[1].reason instanceof Error ? lists[1].reason.message : 'GET /vendor/proofs unavailable');

      let list: Proj[] = [];
      if (lists[2].status === 'fulfilled') {
        list = (lists[2].value.data ?? []) as Proj[];
        setProjects(list);
      } else {
        setProjectsReason(lists[2].reason instanceof Error ? lists[2].reason.message : 'GET /vendor/projects unavailable');
      }

      setLoading(false);

      // Per-school student counts for the visible rows only (bounded concurrency,
      // same helper the Schools screen uses — never floods the DB pool).
      const clientIds = Array.from(new Set(list.map((p) => p.client_id).filter((x): x is string => !!x))).slice(0, 6);
      if (clientIds.length) {
        await mapLimit(clientIds, 4, async (cid) => {
          try {
            const rc = await subVendorApi.rosterCounts(token, cid);
            if (!dead) setRoster((prev) => ({ ...prev, [cid]: sumRoster(rc) }));
          } catch {
            if (!dead) setRoster((prev) => ({ ...prev, [cid]: null })); // unknown → "—"
          }
          return null;
        });
      }
    })();

    return () => {
      dead = true;
    };
  }, []);

  const now = useMemo(() => new Date(), []);
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  const drafts = jobs.filter((j) => j.status === 'draft').length;
  const releasable = jobs.filter((j) => j.status === 'confirmed').length;
  const proofsWaiting = proofs.filter((p) => p.status === 'review').length;

  const proofSchools = useMemo(() => {
    const names = Array.from(new Set(proofs.filter((p) => p.status === 'review').map((p) => p.client_name).filter(Boolean)));
    return (names as string[]).slice(0, 2).join(', ');
  }, [proofs]);

  /** "Needs you today" — built only from counts that are real. */
  const actions: ActionRow[] = [];
  if (proofsWaiting > 0) {
    actions.push({
      tone: 'warn',
      icon: 'image',
      title: `${proofsWaiting} proof${proofsWaiting === 1 ? '' : 's'} with the school`,
      sub: (proofSchools || 'Waiting on the Principal') + ' · approval is the Principal’s (never yours)',
      btn: 'Review',
      go: 'proofs',
    });
  }
  if (drafts > 0) {
    actions.push({
      tone: 'info',
      icon: 'printer',
      title: `${drafts} print order${drafts === 1 ? '' : 's'} waiting for your confirm`,
      sub: 'Draft · confirm only after the advance is verified (C69)',
      btn: 'Confirm',
      go: 'p-orders',
    });
  }
  if (releasable > 0) {
    actions.push({
      tone: 'success',
      icon: 'checkCircle',
      title: `${releasable} order${releasable === 1 ? '' : 's'} ready to release`,
      sub: 'Confirmed · the server re-checks the verified advance on release (C69/C82)',
      btn: 'Release',
      go: 'p-orders',
    });
  }
  if (!ovReason && ov.in_production > 0) {
    actions.push({
      tone: 'mute',
      icon: 'settings',
      title: `${ov.in_production} order${ov.in_production === 1 ? '' : 's'} in production`,
      sub: 'Stage and quantity live on the production floor',
      btn: 'Open',
      go: 'p-production',
    });
  }

  const projectRows = useMemo(
    () =>
      [...projects]
        .sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? ''))
        .slice(0, 8),
    [projects],
  );

  const csv = useMemo(() => {
    const head = ['School', 'Project', 'Stage', 'Students', 'Updated'];
    const lines = projectRows.map((p) =>
      [
        p.client_name ?? '—',
        p.name ?? '—',
        p.status ?? '—',
        roster[p.client_id ?? ''] == null ? '—' : String(roster[p.client_id ?? '']),
        fmtDate(p.updated_at),
      ]
        .map((c) => '"' + String(c).replace(/"/g, '""') + '"')
        .join(','),
    );
    return [head.map((h) => '"' + h + '"').join(','), ...lines].join('\n');
  }, [projectRows, roster]);

  const num = (v: number) => v.toLocaleString('en-IN');

  return (
    <div className="sv-dash">
      {error && (
        <div className="banner warn" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      {/* 1. head — date + greeting + the two prototype actions */}
      <div className="page-head sv-dash-head">
        <div>
          <div className="sv-dash-date">{fmtDay(now)}</div>
          <h1>
            {greeting}
            {name ? `, ${name}` : ''}
          </h1>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline" data-a11="1" onClick={() => onNav('schools')}>
            Add school
          </button>
          <button type="button" className="btn btn-primary" data-a11="1" onClick={() => onNav('p-projects')}>
            <Icon name="plus" size={16} />
            New project
          </button>
        </div>
      </div>

      {/* 2. KPI strip — the prototype's five cards, real reads where they exist */}
      <div className="sv-dash-kpis">
        <div className="kpi">
          <div className="kpi-top">
            <Icon name="layers" size={16} />
            Active projects
          </div>
          <div className="kpi-value num">{loading || ovReason ? '—' : num(ov.projects)}</div>
          <div className="kpi-compare">
            {ovReason ? ovReason : `across ${num(ov.clients)} schools · ${num(ov.students)} students`}
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <Icon name="image" size={16} />
            Proofs with schools
          </div>
          <div className="kpi-value num">{loading || proofsReason ? '—' : num(proofs.length)}</div>
          <div className="kpi-compare">
            {proofsReason ? proofsReason : `${num(proofsWaiting)} waiting on the school`}
          </div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <Icon name="printer" size={16} />
            In production
          </div>
          <div className="kpi-value num">{loading || ovReason ? '—' : num(ov.in_production)}</div>
          <div className="kpi-compare">{ovReason ? ovReason : `${num(ov.open_orders)} open orders`}</div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <Icon name="wallet" size={16} />
            Collected · {fmtMonth(now)}
          </div>
          <div className="kpi-value num">—</div>
          <div className="kpi-compare">no vendor finance read (GET /finance/* is client-scoped)</div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <Icon name="creditCard" size={16} />
            Receivables
          </div>
          <div className="kpi-value num">—</div>
          <div className="kpi-compare">same gap — tracked as a backend task, not invented</div>
        </div>
      </div>

      {/* 3. shortcut cards */}
      <div className="sv-dash-shortcuts">
        <button type="button" className="ao-tile sv-dash-tile" data-a11="1" onClick={() => onNav('ao-shop')}>
          <span className="sv-dash-tile-ic">
            <Icon name="shoppingCart" size={20} />
          </span>
          <span>
            <b>Supplies shop</b>
            <span className="sv-dash-tile-sub">Cards, ribbons, lanyards. Spend ₹10,000, get 1 free credit.</span>
            <span className="sv-dash-tile-sub sv-dash-pending">Stock levels — (no vendor catalogue read yet)</span>
          </span>
        </button>
        <button type="button" className="ao-tile sv-dash-tile" data-a11="1" onClick={() => onNav('ao-credits')}>
          <span className="sv-dash-tile-ic">
            <Icon name="wallet" size={20} />
          </span>
          <span>
            <b>Credits and plans</b>
            <span className="sv-dash-tile-sub">Balance — · the credits module is not built yet</span>
            <span className="sv-dash-tile-sub sv-dash-ok">Orders printed by EdumID cost no credits</span>
          </span>
        </button>
        <button type="button" className="ao-tile sv-dash-tile" data-a11="1" onClick={() => onNav('ao-staff')}>
          <span className="sv-dash-tile-ic">
            <Icon name="users" size={20} />
          </span>
          <span>
            <b>Staff and jobs</b>
            <span className="sv-dash-tile-sub">Add workers and assign jobs</span>
            <span className="sv-dash-tile-sub sv-dash-pending">Staff list — (needs a vendor-scoped read)</span>
          </span>
        </button>
      </div>

      {/* 4. needs you today + collections */}
      <div className="grid-12" style={{ marginBottom: 18 }}>
        <section className="card span-7">
          <div className="card-head">
            <div className="card-title">Needs you today</div>
            <span className="card-action chip info">
              {loading ? '…' : ovReason && actions.length === 0 ? '—' : `${actions.length} action${actions.length === 1 ? '' : 's'}`}
            </span>
          </div>

          {loading ? (
            <div className="sv-dash-row-s">Loading your own scope…</div>
          ) : actions.length > 0 ? (
            actions.map((a) => (
              <div className="sv-dash-row" key={a.title}>
                <span className={`sv-dash-ic ${a.tone}`}>
                  <Icon name={a.icon} size={18} />
                </span>
                <div className="grow">
                  <div className="sv-dash-row-t">{a.title}</div>
                  <div className="sv-dash-row-s">{a.sub}</div>
                </div>
                <button type="button" className={`btn btn-sm ${a.btn === 'Release' ? 'btn-primary' : 'btn-outline'}`} data-a11="1" onClick={() => onNav(a.go)}>
                  {a.btn}
                </button>
              </div>
            ))
          ) : (
            <div className="empty">
              <Icon name="check" size={40} />
              <div className="empty-title">
                {ovReason || jobsReason || proofsReason ? 'Pending work could not be counted' : 'Nothing needs you today'}
              </div>
              <div>
                {ovReason || jobsReason || proofsReason
                  ? `${ovReason ?? jobsReason ?? proofsReason} — shown as unavailable, not as “all clear”.`
                  : 'Counts come from GET /vendor/overview, /vendor/print-jobs and /vendor/proofs for your own schools.'}
              </div>
            </div>
          )}
        </section>

        <section className="card span-5">
          <div className="card-head">
            <div className="card-title">Collections · {fmtMonth(now)}</div>
            <button type="button" className="card-action btn btn-sm btn-text" data-a11="1" onClick={() => onNav('finance')}>
              Finance →
            </button>
          </div>
          <div className="sv-dash-money num">—</div>
          <div className="sv-dash-row-s">of — invoiced</div>
          <p className="sv2-note" style={{ marginTop: 12 }}>
            Money reads are client-scoped today, so a Sub Vendor token gets 403 on GET /finance/*. No sample
            figures and no fake progress bars — this panel fills in when the vendor finance read lands.
          </p>
        </section>
      </div>

      {/* 5. projects in flight + role boundary */}
      <div className="grid-12">
        <section className="card span-7">
          <div className="card-head">
            <div className="card-title">Projects in flight</div>
            <div className="card-action" style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                data-a11="1"
                onClick={() => window.SV_act?.('Export CSV', 'Projects in flight', undefined, csv)}
              >
                Export CSV
              </button>
              <button type="button" className="btn btn-sm btn-text" data-a11="1" onClick={() => onNav('p-projects')}>
                All {projects.length || '—'} →
              </button>
            </div>
          </div>

          {loading ? (
            <div className="sv-dash-row-s">Loading projects…</div>
          ) : projectsReason ? (
            <div className="empty">
              <Icon name="alert" size={40} />
              <div className="empty-title">Projects unavailable</div>
              <div>{projectsReason}</div>
            </div>
          ) : projectRows.length === 0 ? (
            <div className="empty">
              <Icon name="layers" size={40} />
              <div className="empty-title">No projects yet</div>
              <div>Start an ID card job for one of your schools.</div>
              <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={() => onNav('p-projects')}>
                New project
              </button>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>School</th>
                    <th>Project</th>
                    <th>Stage</th>
                    <th>Students</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {projectRows.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <button
                          type="button"
                          className="sv-dash-link"
                          data-a11="1"
                          onClick={() => onNav('clients')}
                          title="Open School hub"
                        >
                          {p.client_name ?? '—'}
                        </button>
                      </td>
                      <td className="cell-sub">{p.name ?? '—'}</td>
                      <td>
                        <span className="chip">{p.status ?? '—'}</span>
                      </td>
                      <td className="num">
                        {p.client_id && roster[p.client_id] != null ? num(roster[p.client_id] as number) : '—'}
                      </td>
                      <td className="cell-sub num">{fmtDate(p.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card span-5 sv-dash-diff">
          <div className="card-head">
            <div className="card-title">How a Sub Vendor account differs</div>
          </div>
          {DIFFERS.map(([t, r]) => (
            <div className="sv-dash-row" key={t}>
              <div className="grow">
                <div className="sv-dash-row-t">{t}</div>
                <div className="sv-dash-row-s">{r}</div>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
