'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { subVendorApi, type SvPublicOrder } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvBack,
  SvDetailHead,
  SvKv,
  inr,
  svDate,
  reasonOf,
} from '@/components/sub-vendor/SvShared';

/**
 * My orders — port of sub_vendor_console.html SV_screenMyOrders (toolbar +
 * order rows + drill), wired to the CONTRACT endpoint for this screen:
 *   GET /vendor/my-orders  → { data: SvPublicOrder[] | null, meta.reason }
 * (public-catalog orders placed THROUGH this vendor, public_orders.vendor_id —
 * own scope only, BR-004). The route is working-tree / local-backend only for
 * now, so a 404 is shown honestly as "not deployed", never as an empty success.
 *
 * Honest boundaries kept from the real backend, not invented:
 *  · Dispatch / mark-delivered: POST /orders/:id/dispatch requires
 *    `dispatch.record_courier`, which a vendor_admin (sub-vendor) does NOT hold
 *    (delivery e2e asserts 403) — so it is a named blocked capability.
 *  · Place order: there is no vendor-scoped e-commerce order-create endpoint —
 *    flagged for the backend instead of a fake success.
 */

const TONE: Record<string, string> = {
  paid: 'success',
  partially_paid: 'info',
  partial: 'info',
  pending: 'warn',
  unpaid: 'warn',
  failed: 'danger',
  refunded: '',
  cancelled: '',
};
const LABEL: Record<string, string> = {
  paid: 'Paid',
  partially_paid: 'Part paid',
  partial: 'Part paid',
  pending: 'Payment pending',
  unpaid: 'Unpaid',
  failed: 'Payment failed',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

function refOf(o: SvPublicOrder) {
  return o.public_ref ?? o.order_id ?? o.id;
}

export default function SVMyOrdersPage() {
  const [orders, setOrders] = useState<SvPublicOrder[]>([]);
  const [reason, setReason] = useState<string | null>(null);
  const [notDeployed, setNotDeployed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    subVendorApi
      .myOrders(token)
      .then((r) => {
        setOrders(r.data ?? []);
        setReason(r.meta?.reason ?? null);
      })
      .catch((e) => {
        const err = reasonOf(e);
        if (err.status === 404) setNotDeployed(true);
        setError(err.message);
      })
      .finally(() => setLoading(false));
  }, []);

  const statuses = useMemo(
    () => Array.from(new Set(orders.map((o) => o.payment_status).filter(Boolean) as string[])),
    [orders],
  );

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return orders.filter((o) => {
      if (status && o.payment_status !== status) return false;
      if (!needle) return true;
      const hay = [refOf(o), o.order_id, o.client_name, o.project_name, o.payment_status, o.payment_ref]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [orders, q, status]);

  const paid = orders.filter((o) => String(o.payment_status ?? '').toLowerCase() === 'paid').length;
  const pendingPay = orders.filter((o) =>
    ['pending', 'unpaid', 'partial', 'partially_paid'].includes(String(o.payment_status ?? '').toLowerCase()),
  ).length;

  const detail = open ? orders.find((o) => o.id === open) ?? null : null;

  if (detail) {
    return (
      <div>
        <SvBack label="Back to My orders" onBack={() => setOpen(null)} />
        <SvDetailHead
          icon="shoppingCart"
          name={`Order ${refOf(detail)}`}
          code={`${detail.client_name ?? '—'} · ${detail.project_name ?? '—'}`}
          status={LABEL[detail.payment_status ?? ''] ?? detail.payment_status ?? '—'}
          statusTone={TONE[detail.payment_status ?? '']}
        />
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <div className="card">
            <div className="card-head"><div className="card-title">Order facts</div></div>
            <SvKv
              rows={[
                ['Public ref', <span className="num" key="pr">{detail.public_ref ?? '—'}</span>],
                ['Order id', <span className="num" key="id">{detail.order_id ?? '—'}</span>],
                ['Record id', <span className="num" key="rid">{detail.id}</span>],
                ['Client', detail.client_name ?? '—'],
                ['Project', detail.project_name ?? '—'],
                ['Amount total', <span className="num" key="at">{inr(detail.amount_total)}</span>],
                ['Advance paid', <span className="num" key="ad">{inr(detail.advance_amount)}</span>],
                [
                  'Payment status',
                  <SvChip key="ps" tone={TONE[detail.payment_status ?? '']}>
                    {LABEL[detail.payment_status ?? ''] ?? detail.payment_status ?? '—'}
                  </SvChip>,
                ],
                [
                  'Payment link',
                  detail.payment_link ? (
                    <a key="pl" href={detail.payment_link} target="_blank" rel="noreferrer">
                      <Icon name="fileText" size={14} /> Open
                    </a>
                  ) : (
                    '—'
                  ),
                ],
                ['Payment ref', <span className="num" key="prf">{detail.payment_ref ?? '—'}</span>],
                ['Created', <span className="num" key="cr">{svDate(detail.created_at)}</span>],
                ['Updated', <span className="num" key="up">{svDate(detail.updated_at)}</span>],
              ]}
            />
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">Actions</div></div>
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              <SvLocked
                title="Dispatch this order"
                reason="POST /orders/:id/dispatch needs dispatch.record_courier, which this role does not hold (backend returns 403). Dispatch is done by the vendor dispatch staff / production manager."
                who="Vendor dispatch staff"
              />
              <SvLocked
                title="Mark delivered"
                reason="No vendor-scoped mark-delivered endpoint for this role — receipt is confirmed by the Principal (receipt.confirm)."
                who="Principal"
              />
              <Link className="btn btn-sm btn-outline" href="/sub-vendor/orders">
                <Icon name="printer" size={14} /> Full print orders list
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="My orders"
        sub="Public-catalog orders placed through my vendor account · I see and operate only the orders in my vendor scope (BR-004, C53)."
        action={
          <button
            type="button"
            className="btn btn-primary"
            disabled
            title="No vendor-scoped order-create endpoint exists yet (POST /orders is not vendor-side). Flagged for the backend."
          >
            <Icon name="plus" size={16} /> Place order
          </button>
        }
      />

      {notDeployed && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">
            <strong>GET /vendor/my-orders is not deployed to the live backend yet (404)</strong>
            <div className="cell-sub">
              The route exists in the working tree and answers 200 on the local backend (127.0.0.1:3010);
              this screen stays empty with the reason shown until it is deployed. Nothing is faked.
            </div>
          </div>
        </div>
      )}
      {error && !notDeployed && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="sv-ord-toolbar">
          <div className="sv-ord-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search public ref, order no, client, project, payment…"
              aria-label="Search my orders"
              autoComplete="off"
            />
          </div>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by payment status">
            <option value="">All payment statuses</option>
            {statuses.map((s) => (
              <option key={s} value={s}>{LABEL[s] ?? s}</option>
            ))}
          </select>
          <span className={`chip ${pendingPay ? 'warn' : ''}`}>{pendingPay} payment pending</span>
          <span className={`chip ${paid ? 'success' : ''}`}>{paid} paid</span>
        </div>

        {loading ? (
          <div className="card"><div className="empty"><Icon name="shoppingCart" size={40} /><div className="empty-title">Loading…</div></div></div>
        ) : list.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="shoppingCart" size={40} />
              <div className="empty-title">
                {notDeployed
                  ? 'Not available on this backend yet (404)'
                  : orders.length === 0
                    ? 'No public-catalog orders placed through my vendor yet'
                    : 'No orders match'}
              </div>
              <div>
                {notDeployed
                  ? 'GET /vendor/my-orders returned 404 — the local backend answers 200 with the real rows.'
                  : orders.length === 0
                    ? `GET /vendor/my-orders answered 200 with data: null${reason ? ` (reason: ${reason})` : ''} — this is a real empty result, not a filter.`
                    : 'Adjust the filters.'}
              </div>
            </div>
          </div>
        ) : (
          <div className="sv-ord-rows">
            {list.map((o) => (
              <div
                className="sv-ord sv-drill"
                key={o.id}
                role="button"
                tabIndex={0}
                aria-label={`Order ${refOf(o)} · ${o.client_name ?? ''} · ${o.payment_status ?? ''}`}
                onClick={() => setOpen(o.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setOpen(o.id);
                }}
              >
                <div className="sv-ord-main">
                  <div className="sv-ord-ref">
                    {refOf(o)}
                    <SvChip tone={TONE[o.payment_status ?? '']}>
                      {LABEL[o.payment_status ?? ''] ?? o.payment_status ?? '—'}
                    </SvChip>
                    <span className="chip sv-badge-placed">Placed through me</span>
                  </div>
                  <div className="sv-ord-for">Placed for <strong>{o.client_name ?? '—'}</strong></div>
                  <div className="sv-ord-meta">
                    <span>Project: {o.project_name ?? '—'}</span>
                    <span>{o.order_id ? `Order ${o.order_id}` : 'No linked print order'}</span>
                    <span className="num">{svDate(o.created_at)}</span>
                  </div>
                </div>
                <div className="sv-ord-side">
                  <div className="sv-ord-amt num">{inr(o.amount_total)}</div>
                  <div className="sv-ord-actions">
                    <button type="button" className="btn btn-sm btn-outline" onClick={(e) => { e.stopPropagation(); setOpen(o.id); }}>
                      View
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="hint">
          Source: GET /vendor/my-orders — public_orders for this vendor (public_ref, amount, advance, payment
          status/link/ref). Print-order production detail lives on GET /vendor/print-jobs and GET /vendor/dispatches.
        </div>

        <SvBanner tone="info" title="Own scope only (§W)" body="I see orders placed through my own vendor account. Dispatch is done by the vendor dispatch staff / production manager, and parent-fulfilled restocks are read-only." />
        <SvLocked title="Place an order" reason="No vendor-scoped order-create endpoint exists yet — flagged for the backend (POST /orders is not vendor-side)." who="Backend gap" />
      </div>
    </div>
  );
}
