'use client';

/**
 * Vendor — Finance (models Vendor-Finance).
 *
 * Wired to the REAL finance module (backend/src/modules/finance):
 *   GET  /clients/:clientId/invoices            → listInvoices
 *        rows: { id, invoice_no, kind, status, amount, gst_amount, currency, issued_at }
 *   POST /clients/:clientId/invoices            → issueInvoice  (IssueInvoiceDto)
 *        IssueInvoiceDto = { project_id?, kind?, amount?, gst_amount? }  (amount > 0 required)
 *   POST /invoices/:invoiceId/initiate-payment  → initiateInvoicePayment
 *        Records a 'pending' payment INTENT only — never 'successful' (C87/BR-090).
 *        If the response carries a paymentUrl it is shown/linked; otherwise the real
 *        status is surfaced. No currency or amounts are invented here.
 */

import { useCallback, useEffect, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/** Row mirrors finance.service.list() SELECT. */
interface InvoiceRow {
  id: string;
  invoice_no: string | null;
  kind: string | null;
  status: string | null;
  amount: number | string | null;
  gst_amount: number | string | null;
  currency: string | null;
  issued_at: string | null;
}

const STATUS_CHIP: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700',
  issued: 'bg-blue-50 text-blue-700',
  partially_paid: 'bg-amber-50 text-amber-700',
  paid: 'bg-green-50 text-green-700',
  cancelled: 'bg-red-50 text-red-700',
};

function fmtMoney(v: number | string | null, currency: string | null) {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : Number(v);
  if (Number.isNaN(n)) return String(v);
  const cur = currency || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(n);
  } catch {
    return `${cur} ${n.toFixed(2)}`;
  }
}

export default function VendorFinancePage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);

  // Issue-invoice form (IssueInvoiceDto). Amounts start empty — never prefilled.
  const [projectId, setProjectId] = useState('');
  const [kind, setKind] = useState('final');
  const [amount, setAmount] = useState('');
  const [gstAmount, setGstAmount] = useState('');
  const [issuing, setIssuing] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingClients(false);
      return;
    }
    vendorApi
      .listClients(token)
      .then((res) => setClients(res.data ?? []))
      .catch((e) => setError(e.message || 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, []);

  const loadInvoices = useCallback((id: string) => {
    const token = getToken();
    if (!token || !id) return;
    setLoadingInvoices(true);
    setError(null);
    vendorApi
      .listInvoices(token, id)
      .then((res) => setInvoices(((res.data ?? []) as InvoiceRow[]) ?? []))
      .catch((e) => setError(e.message || 'Could not load invoices'))
      .finally(() => setLoadingInvoices(false));
  }, []);

  useEffect(() => {
    if (clientId) loadInvoices(clientId);
    else setInvoices([]);
  }, [clientId, loadInvoices]);

  async function issueInvoice(e: React.FormEvent) {
    e.preventDefault();
    const token = getToken();
    if (!token || !clientId) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) {
      setError('Amount must be greater than 0.');
      return;
    }
    setIssuing(true);
    setError(null);
    setNotice(null);
    try {
      const body: Record<string, unknown> = { amount: amt, kind };
      if (projectId.trim()) body.project_id = projectId.trim();
      if (gstAmount.trim() !== '') body.gst_amount = Number(gstAmount);
      const res = await vendorApi.issueInvoice(token, clientId, body);
      setNotice(`Invoice issued${res.id ? ` (${res.id})` : ''}${res.status ? ` — ${res.status}` : ''}.`);
      setAmount('');
      setGstAmount('');
      setProjectId('');
      loadInvoices(clientId);
    } catch (e: any) {
      setError(e.message || 'Could not issue invoice');
    } finally {
      setIssuing(false);
    }
  }

  /**
   * Initiate a payment INTENT for one invoice. vendorApi.initiateInvoicePayment
   * takes no body, so we surface whatever the backend returns (status / paymentUrl).
   * The gateway webhook remains the only path to 'successful'.
   */
  async function initiatePayment(invoice: InvoiceRow) {
    const token = getToken();
    if (!token) return;
    setBusyId(invoice.id);
    setError(null);
    setNotice(null);
    setPaymentUrl(null);
    try {
      const res = await vendorApi.initiateInvoicePayment(token, invoice.id);
      if (res.paymentUrl) {
        setPaymentUrl(res.paymentUrl);
        setNotice(`Payment intent created for ${invoice.invoice_no ?? invoice.id} — open the payment link.`);
      } else {
        setNotice(
          `Payment intent recorded for ${invoice.invoice_no ?? invoice.id}${
            res.status ? ` — ${res.status}` : ''
          }.`,
        );
      }
      loadInvoices(clientId);
    } catch (e: any) {
      setError(e.message || 'Could not initiate payment');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl">
      <h1 className="text-2xl font-semibold">Finance</h1>
      <p className="mt-1 text-sm text-slate-600">Issue invoices and record payment intents for a school.</p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">{notice}</p>
      )}
      {paymentUrl && (
        <p className="mt-4 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
          Payment link:{' '}
          <a href={paymentUrl} target="_blank" rel="noreferrer" className="font-medium underline">
            {paymentUrl}
          </a>
        </p>
      )}

      {/* Client selector */}
      <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
        <label htmlFor="client" className="block text-sm font-medium text-slate-700">
          School / Client
        </label>
        {loadingClients ? (
          <p className="mt-2 text-sm text-slate-500">Loading clients…</p>
        ) : clients.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No clients are assigned to your vendor account.</p>
        ) : (
          <select
            id="client"
            value={clientId}
            onChange={(e) => {
              setPaymentUrl(null);
              setClientId(e.target.value);
            }}
            className="mt-2 block w-full max-w-md rounded border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">Select a client…</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.school_code})
              </option>
            ))}
          </select>
        )}
      </div>

      {clientId && (
        <>
          {/* Issue invoice */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Issue invoice</h2>
            <p className="mt-1 text-sm text-slate-600">
              Creates an <span className="font-mono">issued</span> invoice (immutable once issued).
            </p>
            <form onSubmit={issueInvoice} className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-medium text-slate-600">Project ID (optional)</label>
                <input
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Kind</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="mt-1 block w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-sm"
                >
                  <option value="final">final</option>
                  <option value="advance">advance</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Amount *</label>
                <input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">GST amount</label>
                <input
                  value={gstAmount}
                  onChange={(e) => setGstAmount(e.target.value)}
                  type="number"
                  min="0"
                  step="0.01"
                  className="mt-1 block w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={issuing}
                  className="w-full rounded bg-[var(--primary)] px-3 py-2 text-sm text-[var(--on-primary)] disabled:opacity-50"
                >
                  {issuing ? 'Issuing…' : 'Issue invoice'}
                </button>
              </div>
            </form>
          </div>

          {/* Invoice table */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-lg font-semibold">Invoices</h2>
            {loadingInvoices ? (
              <p className="mt-3 text-sm text-slate-500">Loading invoices…</p>
            ) : invoices.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">No invoices for this client yet.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="py-2 pr-3">Invoice</th>
                      <th className="py-2 pr-3">Kind</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">GST</th>
                      <th className="py-2 pr-3">Issued</th>
                      <th className="py-2">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2 pr-3">
                          <span className="font-medium text-slate-800">{inv.invoice_no ?? inv.id}</span>
                        </td>
                        <td className="py-2 pr-3 text-xs text-slate-600">{inv.kind ?? '—'}</td>
                        <td className="py-2 pr-3">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              STATUS_CHIP[inv.status || ''] ?? 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {(inv.status || 'unknown').replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2 pr-3">
                          {fmtMoney(inv.amount, inv.currency)}
                        </td>
                        <td className="py-2 pr-3">
                          {fmtMoney(inv.gst_amount, inv.currency)}
                        </td>
                        <td className="py-2 pr-3 text-xs text-slate-600">
                          {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : '—'}
                        </td>
                        <td className="py-2">
                          <button
                            onClick={() => initiatePayment(inv)}
                            disabled={busyId === inv.id || inv.status === 'paid'}
                            className="rounded border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:border-[var(--primary)] hover:text-[var(--primary)] disabled:opacity-40"
                          >
                            {busyId === inv.id ? 'Recording…' : 'Initiate payment'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-3 text-xs text-slate-500">
              Payment intents stay <span className="font-mono">pending</span>; only the verified gateway
              webhook marks a payment successful.
            </p>
          </div>
        </>
      )}
    </main>
  );
}
