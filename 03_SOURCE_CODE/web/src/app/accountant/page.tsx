'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { vendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';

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
      <div className="page-head">
        <div>
          <h1>Billing overview</h1>
          <p>Billing summary from the real backend — derived from live invoice rows.</p>
        </div>
      </div>

      {!isAccountant && role !== null && (
        <div className="banner warn">
          Accountant console is for the vendor-side accountant / billing-clerk role.
        </div>
      )}
      {error && (
        <div className="banner danger">{error}</div>
      )}

      {/* M3 KPI tiles — markup + classes from staff_accountant_console (.grid-12/.kpi). */}
      <div className="grid-12" style={{ gap: 20 }}>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="receipt" size={19} /></span>
            Invoices
          </div>
          <div className="kpi-value num">{loading ? '…' : String(invoices.length)}</div>
          <div className="kpi-compare"><span>•</span> From live invoice rows</div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="wallet" size={19} /></span>
            Total billed
          </div>
          <div className="kpi-value num">{loading ? '…' : fmtMoney(total, invoices[0]?.currency ?? null)}</div>
          <div className="kpi-compare"><span>•</span> Across all clients</div>
        </div>
        <div className="kpi">
          <div className="kpi-top">
            <span className="kpi-icon"><Icon name="checkCircle" size={19} /></span>
            Paid invoices
          </div>
          <div className="kpi-value num">{loading ? '…' : String(paid)}</div>
          <div className="kpi-compare"><span>•</span> {issued} issued / partially paid</div>
        </div>
      </div>

      <section className="card" style={{ marginTop: 24 }}>
        <div className="card-title">Quick links</div>
        <Link href="/accountant/invoices" style={{ display: 'block', marginTop: 8, color: 'var(--primary)', fontWeight: 600 }}>
          Invoice register — {issued} issued / partially paid · {loading ? '…' : String(invoices.length)} total
        </Link>
        <div className="cell-sub">Audit trail is platform-scoped — Super Admin only (planned).</div>
      </section>
    </div>
  );
}
