'use client';

import { useEffect, useMemo, useState } from 'react';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvStepper,
  SvFlagged,
} from '@/components/sub-vendor/SvShared';

/**
 * Production & delivery — port of sub_vendor_console.html SV_screenProduction
 * (per-order cards + production stepper + dispatch status + delivery records),
 * wired to REAL vendor-scoped reads:
 *   GET /vendor/print-jobs   (the orders in my scope, owner OR servicing C53)
 *   GET /vendor/dispatches   (shipments + dispatch readiness via print_order)
 *
 * The prototype's role boundary is real in the backend and kept verbatim:
 * priority, start-printing, ready-for-dispatch and dispatch need
 * dispatch.mark_ready / dispatch.record_courier, which a sub-vendor
 * (vendor_admin) does not hold — they render as named blocked capabilities.
 * The production stepper is driven by the REAL print_orders.status enum.
 */

interface PrintJob {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_name: string | null;
  product_kind: string | null;
  client_name: string | null;
  job_count: number;
  released_at: string | null;
  created_at: string | null;
}
interface Dispatch {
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
  dispatch_date: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  qc_approved: boolean | null;
  packed_quantity: number | null;
  dispatch_docs_ok: boolean | null;
}

const STAGES = ['Confirmed', 'Released', 'Ready for dispatch', 'Dispatched', 'Closed'] as const;
const STAGE_KEY: Record<string, number> = {
  draft: 0,
  confirmed: 0,
  released: 1,
  ready_for_dispatch: 2,
  dispatched: 3,
  closed: 4,
};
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

function fmt(ts: string | null) {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString();
}

export default function SVProductionPage() {
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [rows, setRows] = useState<Dispatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const [jb, dp] = await Promise.all([
          subVendorApi.printJobs(token),
          subVendorApi.dispatches(token).catch(() => ({ data: [] as Dispatch[] })),
        ]);
        setJobs(jb.data ?? []);
        setRows(dp.data ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load production');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const dispatchByOrder = useMemo(() => {
    const m: Record<string, Dispatch> = {};
    for (const d of rows) if (d.print_order_id) m[d.print_order_id] = d;
    return m;
  }, [rows]);

  const inTransit = rows.filter((d) => d.status !== 'delivered').length;

  return (
    <div>
      <SvPageHead
        title="Production & delivery"
        sub="My own-scope production status, dispatch and delivery records. I cannot set production priority or start printing (Vendor / Super Admin only)."
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head"><div className="card-title">Production status · my orders</div><span className="chip">{jobs.length} orders</span></div>
            <div className="cell-sub">Stage from print_orders.status (confirmed → released → ready_for_dispatch → dispatched → closed).</div>
          </div>
          <div className="card span-6">
            <div className="card-head"><div className="card-title">Dispatch status</div><span className="card-action chip info">{inTransit} in transit</span></div>
            <div className="cell-sub">My own dispatches and parent-fulfilled restocks (read-only).</div>
          </div>
        </div>

        {loading ? (
          <div className="card"><div className="empty"><Icon name="truck" size={40} /><div className="empty-title">Loading…</div></div></div>
        ) : jobs.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="truck" size={40} />
              <div className="empty-title">No production records yet</div>
              <div>GET /vendor/print-jobs returned no orders in my vendor scope (owner OR servicing, C53).</div>
            </div>
          </div>
        ) : (
          <div className="sv-stack" style={{ gap: 12 }}>
            {jobs.map((o) => {
              const disp = dispatchByOrder[o.order_id];
              const stage = STAGE_KEY[o.status ?? ''] ?? 0;
              return (
                <div className="card" key={o.order_id}>
                  <div className="card-head">
                    <div>
                      <div className="card-title num">{o.order_no ?? o.order_id} · {o.client_name ?? '—'}</div>
                      <div className="card-sub">
                        {o.project_name ?? '—'} · {o.product_kind ?? '—'} · {o.job_count} jobs
                      </div>
                    </div>
                    <SvChip tone={TONE[o.status ?? '']}>{LABEL[o.status ?? ''] ?? o.status ?? '—'}</SvChip>
                  </div>
                  <SvStepper stages={STAGES} current={stage} />
                  <div className="grid-12" style={{ marginTop: 14 }}>
                    <div className="span-6">
                      <div className="card-sub">Dispatch · {disp ? (disp.status ?? '—') : '—'}</div>
                      <div className="cell-sub" style={{ marginTop: 4 }}>
                        Carrier {disp?.carrier_name ?? disp?.channel_code ?? '—'} · tracking {disp?.tracking_no ?? disp?.awb_no ?? '—'} ·
                        dispatched {fmt(disp?.dispatch_date ?? disp?.shipped_at ?? null)}
                      </div>
                      {disp && (
                        <div className="filter-row" style={{ marginTop: 8 }}>
                          <span className={`chip ${disp.qc_approved ? 'success' : 'warn'}`}>
                            {disp.qc_approved == null ? 'QC —' : disp.qc_approved ? 'QC approved' : 'QC pending'}
                          </span>
                          <span className="chip num">{disp.dispatched_qty}/{disp.dispatched_qty + disp.pending_qty} dispatched</span>
                          {disp.packed_quantity != null && <span className="chip num">{disp.packed_quantity} packed</span>}
                          <span className={`chip ${disp.dispatch_docs_ok ? 'success' : 'warn'}`}>
                            {disp.dispatch_docs_ok == null ? 'Docs —' : disp.dispatch_docs_ok ? 'Docs OK' : 'Docs pending'}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="span-6">
                      <div className="row-actions" style={{ justifyContent: 'flex-end' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled
                          title="No vendor-scoped reprint-raise endpoint for this role — raise it with your Main Vendor."
                        >
                          <Icon name="edit" size={14} /> Raise reprint
                        </button>
                        <button type="button" className="btn btn-sm btn-outline" disabled title="Vendor / Super Admin only">
                          <Icon name="lock" size={14} /> Priority
                        </button>
                        <button type="button" className="btn btn-sm btn-outline" disabled title="Not a Sub Vendor capability">
                          <Icon name="lock" size={14} /> Start printing
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <SvLocked title="Set production priority" reason="Vendor / Super Admin only — I view status, I do not re-prioritise the queue." who="Vendor / Admin only" />
        <SvLocked title="Start printing / record QC" reason="production-jobs/:id/start-printing and /qc are vendor-side writes this role is not granted; printing starts in the Vendor / production queue." who="Not permitted" />
        <SvLocked title="Mark ready for dispatch / dispatch" reason="Needs dispatch.mark_ready and dispatch.record_courier, which a sub-vendor does not hold (backend returns 403). Done by the production manager / dispatch staff." who="Production manager" />

        <div className="sv-table-head">
          <h2>Exception queue (read-only)</h2>
          <span className="chip">Authorised view</span>
        </div>
        <SvFlagged
          icon="alert"
          title="No vendor-scoped exception endpoint"
          note="Production exceptions (open defects, mismatches) are not exposed by a vendor-scoped endpoint yet, so this queue is empty by contract — not by data."
        />

        <div className="sv-table-head">
          <h2>Delivery records</h2>
          <span className="chip primary">{rows.length} records</span>
        </div>
        {rows.length === 0 ? (
          <div className="card">
            <div className="empty">
              <Icon name="truck" size={36} />
              <div className="empty-title">No delivery records</div>
              <div>GET /vendor/dispatches returned an empty list for my vendor (C53).</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Delivery</th>
                  <th>School</th>
                  <th>Qty</th>
                  <th>By</th>
                  <th>ETA / dispatched</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="cell-main num">{d.id}</div>
                      <div className="cell-sub num">{d.order_no ?? d.print_order_id ?? '—'} · {d.tracking_no ?? d.awb_no ?? '—'}</div>
                    </td>
                    <td>{d.client_name ?? '—'}</td>
                    <td className="num">{d.dispatched_qty}/{d.dispatched_qty + d.pending_qty}</td>
                    <td className="cell-sub">{d.carrier_name ?? d.channel_code ?? '—'}</td>
                    <td className="cell-sub num">{fmt(d.dispatch_date ?? d.shipped_at)}</td>
                    <td><SvChip tone={d.status === 'delivered' ? 'success' : 'info'}>{d.status ?? '—'}</SvChip></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <SvBanner tone="info" title="QC gate before dispatch" body="A shipment releases only after dispatch readiness is marked: QC approved + packed quantity + dispatch documents OK." />
        <SvLocked title="Approve a reprint" reason="Vendor / Super Admin only — I can raise a request, never approve it." who="Vendor / Admin only" />
      </div>
    </div>
  );
}
