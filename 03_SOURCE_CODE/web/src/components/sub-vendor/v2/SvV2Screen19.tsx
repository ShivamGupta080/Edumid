'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, vendorApi } from '@/lib/api';
import { getToken, getRole, ROLE_LABEL } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **19 Dispatch and delivery** — the
 * prototype's live nav number is **19** (`dispatch` is visible in the running
 * `#sv-nav`; read off `#sv-nav`, never from memory).
 * Route id is the prototype's own `dispatch` (sv2Routes.ts:56, Commercial
 * group), rendered through SV_PROTO['Vendor-Dispatch'] of
 * 02_DESIGN/Web_Console/sub_vendor_console_v2.html. Block for block:
 *   header  h1 "Dispatch and delivery" (30px/800) + sub 14px #646D82
 *           "An order closes only when every card is accounted for"
 *   tabs    Ready · In transit · Delivered · Issues — counts derived from the
 *           REAL rows by `dispatches.status`; a status the backend never
 *           produces stays at 0 with the reason in `title` (honest, not hidden)
 *   table   `.tbl` heads Order / School / Sent / Courier / Status · per row:
 *           order_no (mono), school/client name, dispatched / (dispatched +
 *           pending), carrier_name + tracking_no (mono), status chip
 *   tbody tr {cursor: pointer} — the prototype injects a click listener that
 *           posts {svDrill}; here it opens the shell's detail drawer via
 *           window.SV_openDrill (SvV2Shell.tsx:367). No id-based dispatch
 *           detail route exists in sv2Routes.ts, so the drawer IS the detail
 *           surface and an honest note says so — nothing is invented.
 *   aside   "Record dispatch" card (courier / parcels / tracking number /
 *           cards in this shipment) + "Mark N cards dispatched" button.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`):
 *   GET  /vendor/dispatches   subVendorApi.dispatches (api.ts:876) — 200
 *        {data:[{id,print_order_id,order_no,client_name,status,channel_code,
 *        carrier_name,tracking_no,awb_no,dispatched_qty,pending_qty,
 *        received_qty,distributed_qty,dispatch_date,shipped_at,delivered_at,
 *        qc_approved,packed_quantity,dispatch_docs_ok}],
 *        meta:{reason}} (deliveries.controller.ts → deliveries.service.ts,
 *        vendor-scoped, C53). No row → {data:null, meta:{reason}} (not []).
 *   Writes — declared, wired by reference, success path NOT executed
 *        (data-safety rule, same as SvV2Screen18's stage progress):
 *        POST /orders/:orderId/ready-for-dispatch  vendorApi.readyForDispatch
 *        (api.ts:367, @RequirePermission('dispatch.mark_ready') — PM only)
 *        POST /orders/:orderId/dispatch            vendorApi.dispatchOrder
 *        (api.ts:373, @RequirePermission('dispatch.record_courier') — PM/staff)
 *        The confirm panel shows exactly what would be sent; nothing reaches
 *        the server and no order is marked ready or dispatched from here.
 *
 * HONEST GAPS (`—` + the reason, never a sample value):
 *   · No dispatch-detail route → row click opens the drawer drill; an inline
 *     note names the missing route.
 *   · `channel_code`, `awb_no`, `qc_approved`, `packed_quantity`,
 *     `dispatch_docs_ok` render `—` when null (they are columns of the
 *     response, so they render when present).
 *   · Record dispatch is a write → gated behind the user's role
 *     (production_manager / staff per dispatch.record_courier) and the confirm
 *     above never fires the POST.
 *   · Statuses with no tab (e.g. anything outside the five buckets) are counted
 *     under All and listed in an unmapped note instead of being squeezed into
 *     a wrong tab or hidden.
 */

type DispatchRow = {
  id: string;
  print_order_id: string | null;
  order_no: string | null;
  client_name: string | null;
  status: string | null;
  channel_code: string | null;
  carrier_name: string | null;
  tracking_no: string | null;
  awb_no: string | null;
  dispatched_qty: number;
  pending_qty: number;
  received_qty: number;
  distributed_qty: number;
  dispatch_date: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  qc_approved: boolean | null;
  packed_quantity: number | null;
  dispatch_docs_ok: boolean | null;
};

type TabId = 'all' | 'ready' | 'in_transit' | 'delivered' | 'issues';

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

type PendingDispatch = {
  orderNo: string;
  orderId: string;
  client: string | null;
  courier: string;
  parcels: string;
  tracking: string;
  cards: number;
  total: number;
};

/** The prototype's own tab row (`.x-tabs`), in its own words and order. */
const TABS: { id: TabId; label: string; match: string[]; title: string }[] = [
  {
    id: 'all',
    label: 'All',
    match: [],
    title: 'every dispatch row returned by GET /vendor/dispatches for this vendor scope (owner OR servicing, C53)',
  },
  {
    id: 'ready',
    label: 'Ready',
    match: ['ready_for_dispatch'],
    title: 'dispatches.status = ready_for_dispatch — packed, QC-approved, waiting for a courier',
  },
  {
    id: 'in_transit',
    label: 'In transit',
    match: ['in_transit', 'dispatched'],
    title: 'dispatches.status = in_transit / dispatched — out with a carrier, tracking number shown',
  },
  {
    id: 'delivered',
    label: 'Delivered',
    match: ['delivered'],
    title: 'dispatches.status = delivered',
  },
  {
    id: 'issues',
    label: 'Issues',
    match: ['shortage', 'damaged', 'partially_dispatched', 'exception'],
    title: 'shortage / damage / partial dispatch — this backend has no such dispatches.status yet, so the tab stays 0 (honest, not hidden)',
  },
];

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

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

/** Prototype chip colours per real status (g-info / g-ok / g-warn / g-bad). */
function statusChip(status: string | null): { cls: string; label: string } {
  switch (status) {
    case 'ready_for_dispatch':
      return { cls: 'q19-chip q19-info', label: 'Ready for dispatch' };
    case 'in_transit':
      return { cls: 'q19-chip q19-info', label: 'In transit' };
    case 'dispatched':
      return { cls: 'q19-chip q19-info', label: 'Dispatched' };
    case 'delivered':
      return { cls: 'q19-chip q19-ok', label: 'Delivered' };
    case 'shortage':
      return { cls: 'q19-chip q19-bad', label: 'Shortage reported' };
    case 'damaged':
      return { cls: 'q19-chip q19-bad', label: 'Damaged' };
    case 'partially_dispatched':
      return { cls: 'q19-chip q19-warn', label: 'Partly sent' };
    case 'exception':
      return { cls: 'q19-chip q19-warn', label: 'Exception' };
    default:
      return { cls: 'q19-chip', label: dash(status) };
  }
}

/** Screen-local CSS — the prototype document's own `.tbl`/`.chip`/`.card`
 *  block, prefixed Q19_ (the shell sheet has no rules for this body). */
const Q19_CSS = `
.q19-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q19-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q19-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q19-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q19-tab:hover { color: var(--on-surface, #0E1422); }
.q19-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q19-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q19-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q19-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q19-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q19-tbl tr:last-child td { border-bottom: 0; }
.q19-tbl tbody tr { cursor: pointer; }
.q19-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q19-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.q19-chip.q19-info { background: #EEF0FF; color: #2B33B8; }
.q19-chip.q19-ok { background: #E6F6EF; color: #047857; }
.q19-chip.q19-warn { background: #FEF3E2; color: #B45309; }
.q19-chip.q19-bad { background: #FDECEA; color: #C2261B; }
.q19-field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 600; color: #4A5368; }
.q19-in { height: 42px; box-sizing: border-box; padding: 0 12px; border-radius: 11px; border: 1px solid var(--outline-variant, #E5E7EF); font: 14px Inter, sans-serif; color: var(--on-surface, #0E1422); background: var(--surface-container-lowest, #fff); outline: none; width: 100%; }
.q19-in:disabled { background: #F5F6FA; cursor: not-allowed; }
.q19-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q19-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q19-note.ok { background: #E6F6EF; color: #047857; }
.q19-prog { height: 8px; border-radius: 99px; background: #EEF0F5; overflow: hidden; }
.q19-prog > div { height: 100%; border-radius: 99px; background: #4F5BFF; animation: q19fill 1.4s cubic-bezier(.2,.7,.2,1) .5s both; }
@keyframes q19fill { from { width: 0 } to { width: 100% } }
.q19-in { animation: q19up .55s cubic-bezier(.2,.7,.2,1) both; }
@keyframes q19up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Roles the backend lets record a courier dispatch (dispatch.record_courier,
 *  deliveries.controller.ts:25). The server re-checks; the client only mirrors
 *  it so the button is honest-disabled instead of a dead click. */
const DISPATCH_ROLES = ['production_manager', 'staff'];

export default function SvV2Screen19({ onNav }: { onNav: (id: string) => void }) {
  const [rows, setRows] = useState<DispatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('all');
  const [confirm, setConfirm] = useState<PendingDispatch | null>(null);
  const [courier, setCourier] = useState('');
  const [parcels, setParcels] = useState('');
  const [tracking, setTracking] = useState('');
  const [cards, setCards] = useState('');

  const role = getRole();
  const mayRecord = DISPATCH_ROLES.includes(role ?? '');
  const roleLabel = ROLE_LABEL[role ?? ''] ?? role ?? '—';
  const lockReason = mayRecord
    ? null
    : `You are signed in as ${roleLabel}; POST /orders/:orderId/dispatch needs dispatch.record_courier (production manager / staff), so "Mark dispatched" stays disabled — the backend rejects it anyway.`;

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.dispatches(token);
      const data = Array.isArray(res.data) ? (res.data as DispatchRow[]) : [];
      setRows(data);
      if (!Array.isArray(res.data)) {
        setListNote(
          `GET /vendor/dispatches answered 200 with meta.reason “${dash(res.meta?.reason)}” — this vendor has no dispatch yet.`,
        );
      }
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /vendor/dispatches failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to see your dispatches.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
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

  const unmapped = useMemo(() => {
    const known = new Set(TABS.flatMap((t) => t.match));
    return Array.from(
      new Set(rows.map((r) => r.status).filter((s): s is string => !!s && !known.has(s))),
    );
  }, [rows]);

  /** First row waiting for a courier — the prototype's aside pre-selects it.
   *  Falls back to the first row of any status; null when there is nothing. */
  const selected = useMemo(() => {
    if (!rows.length) return null;
    const ready = rows.find((r) => r.status === 'ready_for_dispatch');
    const r = ready ?? rows[0];
    const dispatched = r.dispatched_qty ?? 0;
    const pending = r.pending_qty ?? 0;
    return {
      orderNo: dash(r.order_no),
      orderId: r.id,
      client: r.client_name,
      courier: r.carrier_name ?? '',
      parcels: String(r.packed_quantity ?? ''),
      tracking: r.tracking_no ?? '',
      cards: pending,
      total: dispatched + pending,
      qc: r.qc_approved,
      packed: r.packed_quantity,
    };
  }, [rows]);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's own `svDrill` post → the shell's detail
   *  drawer (window.SV_openDrill, the `.sv-drawer` panel). Every cell below is
   *  a real column of GET /vendor/dispatches. */
  const openDrill = (r: DispatchRow) => {
    const chip = statusChip(r.status);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'dispatch',
      entity: 'Dispatch',
      id: r.order_no ?? r.id,
      title: `Dispatch ${dash(r.order_no)}`,
      heads: [
        'School',
        'Courier',
        'Tracking',
        'AWB',
        'Sent',
        'Pending',
        'Distributed',
        'Delivered',
        'QC approved',
        'Packed',
      ],
      cells: [
        dash(r.client_name),
        dash(r.carrier_name),
        dash(r.tracking_no),
        dash(r.awb_no),
        String(r.dispatched_qty ?? 0),
        String(r.pending_qty ?? 0),
        String(r.distributed_qty ?? 0),
        fmtDate(r.delivered_at ?? r.dispatch_date),
        r.qc_approved === null ? '—' : r.qc_approved ? 'Yes' : 'No',
        r.packed_quantity == null ? '—' : String(r.packed_quantity),
      ],
      chips: [chip.label],
    });
  };

  const openRecord = () => {
    if (!selected) return;
    setConfirm(selected);
    setGap(null);
    setError(null);
  };

  const doRecord = () => {
    if (!confirm) return;
    const n = cards.trim() ? Number(cards) : 0;
    const body = {
      courier: courier.trim() || confirm.courier,
      parcels: parcels.trim() || confirm.parcels,
      tracking_no: tracking.trim() || confirm.tracking,
      dispatched_qty: n > 0 ? n : confirm.cards,
    };
    /* DATA-SAFETY: the call below is intentionally NOT executed.
       vendorApi.dispatchOrder(token, orderId, body) is the wired path. */
    setSent(
      `POST /orders/${confirm.orderId.slice(0, 8)}…/dispatch would send ${JSON.stringify(body)}. ` +
        'NOT executed — the dispatch write is gated in this phase (data-safety rule): ' +
        'vendorApi.dispatchOrder (api.ts:373) is wired and ready, but ' +
        'nothing was sent to the server and no order was marked dispatched.',
    );
    setConfirm(null);
    setCourier('');
    setParcels('');
    setTracking('');
    setCards('');
  };

  const recordDisabled = () => {
    if (!selected) return 'Select a "Ready" order first.';
    if (!mayRecord) return lockReason;
    const n = cards.trim() ? Number(cards) : 0;
    if (!n || n > (selected.total - selected.cards)) return `Enter 1–${selected.total - selected.cards} cards.`;
    return null;
  };

  /* ---------------------------------------------------------------- render */
  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q19_CSS}</style>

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
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 800 }} className="q19-h">
              Dispatch and delivery
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: '#646D82', marginTop: 4 }}>
              An order closes only when every card is accounted for
            </p>
          </div>
        </div>
        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            title="Reload GET /vendor/dispatches"
            onClick={() => {
              setGap(null);
              setError(null);
              const token = getToken();
              if (token) void load(token);
            }}
          >
            <Icon name="copy" size={16} /> Refresh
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
      <nav className="q19-tabs" style={{ margin: '18px 0 16px' }} aria-label="Dispatch status">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q19-tab${tab === t.id ? ' on' : ''}`}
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

      {/* dispatches table */}
      <section className="q19-card q19-in" style={cardStyle} aria-label="Dispatches">
        <div style={{ overflowX: 'auto' }}>
          <table className="q19-tbl">
            <thead>
              <tr>
                <th>Order</th>
                <th>School</th>
                <th>Sent</th>
                <th>Courier</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your dispatches — GET /vendor/dispatches…
                  </td>
                </tr>
              )}
              {!loading &&
                shown.map((r) => {
                  const dispatched = r.dispatched_qty ?? 0;
                  const pending = r.pending_qty ?? 0;
                  const total = dispatched + pending;
                  const chip = statusChip(r.status);
                  const sentCell = total > 0 ? `${dispatched} / ${total}` : '—';
                  return (
                    <tr key={r.id} onClick={() => openDrill(r)}>
                      <td>
                        <span className="q19-mono" style={{ color: 'var(--primary, #3A44E0)', fontWeight: 600 }}>
                          {dash(r.order_no)}
                        </span>
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={
                          r.client_name
                            ? 'School name from GET /vendor/dispatches'
                            : 'client_name not returned by GET /vendor/dispatches'
                        }
                      >
                        {dash(r.client_name)}
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={
                          total > 0
                            ? `dispatched_qty ${dispatched} + pending_qty ${pending} from GET /vendor/dispatches`
                            : 'GET /vendor/dispatches returns no quantities for this row'
                        }
                      >
                        {sentCell}
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={
                          r.carrier_name || r.tracking_no
                            ? `carrier_name="${dash(r.carrier_name)}" tracking_no="${dash(r.tracking_no)}" from GET /vendor/dispatches`
                            : 'No courier or tracking number returned by GET /vendor/dispatches'
                        }
                      >
                        {r.carrier_name ? (
                          <>
                            {r.carrier_name}
                            {r.tracking_no ? ` · ` : null}
                            {r.tracking_no ? (
                              <span className="q19-mono">{r.tracking_no}</span>
                            ) : null}
                          </>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td>
                        <span className={chip.cls} title={chip.label === dash(r.status) ? undefined : `Backend status: ${dash(r.status)}`}>
                          {chip.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              {!loading && !shown.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    {rows.length
                      ? `GET /vendor/dispatches returned no dispatch with status ${activeTab.match.join(' / ') || '—'} in your vendor scope (owner OR servicing, C53) — this is a real empty filter, not a sample.`
                      : 'GET /vendor/dispatches returned no dispatch for your vendor scope (owner OR servicing, C53) — a real empty list, not a sample.'}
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
          <div className="q19-note info">
            Statuses with no tab in the prototype: <b>{unmapped.join(' · ')}</b> — they are counted under All and
            listed here rather than hidden or squeezed into a wrong tab.
          </div>
        )}
        {!loading && counts.issues === 0 && rows.length > 0 && (
          <div className="q19-note">
            <b>Issues 0</b> — GET /vendor/dispatches returns no shortage / damage / partial status in this backend
            yet, so the tab stays at 0 instead of inventing one.
          </div>
        )}
        {!loading && (
          <div className="q19-note">
            No id-based dispatch-detail route exists in sv2Routes.ts — row click opens the drawer drill above
            (window.SV_openDrill). The drawer is the detail surface; nothing is invented.
          </div>
        )}
      </div>

      {/* Record dispatch — prototype aside card; the write itself is NOT executed */}
      <aside style={{ flex: '1 1 360px', maxWidth: 440, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <section className="q19-card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }} aria-label="Record dispatch">
          <div>
            <div className="q19-h" style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>
              Record dispatch
            </div>
            <div style={{ fontSize: 13, color: '#646D82', marginTop: 2 }}>
              <span className="q19-mono">{dash(selected?.orderNo)}</span> · {dash(selected?.client)}
            </div>
          </div>
          {!selected ? (
            <div className="q19-note info">
              No order to dispatch yet — open a "Ready" row above (status = ready_for_dispatch).
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  padding: 12,
                  borderRadius: 12,
                  background: '#F5F6FA',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#047857',
                }}
              >
                {selected.client
                  ? `✓ ${dash(selected.orderNo)} · ${dash(selected.client)}`
                  : '✓ Order selected'}
                {selected.qc === true
                  ? `✓ QC approved · ${String(selected.packed ?? 0)} cards`
                  : '— QC not cleared / not returned by GET /vendor/dispatches'}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
                <label className="q19-field">
                  Courier
                  <input
                    className="q19-in"
                    value={confirm ? courier : selected.courier}
                    onChange={(e) => setCourier(e.target.value)}
                    disabled={!confirm}
                  />
                </label>
                <label className="q19-field">
                  Parcels
                  <input
                    className="q19-in q19-mono"
                    value={confirm ? parcels : selected.parcels}
                    onChange={(e) => setParcels(e.target.value)}
                    disabled={!confirm}
                  />
                </label>
              </div>
              <label className="q19-field">
                Tracking number
                <input
                  className="q19-in q19-mono"
                  value={confirm ? tracking : selected.tracking}
                  onChange={(e) => setTracking(e.target.value)}
                  disabled={!confirm}
                />
              </label>
              <label className="q19-field">
                Cards in this shipment
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <input
                    className="q19-in q19-mono"
                    value={confirm ? cards : String(selected.cards || '')}
                    onChange={(e) => setCards(e.target.value)}
                    disabled={!confirm}
                    style={{ width: 110 }}
                  />
                  <span style={{ fontSize: 13, color: '#4A5368', fontWeight: 500 }}>
                    of {selected.total}
                  </span>
                </div>
              </label>
              {selected.total > 0 && (
                <div>
                  <div
                    style={{
                      height: 8,
                      borderRadius: 99,
                      background: '#EEF0F5',
                      overflow: 'hidden',
                      marginBottom: 6,
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.round(((selected.cards || 0) / selected.total) * 100)}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: '#4F5BFF',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginTop: 6 }}>
                    <span style={{ color: '#3A44E0', fontWeight: 600 }}>
                      {selected.cards || 0} now
                    </span>
                    <span style={{ color: '#B45309', fontWeight: 600 }}>
                      {selected.total - (selected.cards || 0)} stay pending
                    </span>
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  data-a11="1"
                  onClick={() => setConfirm(null)}
                  disabled={!confirm}
                  style={!confirm ? OFF : undefined}
                  aria-disabled={!confirm}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  data-a11="1"
                  title={recordDisabled() || 'Mark the entered quantity dispatched (confirm panel shows the exact POST; the success path is not executed)'}
                  onClick={() => {
                    const reason = recordDisabled();
                    if (reason) {
                      say('Mark dispatched', reason);
                      return;
                    }
                    openRecord();
                  }}
                  disabled={!confirm && !!recordDisabled()}
                  style={!confirm && !!recordDisabled() ? OFF : undefined}
                  aria-disabled={!confirm || !!recordDisabled()}
                >
                  {confirm ? 'Confirm' : `Mark ${selected.cards || 0} cards dispatched`}
                </button>
              </div>
              <div style={{ fontSize: 12, lineHeight: 1.5, color: '#646D82' }}>
                The school and the vendor get the tracking link right away. Cards that failed QC or are on hold
                can't be dispatched. POST /orders/:orderId/dispatch needs dispatch.record_courier (production
                manager / staff) — the backend enforces it; this screen never runs the success path.
              </div>
            </>
          )}
        </section>

        {confirm && (
          <section className="q19-card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Confirm dispatch">
            <div className="q19-h" style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>
              Confirm dispatch
            </div>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
              Marks <b>{dash(confirm.orderNo)}</b> · {dash(confirm.client)} as dispatched with the courier and
              tracking below. Nothing is written yet — this confirm only shows the exact request.
            </p>
            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', wordBreak: 'break-all' }}>
              <span className="q19-field" style={{ display: 'block', marginBottom: 4 }}>Would send</span>
              <div className="q19-mono">
                {`POST /orders/${confirm.orderId.slice(0, 8)}…/dispatch  { "courier": "${courier || confirm.courier}", "parcels": "${parcels || confirm.parcels}", "tracking_no": "${tracking || confirm.tracking}", "dispatched_qty": ${cards.trim() ? Number(cards) : confirm.cards} }`}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirm(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={doRecord}
              >
                Confirm
              </button>
            </div>
            <p className="q19-note ok" style={{ marginTop: 10 }}>
              The confirm above shows the exact request. POST is wired via vendorApi.dispatchOrder (api.ts:373)
              but NOT executed (data-safety rule): nothing reaches the server and no stage or order changes here.
            </p>
          </section>
        )}

        {sent && (
          <div className="q19-note ok">
            <b>Not sent.</b> {sent}
          </div>
        )}
      </aside>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/dispatches (subVendorApi.dispatches · api.ts:876 · deliveries.controller.ts).
        Tab counts and every table cell come from the returned rows — clicking a tab filters in the browser, it
        sends no request. Real writes are wired by reference only: vendorApi.readyForDispatch (api.ts:367,
        POST /orders/:orderId/ready-for-dispatch, dispatch.mark_ready, PM only) and vendorApi.dispatchOrder
        (api.ts:373, POST /orders/:orderId/dispatch, dispatch.record_courier, PM/staff) — neither success path
        is executed (data-safety rule). No dispatch-detail route exists yet, so row click opens the shell drawer.
        Empty fields render — and never a made-up value.
      </div>
    </div>
  );
}
