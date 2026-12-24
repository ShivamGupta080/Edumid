'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **16 Print orders** (the shell's live nav
 * number is **17** — read off the running `#sv-nav` and the drawer header
 * “Screen 17 · Print orders”; 16 is the Print order wizard, the same off-by-one
 * the skill warns about). The prototype's own route is `p-orders`
 * (sv2Routes.ts:53, alias `orders` → `p-orders` :93).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `"Vendor-Orders"` (SV_PROTO_ROUTE) · body = the embedded
 *   `SV_PROTO["Vendor-Orders"]` document. Block for block:
 *   header  `<h1 class="h">Print orders</h1>` 30px/800 · sub 14px #646D82
 *           “Every order with its own status line, separate from production
 *           stages (C10). Changes after production starts make a new version.”
 *           right: `New print order` (x-btn x-b1, plus glyph) → the wizard
 *   tabs    `.x-tabs` row, `a.on` = 2px primary underline:
 *           All · Awaiting confirmation · Confirmed · In production ·
 *           Dispatched · On hold · Closed
 *   table   `.x-tbl` (padding 0 card, overflow hidden) heads
 *           Order / School / Cards / Version / Status / Payment · `.mono`
 *           order numbers, `tbody tr{cursor:pointer}` (the prototype injects a
 *           click listener that posts `{svDrill}` → here `window.SV_openDrill`)
 *   card    `Change requests` 18px/800 + `.x-note.info` paragraph + two
 *           `x-btn x-b2 sm` buttons `View v1` / `View v2`
 *
 * API — the ONE real read (grepped in the backend, never the prototype's mock
 * `api.js`), called live on :3000 on 2026-12-24:
 *   GET /vendor/print-jobs   subVendorApi.printJobs (api.ts:610) — **200**
 *        `{data:[{order_id,order_no,status,project_id,project_name,product_kind,
 *        client_id,client_name,confirmed_at,released_at,created_at,job_count}],
 *        meta:{reason}}` (vendor.controller.ts:115 → vendor.service.ts:314,
 *        @RequireScope('vendor') + C53 owner-OR-servicing scope). Live row:
 *        `PO100678 · confirmed · id_card`. No row → `{data:null,
 *        meta:{reason:'no_print_jobs'}}` (not `[]`).
 *   GET /vendor/orders       ❌ 404 `Cannot GET /api/v1/vendor/orders` — does
 *        not exist (probed live); the order list IS /vendor/print-jobs.
 *   Writes (NOT called from this screen — data-safety, GETs only):
 *        POST /projects/:projectId/print-orders (orders.controller.ts:33),
 *        POST /print-orders/:orderId/release (:39).
 *
 * Tab counts are derived from the REAL rows by `status`; a tab whose status the
 * backend never produces stays at 0 with the reason in `title`. The status →
 * tab map is the backend's own `print_orders.status` vocabulary:
 *   draft                    → Awaiting confirmation (principal places it, vendor confirms)
 *   confirmed                → Confirmed           (orders.service.ts:126)
 *   released                 → In production       (orders.service.ts:145 + the job it creates)
 *   ready_for_dispatch       → Dispatched          (deliveries.service.ts:58)
 *   partially_dispatched     → Dispatched          (deliveries.service.ts:148)
 *   dispatched               → Dispatched          (deliveries.service.ts:148)
 *   delivered / closed       → Closed              (deliveries.service.ts:366,369)
 *   (no `hold` status exists anywhere → On hold is honestly 0)
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Cards   — `print_orders` has no quantity column and the response sends
 *               none (backend ask: add cards/qty to GET /vendor/print-jobs).
 *   · Version — `print_orders.version` column exists (orders.service.ts:125)
 *               and GET /vendor/print-jobs now selects it (vendor.service.ts:318),
 *               so it renders as `v1`, `v2` etc. (prototype format).
 *   · Payment — no payment/invoice column; `released_at` is the production
 *               release timestamp, NOT payment, so it is never rendered as one.
 *   · Change requests — no versioning/change-request endpoint exists (grep: no
 *               /print-orders/:id/versions, no /change-requests route) → the
 *               card renders the prototype's header with an honest empty note
 *               and `View v1` / `View v2` explain the gap on click. No row is
 *               fabricated.
 */

type PrintJob = {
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
  version: number | null;
};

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

type TabId = 'all' | 'draft' | 'confirmed' | 'in_production' | 'dispatched' | 'hold' | 'closed';

/** The prototype's own tab row (body, `.x-tabs`), in its own words and order. */
const TABS: { id: TabId; label: string; match: string[]; title: string }[] = [
  { id: 'all', label: 'All', match: [], title: 'every print order in your vendor scope (owner OR servicing, C53)' },
  {
    id: 'draft',
    label: 'Awaiting confirmation',
    match: ['draft'],
    title: 'print_orders.status = draft — placed by the school, waiting for the vendor to confirm',
  },
  { id: 'confirmed', label: 'Confirmed', match: ['confirmed'], title: 'print_orders.status = confirmed' },
  {
    id: 'in_production',
    label: 'In production',
    match: ['released'],
    title: 'print_orders.status = released — released to production, the production job exists',
  },
  {
    id: 'dispatched',
    label: 'Dispatched',
    match: ['ready_for_dispatch', 'partially_dispatched', 'dispatched'],
    title: 'print_orders.status = ready_for_dispatch / partially_dispatched / dispatched',
  },
  {
    id: 'hold',
    label: 'On hold',
    match: ['hold', 'on_hold'],
    title: 'no print_orders.status produces a hold in this backend, so this tab stays 0 (honest, not hidden)',
  },
  {
    id: 'closed',
    label: 'Closed',
    match: ['delivered', 'closed', 'cancelled'],
    title: 'print_orders.status = delivered / closed / cancelled',
  },
];

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a no-route button stays enabled with an honest guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

function errText(e: unknown, fallback: string): string {
  const err = e as { status?: number; code?: string; message?: string };
  if (!err || typeof err !== 'object') return fallback;
  const bits: string[] = [];
  if (err.status) bits.push(`HTTP ${err.status}`);
  if (err.code) bits.push(err.code);
  const head = bits.length ? bits.join(' · ') : '';
  const msg = err.message && err.message !== 'Request failed' ? err.message : '';
  if (!head) return msg || fallback;
  return msg ? `${head}: ${msg}` : `${head} — ${fallback}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Prototype chip colours per real status (x-info / x-ok / x-warn / x-bad). */
function statusChip(status: string | null): { cls: string; label: string } {
  switch (status) {
    case 'draft':
      return { cls: 'chip warn', label: 'Awaiting confirmation' };
    case 'confirmed':
      return { cls: 'chip info', label: 'Confirmed' };
    case 'released':
      return { cls: 'chip primary', label: 'In production' };
    case 'ready_for_dispatch':
      return { cls: 'chip info', label: 'Ready for dispatch' };
    case 'partially_dispatched':
      return { cls: 'chip info', label: 'Partially dispatched' };
    case 'dispatched':
      return { cls: 'chip info', label: 'Dispatched' };
    case 'delivered':
      return { cls: 'chip success', label: 'Delivered' };
    case 'closed':
      return { cls: 'chip success', label: 'Closed' };
    case 'cancelled':
      return { cls: 'chip danger', label: 'Cancelled' };
    default:
      return { cls: 'chip', label: dash(status) };
  }
}

/** Screen-local CSS — the prototype document's own `.x-*` block, prefixed.
 *  (`src/styles/subvendor_v2_shell.css` carries the shell layer only; a rule
 *  written there for this body never reaches the browser, same note as 14/15.)
 *
 *  .x-tabs  flex / gap 4 / border-bottom #E5E7EF · a 10px 14px 14px 600 #646D82
 *           · a.on #3A44E0 + 2px #4F5BFF underline (margin-bottom -1px)
 *  .x-tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *           bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px,
 *           border-bottom #EEF0F5, last row 0
 *  .x-card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .x-note  padding 12px 14px / radius 14 / bg #F5F6FA · .info #EEF0FF
 *  @keyframes xup = `up` (opacity 0 → translateY(12px) → none, .55s)
 */
const Q16_CSS = `
.q16-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q16-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q16-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q16-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q16-tab:hover { color: var(--on-surface, #0E1422); }
.q16-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q16-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q16-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q16-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q16-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q16-tbl tr:last-child td { border-bottom: 0; }
.q16-tbl tbody tr { cursor: pointer; }
.q16-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q16-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q16-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q16-in { animation: q16up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q16up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen16({ onNav }: { onNav: (id: string) => void }) {
  const [rows, setRows] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('all');

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.printJobs(token);
      const data = Array.isArray(res.data) ? (res.data as PrintJob[]) : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /vendor/print-jobs answered 200 with meta.reason “${dash(res.meta?.reason)}” — this vendor has no print order yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /vendor/print-jobs failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your print orders.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  /** Real per-tab counts, straight off `status` (no request, no guess). */
  const counts = useMemo(() => {
    const out = {} as Record<TabId, number>;
    TABS.forEach((t) => {
      out[t.id] =
        t.id === 'all'
          ? rows.length
          : rows.filter((r) => !!r.status && t.match.includes(r.status)).length;
    });
    return out;
  }, [rows]);

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0];

  const shown = useMemo(
    () => (tab === 'all' ? rows : rows.filter((r) => !!r.status && activeTab.match.includes(r.status))),
    [rows, tab, activeTab],
  );

  /** Statuses the tab row has no bucket for — shown under All so nothing hides. */
  const unmapped = useMemo(() => {
    const known = new Set(TABS.flatMap((t) => t.match));
    return Array.from(new Set(rows.map((r) => r.status).filter((s): s is string => !!s && !known.has(s))));
  }, [rows]);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's own `svDrill` post → the shell's drawer
   *  (SvV2Shell.tsx:367 `window.SV_openDrill`, the `.sv-drawer` panel). Every
   *  cell below is a real column of GET /vendor/print-jobs. */
  const openDrill = (r: PrintJob) => {
    const chip = statusChip(r.status);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'p-orders',
      entity: 'Print order',
      id: r.order_no ?? r.order_id,
      title: `Print order ${dash(r.order_no)}`,
      heads: ['School', 'Project', 'Product', 'Status', 'Confirmed', 'Released', 'Production jobs', 'Cards / Version / Payment'],
      cells: [
        dash(r.client_name),
        dash(r.project_name),
        dash(r.product_kind),
        chip.label,
        fmtDate(r.confirmed_at),
        fmtDate(r.released_at),
        String(r.job_count ?? 0),
        '— (not returned by GET /vendor/print-jobs)',
      ],
      chips: [chip.label],
    });
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q16_CSS}</style>

      <div className="page-head" style={{ flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-label="Back"
            title="Back to the dashboard"
            style={{ width: 42, height: 42, padding: 0, flex: 'none' }}
            onClick={() => onNav('dashboard')}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0 }}>Print orders</h1>
            <p style={{ margin: 0 }}>
              Every order with its own status line, separate from production stages (C10). Changes after production
              starts make a new version.
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            title="Opens the Print order wizard (screen 15), where an accepted quote becomes a print order"
            onClick={() => {
              setGap(null);
              setError(null);
              onNav('printorder');
            }}
          >
            <Icon name="plus" size={16} />
            New print order
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {gap && !error && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}
      {!error && listNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}

      {/* status tabs — prototype `.x-tabs`, counts from the real rows */}
      <nav className="q16-tabs" style={{ margin: '18px 0 16px' }} aria-label="Order status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q16-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={`${t.label} ${counts[t.id]} — ${t.title}`}
            onClick={() => {
              setGap(null);
              setError(null);
              setTab(t.id);
            }}
          >
            {`${t.label} ${loading ? '—' : counts[t.id]}`}
          </button>
        ))}
      </nav>

      {/* orders table */}
      <section className="q16-card q16-in" style={cardStyle} aria-label="Print orders">
        <div style={{ overflowX: 'auto' }}>
          <table className="q16-tbl">
            <thead>
              <tr>
                <th>Order</th>
                <th>School</th>
                <th>Cards</th>
                <th>Version</th>
                <th>Status</th>
                <th>Payment</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={6} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your print orders — GET /vendor/print-jobs…
                  </td>
                </tr>
              )}

              {!loading &&
                shown.map((r) => {
                  const chip = statusChip(r.status);
                  return (
                    <tr key={r.order_id} onClick={() => openDrill(r)}>
                      <td>
                        <span className="q16-mono" style={{ color: 'var(--primary, #3A44E0)', fontWeight: 600 }}>
                          {dash(r.order_no)}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                          {dash(r.project_name)}
                        </div>
                      </td>
                      <td>{dash(r.client_name)}</td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title="print_orders has no quantity column and GET /vendor/print-jobs sends none, so the card count cannot be shown (backend ask: add cards/qty to the response)"
                      >
                        —
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={r.version != null ? `print order version ${String(r.version)} (selected from print_orders by GET /vendor/print-jobs)` : 'print_orders has a version column but this order row has none yet'}
                      >
                        {dash(r.version != null ? 'v' + String(r.version) : null)}
                      </td>
                      <td>
                        <span className={chip.cls}>{chip.label}</span>
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title="no payment/invoice column on print_orders and none in the response; released_at is the production-release timestamp, not payment (backend ask: expose the advance/payment status)"
                      >
                        —
                      </td>
                    </tr>
                  );
                })}

              {!loading && !shown.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={6} style={{ color: 'var(--on-surface-variant)' }}>
                    {rows.length
                      ? `GET /vendor/print-jobs returned no order with status ${activeTab.match.join(' / ') || '—'} in your vendor scope (owner OR servicing, C53) — this is a real empty filter, not a sample.`
                      : 'GET /vendor/print-jobs returned no print order for your vendor scope (owner OR servicing, C53) — a real empty list, not a sample. An order starts on the Print order wizard from an accepted quote.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* honest notes under the table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
        {!loading && unmapped.length > 0 && (
          <div className="q16-note info">
            Statuses with no tab in the prototype: <b>{unmapped.join(' · ')}</b> — they are counted under All and
            listed here rather than hidden or squeezed into a wrong tab.
          </div>
        )}
        {!loading && counts.hold === 0 && rows.length > 0 && (
          <div className="q16-note">
            <b>On hold 0</b> — the backend&apos;s <span className="q16-mono">print_orders.status</span> vocabulary has no
            hold state (draft, confirmed, released, ready_for_dispatch, partially_dispatched, dispatched, delivered,
            closed), so the tab stays at 0 instead of inventing one.
          </div>
        )}
      </div>

      {/* change requests — prototype card, honest empty (no versioning endpoint) */}
      <section className="q16-card q16-in" style={{ padding: 20, marginTop: 18, animationDelay: '.08s' }} aria-label="Change requests">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 className="q16-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Change requests
          </h2>
          <span className="chip" title="no versioning endpoint exists, so there is nothing to count">
            0
          </span>
        </div>
        <div className="q16-note info">
          <b>—</b> No change request can be listed yet: there is no order-versioning route (grep: no
          <span className="q16-mono"> /print-orders/:id/versions</span> and no change-request endpoint), and
          <span className="q16-mono"> GET /vendor/print-jobs</span> returns one row per print order, not per version.
          The prototype&apos;s version rule (a change after production starts makes version 2 and keeps v1 on record)
          therefore has no data behind it yet — backend ask.
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="no version rows exist to view (no versioning endpoint)"
            onClick={() =>
              say(
                'View v1',
                'there is no version history endpoint, so no v1 record can be opened — nothing was requested from the server.',
              )
            }
          >
            View v1
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="no version rows exist to view (no versioning endpoint)"
            onClick={() =>
              say(
                'View v2',
                'there is no version history endpoint, so no v2 record can be opened — nothing was requested from the server.',
              )
            }
          >
            View v2
          </button>
        </div>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/print-jobs (api.ts:615 · vendor.controller.ts:115 · vendor.service.ts:314). Tab counts are
        computed from the returned rows — clicking a tab filters in the browser, it sends no request. No write is fired
        from this screen. Cards and Payment have no column or route yet, so they render — and never a made-up value.
        Version renders `v1`, `v2`... from `print_orders.version`.
      </div>
    </div>
  );
}
