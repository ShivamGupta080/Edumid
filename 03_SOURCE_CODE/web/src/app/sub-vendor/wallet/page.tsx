'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { subVendorApi, svFinanceApi, type SvFinancialDoc, type SvWalletLedgerRow } from '@/lib/api';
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
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Wallet & payments — port of sub_vendor_console.html SV_screenWallet, wired to
 * the REAL GET /finance/wallet/:clientId (C76 ledger + running balance).
 *
 * The wallet is per CLIENT in the backend, so the screen carries a client
 * selector (from GET /clients) — the prototype assumed a single wallet.
 * Credit limit is NOT part of the wallet response → rendered "—" with the
 * reason, never a fabricated ₹5,00,000. Refund requests have no vendor-scoped
 * READ (only POST /finance/refunds), so that table is an honest gap.
 * Invoices / receipts reuse GET /finance/docs filtered by type (real C81 docs).
 */

const DIR_LABEL: Record<string, string> = { credit: 'Credit', debit: 'Debit' };
const DIR_TONE: Record<string, string> = { credit: 'success', debit: 'warn' };

const DOC_TONE: Record<string, string> = {
  draft: '',
  issued: 'info',
  accepted: 'success',
  paid: 'success',
  partially_paid: 'warn',
  cancelled: 'danger',
  adjusted: 'info',
  expired: 'warn',
};

export default function SVWalletPage() {
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState<string>('');
  const [balance, setBalance] = useState<number | null>(null);
  const [ledger, setLedger] = useState<SvWalletLedgerRow[]>([]);
  const [docs, setDocs] = useState<SvFinancialDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [walletErr, setWalletErr] = useState<string | null>(null);
  const [docsErr, setDocsErr] = useState<string | null>(null);
  const [clientsErr, setClientsErr] = useState<string | null>(null);

  /* 1 — the clients in my scope (owner OR servicing, C53). */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setClientsErr('Not signed in.');
      setLoading(false);
      return;
    }
    subVendorApi
      .listClients(token)
      .then((r) => {
        const list = r.data ?? [];
        setClients(list);
        if (list.length) setClientId(list[0].id);
        else setLoading(false);
      })
      .catch((e) => {
        setClientsErr(reasonOf(e).message);
        setLoading(false);
      });
  }, []);

  /* 2 — the wallet for the selected client. */
  useEffect(() => {
    const token = getToken();
    if (!token || !clientId) return;
    setLoading(true);
    setWalletErr(null);
    svFinanceApi
      .wallet(token, clientId)
      .then((r) => {
        setBalance(r.data?.balance ?? null);
        setLedger(r.data?.ledger ?? []);
      })
      .catch((e) => {
        setBalance(null);
        setLedger([]);
        setWalletErr(reasonOf(e).message);
      })
      .finally(() => setLoading(false));
  }, [clientId]);

  /* 3 — invoices (tax_invoice) + receipts (payment_receipt) from C81 docs. */
  useEffect(() => {
    const token = getToken();
    if (!token) return;
    svFinanceApi
      .docs(token)
      .then((r) => setDocs(r.data ?? []))
      .catch((e) => setDocsErr(reasonOf(e).message));
  }, []);

  const invoices = docs.filter((d) => d.type === 'tax_invoice');
  const receipts = docs.filter((d) => d.type === 'payment_receipt');
  const verified = ledger.filter((l) => l.verification_status === 'verified').length;

  const client = clients.find((c) => c.id === clientId) ?? null;

  return (
    <div>
      <SvPageHead
        title="Wallet & payments"
        sub="My own ledger per client · the wallet is client-scoped in the backend (C76), so I read one client at a time."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        {(clientsErr || walletErr) && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>Wallet read failed</strong>
              <div className="cell-sub">{clientsErr ?? walletErr}</div>
            </div>
          </div>
        )}

        <div className="sv-ord-toolbar">
          <label className="cell-sub" htmlFor="svWalletClient">
            Client
          </label>
          <select
            id="svWalletClient"
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            disabled={!clients.length}
          >
            {clients.length === 0 && <option value="">No client in my scope</option>}
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.school_code}
              </option>
            ))}
          </select>
          <span className="chip primary">{ledger.length} ledger entries</span>
          <span className="chip info">{verified} verified</span>
        </div>

        <div className="grid-12">
          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Wallet balance</div>
              <span className="card-action chip primary">{client ? client.school_code : '—'}</span>
            </div>
            <div className="kpi" style={{ boxShadow: 'none', border: 0, padding: 0 }}>
              <div className="kpi-value num">{loading ? '…' : inr(balance)}</div>
              <div className="kpi-compare">
                GET /finance/wallet/:clientId · running balance of the last ledger row
              </div>
            </div>
            <div className="stat-list" style={{ marginTop: 14 }}>
              <div className="stat-row">
                <span className="stat-label">Credit limit (BR-093)</span>
                <span className="stat-val num">—</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Available credit</span>
                <span className="stat-val num">—</span>
              </div>
              <div className="stat-row">
                <span className="stat-label">Held for pending refund</span>
                <span className="stat-val num">—</span>
              </div>
            </div>
            <div className="hint" style={{ marginTop: 10 }}>
              Credit limit / available credit / held refund are not returned by GET /finance/wallet/:clientId
              (it returns `client_id`, `balance`, `ledger[]`). Shown as “—” instead of an invented figure.
            </div>
          </div>

          <div className="card span-6">
            <div className="card-head">
              <div className="card-title">Period close</div>
              <span className="card-action chip primary">Enabled by parent</span>
            </div>
            <dl className="kv">
              <dt>Current period</dt>
              <dd className="num">—</dd>
              <dt>Last closed</dt>
              <dd>—</dd>
              <dt>Closes on</dt>
              <dd>—</dd>
            </dl>
            <div style={{ marginTop: 14 }}>
              <SvBanner
                tone="warn"
                title="Parent-controlled (C85)"
                body="Period close is enabled by my parent Main Vendor. Periods are read from GET /finance/settlement/ledger — this wallet response carries no period field, so it is shown as “—”. Closed periods become read-only; corrections are adjustment entries."
              />
            </div>
            <Link className="btn btn-outline" style={{ marginTop: 14 }} href="/sub-vendor/settlement">
              <Icon name="creditCard" size={16} /> Open settlement periods
            </Link>
          </div>
        </div>

        <SvTableHead title="Refund requests" chip="no vendor-scoped read" tone="warn" />
        <div className="card">
          <div className="empty">
            <Icon name="undo" size={40} />
            <div className="empty-title">No refund read endpoint for a vendor</div>
            <div>
              POST /finance/refunds exists (a Sub Vendor’s request is routed to its Main Vendor, C70), but there is
              no vendor-scoped GET to list them — so no row is shown. Submit-only by design; approval sits with the
              Main Vendor.
            </div>
          </div>
        </div>

        <SvTableHead
          title="Invoices (tax invoices)"
          chip={`${invoices.length} documents`}
          tone="primary"
        />
        {docsErr ? (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>GET /finance/docs failed</strong>
              <div className="cell-sub">{docsErr}</div>
            </div>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Customer</th>
                  <th>Taxable</th>
                  <th>GST</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Issued</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="cell-sub">
                      No tax invoice on record — GET /finance/docs returned 0 rows of type `tax_invoice`.
                    </td>
                  </tr>
                ) : (
                  invoices.map((d) => (
                    <tr key={d.id}>
                      <td>
                        <div className="cell-main num">{d.doc_no}</div>
                        <div className="cell-sub">{d.legal_issuer_name}</div>
                      </td>
                      <td>
                        <div className="cell-main">{d.customer_name}</div>
                        <div className="cell-sub num">{d.customer_gstin ?? '—'}</div>
                      </td>
                      <td className="num">{inr(d.amount_excl_gst)}</td>
                      <td className="num">{inr(d.gst_amount)}</td>
                      <td className="num cell-main">{inr(d.total_amount)}</td>
                      <td>
                        <SvChip tone={DOC_TONE[d.status]}>{d.status}</SvChip>
                      </td>
                      <td className="cell-sub num">{svDate(d.issue_date)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        <SvTableHead title="Receipts / payment status" chip={`${receipts.length} receipts`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Receipt</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Issued</th>
              </tr>
            </thead>
            <tbody>
              {receipts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="cell-sub">
                    No payment receipt on record — GET /finance/docs returned 0 rows of type `payment_receipt`.
                  </td>
                </tr>
              ) : (
                receipts.map((d) => (
                  <tr key={d.id}>
                    <td className="cell-sub num">{d.doc_no}</td>
                    <td className="cell-main">{d.customer_name}</td>
                    <td className="num">{inr(d.total_amount)}</td>
                    <td>
                      <SvChip tone={DOC_TONE[d.status]}>{d.status}</SvChip>
                    </td>
                    <td className="cell-sub num">{svDate(d.issue_date)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <SvLocked
          title="Self-approve a refund"
          reason="C70 — a Sub Vendor submits refund requests only; approval sits with the parent Main Vendor."
          who="Submit only"
        />

        <SvTableHead title="My ledger" chip={`${ledger.length} entries`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Txn</th>
                <th>Date</th>
                <th>Source</th>
                <th>Direction</th>
                <th>Amount</th>
                <th>Balance</th>
                <th>Verification</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : ledger.length === 0 ? (
                <tr>
                  <td colSpan={7} className="cell-sub">
                    {walletErr
                      ? `GET /finance/wallet/${clientId} failed — ${walletErr}`
                      : clients.length === 0
                        ? 'No client in my scope (GET /clients returned 0 rows) — there is no wallet to read.'
                        : 'No ledger entry for this client yet (GET /finance/wallet/:clientId returned ledger: []).'}
                  </td>
                </tr>
              ) : (
                ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="cell-sub num">{l.id.slice(0, 8)}</td>
                    <td className="cell-sub num">{svDate(l.created_at)}</td>
                    <td>
                      <div className="cell-main">{l.source}</div>
                      <div className="cell-sub num">{l.transaction_reference ?? '—'}</div>
                    </td>
                    <td>
                      <SvChip tone={DIR_TONE[l.direction]}>{DIR_LABEL[l.direction] ?? l.direction}</SvChip>
                    </td>
                    <td className="num">{inr(l.amount)}</td>
                    <td className="num cell-main">{inr(l.running_balance)}</td>
                    <td className="cell-sub">{l.verification_status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="hint">
          Sources: GET /clients → GET /finance/wallet/:clientId (C76) + GET /finance/docs (C81). Every number above is
          a real field; anything the API does not return is “—” with the reason named.
        </div>
      </div>
    </div>
  );
}
