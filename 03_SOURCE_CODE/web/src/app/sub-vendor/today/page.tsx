'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvPageHead, SvChip, SvLocked } from '@/components/sub-vendor/SvShared';

/**
 * Today board — port of sub_vendor_console.html SV_screenToday (filter chips +
 * school-grouped cards), wired to REAL vendor-scoped reads:
 *   GET /vendor/overview    (counts)
 *   GET /vendor/print-jobs  (the queue)
 * The prototype's SLA columns have no vendor-scoped SLA field, so the chips
 * filter on the REAL print_orders status instead of an invented due date.
 */

interface PrintJob {
  order_id: string;
  order_no: string | null;
  status: string | null;
  client_name: string | null;
  project_name: string | null;
  created_at: string | null;
}

const LABEL: Record<string, string> = {
  draft: 'Awaiting confirm',
  confirmed: 'Confirmed',
  released: 'Released',
  ready_for_dispatch: 'Ready for dispatch',
  dispatched: 'Dispatched',
  closed: 'Closed',
};
const TONE: Record<string, string> = {
  draft: 'warn',
  confirmed: 'info',
  released: 'info',
  ready_for_dispatch: 'info',
  dispatched: 'success',
  closed: '',
};

const QUEUE_STATUS = ['draft', 'confirmed', 'released', 'ready_for_dispatch'];

export default function SVTodayPage() {
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [overview, setOverview] = useState<{ awaiting_confirm: number; in_production: number; open_orders: number }>({ awaiting_confirm: 0, in_production: 0, open_orders: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'draft' | 'inprod'>('all');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const ov = await subVendorApi.overview(token);
        if (ov.data) setOverview({ awaiting_confirm: ov.data.awaiting_confirm, in_production: ov.data.in_production, open_orders: ov.data.open_orders });
        const pj = await subVendorApi.printJobs(token);
        setJobs(pj.data ?? []);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load today');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const queue = useMemo(() => jobs.filter((j) => QUEUE_STATUS.includes(j.status ?? '')), [jobs]);
  const items = useMemo(() => {
    if (filter === 'draft') return queue.filter((j) => j.status === 'draft');
    if (filter === 'inprod') return queue.filter((j) => j.status === 'released' || j.status === 'ready_for_dispatch');
    return queue;
  }, [queue, filter]);

  // School-grouped cards (prototype groups by school).
  const groups = useMemo(() => {
    const m: Record<string, PrintJob[]> = {};
    for (const j of items) {
      const k = j.client_name ?? '—';
      (m[k] = m[k] || []).push(j);
    }
    return Object.entries(m);
  }, [items]);

  return (
    <div>
      <SvPageHead
        title="Today board"
        sub="What needs my attention today across my assigned schools — confirm drafts, track printing. Scoped owner OR servicing (C53)."
        action={
          <>
            <span className="chip warn">{overview.awaiting_confirm} awaiting confirm</span>{' '}
            <span className="chip info">{overview.in_production} in production</span>
          </>
        }
      />

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="filter-row" style={{ margin: '20px 0 16px' }}>
        {([
          ['all', `All (${queue.length})`],
          ['draft', `Awaiting confirm (${overview.awaiting_confirm})`],
          ['inprod', `In production / ready (${queue.filter((j) => j.status === 'released' || j.status === 'ready_for_dispatch').length})`],
        ] as const).map(([k, l]) => (
          <button
            type="button"
            key={k}
            className={`chip clickable${filter === k ? ' primary' : ''}`}
            aria-pressed={filter === k}
            onClick={() => setFilter(k)}
          >
            {l}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="card"><div className="empty"><Icon name="calendar" size={36} /><div className="empty-title">Loading…</div></div></div>
      ) : groups.length === 0 ? (
        <div className="card">
          <div className="empty">
            <Icon name="check" size={36} />
            <div className="empty-title">Nothing due</div>
            <div>No items match this filter. GET /vendor/print-jobs is the real source for my vendor scope (C53).</div>
          </div>
        </div>
      ) : (
        <div className="sv-stack" style={{ gap: 16 }}>
          {groups.map(([school, rows]) => (
            <div className="card" key={school}>
              <div className="card-head">
                <div className="card-title">{school}</div>
                <span className="card-action chip">{rows.length} items</span>
              </div>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>State</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((j) => (
                      <tr key={j.order_id}>
                        <td>
                          <div className="cell-main num">{j.order_no ?? j.order_id}</div>
                          <div className="cell-sub">{j.project_name ?? '—'} · my assigned scope</div>
                        </td>
                        <td><SvChip tone={TONE[j.status ?? '']}>{LABEL[j.status ?? ''] ?? j.status ?? '—'}</SvChip></td>
                        <td className="cell-sub num">
                          {j.created_at ? new Date(j.created_at).toLocaleDateString() : '—'}
                        </td>
                        <td>
                          <div className="row-actions">
                            <Link className="btn btn-sm btn-tonal" href="/sub-vendor/orders">Open</Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ marginTop: 20 }}>
        <SvLocked
          title="Nudge the school"
          reason="No vendor-scoped notification endpoint for this role yet — a nudge is sent by the Main Vendor / support team."
          who="Backend gap"
        />
      </div>
    </div>
  );
}
