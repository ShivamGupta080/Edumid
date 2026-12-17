'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { subVendorApi, vendorApi } from '@/lib/api';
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
  SvConfirmBar,
} from '@/components/sub-vendor/SvShared';

/**
 * Print orders — port of sub_vendor_console.html SV_screenOrders (status tabs,
 * row actions, drill), wired to REAL vendor-scoped data:
 *   GET  /vendor/print-jobs                (owner OR servicing, C53)
 *   POST /print-orders/:orderId/release    (orders.controller, @RequireScope('vendor'))
 *
 * Release is the ONLY write this role can perform here: it is `confirmed →
 * released` (real print_orders enum) and the backend re-checks the state and
 * the verified advance (C69/C82/BR-090). Cards / Amount / Payment are not
 * returned by GET /vendor/print-jobs, so they render "—" — never invented.
 */

interface PrintJob {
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

const TONE: Record<string, string> = {
  draft: 'warn',
  confirmed: 'info',
  released: 'info',
  ready_for_dispatch: 'info',
  dispatched: 'success',
  closed: '',
};
const LABEL: Record<string, string> = {
  draft: 'Awaiting confirm',
  confirmed: 'Confirmed',
  released: 'Released',
  ready_for_dispatch: 'Ready for dispatch',
  dispatched: 'Dispatched',
  closed: 'Closed',
};

const TABS: { key: string; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'draft', label: 'Awaiting confirm' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'released', label: 'Released' },
  { key: 'ready_for_dispatch', label: 'Ready / dispatched' },
  { key: 'closed', label: 'Closed' },
];

function fmt(ts: string | null) {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function SVOrdersPage() {
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ tone: 'info' | 'warn'; text: string } | null>(null);
  const [tab, setTab] = useState('all');
  const [pendingRelease, setPendingRelease] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    try {
      const r = await subVendorApi.printJobs(token);
      setJobs(r.data ?? []);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load print orders');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: jobs.length };
    for (const t of TABS) {
      if (t.key === 'all') continue;
      c[t.key] =
        t.key === 'ready_for_dispatch'
          ? jobs.filter((j) => j.status === 'ready_for_dispatch' || j.status === 'dispatched').length
          : jobs.filter((j) => j.status === t.key).length;
    }
    return c;
  }, [jobs]);

  const list = useMemo(() => {
    if (tab === 'all') return jobs;
    if (tab === 'ready_for_dispatch')
      return jobs.filter((j) => j.status === 'ready_for_dispatch' || j.status === 'dispatched');
    return jobs.filter((j) => j.status === tab);
  }, [jobs, tab]);

  async function doRelease(orderId: string) {
    const token = getToken();
    if (!token) return;
    setBusy(true);
    try {
      await vendorApi.releasePrintOrder(token, orderId);
      setActionMsg({ tone: 'info', text: `Order ${orderId} released to production.` });
      setPendingRelease(null);
      await load();
    } catch (e) {
      // Backend is the authority (state + verified advance). Show its real reason.
      const err = e as Error & { code?: string };
      setActionMsg({
        tone: 'warn',
        text: `Release refused${err.code ? ` (${err.code})` : ''}: ${err.message}`,
      });
    } finally {
      setBusy(false);
    }
  }

  const detail = open ? jobs.find((j) => j.order_id === open) ?? null : null;

  if (detail) {
    return (
      <div>
        <SvBack label="Back to Print orders" onBack={() => setOpen(null)} />
        <SvDetailHead
          icon="printer"
          name={`Print order ${detail.order_no ?? detail.order_id}`}
          code={`${detail.client_name ?? '—'} · ${detail.project_name ?? '—'} · ${detail.product_kind ?? '—'}`}
          status={LABEL[detail.status ?? ''] ?? detail.status ?? '—'}
          statusTone={TONE[detail.status ?? '']}
        />
        <div className="sv-stack" style={{ marginTop: 20 }}>
          <div className="card">
            <div className="card-head"><div className="card-title">Order facts</div></div>
            <SvKv
              rows={[
                ['Order no', <span className="num" key="on">{detail.order_no ?? '—'}</span>],
                ['Order id', <span className="num" key="id">{detail.order_id}</span>],
                ['Client', detail.client_name ?? '—'],
                ['Project', detail.project_name ?? '—'],
                ['Product', detail.product_kind ?? '—'],
                ['Production jobs', <span className="num" key="jc">{detail.job_count}</span>],
                ['Created', <span className="num" key="cr">{fmt(detail.created_at)}</span>],
                ['Confirmed', <span className="num" key="cf">{fmt(detail.confirmed_at)}</span>],
                ['Released', <span className="num" key="rl">{fmt(detail.released_at)}</span>],
                ['Cards / Amount / Payment', '— (not returned by GET /vendor/print-jobs)'],
              ]}
            />
            <div className="filter-row" style={{ marginTop: 14 }}>
              {detail.status === 'confirmed' ? (
                pendingRelease === detail.order_id ? (
                  <SvConfirmBar
                    message={`Release ${detail.order_no ?? detail.order_id} to production? The backend re-checks state and the verified advance.`}
                    confirmLabel="Release"
                    busy={busy}
                    onCancel={() => setPendingRelease(null)}
                    onConfirm={() => doRelease(detail.order_id)}
                  />
                ) : (
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setPendingRelease(detail.order_id)}>
                    Release to production
                  </button>
                )
              ) : (
                <span className="cell-sub">
                  Release is only possible for a confirmed order (current: {LABEL[detail.status ?? ''] ?? detail.status ?? '—'}).
                </span>
              )}
            </div>
          </div>
          <SvBanner tone="info" title="BR-075 — no silent edits" body="After a print order is released, changes are recorded as amendments with a reason and timestamp; the order is never silently edited." />
          <SvLocked title="Approve a reprint" reason="Vendor / Super Admin only — I can raise a request, never approve it." who="Vendor / Admin only" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="Print orders"
        sub="Created from an accepted quote · verify and confirm, check payment eligibility, then release to production. BR-075 — no silent edits after release."
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}
      {actionMsg && (
        <div className={`banner ${actionMsg.tone}`} style={{ marginTop: 16 }}>
          <Icon name={actionMsg.tone === 'warn' ? 'alert' : 'check'} size={18} />
          <div className="grow">{actionMsg.text}</div>
          <button type="button" className="btn btn-sm btn-text" onClick={() => setActionMsg(null)}>Dismiss</button>
        </div>
      )}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="filter-row" style={{ margin: '4px 0 14px' }}>
          {TABS.map((t) => (
            <button
              type="button"
              key={t.key}
              className={`chip${tab === t.key ? ' primary' : ''}`}
              aria-pressed={tab === t.key}
              onClick={() => setTab(t.key)}
            >
              {t.label} · {counts[t.key] ?? 0}
            </button>
          ))}
        </div>

        <div className="sv-table-head">
          <h2>My print orders</h2>
          <span className={`chip ${counts.draft ? 'warn' : ''}`}>{counts.draft ?? 0} awaiting confirm</span>
        </div>

        {loading ? (
          <div className="empty"><Icon name="printer" size={40} /><div className="empty-title">Loading…</div></div>
        ) : list.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="printer" size={40} />
              <div className="empty-title">No print orders in this filter</div>
              <div>GET /vendor/print-jobs returned no rows for this status in my vendor scope (owner OR servicing, C53).</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Client</th>
                  <th>Cards</th>
                  <th>Amount</th>
                  <th>Payment</th>
                  <th>Jobs</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((o) => (
                  <tr key={o.order_id}>
                    <td>
                      <div className="cell-main num">{o.order_no ?? o.order_id}</div>
                      <div className="cell-sub">{o.project_name ?? '—'} · {o.product_kind ?? '—'}</div>
                    </td>
                    <td className="cell-main">{o.client_name ?? '—'}</td>
                    <td className="cell-sub num">—</td>
                    <td className="cell-sub num">—</td>
                    <td className="cell-sub">—</td>
                    <td className="num">{o.job_count}</td>
                    <td><SvChip tone={TONE[o.status ?? '']}>{LABEL[o.status ?? ''] ?? o.status ?? '—'}</SvChip></td>
                    <td>
                      <div className="row-actions">
                        {o.status === 'confirmed' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => {
                              setOpen(o.order_id);
                              setPendingRelease(o.order_id);
                            }}
                          >
                            Release
                          </button>
                        )}
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(o.order_id)}>
                          <Icon name="eye" size={14} /> View
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="hint">
          Cards / Amount / Payment are not part of the vendor print-jobs response, so they show “—” rather than a
          fabricated figure. The production-job id needed for QC lives on the vendor/production side.
        </div>

        <SvBanner tone="info" title="BR-075 — no silent edits" body="After a print order is released, changes are recorded as amendments with a reason and timestamp; the order is never silently edited." />
        <SvLocked title="Approve a reprint" reason="Vendor / Super Admin only — I can raise a request, never approve it." who="Vendor / Admin only" />
      </div>
    </div>
  );
}
