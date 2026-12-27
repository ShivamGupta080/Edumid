'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 03 "Today Board" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   · SV_TODAY rows            :4411-4417   (school, code, item, type, due, state, act, id)
 *   · SV_todayCounts()         :4418-4422   ({ due, delayed, all })
 *   · SV_screenToday()         :4423-4453   the screen itself
 *   · head copy                :4448-4449   'Today board' + 'SLA due today / overdue
 *                                          across my assigned schools (§10.2). Nudge the
 *                                          school or a field task to unblock it.' + the two
 *                                          head chips `<n> due today` (warn) / `<n> overdue` (danger)
 *   · filter chips             :4431-4432   All (n) / Due today (n) / Overdue (n), `chip primary` on the active one
 *   · grouping + table         :4433-4447   one card per school (title = school, card-action chip =
 *                                          its code), table heads Item / SLA / Due / Actions
 *   · row actions              :4441-4442   Open (btn-tonal, data-act nav-*) + Nudge (btn-outline, ic('send'))
 *   · action handlers          :5889-5894   today-filter → SV_state.todayFilter; nudge → toast
 *                                          'Nudge sent to <school> · follow-up logged (audited)';
 *                                          nav-data / nav-proof / nav-my-orders → SV_navTo(...)
 *   · empty state              :4452        SV_empty('checkCircle', 'Nothing due', 'No items match this filter.')
 *
 * DATA — the prototype's own rows are mock (Greenfield / Sunrise / Nirmala), so none of
 * them are reproduced. This screen reads two real vendor-scoped endpoints:
 *   GET /vendor/overview    (api.ts:570 · vendor.controller.ts:150 · vendor.service.ts:529)
 *     → clients / students / projects / open_orders / awaiting_confirm / in_production
 *   GET /vendor/print-jobs  (api.ts:440 · vendor.controller.ts:115 · vendor.service.ts:318)
 *     → order_id, order_no, status, project_name, product_kind, client_id, client_name,
 *       confirmed_at, released_at, created_at, job_count
 *
 * WHAT THE SLA IS (honest derivation, no invented server field): `print_orders` has NO
 * due-date column for a vendor token, so the SLA clock starts when the order began
 * waiting on this vendor — `created_at` for a `draft` (awaiting your confirm) and
 * `confirmed_at` (fallback `created_at`) for a `confirmed` order (ready to release).
 *   · clock started today  → "Due today"  (warn chip)
 *   · clock started earlier → "Overdue"   (danger chip) — the day it was due has passed
 * No constant threshold is invented: the split is a calendar fact. An unparsable
 * timestamp renders "—" and is counted in All only, never guessed into a bucket.
 *
 * ONLY the two statuses where the Sub Vendor still owes something are on this board
 * (`draft` = confirm, `confirmed` = release — the single write this role owns,
 * POST /print-orders/:orderId/release). Orders already released / dispatched / closed
 * are not due on this screen; they are counted in the footer note and live on
 * Print orders (screen 16) and Production floor (screen 17).
 *
 * ACTIONS — every button does something real:
 *   Open   → navigates to the screen that owns the real write (Print orders).
 *   Nudge  → the shell's confirm sheet (action engine). No vendor-scoped notification
 *            endpoint exists, so the sheet says plainly that confirming logs the request
 *            in this browser only; the button then reads "Requested ✓". No fake success.
 *   Export CSV → the action engine's real CSV download (`window.SV_act` + the rows here).
 *   Row click  → the shell's detail drawer with the real cells.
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
  project_id: string | null;
  project_name: string | null;
  product_kind: string | null;
  client_id: string | null;
  client_name: string | null;
  confirmed_at: string | null;
  released_at: string | null;
  created_at: string | null;
  job_count: number;
}

type DrillHook = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: string[];
    chips?: string[];
  }) => void;
};

type Tab = 'all' | 'due' | 'delayed';

/** Statuses where the vendor still owes an action (draft = confirm, confirmed = release). */
const ON_BOARD = ['draft', 'confirmed'];

/** What the row is waiting for + the screen that owns the real write. */
const NEEDS: Record<string, { what: string; go: string; goLabel: string }> = {
  draft: { what: 'awaiting your confirm', go: 'p-orders', goLabel: 'Print orders' },
  confirmed: { what: 'confirmed — ready to release', go: 'p-orders', goLabel: 'Print orders' },
};

type Row = {
  id: string;
  orderNo: string;
  school: string;
  schoolId: string | null;
  project: string | null;
  productKind: string | null;
  status: string;
  what: string;
  go: string;
  /** null = the timestamp is missing/unparsable → SLA renders "—", bucket unknown. */
  sla: 'due' | 'delayed' | null;
  due: string;
  clock: string | null;
  daysAgo: number | null;
};

/** Local calendar day key (the vendor's own clock, not UTC). */
function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function fmtDue(ts: string, sla: 'due' | 'delayed' | null): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  if (sla === 'due') {
    return 'Today ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
  }
  return 'Was due ' + d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

export default function SvV2Screen03({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [ov, setOv] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('all');
  /** order_id → the confirm sheet was confirmed (local request, nothing sent). */
  const [nudged, setNudged] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string | null>(null);
  const [ovReason, setOvReason] = useState<string | null>(null);
  const [jobsReason, setJobsReason] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your today board.');
      setLoading(false);
      return;
    }
    let dead = false;

    (async () => {
      const [ovRes, jobsRes] = await Promise.allSettled([
        subVendorApi.overview(token),
        subVendorApi.printJobs(token),
      ]);
      if (dead) return;

      if (ovRes.status === 'fulfilled' && ovRes.value.data) {
        setOv(ovRes.value.data as Overview);
      } else if (ovRes.status === 'rejected') {
        setOvReason(ovRes.reason instanceof Error ? ovRes.reason.message : 'GET /vendor/overview unavailable');
      }

      if (jobsRes.status === 'fulfilled') {
        setJobs((jobsRes.value.data ?? []) as Job[]);
      } else {
        setJobsReason(
          jobsRes.reason instanceof Error ? jobsRes.reason.message : 'GET /vendor/print-jobs unavailable',
        );
      }
      setLoading(false);
    })();

    return () => {
      dead = true;
    };
  }, []);

  /** Real rows on the board + the SLA derivation (see the docblock). */
  const rows = useMemo<Row[]>(() => {
    const today = dayKey(new Date());
    const todayStart = startOfDay(new Date());
    return jobs
      .filter((j) => ON_BOARD.includes(j.status ?? ''))
      .map((j) => {
        const status = j.status ?? '';
        const need = NEEDS[status] ?? { what: status || '—', go: 'p-orders', goLabel: 'Print orders' };
        // The SLA clock starts when the order began waiting on this vendor.
        const clock = status === 'draft' ? j.created_at : (j.confirmed_at ?? j.created_at);
        let sla: 'due' | 'delayed' | null = null;
        let daysAgo: number | null = null;
        if (clock) {
          const d = new Date(clock);
          if (!Number.isNaN(d.getTime())) {
            sla = dayKey(d) === today ? 'due' : 'delayed';
            daysAgo = Math.round((todayStart - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
          }
        }
        return {
          id: j.order_id,
          orderNo: j.order_no ?? '—',
          school: j.client_name ?? '—',
          schoolId: j.client_id,
          project: j.project_name,
          productKind: j.product_kind,
          status,
          what: need.what,
          go: need.go,
          sla,
          due: clock ? fmtDue(clock, sla) : '—',
          clock,
          daysAgo,
        };
      })
      .sort((a, b) => (b.daysAgo ?? -1) - (a.daysAgo ?? -1));
  }, [jobs]);

  const counts = useMemo(() => {
    const due = rows.filter((r) => r.sla === 'due').length;
    const delayed = rows.filter((r) => r.sla === 'delayed').length;
    return { all: rows.length, due, delayed };
  }, [rows]);

  const shown = useMemo(
    () => (tab === 'all' ? rows : rows.filter((r) => r.sla === tab)),
    [rows, tab],
  );

  /** Prototype :4433-4434 — one card per school, order of first appearance. */
  const groups = useMemo(() => {
    const map = new Map<string, Row[]>();
    for (const r of shown) {
      const list = map.get(r.school);
      if (list) list.push(r);
      else map.set(r.school, [r]);
    }
    return Array.from(map.entries());
  }, [shown]);

  /** Real CSV of exactly what the table shows (action engine, prototype ADD-ON 10 :7786-7791). */
  const csv = useMemo(() => {
    const head = ['School', 'Item', 'SLA', 'Due', 'Status', 'Project', 'Product'];
    const lines = shown.map((r) =>
      [
        r.school,
        `Print order ${r.orderNo} — ${r.what}`,
        r.sla === 'delayed' ? 'Overdue' : r.sla === 'due' ? 'Due today' : '—',
        r.due,
        r.status,
        r.project ?? '—',
        r.productKind ?? '—',
      ]
        .map((c) => '"' + String(c).replace(/"/g, '""') + '"')
        .join(','),
    );
    return [head.map((h) => '"' + h + '"').join(','), ...lines].join('\n');
  }, [shown]);

  const offBoard = useMemo(
    () => jobs.filter((j) => !ON_BOARD.includes(j.status ?? '')),
    [jobs],
  );

  const nudge = useCallback(
    (r: Row) => {
      onSheet(
        'Nudge',
        `${r.school} · ${r.orderNo}`,
        () => setNudged((prev) => ({ ...prev, [r.id]: true })),
        'A nudge is a reminder to the school to act on this item. There is no vendor-scoped ' +
          'notification endpoint yet, so confirming records the request in this browser only ' +
          '(Activity log on screen 40). Nothing is sent to the server.',
        `Nudge: request logged for ${r.school}. Nothing was sent to the server.`,
      );
    },
    [onSheet],
  );

  const openDrill = useCallback((r: Row) => {
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'today',
      entity: 'Print order',
      id: r.orderNo,
      title: `Print order ${r.orderNo}`,
      heads: ['School', 'Project', 'Product', 'Status', 'SLA', 'Due'],
      cells: [
        r.school,
        r.project ?? '—',
        r.productKind ?? '—',
        r.status,
        r.sla === 'delayed' ? 'Overdue' : r.sla === 'due' ? 'Due today' : '—',
        r.due,
      ],
      chips: r.sla === 'delayed' ? ['Overdue'] : r.sla === 'due' ? ['Due today'] : [],
    });
  }, []);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'due', label: `Due today (${counts.due})` },
    { id: 'delayed', label: `Overdue (${counts.delayed})` },
  ];

  return (
    <div className="sv-today">
      {error && (
        <div className="banner warn" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      {/* head — prototype :4448-4449, verbatim copy; chips carry the real counts */}
      <div className="page-head">
        <div>
          <h1>Today board</h1>
          <p>
            SLA due today / overdue across my assigned schools (§10.2). Nudge the school or a field task to
            unblock it.
          </p>
        </div>
        <div className="head-actions">
          <span className="chip warn">{loading ? '—' : counts.due} due today</span>
          <span className="chip danger">{loading ? '—' : counts.delayed} overdue</span>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            onClick={() => window.SV_act?.('Export CSV', 'Today board', undefined, csv)}
          >
            <Icon name="download" size={16} />
            Export CSV
          </button>
        </div>
      </div>

      {/* filter chips — prototype :4431-4432 */}
      <div className="filter-row" style={{ margin: '18px 0 16px' }}>
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            className={`chip clickable${tab === t.id ? ' primary' : ''}`}
            aria-pressed={tab === t.id}
            data-a11="1"
            onClick={() => setTab(t.id)}
          >
            {loading ? t.label.replace(/\d+/, '—') : t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card">
          <div className="empty">
            <Icon name="clock" size={36} />
            <div className="empty-title">Loading your own scope…</div>
            <div>GET /vendor/overview + GET /vendor/print-jobs</div>
          </div>
        </div>
      ) : jobsReason ? (
        <div className="card">
          <div className="empty">
            <Icon name="alert" size={36} />
            <div className="empty-title">Print jobs unavailable</div>
            <div>{jobsReason}</div>
          </div>
        </div>
      ) : groups.length === 0 ? (
        /* prototype :4452 — SV_empty('checkCircle', 'Nothing due', 'No items match this filter.') */
        <div className="card">
          <div className="empty">
            <Icon name="checkCircle" size={36} />
            <div className="empty-title">Nothing due</div>
            <div>No items match this filter.</div>
            {rows.length === 0 && (
              <div style={{ marginTop: 8 }}>
                {counts.all === 0
                  ? 'GET /vendor/print-jobs returned no draft or confirmed order for your schools — this is a real empty list, not a sample.'
                  : 'Switch to All to see every item on the board.'}
              </div>
            )}
          </div>
        </div>
      ) : (
        groups.map(([school, list]) => (
          <section className="card" key={school} style={{ marginBottom: 16 }}>
            <div className="card-head">
              <div className="card-title">{school}</div>
              {/* prototype shows the school code here; print-jobs carries only client_id, so the
                  card states the real item count instead of an invented code (see the note below) */}
              <span className="card-action chip">
                {list.length} item{list.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>SLA</th>
                    <th>Due</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} onClick={() => openDrill(r)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div className="cell-main">
                          Print order {r.orderNo} — {r.what}
                        </div>
                        <div className="cell-sub">
                          {r.productKind ?? '—'} · {r.project ?? '—'} · my assigned scope
                        </div>
                      </td>
                      <td>
                        {r.sla === 'delayed' ? (
                          <span className="chip danger">Overdue</span>
                        ) : r.sla === 'due' ? (
                          <span className="chip warn">Due today</span>
                        ) : (
                          <span className="chip">—</span>
                        )}
                      </td>
                      <td className="cell-sub num">
                        {r.due}
                        {r.daysAgo != null && r.daysAgo > 0 ? ` · ${r.daysAgo}d late` : ''}
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-tonal"
                            data-a11="1"
                            title={`Open ${NEEDS[r.status]?.goLabel ?? 'Print orders'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onNav(r.go);
                            }}
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            data-a11="1"
                            aria-disabled={nudged[r.id] ? true : undefined}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (nudged[r.id]) return;
                              nudge(r);
                            }}
                          >
                            {nudged[r.id] ? (
                              'Requested ✓'
                            ) : (
                              <>
                                <Icon name="send" size={14} />
                                Nudge
                              </>
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      {/* Honest footer: what this board covers, what it derives, what is still missing. */}
      <p className="sv2-note">
        Rows are your real <code>print_orders</code> in <b>draft</b> (awaiting your confirm) or{' '}
        <b>confirmed</b> (ready to release) for the schools you own or service (C53) — GET /vendor/print-jobs.
        {offBoard.length > 0
          ? ` ${offBoard.length} more order${offBoard.length === 1 ? '' : 's'} sit past this board (released / dispatched / closed) — they are tracked on Print orders and the Production floor.`
          : ''}{' '}
        There is no due-date column on a vendor print order, so the SLA clock starts when the order began waiting
        on you (<code>created_at</code> for draft, <code>confirmed_at</code> for confirmed): started today =
        “Due today”, started earlier = “Overdue”.{' '}
        {ov
          ? `GET /vendor/overview for the same scope: ${ov.awaiting_confirm} awaiting confirm · ${ov.in_production} in production · ${ov.open_orders} open orders.`
          : ovReason
            ? `Overview counts unavailable (${ovReason}).`
            : ''}
      </p>
      <p className="sv2-note">
        Prototype lanes still missing on this board: <b>Proofs</b> (a real read exists — GET /vendor/proofs — but
        it is outside this screen’s two-call scope), <b>Dispatch</b> (GET /vendor/dispatches) and <b>Field / task</b>{' '}
        (GET /tasks is client-scope only → 403 for a vendor token, parity map M4). They are reported as gaps, not
        filled with sample rows.
      </p>
    </div>
  );
}

