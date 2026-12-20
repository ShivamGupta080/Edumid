'use client';

/**
 * Staff Accountant — Invoice Register (port of staff_accountant_console.html).
 *
 * Wired to the REAL finance module (vendor-scoped, C70):
 *   GET  /clients/:clientId/invoices            → listInvoices
 *   POST /clients/:clientId/invoices            → issueInvoice  (IssueInvoiceDto)
 *   POST /invoices/:invoiceId/initiate-payment  → initiateInvoicePayment
 *        Records a 'pending' payment INTENT only — never 'successful' (C87).
 *
 * Honest-blocked (per prototype STF_lockBtn): "Delete invoice" and
 * "Verify payment" are NOT the Accountant's — they rest with Super Admin
 * (Ch30 / Ch30 #6). No fabricated success, no fake effects (AGENTS.md).
 */

import { useCallback, useEffect, useState } from 'react';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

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

export default function AccountantInvoicesPage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState('');
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loadingClients, setLoadingClients] = useState(true);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);

  // Issue-invoice form (IssueInvoiceDto). Amounts start empty — never prefilled.
  const [kind, setKind] = useState('final');
  const [amount, setAmount] = useState('');
  const [gstAmount, setGstAmount] = useState('');
  const [issuing, setIssuing] = useState(false);

  const loadInvoices = useCallback(
    (cid: string) => {
      const token = getToken();
      if (!token || !cid) {
        setInvoices([]);
        setLoadingInvoices(false);
        return;
      }
      setLoadingInvoices(true);
      vendorApi
        .listInvoices(token, cid)
        .then((res) => setInvoices((res.data ?? []) as InvoiceRow[]))
        .catch((e) => setError(e instanceof Error ? e.message : 'Could not load invoices'))
        .finally(() => setLoadingInvoices(false));
    },
    []
  );

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoadingClients(false);
      return;
    }
    vendorApi
      .listClients(token)
      .then((res) => {
        const rows = (res.data ?? []) as { id: string; school_code: string; name: string }[];
        setClients(rows);
        if (rows.length > 0) {
          setClientId(rows[0].id);
          loadInvoices(rows[0].id);
        } else {
          setLoadingInvoices(false);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load clients'))
      .finally(() => setLoadingClients(false));
  }, [loadInvoices]);

  function issueInvoice() {
    const token = getToken();
    const amt = Number(amount);
    if (!token || !clientId || !amt || amt <= 0) return;
    setIssuing(true);
    setNotice(null);
    vendorApi
      .issueInvoice(token, clientId, {
        kind,
        amount: amt,
        gst_amount: gstAmount ? Number(gstAmount) : undefined,
      })
      .then((res) => {
        const status = (res as { status?: string }).status ?? 'draft';
        setNotice(`Invoice ${status} (real id: ${(res as { id?: string }).id ?? '—'}).`);
        setAmount('');
        setGstAmount('');
        loadInvoices(clientId);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not issue invoice'))
      .finally(() => setIssuing(false));
  }

  function initiatePayment(inv: InvoiceRow) {
    const token = getToken();
    if (!token) return;
    setBusyId(inv.id);
    setNotice(null);
    setPaymentUrl(null);
    vendorApi
      .initiateInvoicePayment(token, inv.id)
      .then((res) => {
        const url = (res as { paymentUrl?: string }).paymentUrl;
        if (url) {
          setPaymentUrl(url);
          setNotice('Payment intent created — a payment URL was returned.');
        } else {
          setNotice(`Payment intent created (${(res as { status?: string }).status ?? 'pending'}). No URL returned.`);
        }
        loadInvoices(clientId);
      })
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not initiate payment'))
      .finally(() => setBusyId(null));
  }

  const selectedClient = clients.find((c) => c.id === clientId);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Invoice Register</h1>
      <p className="mt-1 text-sm text-slate-600">
        Client invoices — live from the finance module. Delete / verify are not the
        Accountant&apos;s (Ch30: Super Admin).
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {notice}
        </p>
      )}
      {blocked && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          {blocked}
        </p>
      )}
      {paymentUrl && (
        <p className="mt-4 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
          Payment URL:{' '}
          <a href={paymentUrl} target="_blank" rel="noreferrer" className="font-medium underline">
            open payment
          </a>
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Client selector + issue form */}
        <div className="space-y-6 lg:col-span-1">
          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Client</h2>
            {loadingClients ? (
              <p className="mt-2 text-sm text-slate-500">Loading clients…</p>
            ) : clients.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No clients yet.</p>
            ) : (
              <select
                value={clientId}
                onChange={(e) => {
                  setClientId(e.target.value);
                  loadInvoices(e.target.value);
                }}
                className="mt-2 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} · {c.school_code}
                  </option>
                ))}
              </select>
            )}
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="font-semibold">Issue invoice</h2>
            <div className="mt-3 space-y-3">
              <select value={kind} onChange={(e) => setKind(e.target.value)} className="w-full rounded border border-slate-300 px-3 py-2 text-sm">
                <option value="final">Final</option>
                <option value="proforma">Proforma</option>
                <option value="advance">Advance</option>
              </select>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                type="number"
                min="0"
                placeholder="Amount (₹, required > 0)"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={gstAmount}
                onChange={(e) => setGstAmount(e.target.value)}
                type="number"
                min="0"
                placeholder="GST amount (optional)"
                className="w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                onClick={issueInvoice}
                disabled={issuing || !clientId || !Number(amount)}
                className="w-full rounded bg-[var(--primary)] px-3 py-2 text-sm font-medium text-[var(--on-primary)] disabled:opacity-50"
              >
                {issuing ? 'Issuing…' : 'Issue invoice'}
              </button>
              <p className="text-xs text-slate-500">
                Authorised scope: issue invoices for own clients. Does not create
                clients, vendors or products (prototype note).
              </p>
            </div>
          </section>
        </div>

        {/* Invoice list */}
        <section className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-4 py-3">
              <h2 className="font-semibold">
                {selectedClient ? `${selectedClient.name} — invoices` : 'Invoices'}
              </h2>
            </div>
            {loadingInvoices ? (
              <p className="p-4 text-sm text-slate-500">Loading invoices…</p>
            ) : invoices.length === 0 ? (
              <p className="p-4 text-sm text-slate-500">No invoices for this client.</p>
            ) : (
              <ul className="divide-y">
                {invoices.map((inv) => (
                  <li key={inv.id} className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">
                        {inv.invoice_no ?? '—'} · {inv.kind ?? '—'}
                      </p>
                      <p className="text-sm text-slate-600">
                        {fmtMoney(inv.amount, inv.currency)}
                        {inv.gst_amount ? ` + GST ${fmtMoney(inv.gst_amount, inv.currency)}` : ''}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_CHIP[inv.status ?? ''] ?? 'bg-slate-100 text-slate-700'}`}>
                        {(inv.status ?? 'draft').replace(/_/g, ' ')}
                      </span>
                      {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                        <button
                          onClick={() => initiatePayment(inv)}
                          disabled={busyId === inv.id}
                          className="rounded bg-[var(--primary)] px-2.5 py-1 text-xs font-medium text-[var(--on-primary)] disabled:opacity-50"
                        >
                          {busyId === inv.id ? '…' : 'Payment'}
                        </button>
                      )}
                      <button
                        onClick={() => setBlocked('Delete invoice: Accountant cannot permanently delete — Super Admin only (Ch30); corrections use credit / debit notes (C85).')}
                        className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
                        title="Super Admin only (Ch30)"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setBlocked('Verify payment: verification is not delegated to the Accountant — defaults to Super Admin (Ch30 #6).')}
                        className="rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600"
                        title="Super Admin (Ch30 #6)"
                      >
                        Verify
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
