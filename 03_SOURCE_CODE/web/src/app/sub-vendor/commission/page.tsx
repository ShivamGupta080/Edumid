'use client';

import { useEffect, useState } from 'react';
import {
  svFinanceApi,
  type SvCommissionReport,
  type SvCommissionRule,
  type SvSalesPerson,
} from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  SvTabs,
  inr,
  reasonOf,
} from '@/components/sub-vendor/SvShared';

/**
 * Commission records — port of sub_vendor_console.html SV_screenCommission,
 * wired to the REAL GET /commission/rules + GET /commission/report +
 * GET /commission/sales-persons (C71/C72).
 *
 * HONEST GAP: the prototype's per-order table (SV_COMMISSION: order, base,
 * rate, commission, attribution, reassign) has no vendor-scoped read — the
 * backend exposes an AGGREGATE report only (per sales person, per vendor).
 * The per-order table is therefore not fabricated: the aggregates are shown and
 * the missing per-order list is named.
 */

type Tab = 'records' | 'report';

function FinStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sv-fin-stat">
      <div className="v num">{value}</div>
      <div className="l">{label}</div>
    </div>
  );
}

export default function SVCommissionPage() {
  const [tab, setTab] = useState<Tab>('records');
  const [rules, setRules] = useState<SvCommissionRule[]>([]);
  const [report, setReport] = useState<SvCommissionReport | null>(null);
  const [persons, setPersons] = useState<SvSalesPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    Promise.all([
      svFinanceApi.commissionRules(token),
      svFinanceApi.commissionReport(token),
      svFinanceApi.salesPersons(token),
    ])
      .then(([r, rep, sp]) => {
        setRules(r.data ?? []);
        setReport(rep.data ?? null);
        setPersons(sp.data ?? []);
      })
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));
  }, []);

  const payable = report?.vendor_commissions.reduce((a, v) => a + (Number(v.payable) || 0), 0) ?? null;
  const settled = report?.vendor_commissions.reduce((a, v) => a + (Number(v.settled) || 0), 0) ?? null;
  const attributed =
    report?.vendor_commissions.reduce((a, v) => a + (Number(v.attributed_amount_excl_gst) || 0), 0) ?? null;
  const pendingPayout = report?.pending_payouts.reduce((a, v) => a + (Number(v.pending_payout) || 0), 0) ?? null;
  const completed =
    report?.completed_settlements.reduce((a, v) => a + (Number(v.completed_settlement) || 0), 0) ?? null;

  return (
    <div>
      <SvPageHead
        title="Commission records"
        sub="Sales-person commissions (C72) · this Sub Vendor follows its Main Vendor’s commission terms (C71)."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="This Sub Vendor follows its Main Vendor’s terms"
          body="Commission terms are configured by my Main Vendor within Super Admin limits (C71). Commission excludes GST, cancelled items and refunded amounts, and becomes payable after delivery and verified customer payment (C71)."
        />
        <SvBanner
          tone="warn"
          title="Attribution rule (C72)"
          body="A sales person earns commission only on orders attributed to them; attribution is recorded at order creation or assignment. Unattributed orders earn none."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Commission read failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        <SvTabs
          tabs={[
            { id: 'records', label: 'Commission records' },
            { id: 'report', label: 'Commission report' },
          ]}
          current={tab}
          onChange={(id) => setTab(id as Tab)}
        />

        {tab === 'records' ? (
          <>
            <SvTableHead title="Commission rules in force" chip={`${rules.length} rules`} />
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Rule</th>
                    <th>Scope</th>
                    <th>Type</th>
                    <th>Rate</th>
                    <th>Cap</th>
                    <th>Active</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="cell-sub">
                        Loading…
                      </td>
                    </tr>
                  ) : rules.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="cell-sub">
                        No commission rule in force for my scope — GET /commission/rules returned 0 rows (platform +
                        my vendor). No rate is shown rather than an invented one.
                      </td>
                    </tr>
                  ) : (
                    rules.map((r) => (
                      <tr key={r.id}>
                        <td className="cell-sub num">{r.id.slice(0, 8)}</td>
                        <td>{r.scope === 'platform' ? 'Platform' : 'My Main Vendor'}</td>
                        <td className="cell-sub">{r.type}</td>
                        <td className="num">{Number(r.rate)}%</td>
                        <td className="num">{r.max_rate === null ? '—' : `${Number(r.max_rate)}%`}</td>
                        <td>
                          <SvChip tone={r.active ? 'success' : ''}>{r.active ? 'Active' : 'Inactive'}</SvChip>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <SvTableHead title="Sales persons" chip={`${persons.length} people`} />
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Sales person</th>
                    <th>Vendor</th>
                    <th>Attributed (excl. GST)</th>
                    <th>Payable</th>
                    <th>Paid</th>
                    <th>Pending orders</th>
                  </tr>
                </thead>
                <tbody>
                  {persons.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="cell-sub">
                        No sales person registered under my vendor — GET /commission/sales-persons returned 0 rows.
                      </td>
                    </tr>
                  ) : (
                    persons.map((p) => {
                      const earn = report?.sales_person_earnings.find((e) => e.sales_person_id === p.id);
                      return (
                        <tr key={p.id}>
                          <td>
                            <div className="cell-main">{p.name}</div>
                            <div className="cell-sub num">{p.id.slice(0, 8)}</div>
                          </td>
                          <td className="cell-sub num">{p.vendor_id?.slice(0, 8) ?? '—'}</td>
                          <td className="num">{earn ? inr(earn.attributed_amount_excl_gst) : '—'}</td>
                          <td className="num">{earn ? inr(earn.payable_earnings) : '—'}</td>
                          <td className="num">{earn ? inr(earn.paid_earnings) : '—'}</td>
                          <td className="num">{earn ? earn.pending_orders : '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="card">
              <div className="empty">
                <Icon name="receipt" size={40} />
                <div className="empty-title">Per-order commission rows are not exposed</div>
                <div>
                  The prototype’s per-order table (order · base · rate · commission · attribution · reassign) has no
                  vendor-scoped read: GET /commission/report returns aggregates per sales person / per vendor only.
                  Nothing is fabricated here — the aggregates are on the “Commission report” tab.
                </div>
              </div>
            </div>

            <SvLocked
              title="Reassign an order’s attribution"
              reason="POST /commission/orders/:orderId/attribution exists, but a vendor needs an order id from a per-order commission read, which does not exist; and an authorised change must be approved by the Main Vendor with a reason + audit history (C72)."
              who="Main Vendor approval"
            />
          </>
        ) : (
          <div className="grid-12">
            <div className="card span-6">
              <div className="card-head">
                <div className="card-title">Commission report</div>
                <SvChip tone="primary">GET /commission/report</SvChip>
              </div>
              <div className="sv-fin-summary" style={{ marginTop: 4 }}>
                <FinStat label="Attributed (excl. GST)" value={loading ? '…' : inr(attributed)} />
                <FinStat label="Payable to sales persons" value={loading ? '…' : inr(payable)} />
                <FinStat label="Pending payouts" value={loading ? '…' : inr(pendingPayout)} />
                <FinStat label="Completed settlements" value={loading ? '…' : inr(completed)} />
                <FinStat label="Paid (settled)" value={loading ? '…' : inr(settled)} />
              </div>
              <SvBanner
                tone="info"
                title="Aggregates only"
                body="These figures come straight from GET /commission/report (sales_person_earnings, vendor_commissions, pending_payouts, completed_settlements). A dash means the array is empty for my vendor."
              />
            </div>
            <div className="card span-6">
              <div className="card-head">
                <div className="card-title">Earnings by sales person</div>
              </div>
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Sales person</th>
                      <th>Attributed</th>
                      <th>Payable</th>
                      <th>Paid</th>
                      <th>Pending orders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(report?.sales_person_earnings.length ?? 0) === 0 ? (
                      <tr>
                        <td colSpan={5} className="cell-sub">
                          No commission earning yet — sales_person_earnings is empty for my vendor.
                        </td>
                      </tr>
                    ) : (
                      report!.sales_person_earnings.map((e) => (
                        <tr key={e.sales_person_id}>
                          <td>
                            <div className="cell-main">{e.sales_person_name}</div>
                            <div className="cell-sub num">{e.sales_person_id.slice(0, 8)}</div>
                          </td>
                          <td className="num">{inr(e.attributed_amount_excl_gst)}</td>
                          <td className="num sv-fin-amt">{inr(e.payable_earnings)}</td>
                          <td className="num">{inr(e.paid_earnings)}</td>
                          <td className="num">{e.pending_orders}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="span-12">
              <SvLocked
                title="Approve a payout"
                reason="Payout approval is Super Admin at platform level; a Sub Vendor only requests through its Main Vendor (C71, C77)."
                who="Super Admin only"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
