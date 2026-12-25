'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, type SvPublicOrder } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 22 My Orders — live nav number **22**
 * (sv2Routes.ts:59, Commercial group: dashboard..my-orders count visible routes).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'my-orders', label: 'My Orders', icon: 'shoppingCart' }`
 *   (sv2Routes.ts:59). NOTE: the prototype has NO `Vendor-MyOrders` doc key
 *   (checked: SV_PROTO holds Vendor-PublicOrders / Vendor-Orders /
 *   Vendor-PrintOrder … but no Vendor-MyOrders). So this screen follows the
 *   prototype's order-list block pattern — Vendor-PublicOrders' chip row +
 *   `.x-tbl` + `tbody tr{cursor:pointer}` → svDrill →
 *   `window.SV_openDrill` (SvV2Shell.tsx:367) — retitled to the task's
 *   My Orders columns: Order / Customer / Order date / Payment status / Status.
 *
 * API — the ONE real read (grepped in the backend, never the prototype's mock
 * `api.js`), called live-ready:
 *   GET /vendor/my-orders   subVendorApi.myOrders (api.ts:668) — 200
 *        `{data:[{id,public_ref,order_id,project_id,project_name,client_id,
 *        client_name,amount_total,advance_amount,payment_status,payment_link,
 *        payment_ref,created_at,updated_at}],meta:{reason}}`
 *        (vendor.controller.ts:myOrders). Public-catalog orders placed through
 *        this vendor; vendor-scoped (public_orders.vendor_id). No row →
 *        `{data:null, meta:{reason}}` (not `[]`).
 *   Writes: NONE exist for this screen — no POST /vendor/my-orders, no
 *           order-detail route, so "Create order" stays honest disabled and
 *           row click opens the drawer drill with an honest note. Nothing is
 *           ever faked.
 *
 * Tab counts are derived from the REAL rows by `payment_status`.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Order number — `public_orders` has no `order_no` column; the order row
 *               returns `public_ref` (and `order_id`), so Order = public_ref.
 *   · Status stepper — the endpoint returns only `payment_status`; there is
 *               no order-status column, so the stepper lights up from
 *               payment_status alone and the remaining steps render `—`
 *               (backend ask: expose an order-status column).
 *   · Create order — no write route exists for my-orders → honest disabled
 *               button, reason on click, nothing is sent.
 *   · Row detail — no order-detail route exists → drill carries an honest
 *               note instead of a fake page.
 */

type MyOrder = SvPublicOrder;

type StatusKey = 'all' | 'paid' | 'pending' | 'failed' | 'refunded' | 'cancelled';

/** Payment-status filter chips, in the prototype's own words and order. */
const STATUS_CHIPS: { id: StatusKey; label: string; match: string[]; title: string }[] = [
  { id: 'all', label: 'All', match: [], title: 'every order placed through this vendor in your vendor scope' },
  {
    id: 'paid',
    label: 'Paid',
    match: ['paid'],
    title: 'payment_status = paid — already paid through EdumID Retail Razorpay (C80)',
  },
  {
    id: 'pending',
    label: 'Pending',
    match: ['pending'],
    title: 'payment_status = pending — payment not yet settled',
  },
  {
    id: 'failed',
    label: 'Failed',
    match: ['failed'],
    title: 'payment_status = failed — payment did not go through',
  },
  {
    id: 'refunded',
    label: 'Refunded',
    match: ['refunded'],
    title: 'payment_status = refunded — money back to the original method (C49, C70)',
  },
  {
    id: 'cancelled',
    label: 'Cancelled',
    match: ['cancelled'],
    title: 'payment_status = cancelled — order cancelled before production',
  },
];

/** Status stepper: Placed → Payment → Fulfilled, lit from `payment_status`
 *  alone (GET /vendor/my-orders returns no order-status column). */
const ORDER_STEPS = ['Placed', 'Payment', 'Fulfilled'] as const;
type StepKey = (typeof ORDER_STEPS)[number];

function stepState(paymentStatus: string | null): { step: StepKey; done: StepKey[]; label: string; cls: string } {
  const done: StepKey[] = [];
  let active: StepKey = 'Placed';
  let label = 'Placed';
  let cls = 'q22-chip';
  switch (paymentStatus) {
    case 'paid':
      done.push('Placed');
      active = 'Payment';
      label = 'Paid — payment step';
      cls = 'q22-chip q22-chip-active';
      break;
    case 'pending':
      active = 'Placed';
      label = 'Placed — awaiting payment';
      cls = 'q22-chip q22-chip-active';
      break;
    case 'failed':
      done.push('Placed');
      label = 'Payment failed';
      cls = 'q22-chip q22-chip-bad';
      break;
    case 'refunded':
      done.push('Placed', 'Payment');
      label = 'Refunded';
      cls = 'q22-chip q22-chip-info';
      break;
    case 'cancelled':
      done.push('Placed');
      label = 'Cancelled';
      cls = 'q22-chip q22-chip-bad';
      break;
    default:
      label = dash(paymentStatus);
      cls = 'q22-chip';
  }
  return { step: active, done, label, cls };
}

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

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

function paymentChip(status: string | null): { cls: string; label: string } {
  switch (status) {
    case 'paid':
      return { cls: 'chip success', label: 'Paid' };
    case 'pending':
      return { cls: 'chip warn', label: 'Pending' };
    case 'failed':
      return { cls: 'chip danger', label: 'Failed' };
    case 'refunded':
      return { cls: 'chip info', label: 'Refunded' };
    case 'cancelled':
      return { cls: 'chip', label: 'Cancelled' };
    default:
      return { cls: 'chip', label: dash(status) };
  }
}

/** Screen-local CSS — the prototype document's own `.x-*` block, prefixed Q22_.
 *  (`src/styles/subvendor_v2_shell.css` is the shell layer only; a rule written
 *  there for this body never reaches the browser, same note as screens 14-21.)
 *
 *  .x-tabs  flex / gap 4 / border-bottom #E5E7EF · a 10px 14px 14px 600 #646D82
 *           · a.on #3A44E0 + 2px #4F5BFF underline (margin-bottom -1px)
 *  .x-tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *           bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px,
 *           border-bottom #EEF0F5, last row 0
 *  .x-card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .x-note  padding 12px 14px / radius 14 / bg #F5F6FA · .info #EEF0FF
 *  @keyframes q22up = opacity 0 → translateY(12px) → none, .6s
 */
const Q22_CSS = `
.q22-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q22-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q22-chiprow { display: flex; gap: 8px; flex-wrap: wrap; margin: 16px 0 8px; }
.q22-chip { appearance: none; background: none; border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 999px; padding: 6px 14px; font: 600 13px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q22-chip:hover { color: var(--on-surface, #0E1422); border-color: var(--on-surface-variant); }
.q22-chip.on { background: var(--primary, #4F5BFF); border-color: var(--primary, #4F5BFF); color: #fff; }
.q22-chip-active { color: var(--on-surface, #0E1422); font-weight: 700; }
.q22-chip.bad { color: var(--danger, #C2261B); border-color: var(--danger, #C2261B); }
.q22-chip.info { color: var(--primary, #3A44E0); border-color: var(--primary, #3A44E0); }
.q22-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q22-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q22-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q22-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q22-tbl tr:last-child td { border-bottom: 0; }
.q22-tbl tbody tr { cursor: pointer; }
.q22-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q22-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q22-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q22-note.warn { background: var(--warn-container, #FEF3E2); color: var(--warn, #92400E); }
.q22-in { animation: q22up .6s cubic-bezier(.2,.7,.2,1) both; }
@keyframes q22up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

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

export default function SvV2Screen22({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------------- list state */
  const [rows, setRows] = useState<MyOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<StatusKey>('all');

  /* ------------------------------------------------------------------ load */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    setGap(null);
    try {
      const res = await subVendorApi.myOrders(token);
      const data = Array.isArray(res.data) ? (res.data as MyOrder[]) : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /vendor/my-orders answered 200 with meta.reason “${dash(res.meta?.reason)}” — this vendor has no order yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /vendor/my-orders failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your orders.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  /** Real per-chip counts, straight off `payment_status` (no request, no guess). */
  const counts = useMemo(() => {
    const out = {} as Record<StatusKey, number>;
    STATUS_CHIPS.forEach((t) => {
      out[t.id] =
        t.id === 'all'
          ? rows.length
          : rows.filter((r) => !!r.payment_status && t.match.includes(r.payment_status)).length;
    });
    return out;
  }, [rows]);

  const activeTab = STATUS_CHIPS.find((t) => t.id === tab) ?? STATUS_CHIPS[0];

  const shown = useMemo(
    () =>
      tab === 'all'
        ? rows
        : rows.filter((r) => !!r.payment_status && activeTab.match.includes(r.payment_status)),
    [rows, tab, activeTab],
  );

  /** Statuses the chip row has no bucket for — shown under All so nothing hides. */
  const unmapped = useMemo(() => {
    const known = new Set(STATUS_CHIPS.flatMap((t) => t.match));
    return Array.from(
      new Set(
        rows
          .map((r) => r.payment_status)
          .filter((s): s is string => !!s && !known.has(s)),
      ),
    );
  }, [rows]);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's own `svDrill` post → the shell's drawer
   *  (SvV2Shell.tsx:367 `window.SV_openDrill`). Every cell below is a real
   *  column of GET /vendor/my-orders. No order-detail route exists yet, so the
   *  drill carries an honest note instead of a fake page. */
  const openDrill = (r: MyOrder) => {
    const chip = paymentChip(r.payment_status);
    const step = stepState(r.payment_status);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'my-orders',
      entity: 'My order',
      id: r.public_ref ?? r.id,
      title: `My order ${dash(r.public_ref)}`,
      heads: [
        'Website order',
        'Customer',
        'Order date',
        'Payment status',
        'Status stepper',
        'Amount',
        'Advance',
        'Created',
        'Updated',
        'Order detail',
      ],
      cells: [
        dash(r.public_ref),
        dash(r.client_name),
        fmtDate(r.created_at),
        chip.label,
        `${step.label} — ${step.done.length > 0 ? 'done: ' + step.done.join(' · ') : '—'}`,
        r.amount_total != null ? `₹${r.amount_total.toLocaleString('en-IN')}` : '—',
        r.advance_amount != null ? `₹${r.advance_amount.toLocaleString('en-IN')}` : '—',
        fmtDate(r.created_at),
        fmtDate(r.updated_at),
        '— No order-detail route exists for GET /vendor/my-orders yet, so nothing opens here.',
      ],
      chips: [chip.label, step.label],
    });
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  /** "Create order" — no create route exists for this screen, so honest
   *  disabled with a reason on click (screen 21's disabled-button pattern). */
  const doCreateOrder = () =>
    say(
      'Create order',
      'no write route exists for my orders (grep: no POST /vendor/my-orders or order create endpoint) — nothing was sent to the server. Orders reach this vendor through the school side of EdumID Retail; when a create route exists it will be wired here.',
    );

  return (
    <div>
      <style>{Q22_CSS}</style>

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
            <h1 style={{ margin: 0 }}>My Orders</h1>
            <p style={{ margin: 0 }}>
              Orders schools place through this vendor's public catalog — each
              row is one real order from GET /vendor/my-orders (vendor-scoped,
              public_orders.vendor_id).
            </p>
          </div>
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

      {/* status chips — prototype chip row, counts from the real rows */}
      <nav className="q22-chiprow" aria-label="Order payment status">
        {STATUS_CHIPS.map((t) => {
          const pressed = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`q22-chip${pressed ? ' on' : ''}`}
              data-a11="1"
              aria-pressed={pressed}
              title={`${t.label} ${counts[t.id]} — ${t.title}`}
              onClick={() => {
                setGap(null);
                setError(null);
                setTab(t.id);
              }}
            >
              {`${t.label} ${loading ? '—' : counts[t.id]}`}
            </button>
          );
        })}
      </nav>

      {/* orders table */}
      <section className="q22-card q22-in" style={cardStyle} aria-label="My orders">
        <div style={{ overflowX: 'auto' }}>
          <table className="q22-tbl">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Order date</th>
                <th>Payment status</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your orders — GET /vendor/my-orders…
                  </td>
                </tr>
              )}

              {!loading &&
                shown.map((r) => {
                  const chip = paymentChip(r.payment_status);
                  const step = stepState(r.payment_status);
                  return (
                    <tr key={r.id} onClick={() => openDrill(r)}>
                      <td>
                        <span className="q22-mono" style={{ color: 'var(--primary, #4F5BFF)', fontWeight: 600 }}>
                          {dash(r.public_ref)}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }} title={dash(r.order_id)}>
                          Order {dash(r.order_id)}
                        </div>
                      </td>
                      <td>{dash(r.client_name)}</td>
                      <td>{fmtDate(r.created_at)}</td>
                      <td>
                        <span className={chip.cls}>{chip.label}</span>
                      </td>
                      <td>
                        <span className={step.cls} title="GET /vendor/my-orders returns payment_status only; no order-status column exists yet, so the stepper is lit from payment_status and the rest renders —">
                          {step.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}

              {!loading && !shown.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    {rows.length
                      ? `GET /vendor/my-orders returned no order with payment status ${activeTab.match.join(' / ') || '—'} in your vendor scope — a real empty filter, not a sample.`
                      : 'GET /vendor/my-orders returned no order for your vendor scope — a real empty list, not a sample. Orders schools place through your public catalog appear here once paid.'}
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
          <div className="q22-note info">
            Payment statuses with no chip in the prototype: <b>{unmapped.join(' · ')}</b> — they are counted
            under All and listed here rather than hidden or squeezed into a wrong chip.
          </div>
        )}
        {!loading && counts.cancelled === 0 && rows.length > 0 && (
          <div className="q22-note warn">
            <b>Cancellation requests 0</b> — no row in GET /vendor/my-orders has payment_status cancelled
            yet, so the chip stays at 0 instead of inventing one.
          </div>
        )}
      </div>

      {/* create order — honest disabled (no write route exists for this screen) */}
      <section className="q22-card q22-in" style={{ padding: 20, marginTop: 18, animationDelay: '.08s' }} aria-label="Create order">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 className="q22-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Create order
          </h2>
          <span className="chip" title="no write route exists for my orders">
            —
          </span>
        </div>
        <div className="q22-note info">
          <b>—</b> No create route exists for my orders yet (grep: no POST under
          <span className="q22-mono">/vendor/my-orders</span>). <b>Create order</b> stays disabled —
          clicking it explains the gap and fires nothing. Orders reach this vendor through the school side of
          EdumID Retail; when the backend adds a create route it will be wired here.
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="no create route exists for my orders — clicking explains the gap, nothing is sent"
            onClick={doCreateOrder}
          >
            Create order
          </button>
        </div>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/my-orders (api.ts:668 · subVendorApi.myOrders · vendor.controller.ts:myOrders). Chip
        counts are computed from the returned rows — clicking a chip filters in the browser, it sends no request.
        Order = public_ref (mono) with the order_id below it, Customer = client_name, Order date = created_at,
        Payment status = payment_status chip, Status = 3-step stepper (Placed → Payment → Fulfilled) lit from
        payment_status only because the endpoint returns no order-status column. Create order and order detail have
        no route, so they are honest disabled / an honest note and never a fake success.
      </div>
    </div>
  );
}
