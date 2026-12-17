'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import { SvKpi, SvLocked } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor dashboard — M3 port of sub_vendor_console.html dashboard view.
 * KPIs come from the REAL backend where the scope'd endpoint exists:
 *   My School + Students  -> GET /clients + per-client /students/roster-counts
 *   Orders / production   -> GET /vendor/print-jobs (own vendor, owner OR servicing)
 * Endpoints that do NOT exist for vendor scope render "—" with a flag note
 * (AGENTS.md: no fabricated metrics). The "What I can't do" panel is the
 * role's REAL boundary (C43/C70/BR-001/C57/C54) — not mock data.
 */

interface PrintJob {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_name: string | null;
  client_name: string | null;
  created_at: string | null;
}

interface Overview {
  clients: number;
  students: number;
  projects: number;
  open_orders: number;
  awaiting_confirm: number;
  in_production: number;
}

const CANT_DO = [
  ['Add staff / team members', 'Single-user account (C54, §14.13) — no staff screen.', 'No staff'],
  ['Create a Sub Vendor', 'BR-001 — a Sub Vendor cannot create another Sub Vendor.', 'Blocked'],
  ['Edit reprint rates', 'Inherited read-only from the parent Main Vendor (C57).', 'Read-only'],
  ['Approve refunds', 'Submit only — parent approves (C70).', 'Submit only'],
  ['Approve a reprint / proof', 'Vendor / Super Admin only — I can relay a request, never approve.', 'Vendor / Admin only'],
  ['Permanently delete a student', 'Super Admin-only (BR-004) — soft-delete with a reason is my max.', 'Super Admin only'],
  ['Start printing / set priority', 'Not a Sub Vendor capability — printing starts in the Vendor queue.', 'Not permitted'],
  ['Approval centre', 'Nothing awaits my decision — approvals sit with the Principal / Main Vendor / Super Admin.', 'No decisions'],
] as const;

export default function SVDashboard() {
  const [overview, setOverview] = useState<Overview>({
    clients: 0,
    students: 0,
    projects: 0,
    open_orders: 0,
    awaiting_confirm: 0,
    in_production: 0,
  });
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [dispatches, setDispatches] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  /** Set when GET /vendor/overview is unavailable — the KPIs then show "—", never 0. */
  const [ovReason, setOvReason] = useState<string | null>(null);
  /** Set when GET /vendor/print-jobs is unavailable — the queue says so, never "clear". */
  const [jobsReason, setJobsReason] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        // ONE aggregate call for the KPI strip (real counts, owner OR servicing C53).
        try {
          const ov = await subVendorApi.overview(token);
          if (ov.data) setOverview(ov.data);
        } catch (e) {
          setOvReason(e instanceof Error ? e.message : 'GET /vendor/overview unavailable');
        }
        try {
          const pj = await subVendorApi.printJobs(token);
          setJobs(pj.data ?? []);
        } catch (e) {
          setJobs([]);
          setJobsReason(e instanceof Error ? e.message : 'GET /vendor/print-jobs unavailable');
        }
        try {
          const dp = await subVendorApi.dispatches(token);
          setDispatches(dp.data?.length ?? 0);
        } catch {
          setDispatches(null); // unknown — rendered as "—", never 0
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load dashboard');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const awaiting = jobs.filter((j) => j.status === 'draft').length;

  return (
    <div>
      <div className="page-head">
        <div className="grow">
          <h1>Sub Vendor overview</h1>
          <p className="cell-sub">
            Own clients and projects only — no parent or sibling data (BR-004). Metrics whose
            backend endpoint is pending show honestly as “—” (no fabricated numbers).
          </p>
        </div>
      </div>

      {error && <div className="banner warn" style={{ marginTop: 16 }}><Icon name="alert" size={18} /><div className="grow">{error}</div></div>}

      <div className="sv-kpis" style={{ marginTop: 20 }}>
        <SvKpi label="My School" icon="school" value={loading ? '…' : String(overview.clients)} compare={ovReason ? ovReason : 'My School only (BR-004)'} pending={!!ovReason} />
        <SvKpi label="Students on roster" icon="graduationCap" value={loading ? '…' : overview.students.toLocaleString()} compare={ovReason ? ovReason : 'Sum of per-client roster counts'} pending={!!ovReason} />
        <SvKpi label="Active projects" icon="layers" value={loading ? '…' : String(overview.projects)} compare={ovReason ? ovReason : 'Projects under clients owned OR serviced (C53)'} pending={!!ovReason} />
        <SvKpi label="Incomplete records" icon="userCheck" value="" compare="Students / photos unmatched — no vendor-scoped batch endpoint yet" pending />
        <SvKpi label="Orders / production" icon="printer" value={loading ? '…' : String(overview.open_orders)} compare={ovReason ? ovReason : `${overview.open_orders} open · ${overview.in_production} in production`} pending={!!ovReason} />
        <SvKpi label="Delivery pending" icon="truck" value={loading || dispatches == null ? '…' : String(dispatches)} compare={dispatches == null ? 'GET /vendor/dispatches unavailable' : 'Shipments not yet delivered (C53)'} pending={dispatches == null} />
      </div>

      <h2 className="sv-org-title">My Organization</h2>
      <div className="sv-org-strip">
        <Link href="/sub-vendor/clients" className="sv-org-tile" aria-label={`My School — ${overview.clients} assigned schools, open the list`} style={{ textDecoration: 'none' }}>
          <div className="sv-org-top"><span className="sv-org-ic"><Icon name="school" size={20} /></span><span className="chip primary">Assigned</span></div>
          <div className="sv-org-val num">{loading || ovReason ? '—' : overview.clients}<span className="sv-org-unit">schools</span></div>
          <div className="sv-org-label">My School</div>
          <div className="sv-org-sub">Assigned to me · BR-004 <Icon name="arrowRight" size={14} /></div>
        </Link>
        <Link href="/sub-vendor/orders" className="sv-org-tile" aria-label={`My Orders — ${overview.open_orders} open print orders in scope, open the list`} style={{ textDecoration: 'none' }}>
          <div className="sv-org-top"><span className="sv-org-ic"><Icon name="printer" size={20} /></span><span className="chip">Owner + servicing</span></div>
          <div className="sv-org-val num">{loading || ovReason ? '—' : overview.open_orders}<span className="sv-org-unit">open orders</span></div>
          <div className="sv-org-label">My Orders</div>
          <div className="sv-org-sub">Scope: owner OR servicing (C53) <Icon name="arrowRight" size={14} /></div>
        </Link>
        <Link href="/sub-vendor/production" className="sv-org-tile" aria-label={`My Dispatches — ${dispatches} shipments in scope, open the list`} style={{ textDecoration: 'none' }}>
          <div className="sv-org-top"><span className="sv-org-ic"><Icon name="truck" size={20} /></span><span className="chip">Shipments</span></div>
          <div className="sv-org-val num">{dispatches == null ? '—' : dispatches}<span className="sv-org-unit">to dispatch</span></div>
          <div className="sv-org-label">My Dispatches</div>
          <div className="sv-org-sub">GET /vendor/dispatches (C53) <Icon name="arrowRight" size={14} /></div>
        </Link>
      </div>

      <div className="grid-12">
        <div className="card span-8">
          <div className="card-head">
            <div className="card-title">Attention queue</div>
            <span className="card-action chip warn">{overview.awaiting_confirm > 0 ? `${overview.awaiting_confirm} awaiting confirm` : 'Clear'}</span>
          </div>
          {awaiting > 0 ? (
            <div className="timeline">
              {jobs
                .filter((j) => j.status === 'draft')
                .slice(0, 5)
                .map((j) => (
                  <div className="tl-item" key={j.order_id}>
                    <span className="tl-dot warn" />
                    <div className="tl-title">Print order {j.order_no ?? j.order_id} not confirmed</div>
                    <div className="tl-meta">{j.client_name ?? '—'} · draft — verify payment eligibility before confirm</div>
                  </div>
                ))}
            </div>
          ) : ovReason || jobsReason ? (
            <div className="empty">
              <Icon name="alert" size={36} />
              <div className="empty-title">Attention queue unavailable</div>
              <div>{ovReason ?? jobsReason} — no count is shown rather than a zero that would read as “clear”.</div>
            </div>
          ) : (
            <div className="empty">
              <Icon name="check" size={36} />
              <div className="empty-title">No print orders awaiting confirm</div>
              <div>Derived from the real GET /vendor/print-jobs response (status = draft).</div>
            </div>
          )}
        </div>
        <div className="card span-4">
          <div className="card-head"><div className="card-title">What I can’t do here</div></div>
          <div className="sv-stack" style={{ gap: 12 }}>
            {CANT_DO.map(([t, r, w]) => (
              <SvLocked key={t} title={t} reason={r} who={w} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
