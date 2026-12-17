'use client';

import { useEffect, useState } from 'react';
import { svFinanceApi, type SvSettlementLedger, type SvWithdrawal } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  SvKv,
  inr,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Settlement & withdrawal — port of sub_vendor_console.html SV_screenSettlement,
 * wired to the REAL GET /finance/settlement/ledger + GET /finance/settlement/withdrawals
 * (settlement.controller.ts → SettlementService, C77).
 *
 * The prototype's mock SV_SETTLE / SV_WITHDRAWALS arrays are gone: every figure
 * here is a row from the caller's own ledger (scope=vendor). The prototype's
 * four deduction columns are not returned — the backend gives one
 * `deductions` total, so that is what is shown (labelled).
 *
 * "Request withdrawal" is a real write: POST /finance/settlement/withdrawal
 * (period + amount). It stays `pending` — a Sub Vendor never self-approves (C77).
 */

const TONE: Record<string, string> = {
  paid: 'success',
  approved: 'success',
  pending: 'warn',
  open: 'warn',
  held: 'danger',
  rejected: 'danger',
};

const LABEL: Record<string, string> = {
  open: 'Open',
  pending: 'Pending',
  approved: 'Approved',
  paid: 'Paid',
  held: 'Held',
  rejected: 'Rejected',
};

export default function SVSettlementPage() {
  const [ledgers, setLedgers] = useState<SvSettlementLedger[]>([]);
  const [requests, setRequests] = useState<SvWithdrawal[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [formMsg, setFormMsg] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);

  async function load(token: string) {
    const [l, w] = await Promise.all([
      svFinanceApi.settlementLedger(token),
      svFinanceApi.settlementWithdrawals(token),
    ]);
    setLedgers(l.data?.ledgers ?? []);
    setRequests(w.data?.requests ?? []);
  }

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    load(token)
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));
  }, []);

  const cur = ledgers[0] ?? null;
  const net = cur ? Number(cur.net_payable) || 0 : 0;
  const threshold = requests[0]?.min_payout_threshold ?? null;
  const eligible = net > 0;

  async function submitWithdrawal() {
    const token = getToken();
    if (!token || !cur) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setFormMsg({ tone: 'warn', text: 'Enter a withdrawal amount greater than 0.' });
      return;
    }
    setBusy(true);
    setFormMsg(null);
    try {
      const r = await svFinanceApi.requestWithdrawal(token, { period: cur.period, amount: amt });
      const id = (r as { data?: { id?: string } }).data?.id;
      setFormMsg({
        tone: 'success',
        text: `Server accepted the request for ${cur.period} · ${inr(amt)}${id ? ` · id ${id}` : ''}. Status stays pending until Super Admin decides (C77).`,
      });
      setAmount('');
      setFormOpen(false);
      await load(token);
    } catch (e) {
      const r = reasonOf(e);
      setFormMsg({
        tone: 'warn',
        text: `${r.status ? `HTTP ${r.status} · ` : ''}${r.code ? `${r.code} · ` : ''}${r.message}`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <SvPageHead
        title="Settlement & withdrawal"
        sub="My settlement ledger (C77) · platform fees, commissions, refunds and adjustments deducted before settlement; only verified, eligible funds are payable."
        action={
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setFormOpen((v) => !v);
              setFormMsg(null);
            }}
            disabled={!cur || loading}
            title={!cur ? 'No settlement period on record yet' : 'Request a withdrawal through my Main Vendor (C77)'}
          >
            <Icon name="creditCard" size={16} /> Request withdrawal
          </button>
        }
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="Requested through my Main Vendor — decided by Super Admin"
          body="I do not self-approve payouts. A withdrawal request is raised by POST /finance/settlement/withdrawal and stays pending until a Super Admin decides (C77). The minimum payout threshold comes from the platform settings key finance.settlement.min_payout_threshold."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Settlement read failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        {formMsg && (
          <div className={`banner ${formMsg.tone}`}>
            <Icon name={formMsg.tone === 'success' ? 'checkCircle' : 'alert'} size={18} />
            <div className="grow">
              <strong>{formMsg.tone === 'success' ? 'Withdrawal request created' : 'Withdrawal request rejected'}</strong>
              <div className="cell-sub">{formMsg.text}</div>
            </div>
          </div>
        )}

        {formOpen && cur && (
          <div className="card">
            <div className="card-head">
              <div className="card-title">Request a withdrawal · {cur.period}</div>
              <span className="card-action chip primary">POST /finance/settlement/withdrawal</span>
            </div>
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              <dl className="kv">
                <dt>Period</dt>
                <dd className="num">{cur.period}</dd>
                <dt>Net payable (verified eligible)</dt>
                <dd className="num">{inr(cur.net_payable)}</dd>
                <dt>Minimum payout threshold</dt>
                <dd className="num">{inr(threshold)}</dd>
              </dl>
              <div className="field">
                <label htmlFor="svWdAmt">Amount (INR)</label>
                <input
                  id="svWdAmt"
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={net > 0 ? `Up to ${inr(net)}` : 'No eligible funds in this period'}
                />
              </div>
              <div className="row-actions">
                <button type="button" className="btn btn-primary" onClick={submitWithdrawal} disabled={busy}>
                  {busy ? 'Submitting…' : 'Submit request'}
                </button>
                <button type="button" className="btn btn-text" onClick={() => setFormOpen(false)} disabled={busy}>
                  Cancel
                </button>
              </div>
              <div className="hint">
                The server validates the threshold and the eligible funds; any rejection is shown verbatim above — no
                client-side fake success.
              </div>
            </div>
          </div>
        )}

        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Current period · {cur?.period ?? '—'}</div>
              {cur && <SvChip tone={TONE[cur.status]}>{LABEL[cur.status] ?? cur.status}</SvChip>}
            </div>
            <div className="kpi" style={{ boxShadow: 'none', border: 0, padding: 0 }}>
              <div className="kpi-value num">{loading ? '…' : inr(cur?.gross_collections)}</div>
              <div className="kpi-label">Gross collections</div>
            </div>
            <div className="stat-row" style={{ marginTop: 12 }}>
              <span className="stat-label">Deductions (fees + commission + refunds + adjustments)</span>
              <span className="stat-val num">{inr(cur?.deductions)}</span>
            </div>
            <div className="stat-row">
              <span className="stat-label">Disputed amount</span>
              <span className="stat-val num">{inr(cur?.disputed_amount)}</span>
            </div>
            <div
              className="stat-row"
              style={{ borderTop: '1px solid var(--outline-variant)', paddingTop: 8, marginTop: 8 }}
            >
              <span className="stat-label">Net payable (verified eligible)</span>
              <span className="stat-val num cell-main">{inr(cur?.net_payable)}</span>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              GET /finance/settlement/ledger returns one `deductions` total (fees, commission, refunds and adjustments
              are not itemised per period), so the itemised prototype rows are not reproduced.
            </div>
          </div>

          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Eligibility (C77)</div>
            </div>
            <SvKv
              rows={[
                ['Minimum payout threshold', <span className="num" key="t">{inr(threshold)}</span>],
                ['Verified eligible funds', <span className="num" key="n">{inr(cur?.net_payable)}</span>],
                ['Above threshold', eligible ? 'Yes' : 'No'],
                ['Period status', <span key="s">{cur ? (LABEL[cur.status] ?? cur.status) : '—'}</span>],
                ['Scope', <span key="sc">vendor · {ledgers.length} period(s) on record</span>],
              ]}
            />
            <div style={{ marginTop: 14 }}>
              {eligible ? (
                <SvBanner
                  tone="success"
                  title="Eligible to request"
                  body="A withdrawal request must be at least the platform threshold and no more than the net payable (C77)."
                />
              ) : (
                <SvBanner
                  tone="warn"
                  title="No eligible funds"
                  body="No verified eligible funds are payable for this period (C77) — the request form stays disabled."
                />
              )}
            </div>
          </div>
        </div>

        <SvTableHead
          title="Withdrawal requests · via Main Vendor"
          chip={`${requests.length} requests`}
        />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Request</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Requested</th>
                <th>Decided</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {requests.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    No withdrawal request on record — GET /finance/settlement/withdrawals returned 0 rows for my vendor.
                  </td>
                </tr>
              ) : (
                requests.map((w) => (
                  <tr key={w.id}>
                    <td>
                      <div className="cell-main num">{w.id.slice(0, 8)}</div>
                      <div className="cell-sub num">threshold {inr(w.min_payout_threshold)}</div>
                    </td>
                    <td className="num">{inr(w.amount)}</td>
                    <td>
                      <SvChip tone={TONE[w.status]}>{LABEL[w.status] ?? w.status}</SvChip>
                    </td>
                    <td className="cell-sub num">{svDate(w.created_at)}</td>
                    <td className="cell-sub num">{svDate(w.decided_at)}</td>
                    <td className="cell-sub">
                      {w.rejected_reason ??
                        (w.disputed_amount ? `held ${inr(w.disputed_amount)}` : '—')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <SvTableHead title="Settlement ledger · history" chip={`${ledgers.length} periods`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Period</th>
                <th>Gross</th>
                <th>Deductions</th>
                <th>Net payable</th>
                <th>Status</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : ledgers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="cell-sub">
                    {err
                      ? 'GET /finance/settlement/ledger failed — see the banner above.'
                      : 'No settlement period yet — GET /finance/settlement/ledger returned ledgers: [] for my vendor.'}
                  </td>
                </tr>
              ) : (
                ledgers.map((l) => (
                  <tr key={l.id}>
                    <td className="num cell-main">{l.period}</td>
                    <td className="num">{inr(l.gross_collections)}</td>
                    <td className="num">{inr(l.deductions)}</td>
                    <td className="num">{inr(l.net_payable)}</td>
                    <td>
                      <SvChip tone={TONE[l.status]}>{LABEL[l.status] ?? l.status}</SvChip>
                    </td>
                    <td className="cell-sub num">{svDate(l.updated_at)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <SvLocked
          title="Approve a payout"
          reason="Payout approval is Super Admin at platform level · a Sub Vendor only requests through its Main Vendor (C77). POST /finance/settlement/:id/decide is not available to this role."
          who="Super Admin only"
        />
      </div>
    </div>
  );
}
