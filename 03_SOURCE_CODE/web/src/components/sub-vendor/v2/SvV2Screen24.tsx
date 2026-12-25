'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Supplies Shop.
 *
 * Route id `ao-shop` (sv2Routes.ts:61, Commercial group) is the contract — the
 * task names the file SvV2Screen24.tsx; the prototype's live nav numbers this
 * route 25 over the visible 1..41 (sv2Num). `ao-jobs` stays hidden and resolves
 * to ao-staff, so nothing is renumbered.
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   · `SV_PROTO` has NO `Vendor-Supplies` key — nearest keys are
 *     Vendor-PublicOrders / Vendor-Orders / Vendor-Quote / Vendor-Dispatch, so
 *     there is no embedded supplies document to mirror block for block.
 *   · Contract instead = `02_DESIGN/Web_Console/sub_vendor_v2_specs/EdumID Sub Vendor Console
 *     Detailed Screen Reference.md` §25 (route `ao-shop`, page title
 *     "Supplies shop", subtitle "Buy cards, ribbons and packing from the EdumID
 *     store. Paid from your wallet credit."), sections Cart + My supply orders,
 *     rows with − / + qty and "Add", "Pay from wallet", related shortcuts
 *     Wallet & Payments → wallet and My Orders → my-orders, and the ₹10,000 =
 *     1 free credit rule.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js):
 *   GET /public/catalog              subVendorApi.catalogue   (api.ts:731)
 *        { data: { id, sku, name, category, rate?, unit? }[], total? } — the
 *        shared EDUM_CATALOG; supply rows are filtered client-side by name.
 *   GET /clients/:clientId/invoices  subVendorApi.listInvoices (api.ts:305)
 *        client-scoped; fired only when a client id is in scope (scope.school).
 *        The scope pickers need GET /clients, which isn't wired yet, so the
 *        orders table renders an honest note instead of a call.
 *
 *   Declared in api.ts but NOT called here — writes, success path not executed
 *   (data-safety):
 *     issueInvoice            (api.ts:311, POST /clients/:clientId/invoices)
 *     initiateInvoicePayment  (api.ts:319, POST /invoices/:invoiceId/initiate-payment)
 *     initiateClientPayment   (api.ts:1194, POST /client/payments/initiate)
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · No vendor-scoped supply-order create route exists (gap map row 24) →
 *     "Add" explains the missing cart route on click; nothing is stored.
 *   · No product detail route → row click shows an honest inline note.
 *   · "Pay from wallet" is a write → stays locked, gap explains it.
 *   · My supply orders needs a client id in scope; scope pickers are not wired.
 */

type SupplyItem = {
  id: string;
  name: string;
  category: string;
  price: number | null;
  unit: string;
};

type CartLine = {
  id: string;
  name: string;
  price: number;
  qty: number;
};

type InvoiceRow = {
  id: string | null;
  invoice_no: string | null;
  amount: number | null;
  status: string | null;
  issued_at: string | null;
  due_at: string | null;
};

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** `₹1,02,359` — Indian grouping, the prototype's own money format. */
function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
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

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a not-yet button stays enabled with an honest guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

const SUPPLY = /card|ribbon|lanyard|ink|packing|tag|holder|strap/i;

const Q24_CSS = `
.q24-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; font-size: 17px; font-weight: 700; margin: 0 0 10px 0; }
.q24-sub { font-size: 13px; color: var(--on-surface-variant, #4A5368); margin: 0 0 12px 0; line-height: 1.5; }
.q24-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); padding: 20px; }
.q24-in { animation: q24up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q24up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
.q24-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--outline-variant, #EEF0F5); cursor: pointer; }
.q24-row:hover { background: var(--surface-container-low, #F5F6FF); }
.q24-row:last-child { border-bottom: 0; }
.q24-name { font-weight: 600; min-width: 0; }
.q24-cat { font-size: 12px; color: var(--on-surface-variant, #4A5368); }
.q24-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); font-variant-numeric: tabular-nums; }
.q24-qty { display: flex; align-items: center; gap: 6px; }
.q24-qty button { width: 28px; height: 28px; border-radius: 8px; border: 1px solid var(--outline-variant, #E5E7EF); background: var(--surface-container-lowest, #fff); color: var(--on-surface, #0E1422); font-size: 14px; font-weight: 700; cursor: pointer; }
.q24-qty button:active { background: var(--surface-container, #F5F6FA); }
.q24-qty input { width: 44px; height: 28px; border-radius: 8px; border: 1px solid var(--outline-variant, #E5E7EF); background: var(--surface-container-lowest, #fff); color: var(--on-surface, #0E1422); text-align: center; font-size: 13px; }
.q24-empty { color: var(--on-surface-variant, #4A5368); font-size: 13px; padding: 8px 0; line-height: 1.5; }
.q24-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q24-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q24-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q24-tbl tr:last-child td { border-bottom: 0; }
.q24-credit { margin-top: 12px; padding: 12px 14px; border-radius: 14px; background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); font-size: 13px; line-height: 1.6; }
.q24-note { font-size: 13px; color: var(--on-surface-variant, #4A5368); }
@media (max-width: 720px) {
  .q24-row { flex-direction: column; align-items: flex-start; gap: 8px; }
  .q24-qty { margin-top: 6px; width: 100%; justify-content: space-between; }
}
`;

function invRow(x: unknown): InvoiceRow {
  const o = x && typeof x === 'object' ? (x as Record<string, unknown>) : {};
  const num = (v: unknown): number | null =>
    typeof v === 'number' ? v : typeof v === 'string' ? Number(v) || null : null;
  return {
    id: typeof o.id === 'string' ? o.id : null,
    invoice_no: typeof o.invoice_no === 'string' ? o.invoice_no : typeof o.number === 'string' ? o.number : null,
    amount: num(o.amount ?? o.total ?? o.total_amount),
    status: typeof o.status === 'string' ? o.status : null,
    issued_at: typeof o.issued_at === 'string' ? o.issued_at : typeof o.created_at === 'string' ? o.created_at : null,
    due_at: typeof o.due_at === 'string' ? o.due_at : null,
  };
}

export default function SvV2Screen24({
  onNav,
}: {
  onNav: (id: string) => void;
}) {
  /* ------------------------------------------------------ products (read) */
  const [items, setItems] = useState<SupplyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [listNote, setListNote] = useState<string | null>(null);

  /* -------------------------------------------------------------- cart */
  /* Client-side UI only: no cart route exists, so nothing is ever stored here.
     qty stays a per-product draft the user can see but cannot commit. */
  const [cart, setCart] = useState<CartLine[]>([]);
  const [qty, setQty] = useState<Record<string, number>>({});

  /* ------------------------------------------------------- banners / gap */
  const [gap, setGap] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /* ----------------------------------- my supply orders (read, gated) */
  const [clientId, setClientId] = useState<string | null>(null);
  const [orders, setOrders] = useState<InvoiceRow[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersNote, setOrdersNote] = useState<string | null>(null);
  const [ordersError, setOrdersError] = useState<string | null>(null);

  const loadProducts = useCallback(async (token: string) => {
    setLoading(true);
    setListError(null);
    setListNote(null);
    try {
      const res = await subVendorApi.catalogue(token);
      const raw = Array.isArray(res.data) ? res.data : [];
      const data: SupplyItem[] = [];
      raw.forEach((x, i) => {
        const o = x as Record<string, unknown>;
        const name = typeof o.name === 'string' ? o.name : null;
        if (!name || !SUPPLY.test(name)) return;
        data.push({
          id: typeof o.sku === 'string' ? o.sku : typeof o.id === 'string' ? o.id : `${name}|${i}`,
          name,
          category: typeof o.category === 'string' ? o.category : 'Supplies',
          price: typeof o.rate === 'number' ? o.rate : null,
          unit: typeof o.unit === 'string' ? o.unit : 'piece',
        });
      });
      setItems(data);
      setListNote(
        data.length === 0
          ? 'GET /public/catalog returned rows but none are supplies (cards / ribbons / lanyards / ink / packing).'
          : null,
      );
    } catch (e) {
      setItems([]);
      setListError(errText(e, 'GET /public/catalog failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async (token: string, id: string) => {
    setOrdersLoading(true);
    setOrdersError(null);
    setOrdersNote(null);
    setOrders([]);
    try {
      const res = await vendorApi.listInvoices(token, id);
      const data = Array.isArray(res.data) ? res.data.map(invRow) : [];
      setOrders(data);
      setOrdersNote(
        data.length === 0
          ? 'GET /clients/:clientId/invoices returned no invoices for this client — a real empty list, not a sample.'
          : null,
      );
    } catch (e) {
      setOrders([]);
      setOrdersError(errText(e, 'GET /clients/:clientId/invoices failed'));
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  /* ------------------------------------------------------------- derived */
  const cartTotal = useMemo(() => cart.reduce((acc, l) => acc + l.price * l.qty, 0), [cart]);
  const credits = useMemo(() => Math.floor(cartTotal / 10000), [cartTotal]);
  const toNext = useMemo(() => 10000 - (cartTotal % 10000), [cartTotal]);

  /* ------------------------------------------------------------- load */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load the supplies shop.');
      setLoading(false);
      return;
    }
    void loadProducts(token);
  }, [loadProducts]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setOrdersLoading(false);
      return;
    }
    if (!clientId) {
      setOrdersNote(
        'A school-client must be in scope first — the scope pickers need GET /clients, which isn’t wired yet, so My supply orders stays empty (not a sample list).',
      );
      setOrdersLoading(false);
      return;
    }
    void loadOrders(token, clientId);
  }, [clientId, loadOrders]);

  /* ------------------------------------------------------------- actions */
  const changeQty = (id: string) => (delta: number) => {
    setQty((prev) => ({ ...prev, [id]: Math.max(1, (prev[id] ?? 1) + delta) }));
  };

  const addGap = () =>
    setGap(
      'Add to cart — no cart route exists for supplies (no vendor-scoped supply-order create route; gap map row 24), so nothing is stored and the cart stays empty. “Pay from wallet” stays locked too — it needs POST /client/payments/initiate, which this screen does not execute.',
    );

  const payGap = () =>
    setGap(
      'Pay from wallet — initiateClientPayment (api.ts:1194, POST /client/payments/initiate) is a write. This screen does not execute the success path (data-safety rule), so nothing was debited from your wallet.',
    );

  const productNote = (p: SupplyItem) => () =>
    setNote(
      `Product detail — no product detail route exists for supplies, so ${dash(p.name)} is all the server returns (GET /public/catalog). Nothing is invented.`,
    );

  /* ------------------------------------------------------------- render */
  const cardStyle = { padding: 20, borderRadius: 18 } as const;

  return (
    <div>
      <style>{Q24_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Supplies shop</h1>
            <p style={{ margin: 0 }}>Buy cards, ribbons and packing from the EdumID store. Paid from your wallet credit.</p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            title="Opens screen 29 · Wallet & Payments"
            onClick={() => onNav('wallet')}
          >
            <Icon name="wallet" size={16} /> Wallet & Payments
          </button>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            title="Opens screen 23 · My Orders"
            onClick={() => onNav('my-orders')}
          >
            <Icon name="shoppingCart" size={16} /> My Orders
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
      {note && !error && !gap && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}
      {!error && listNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}

      {/* ------------------------------------------------------ products */}
      <section className="q24-card q24-in" style={cardStyle} aria-label="Products">
        <div className="q24-h">Products</div>
        <div className="q24-sub">
          From the shared EdumID catalogue (GET /public/catalog) — cards, ribbons,
          lanyards, ink. − / + change the quantity; “Add” needs a cart route that
          does not exist yet (see the gap above).
        </div>
        {loading ? (
          <div className="q24-empty" style={{ color: 'var(--on-surface-variant)' }}>
            Loading supplies from GET /public/catalog…
          </div>
        ) : items.length === 0 ? (
          <div className="q24-empty">
            {listError ?? listNote ?? 'No supply products came back from GET /public/catalog — nothing to add, and nothing is faked.'}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {items.map((p) => (
              <div
                key={p.id}
                className="q24-row"
                onClick={productNote(p)}
                title={`No product detail route for ${dash(p.name)} — click shows the honest note.`}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <div className="q24-name">{p.name}</div>
                  <div className="q24-cat">{p.category} · {p.unit}</div>
                </div>
                <div className="q24-mono q24-price" style={{ flex: 'none', whiteSpace: 'nowrap' }}>
                  {p.price === null ? '—' : inr(p.price)}
                </div>
                <div className="q24-qty" style={{ flex: 'none' }}>
                  <button
                    type="button"
                    aria-label={`Reduce ${p.name} quantity`}
                    onClick={() => changeQty(p.id)(-1)}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    readOnly
                    value={qty[p.id] ?? 1}
                    aria-label={`Quantity of ${p.name} (draft only — cannot commit without a cart route)`}
                  />
                  <button
                    type="button"
                    aria-label={`Increase ${p.name} quantity`}
                    onClick={() => changeQty(p.id)(1)}
                  >
                    +
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  data-a11="1"
                  aria-disabled="true"
                  style={OFF}
                  title="no cart route exists for supplies — see the gap"
                  onClick={() => addGap()}
                >
                  Add
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------- cart */}
      <section className="q24-card q24-in" style={{ ...cardStyle, animationDelay: '.08s' }} aria-label="Cart">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div className="q24-h">Cart</div>
          <span className="q24-mono" style={{ fontWeight: 700 }}>Total {inr(cartTotal)}</span>
        </div>

        {cart.length === 0 ? (
          <div className="q24-empty">
            Your cart is empty — no cart route exists, so “Add” cannot store a line
            (see the product gap above). Nothing is faked here.
          </div>
        ) : (
          <table className="q24-tbl">
            <thead>
              <tr>
                <th>Product</th>
                <th>Qty</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {cart.map((l) => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td className="q24-mono">{l.qty}</td>
                  <td className="q24-mono">{inr(l.price)}</td>
                  <td className="q24-mono">{inr(l.price * l.qty)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="q24-credit">
          Free credit tracker — every ₹10,000 spent = 1 free credit (1 credit = 500 cards).
          <br />
          {credits > 0 ? `${credits} credit${credits === 1 ? '' : 's'} earned so far · ` : ''}
          ₹{toNext} of ₹10,000 toward the next free credit.
        </div>

        <button
          type="button"
          className="btn btn-primary"
          data-a11="1"
          aria-disabled="true"
          style={{ minHeight: 46, boxShadow: '0 12px 24px -12px rgba(79, 91, 255, .8)', ...OFF }}
          title="POST /client/payments/initiate is a write — success path not executed (data-safety)"
          onClick={() => payGap()}
        >
          <Icon name="wallet" size={16} /> Pay from wallet
        </button>
      </section>

      {/* --------------------------------------- my supply orders (read) */}
      <section className="q24-card q24-in" style={{ ...cardStyle, animationDelay: '.16s' }} aria-label="My supply orders">
        <div className="q24-h">My supply orders</div>
        {ordersLoading ? (
          <div className="q24-empty" style={{ color: 'var(--on-surface-variant)' }}>
            Loading invoices from GET /clients/:clientId/invoices…
          </div>
        ) : clientId === null ? (
          <div className="q24-empty">
            A school-client must be in scope first — My supply orders load from
            GET /clients/:clientId/invoices (subVendorApi.listInvoices, api.ts:305).
            The scope pickers need GET /clients, which isn’t wired yet, so no
            client is in scope and this table stays empty (not a sample list).
          </div>
        ) : orders.length === 0 ? (
          <div className="q24-empty">
            {ordersError ?? ordersNote ?? 'GET /clients/:clientId/invoices returned no invoices for this client — a real empty list, not a sample.'}
          </div>
        ) : (
          <table className="q24-tbl">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Issued</th>
                <th>Due</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((r) => (
                <tr key={r.id ?? 'invoice'}>
                  <td className="q24-mono">{dash(r.invoice_no)}</td>
                  <td className="q24-mono">{inr(r.amount)}</td>
                  <td>{dash(r.status)}</td>
                  <td>{fmtDate(r.issued_at)}</td>
                  <td>{fmtDate(r.due_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {ordersError && !ordersLoading && (
          <div className="banner warn" style={{ marginTop: 10 }}>
            <Icon name="alert" size={16} />
            <div className="grow">{ordersError}</div>
          </div>
        )}
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /public/catalog (subVendorApi.catalogue, api.ts:731) → products; GET /clients/:clientId/invoices
        (subVendorApi.listInvoices, api.ts:305) → My supply orders (fired only when a client id is in scope — scope pickers
        need GET /clients, not wired yet). Declared but NOT executed: issueInvoice (api.ts:311), initiateInvoicePayment
        (api.ts:319) and initiateClientPayment (api.ts:1194) — writes, success path not run (data-safety). Gaps: no cart
        route → “Add” explains instead of storing; no executed wallet write → “Pay from wallet” stays locked; no product
        detail route → row shows an inline note.
      </div>
    </div>
  );
}
