'use client';

/**
 * School — Payments (Wave 4).
 *
 * Wired to the REAL finance module (backend/src/modules/finance):
 *   GET  /client/invoices               → finance.service.listForClient()
 *        rows: { id, invoice_no, kind, status, amount, gst_amount, currency, issued_at }
 *   POST /client/payments/initiate      → finance.service.initiatePaymentForClient()
 *        ClientInitiatePaymentDto = { invoice_id?, amount?, currency?, gateway?, gateway_ref? }
 *
 * MONEY RULES (C87/BR-090) enforced server-side: `recordPaymentIntent` REQUIRES a
 * gateway_ref AND amount > 0 (400 VALIDATION otherwise), refuses a 'paid' invoice
 * (ALREADY_PAID) and rejects amount above the outstanding balance (AMOUNT_EXCEEDS_DUE).
 * The client therefore sends a NEWLY generated gateway_ref (the gateway/webhook
 * correlates it later) plus the invoice's OWN amount/currency. No currency or
 * amounts are invented here — they come from the real invoice row. The backend
 * records a 'pending' intent only and NEVER marks it 'successful'; only the
 * verified Razorpay webhook does. If a paymentUrl is ever returned it is shown
 * as a link, otherwise the real intent status is surfaced.
 */

import { useCallback, useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/** Row mirrors finance.service.listForClient() SELECT. */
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

/**
 * Tolerant response type. The api.ts declaration is flat { status?, paymentUrl? },
 * but the real controller wraps the payload: { data: { id, status, amount, currency } }.
 * We read from either shape so a paymentUrl (if added) or the status is surfaced.
 */
interface InitiatePaymentResult {
  status?: string;
  paymentUrl?: string;
  data?: { id?: string; status?: string; amount?: number; currency?: string };
}

const STATUS_CHIP: Record<string, string> = {
  issued: 'bg-blue-50 text-blue-700',
  partially_paid: 'bg-amber-50 text-amber-700',
  paid: 'bg-green-50 text-success',
  cancelled: 'bg-red-50 text-danger',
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

/** Fresh, client-generated gateway reference — the webhook correlates it later (C87). */
function newGatewayRef() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `pay_${Date.now().toString(36)}_${rand}`;
}

export default function SchoolPaymentsPage() {
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    schoolApi
      .clientInvoices(token)
      .then((res) => setInvoices(((res.data ?? []) as unknown as InvoiceRow[]) ?? []))
      .catch((e) => setError(e.message || 'Could not load invoices'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /**
   * Initiate a payment INTENT for one invoice. Sends the real ClientInitiatePaymentDto:
   * invoice_id + the invoice's OWN amount/currency + a freshly generated gateway_ref
   * (all required by recordPaymentIntent). Surfaces paymentUrl when present, else the
   * real pending status. Never fabricates success — only the verified webhook does.
   */
  async function initiatePayment(invoice: InvoiceRow) {
    const token = getToken();
    if (!token) return;
    const amt = invoice.amount === null || invoice.amount === undefined ? null : Number(invoice.amount);
    if (amt === null || Number.isNaN(amt) || amt <= 0) {
      setError(`Invoice ${invoice.invoice_no ?? invoice.id} has no payable amount.`);
      return;
    }
    setBusyId(invoice.id);
    setError(null);
    setNotice(null);
    setPaymentUrl(null);
    try {
      const res = (await schoolApi.initiateClientPayment(token, {
        invoice_id: invoice.id,
        amount: amt,
        currency: invoice.currency ?? undefined,
        gateway: 'razorpay',
        gateway_ref: newGatewayRef(),
      })) as InitiatePaymentResult;

      const label = invoice.invoice_no ?? invoice.id;
      const status = res.paymentUrl ? undefined : (res.data?.status ?? res.status);
      if (res.paymentUrl) {
        setPaymentUrl(res.paymentUrl);
        setNotice(`Payment intent created for ${label} — open the payment link.`);
      } else {
        setNotice(
          `Payment intent recorded for ${label}${status ? ` — ${status}` : ''}. It stays pending until the verified gateway webhook confirms it.`,
        );
      }
      load();
    } catch (e: any) {
      setError(e.message || 'Could not initiate payment');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold">Payments</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        Your campus invoices and server-verified payment intents.
      </p>

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="mt-4 rounded border border-green-200 bg-green-50 p-3 text-sm text-success">{notice}</p>
      )}
      {paymentUrl && (
        <p className="mt-4 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
          Payment link:{' '}
          <a href={paymentUrl} target="_blank" rel="noreferrer" className="font-medium underline">
            {paymentUrl}
          </a>
        </p>
      )}

      <div className="mt-6 rounded-lg border border-outline-variant bg-surface p-4">
        <h2 className="text-lg font-semibold">Invoices</h2>
        {loading ? (
          <p className="mt-3 text-sm text-on-surface-variant">Loading invoices…</p>
        ) : invoices.length === 0 ? (
          <p className="mt-3 text-sm text-on-surface-variant">No invoices for your campus yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-on-surface-variant">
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
              <tbody className="divide-y divide-outline-variant">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="py-2 pr-3">
                      <span className="font-medium text-on-surface">{inv.invoice_no ?? inv.id}</span>
                    </td>
                    <td className="py-2 pr-3 text-xs text-on-surface-variant">{inv.kind ?? '—'}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`inline-block rounded px-1.5 py-0.5 text-[11px] font-medium ${
                          STATUS_CHIP[inv.status || ''] ?? 'bg-surface-container text-on-surface-variant'
                        }`}
                      >
                        {(inv.status || 'unknown').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2 pr-3">{fmtMoney(inv.amount, inv.currency)}</td>
                    <td className="py-2 pr-3">{fmtMoney(inv.gst_amount, inv.currency)}</td>
                    <td className="py-2 pr-3 text-xs text-on-surface-variant">
                      {inv.issued_at ? new Date(inv.issued_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2">
                      <button
                        onClick={() => void initiatePayment(inv)}
                        disabled={busyId === inv.id || inv.status === 'paid'}
                        className="rounded bg-primary px-3 py-1.5 text-xs text-on-primary disabled:opacity-40"
                      >
                        {busyId === inv.id ? 'Recording…' : inv.status === 'paid' ? 'Paid' : 'Initiate payment'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-on-surface-variant">
          Payment intents stay <span className="font-mono">pending</span>; only the verified gateway
          webhook marks a payment successful (C87/BR-090).
        </p>
      </div>
    </div>
  );
}
