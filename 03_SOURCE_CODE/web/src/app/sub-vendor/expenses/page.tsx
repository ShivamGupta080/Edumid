'use client';

import { useEffect, useMemo, useState } from 'react';
import { svFinanceApi, type SvExpense, type SvProfit } from '@/lib/api';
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
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Expenses & profit — port of sub_vendor_console.html SV_screenExpenses, wired
 * to the REAL GET /finance/expenses + GET /finance/profit (C83).
 *
 * Category split mirrors the backend exactly (settlement.service.ts):
 *   DIRECT_COST_CATEGORIES      = material, machinery, courier, packaging
 *   OPERATING_EXPENSE_CATEGORIES = labour, electricity, other
 * so the summary tiles add up to the same numbers GET /finance/profit returns.
 *
 * "Record expense" is a real write: POST /finance/expenses (audited, never
 * auto-changes invoices/commissions/settlements).
 */

const CATS: { id: string; label: string }[] = [
  { id: 'material', label: 'Material' },
  { id: 'labour', label: 'Labour' },
  { id: 'electricity', label: 'Electricity' },
  { id: 'machinery', label: 'Machinery maintenance' },
  { id: 'courier', label: 'Courier' },
  { id: 'packaging', label: 'Packaging' },
  { id: 'other', label: 'Other' },
];

const DIRECT = new Set(['material', 'machinery', 'courier', 'packaging']);
const CAT_LABEL: Record<string, string> = Object.fromEntries(CATS.map((c) => [c.id, c.label]));

type Tab = 'entries' | 'profit';

function FinStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="sv-fin-stat">
      <div className="v num">{value}</div>
      <div className="l">{label}</div>
    </div>
  );
}

export default function SVExpensesPage() {
  const [tab, setTab] = useState<Tab>('entries');
  const [expenses, setExpenses] = useState<SvExpense[]>([]);
  const [profit, setProfit] = useState<SvProfit | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [cat, setCat] = useState('material');
  const [amt, setAmt] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [formMsg, setFormMsg] = useState<{ tone: 'success' | 'warn'; text: string } | null>(null);

  async function load(token: string) {
    const [e, p] = await Promise.all([svFinanceApi.expenses(token), svFinanceApi.profit(token)]);
    setExpenses(e.data?.expenses ?? []);
    setProfit(p.data ?? null);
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

  const totals = useMemo(() => {
    let total = 0;
    let direct = 0;
    let op = 0;
    let month = 0;
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    for (const e of expenses) {
      const v = Number(e.amount) || 0;
      total += v;
      if (DIRECT.has(e.category)) direct += v;
      else op += v;
      const d = e.exp_date ? new Date(e.exp_date) : null;
      if (d && !Number.isNaN(d.getTime()) && d.getFullYear() === y && d.getMonth() === m) month += v;
    }
    return { total, direct, op, month };
  }, [expenses]);

  async function submit() {
    const token = getToken();
    if (!token) return;
    const value = Number(amt);
    if (!value || value <= 0) {
      setFormMsg({ tone: 'warn', text: 'Enter an amount greater than 0.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setFormMsg({ tone: 'warn', text: 'Pick a valid date (YYYY-MM-DD).' });
      return;
    }
    setBusy(true);
    setFormMsg(null);
    try {
      await svFinanceApi.createExpense(token, {
        category: cat,
        amount: value,
        exp_date: date,
        ...(desc.trim() ? { description: desc.trim() } : {}),
      });
      setFormMsg({
        tone: 'success',
        text: `Server accepted the entry · ${CAT_LABEL[cat] ?? cat} · ${inr(value)} · ${date}. Expenses never auto-change invoices, commissions or settlements (C83).`,
      });
      setAmt('');
      setDesc('');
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
        title="Expenses & profit"
        sub="My own business expenses (C83) · visible only to me and authorised Super Admins — my Main Vendor can never see my internal expenses."
        action={
          <button type="button" className="btn btn-primary" onClick={() => { setFormOpen((v) => !v); setFormMsg(null); }}>
            <Icon name="plus" size={16} /> Record expense
          </button>
        }
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="Main Vendor cannot see my expenses"
          body="Expenses are visible only to this Sub Vendor and authorised Super Admins; a Main Vendor cannot see a Sub Vendor’s internal expenses (C83). Expenses do not automatically change invoices, commissions or settlements (C83)."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Finance read failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        {formMsg && (
          <div className={`banner ${formMsg.tone}`}>
            <Icon name={formMsg.tone === 'success' ? 'checkCircle' : 'alert'} size={18} />
            <div className="grow">
              <strong>{formMsg.tone === 'success' ? 'Expense recorded' : 'Expense rejected'}</strong>
              <div className="cell-sub">{formMsg.text}</div>
            </div>
          </div>
        )}

        {formOpen && (
          <div className="card">
            <div className="card-head">
              <div className="card-title">Record my own business expense</div>
              <span className="card-action chip primary">POST /finance/expenses</span>
            </div>
            <div className="sv-stack" style={{ gap: 12, padding: '0 16px 16px' }}>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="svExpCat">Category</label>
                  <select id="svExpCat" value={cat} onChange={(e) => setCat(e.target.value)}>
                    {CATS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                        {DIRECT.has(c.id) ? ' · direct cost' : ' · operating'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="svExpAmt">Amount (INR)</label>
                  <input
                    id="svExpAmt"
                    type="number"
                    min={1}
                    value={amt}
                    onChange={(e) => setAmt(e.target.value)}
                    placeholder="e.g. 12000"
                  />
                </div>
              </div>
              <div className="form-row">
                <div className="field">
                  <label htmlFor="svExpDate">Date</label>
                  <input id="svExpDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="svExpDesc">Description</label>
                  <input
                    id="svExpDesc"
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="What was this expense for?"
                  />
                </div>
              </div>
              <div className="row-actions">
                <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>
                  {busy ? 'Saving…' : 'Save expense'}
                </button>
                <button type="button" className="btn btn-text" onClick={() => setFormOpen(false)} disabled={busy}>
                  Cancel
                </button>
              </div>
              <div className="hint">
                The backend validates the category and amount; a rejection is shown verbatim above. A supporting
                document upload is not part of POST /finance/expenses in this console.
              </div>
            </div>
          </div>
        )}

        <SvTabs
          tabs={[
            { id: 'entries', label: 'Expense entries' },
            { id: 'profit', label: 'Profit report' },
          ]}
          current={tab}
          onChange={(id) => setTab(id as Tab)}
        />

        {tab === 'entries' ? (
          <>
            <SvTableHead
              title="Expense entries · audited"
              chip={`${expenses.length} entries · ${inr(totals.total)}`}
            />
            <div className="sv-fin-summary">
              <FinStat label="Total expenses" value={inr(totals.total)} />
              <FinStat label="Direct costs" value={inr(totals.direct)} />
              <FinStat label="Operating expenses" value={inr(totals.op)} />
              <FinStat label="This month" value={inr(totals.month)} />
            </div>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Date</th>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Document</th>
                    <th>Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="cell-sub">
                        Loading…
                      </td>
                    </tr>
                  ) : expenses.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="cell-sub">
                        {err
                          ? 'GET /finance/expenses failed — see the banner above.'
                          : 'No expense recorded yet — GET /finance/expenses returned expenses: [] for my vendor.'}
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => {
                      const direct = DIRECT.has(e.category);
                      return (
                        <tr key={e.id}>
                          <td className="cell-sub num">{e.id.slice(0, 8)}</td>
                          <td className="cell-sub num">{svDate(e.exp_date)}</td>
                          <td>
                            {CAT_LABEL[e.category] ?? e.category}{' '}
                            <span className="chip">{direct ? 'direct' : 'operating'}</span>
                          </td>
                          <td className="cell-main">{e.description ?? '—'}</td>
                          <td className="num sv-fin-amt">{inr(e.amount)}</td>
                          <td>
                            {e.document_url ? (
                              <a className="sv-doc" href={e.document_url} target="_blank" rel="noopener noreferrer">
                                document
                              </a>
                            ) : (
                              <span className="cell-sub">—</span>
                            )}
                          </td>
                          <td className="cell-sub num">{svDate(e.created_at)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <SvLocked
              title="Edit or delete an entry"
              reason="Corrections are adjustment entries, never silent edits or deletions — each records the original, reason, requester, approver and timestamp (C83, C85). There is no vendor-side edit/delete route."
              who="Adjust only"
            />
          </>
        ) : (
          <div className="grid-12">
            <div className="card span-6">
              <div className="card-head">
                <div className="card-title">Profit report</div>
                <SvChip tone="primary">Own scope</SvChip>
              </div>
              <div className="sv-fin-summary" style={{ marginTop: 4 }}>
                <FinStat label="Revenue (excl. GST)" value={loading ? '…' : inr(profit?.revenue)} />
                <FinStat label="Direct costs" value={loading ? '…' : inr(profit?.direct_costs)} />
                <FinStat label="Operating expenses" value={loading ? '…' : inr(profit?.operating_expenses)} />
                <FinStat label="Commissions" value={loading ? '…' : inr(profit?.commissions)} />
                <FinStat label="Net profit" value={loading ? '…' : inr(profit?.net_profit)} />
              </div>
              <SvBanner
                tone="info"
                title="GET /finance/profit · scope = vendor"
                body="Revenue less direct costs, operating expenses and commissions — each shown separately (C83). GST collected is kept distinct from revenue (C84). All-zero means this vendor has no billed revenue or expenses yet, not a missing call."
              />
            </div>
            <div className="card span-6">
              <div className="card-head">
                <div className="card-title">Breakdown</div>
              </div>
              <dl className="kv">
                <dt>Revenue (GST-exclusive)</dt>
                <dd className="num">{inr(profit?.revenue)}</dd>
                <dt>Direct costs (material, machinery, courier, packaging)</dt>
                <dd className="num">{inr(profit?.direct_costs)}</dd>
                <dt>Operating expenses (labour, electricity, other)</dt>
                <dd className="num">{inr(profit?.operating_expenses)}</dd>
                <dt>Commissions (C71)</dt>
                <dd className="num">{inr(profit?.commissions)}</dd>
                <dt>Net profit</dt>
                <dd className="num">{inr(profit?.net_profit)}</dd>
                <dt>Net margin</dt>
                <dd className="num">
                  {profit && Number(profit.revenue) > 0
                    ? `${Math.round((Number(profit.net_profit) / Number(profit.revenue)) * 100)}%`
                    : '—'}
                </dd>
              </dl>
              <div className="hint" style={{ marginTop: 12 }}>
                Net margin shows “—” when revenue is 0 (no division by zero, no invented %).
              </div>
            </div>
            <div className="span-12">
              <SvLocked
                title="Publish or share this profit report"
                reason="This is my own internal view. Exports and sharing are permission-controlled (C84) and it is never visible to my Main Vendor."
                who="Locked"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
