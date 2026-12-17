'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  subVendorApi,
  svFinanceApi,
  type SvProfit,
  type SvReprintReport,
} from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  inr,
  reasonOf,
} from '@/components/sub-vendor/SvShared';

/**
 * Reports — port of sub_vendor_console.html SV_screenReports.
 *
 * There is NO single vendor report endpoint: this screen COMPOSES the three real
 * reads the backend does expose for a vendor:
 *   GET /vendor/overview  → clients / students / projects / open orders
 *   GET /reprint/report   → C38 reprint liability split
 *   GET /finance/profit   → revenue / costs / commission / net profit
 * The prototype's export button is permission-controlled by design → a named
 * blocked capability, never a dead button. Collection / completeness / SLA
 * reports have no vendor-scoped source and are named as unavailable.
 */

function FinStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sv-fin-stat">
      <div className="v num">{value}</div>
      <div className="l">{label}</div>
    </div>
  );
}

interface Overview {
  clients: number;
  students: number;
  projects: number;
  open_orders: number;
  awaiting_confirm: number;
  in_production: number;
}

export default function SVReportsPage() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [overviewErr, setOverviewErr] = useState<{ status?: number; message: string } | null>(null);
  const [reprint, setReprint] = useState<SvReprintReport | null>(null);
  const [profit, setProfit] = useState<SvProfit | null>(null);
  const [otherErr, setOtherErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setOtherErr('Not signed in.');
      setLoading(false);
      return;
    }
    subVendorApi
      .overview(token)
      .then((r) => setOverview(r.data ?? null))
      .catch((e) => setOverviewErr(reasonOf(e)));
    Promise.all([svFinanceApi.reprintReport(token), svFinanceApi.profit(token)])
      .then(([rep, p]) => {
        setReprint(rep.data ?? null);
        setProfit(p.data ?? null);
      })
      .catch((e) => setOtherErr(reasonOf(e).message))
      .finally(() => setLoading(false));
  }, []);

  const overviewMissing = overviewErr?.status === 404;

  return (
    <div>
      <SvPageHead
        title="Reports"
        sub="Reports are always within my own assigned scope (BR-004) · export is permission-controlled (locked)."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        {overviewErr && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>
                {overviewMissing
                  ? 'GET /vendor/overview is not deployed to the live backend yet (404)'
                  : 'GET /vendor/overview failed'}
              </strong>
              <div className="cell-sub">
                {overviewErr.message}
                {overviewMissing
                  ? ' — the route exists in the working tree and answers 200 on the local backend (127.0.0.1:3010); the counts below stay “—” until it is deployed.'
                  : ''}
              </div>
            </div>
          </div>
        )}
        {otherErr && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Report read failed</strong>
              <div className="cell-sub">{otherErr}</div>
            </div>
          </div>
        )}

        <div className="grid-12">
          <div className="span-4" style={{ padding: 8 }}>
            <div className="card">
              <div className="card-head">
                <div className="card-title">
                  <Icon name="printer" size={16} /> Orders report
                </div>
                <span className="card-action chip primary">Own scope</span>
              </div>
              <div className="cell-sub">Print orders by status within my scope (GET /vendor/overview).</div>
              <dl className="kv" style={{ marginTop: 12 }}>
                <dt>Open orders</dt>
                <dd className="num">{loading ? '…' : overview ? overview.open_orders : '—'}</dd>
                <dt>Awaiting confirm</dt>
                <dd className="num">{overview ? overview.awaiting_confirm : '—'}</dd>
                <dt>In production</dt>
                <dd className="num">{overview ? overview.in_production : '—'}</dd>
                <dt>Projects</dt>
                <dd className="num">{overview ? overview.projects : '—'}</dd>
              </dl>
              <Link className="btn btn-sm btn-tonal" style={{ marginTop: 12 }} href="/sub-vendor/orders">
                <Icon name="eye" size={14} /> View orders
              </Link>
            </div>
          </div>

          <div className="span-4" style={{ padding: 8 }}>
            <div className="card">
              <div className="card-head">
                <div className="card-title">
                  <Icon name="database" size={16} /> Collection report
                </div>
                <span className="card-action chip warn">No vendor source</span>
              </div>
              <div className="cell-sub">
                Photos captured vs target is school-side data; no vendor-scoped collection read exists.
              </div>
              <dl className="kv" style={{ marginTop: 12 }}>
                <dt>Schools in scope</dt>
                <dd className="num">{overview ? overview.clients : '—'}</dd>
                <dt>Students tracked</dt>
                <dd className="num">{overview ? overview.students : '—'}</dd>
                <dt>Captured / target</dt>
                <dd>—</dd>
              </dl>
              <div className="hint" style={{ marginTop: 10 }}>
                GET /vendor/overview gives a student COUNT only — not captured vs target, so no progress bar is shown.
              </div>
            </div>
          </div>

          <div className="span-4" style={{ padding: 8 }}>
            <div className="card">
              <div className="card-head">
                <div className="card-title">
                  <Icon name="checkCircle" size={16} /> Data completeness
                </div>
                <span className="card-action chip warn">No vendor source</span>
              </div>
              <div className="cell-sub">
                Matched / unmatched / duplicate percentages are served school-side
                (GET /clients/:id/imports), per client — no vendor aggregate exists.
              </div>
              <Link className="btn btn-sm btn-tonal" style={{ marginTop: 12 }} href="/sub-vendor/data">
                <Icon name="eye" size={14} /> Per-client import history
              </Link>
            </div>
          </div>
        </div>

        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Reprint liability · GET /reprint/report</div>
              <SvChip tone="primary">{reprint?.scope ?? 'vendor'}</SvChip>
            </div>
            <div className="sv-fin-summary" style={{ marginTop: 4 }}>
              <FinStat label="Reprints" value={loading ? '…' : String(reprint?.totals.reprints ?? '—')} />
              <FinStat label="Quantity" value={loading ? '…' : String(reprint?.totals.quantity ?? '—')} />
              <FinStat
                label="Billable to customer"
                value={loading ? '…' : inr(reprint?.customer_billing.total)}
              />
              <FinStat
                label="Internal cost liability"
                value={loading ? '…' : inr(reprint?.internal_cost_liability.total)}
              />
              <FinStat label="Free replacements" value={loading ? '…' : String(reprint?.free_replacements.count ?? '—')} />
              <FinStat label="Held" value={loading ? '…' : String(reprint?.held.count ?? '—')} />
            </div>
            <div className="hint">
              All zeros mean no reprint has been recorded for my scope yet (C38) — the endpoint answered 200.
            </div>
          </div>

          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Profit · GET /finance/profit</div>
              <SvChip tone="primary">{profit?.scope ?? 'vendor'}</SvChip>
            </div>
            <div className="sv-fin-summary" style={{ marginTop: 4 }}>
              <FinStat label="Revenue (excl. GST)" value={loading ? '…' : inr(profit?.revenue)} />
              <FinStat label="Direct costs" value={loading ? '…' : inr(profit?.direct_costs)} />
              <FinStat label="Operating expenses" value={loading ? '…' : inr(profit?.operating_expenses)} />
              <FinStat label="Commissions" value={loading ? '…' : inr(profit?.commissions)} />
              <FinStat label="Net profit" value={loading ? '…' : inr(profit?.net_profit)} />
            </div>
            <Link className="btn btn-sm btn-tonal" href="/sub-vendor/expenses">
              <Icon name="receipt" size={14} /> Open expenses & profit
            </Link>
          </div>
        </div>

        <SvTableHead title="Composed summary · own scope" chip="3 real reads" />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Source</th>
                <th>Endpoint</th>
                <th>Value</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="cell-main">Clients in scope</td>
                <td className="cell-sub num">GET /vendor/overview</td>
                <td className="num">{overview ? overview.clients : '—'}</td>
                <td>
                  <SvChip tone={overview ? 'success' : 'warn'}>{overview ? '200' : overviewMissing ? '404' : '—'}</SvChip>
                </td>
              </tr>
              <tr>
                <td className="cell-main">Students tracked</td>
                <td className="cell-sub num">GET /vendor/overview</td>
                <td className="num">{overview ? overview.students : '—'}</td>
                <td>
                  <SvChip tone={overview ? 'success' : 'warn'}>{overview ? '200' : overviewMissing ? '404' : '—'}</SvChip>
                </td>
              </tr>
              <tr>
                <td className="cell-main">Reprint total (billable)</td>
                <td className="cell-sub num">GET /reprint/report</td>
                <td className="num">{reprint ? inr(reprint.customer_billing.total) : '—'}</td>
                <td>
                  <SvChip tone={reprint ? 'success' : 'warn'}>{reprint ? '200' : '—'}</SvChip>
                </td>
              </tr>
              <tr>
                <td className="cell-main">Net profit</td>
                <td className="cell-sub num">GET /finance/profit</td>
                <td className="num">{profit ? inr(profit.net_profit) : '—'}</td>
                <td>
                  <SvChip tone={profit ? 'success' : 'warn'}>{profit ? '200' : '—'}</SvChip>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <SvLocked
          title="Export a report"
          reason="Permission-controlled — my parent Main Vendor or Super Admin grants export; I cannot self-grant (the prototype locks this button by design)."
          who="Not granted"
        />

        <SvBanner
          tone="info"
          title="SLA report is not vendor-scoped"
          body="Confirm / proof / dispatch SLA is computed school-side (GET /ops/sla/report needs production_manager; complaints are client-scope). No vendor SLA read exists, so no SLA figure is shown."
        />
      </div>
    </div>
  );
}
