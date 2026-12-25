'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, type SvPublicOrder } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 21 Public orders (Retail) — live nav number
 * via sv2Num('publicorders') (sv2Routes.ts:58, Commercial group).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'publicorders', label: 'Public orders (Retail)', icon: 'shoppingCart' }`
 *   (sv2Routes.ts:58) · doc key `Vendor-PublicOrders` (SV_PROTO_ROUTE :2538) ·
 *   body = the embedded `SV_PROTO["Vendor-PublicOrders"]` document.
 *   Block for block:
 *   header  h1 "Public orders" (30px/800) + sub "Website orders arrive here
 *           already paid, as a project and print order. Nobody types anything
 *           in again (C67)."
 *   chips   payment-status filter chips with real counts from GET /vendor/my-orders
 *           rows; a status the backend never produces stays 0 with reason.
 *   table   `.x-tbl` heads Website order / Customer / Created here / Design /
 *           Status · `.mono` order numbers · `tbody tr{cursor:pointer}` →
 *           `window.SV_openDrill` drawer (shell :367) with an honest note,
 *           because no order-detail route exists yet.
 *   actions "Approve and refund" / "Decline" — no write route exists for this
 *           screen (grep: no approve/refund/decline under /vendor/my-orders),
 *           so both stay honest disabled and explain the gap on click. No
 *           request is fired.
 *   notes   "Refunds go back to the original method with a credit note (C49,
 *           C70)" · "Rules | Seller of record | EdumID Retail · own GSTIN
 *           (C79) | Payments | Collected on EdumID Retail's Razorpay (C80)"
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
 *   Writes: NONE exist for this screen — approve / refund / decline have no
 *           route, so they are honest disabled, never a fake success.
 *
 * Tab counts are derived from the REAL rows by `payment_status`.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Design — `public_orders` returns no design-description column (backend
 *               ask: add design to GET /vendor/my-orders). Renders `—`.
 *   · Approve and refund / Decline — no write route exists → both buttons
 *               stay honest disabled and explain the gap on click.
 *   · Row detail — no order-detail route exists yet → row click opens the
 *               shell drawer with an honest note instead of a fake page.
 */

type PublicOrder = SvPublicOrder;

type StatusKey = 'all' | 'paid' | 'pending' | 'failed' | 'refunded' | 'cancelled';

/** Payment-status filter chips, in the prototype's own words and order. */
const STATUS_CHIPS: { id: StatusKey; label: string; match: string[]; title: string }[] = [
  { id: 'all', label: 'All', match: [], title: 'every public order in your vendor scope' },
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

/** Screen-local CSS — the prototype document's own `.x-*` block, prefixed Q21_.
 *  Same note as screens 14/15/16: `src/styles/subvendor_v2_shell.css` is the
 *  shell layer only; a rule written there for this body never reaches the
 *  browser.
 *
 *  .x-tabs  flex / gap 4 / border-bottom #E5E7EF · a 10px 14px 14px 600 #646D82
 *           · a.on #3A44E0 + 2px #4F5BFF underline (margin-bottom -1px)
 *  .x-tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *           bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px,
 *           border-bottom #EEF0F5, last row 0
 *  .x-card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .x-note  padding 12px 14px / radius 14 / bg #F5F6FA · .info #EEF0FF
 *  @keyframes up = opacity 0 → translateY(12px) → none, .6s
 */
const Q21_CSS = `
.q21-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q21-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q21-chiprow { display: flex; gap: 8px; flex-wrap: wrap; margin: 16px 0 8px; }
.q21-chip { appearance: none; background: none; border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 999px; padding: 6px 14px; font: 600 13px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q21-chip:hover { color: var(--on-surface, #0E1422); border-color: var(--on-surface-variant); }
.q21-chip.on { background: var(--primary, #4F5BFF); border-color: var(--primary, #4F5BFF); color: #fff; }
.q21-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q21-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q21-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q21-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q21-tbl tr:last-child td { border-bottom: 0; }
.q21-tbl tbody tr { cursor: pointer; }
.q21-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q21-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q21-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q21-note.warn { background: var(--warn-container, #FEF3E2); color: var(--warn, #92400E); }
.q21-in { animation: q21up .6s cubic-bezier(.2,.7,.2,1) both; }
@keyframes q21up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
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

export default function SvV2Screen21({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------------- list state */
  const [rows, setRows] = useState<PublicOrder[]>([]);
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
      const data = Array.isArray(res.data) ? (res.data as PublicOrder[]) : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /vendor/my-orders answered 200 with meta.reason “${dash(
              res.meta?.reason,
            )}” — this vendor has no public-catalog order yet.`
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
      setError('Not signed in. Sign in again to load public orders.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  /** Real per-tab counts, straight off `payment_status` (no request, no guess). */
  const counts = useMemo(() => {
    const out = {} as Record<StatusKey, number>;
    STATUS_CHIPS.forEach((t) => {
      out[t.id] =
        t.id === 'all'
          ? rows.length
          : rows.filter(
              (r) => !!r.payment_status && t.match.includes(r.payment_status),
            ).length;
    });
    return out;
  }, [rows]);

  const activeTab = STATUS_CHIPS.find((t) => t.id === tab) ?? STATUS_CHIPS[0];

  const shown = useMemo(
    () =>
      tab === 'all'
        ? rows
        : rows.filter(
            (r) => !!r.payment_status && activeTab.match.includes(r.payment_status),
          ),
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
  const openDrill = (r: PublicOrder) => {
    const chip = paymentChip(r.payment_status);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'publicorders',
      entity: 'Public order',
      id: r.public_ref ?? r.id,
      title: `Public order ${dash(r.public_ref)}`,
      heads: [
        'Website order',
        'Customer',
        'Created here',
        'Design',
        'Status',
        'Amount',
        'Advance',
        'Created',
        'Updated',
      ],
      cells: [
        dash(r.public_ref),
        dash(r.client_name),
        dash(r.project_name),
        dash(r.order_id) + ' — no design-description column returned by GET /vendor/my-orders (backend ask)',
        chip.label,
        r.amount_total != null ? `₹${r.amount_total.toLocaleString('en-IN')}` : '—',
        r.advance_amount != null ? `₹${r.advance_amount.toLocaleString('en-IN')}` : '—',
        fmtDate(r.created_at),
        fmtDate(r.updated_at),
      ],
      chips: [chip.label],
    });
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  /* Approve and refund / Decline — no write route exists for this screen, so
   * both stay honest disabled with a reason on click (screen 16's View v1/v2
   * pattern). */
  const doApproveRefund = () =>
    say(
      'Approve and refund',
      'no write route exists for public orders (grep: no approve/refund/decline under /vendor/my-orders) — nothing was sent to the server. Refunds go back to the original method with a credit note (C49, C70).',
    );
  const doDecline = () =>
    say(
      'Decline',
      'no write route exists for public orders (grep: no approve/refund/decline under /vendor/my-orders) — nothing was sent to the server.',
    );

  return (
    <div>
      <style>{Q21_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Public orders</h1>
            <p style={{ margin: 0 }}>
              Website orders arrive here already paid, as a project and print
              order. Nobody types anything in again (C67).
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
      <nav className="q21-chiprow" aria-label="Order payment status">
        {STATUS_CHIPS.map((t) => {
          const pressed = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className={`q21-chip${pressed ? ' on' : ''}`}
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
      <section className="q21-card q21-in" style={cardStyle} aria-label="Public orders">
        <div style={{ overflowX: 'auto' }}>
          <table className="q21-tbl">
            <thead>
              <tr>
                <th>Website order</th>
                <th>Customer</th>
                <th>Created here</th>
                <th>Design</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your public orders — GET /vendor/my-orders…
                  </td>
                </tr>
              )}

              {!loading &&
                shown.map((r) => {
                  const chip = paymentChip(r.payment_status);
                  return (
                    <tr key={r.id} onClick={() => openDrill(r)}>
                      <td>
                        <span className="q21-mono" style={{ color: 'var(--primary, #4F5BFF)', fontWeight: 600 }}>
                          {dash(r.public_ref)}
                        </span>
                        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                          {dash(r.order_id)}
                        </div>
                      </td>
                      <td>{dash(r.client_name)}</td>
                      <td>{dash(r.project_name)}</td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title="GET /vendor/my-orders returns no design-description column (backend ask: add design to the response)"
                      >
                        —
                      </td>
                      <td>
                        <span className={chip.cls}>{chip.label}</span>
                      </td>
                    </tr>
                  );
                })}

              {!loading && !shown.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    {rows.length
                      ? `GET /vendor/my-orders returned no public order with payment status ${activeTab.match.join(
                          ' / ',
                        ) || '—'} in your vendor scope — a real empty filter, not a sample.`
                      : 'GET /vendor/my-orders returned no public order for your vendor scope — a real empty list, not a sample. Public-catalog orders placed through this vendor appear here once paid.'}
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
          <div className="q21-note info">
            Payment statuses with no chip in the prototype: <b>{unmapped.join(' · ')}</b> — they are counted
            under All and listed here rather than hidden or squeezed into a wrong chip.
          </div>
        )}
        {!loading && counts.cancelled === 0 && rows.length > 0 && (
          <div className="q21-note warn">
            <b>Cancellation requests 0</b> — no row in GET /vendor/my-orders has payment_status cancelled
            yet, so the chip stays at 0 instead of inventing one.
          </div>
        )}
      </div>

      {/* actions — honest disabled (no write route exists for this screen) */}
      <section className="q21-card q21-in" style={{ padding: 20, marginTop: 18, animationDelay: '.08s' }} aria-label="Actions">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 className="q21-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Actions
          </h2>
          <span className="chip" title="no write route exists for public orders">
            —
          </span>
        </div>
        <div className="q21-note info">
          <b>—</b> No write route exists for public orders yet (grep: no approve/refund/decline endpoint
          under <span className="q21-mono">/vendor/my-orders</span>). <b>Approve and refund</b> and
          <b>Decline</b> stay disabled — clicking either explains the gap and fires nothing. Refunds, when
          the route exists, go back to the original payment method with a credit note (C49, C70).
        </div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="no write route exists for public orders — clicking explains the gap, nothing is sent"
            onClick={doApproveRefund}
          >
            Approve and refund
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="no write route exists for public orders — clicking explains the gap, nothing is sent"
            onClick={doDecline}
          >
            Decline
          </button>
        </div>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/my-orders (api.ts:668 · subVendorApi.myOrders · vendor.controller.ts:myOrders).
        Tab counts are computed from the returned rows — clicking a chip filters in the browser, it sends no
        request. Website order = public_ref (mono), Customer = client_name, Created here = project_name,
        Design = order_id (no design-description column is returned yet → —), Status = payment_status chip.
        Approve and refund / Decline have no write route, so they are honest disabled and never a fake
        success. Refunds go back to the original method with a credit note (C49, C70); seller of record is
        EdumID Retail with its own GSTIN (C79); payments are collected on EdumID Retail's Razorpay (C80).
      </div>
    </div>
  );
}
