'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Staff Accountant — Overview (port of staff_accountant_console.html dashboard).
 * Aggregates only what the backend actually exposes for this vendor-scoped
 * role: the vendor's client invoices. Every count is DERIVED from the live
 * rows — no fabricated totals. Screens with no vendor endpoint (ledger, fee
 * receipts, refunds, platform audit) stay honest 'planned' in the shell.
 */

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

function num(v: number | string | null): number {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isNaN(n) ? 0 : n;
}

function fmtMoney(v: number, currency: string | null) {
  const cur = currency || 'INR';
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(v);
  } catch {
    return `${cur} ${v.toFixed(2)}`;
  }
}

export default function AccountantOverviewPage() {
  const [role, setRole] = useState<string | null>(null);
  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRole(window.sessionStorage.getItem('edumid.role'));
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    (async () => {
      try {
        const clients = await vendorApi.listClients(token);
        const rows = (clients.data ?? []) as { id: string }[];
        const all: InvoiceRow[] = [];
        for (const c of rows.slice(0, 25)) {
          try {
            const inv = await vendorApi.listInvoices(token, c.id);
            all.push(...((inv.data ?? []) as InvoiceRow[]));
          } catch {
            // One client's 403/empty must not blank the others.
          }
        }
        setInvoices(all);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not load invoices');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const isAccountant = role === 'accountant' || role === 'billing_clerk';
  const total = invoices.reduce((s, i) => s + num(i.amount), 0);
  const paid = invoices.filter((i) => i.status === 'paid').length;
  const issued = invoices.filter((i) => i.status === 'issued' || i.status === 'partially_paid').length;

  return (
    <div>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-1 text-sm text-slate-600">
        Billing summary from the real backend — derived from live invoice rows.
      </p>

      {!isAccountant && role !== null && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          Accountant console is for the vendor-side accountant / billing-clerk role.
        </p>
      )}
      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Invoices" value={loading ? '…' : String(invoices.length)} />
        <StatCard label="Total billed" value={loading ? '…' : fmtMoney(total, invoices[0]?.currency ?? null)} />
        <StatCard label="Paid invoices" value={loading ? '…' : String(paid)} />
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Quick links</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Link href="/accountant/invoices" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[#4F46E5]">
            <p className="font-medium text-slate-900">Invoice register</p>
            <p className="mt-0.5 text-sm text-slate-600">
              {issued} issued / partially paid · {loading ? '…' : String(invoices.length)} total
            </p>
          </Link>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="font-medium text-slate-900">Audit trail</p>
            <p className="mt-0.5 text-sm text-slate-600">
              Platform-scoped — Super Admin only (planned).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}
