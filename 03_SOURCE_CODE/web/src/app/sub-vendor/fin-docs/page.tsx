'use client';

import { useEffect, useState } from 'react';
import { svFinanceApi, type SvFinancialDoc } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import {
  SvPageHead,
  SvBanner,
  SvChip,
  SvLocked,
  SvTableHead,
  SvBack,
  SvDetailHead,
  SvKv,
  inr,
  reasonOf,
  svDate,
} from '@/components/sub-vendor/SvShared';

/**
 * Financial documents — port of sub_vendor_console.html SV_screenFinDocs, wired
 * to the REAL GET /finance/docs + GET /finance/docs/:id (C81, docs-wallet).
 *
 * The six-document set is kept; each card counts REAL rows of that `type`.
 * Issuance (POST /finance/docs, and the only tax-invoice path
 * POST /finance/docs/tax-invoice) is a write that is NOT part of this wave —
 * it is named as such, and no button pretends to work.
 */

const TYPES: { type: string; label: string; icon: string; desc: string }[] = [
  { type: 'quotation', label: 'Quotation', icon: 'fileText', desc: 'Commercial offer before acceptance (C81).' },
  { type: 'proforma', label: 'Proforma Invoice', icon: 'send', desc: 'Payment request after acceptance (C81).' },
  { type: 'tax_invoice', label: 'Tax Invoice', icon: 'printer', desc: 'Official sales invoice under the seller’s GST rules (C81).' },
  { type: 'payment_receipt', label: 'Payment Receipt', icon: 'wallet', desc: 'Verified advance, partial or final payment (C81).' },
  { type: 'credit_note', label: 'Credit Note', icon: 'undo', desc: 'Approved refund or reduction (C81).' },
  { type: 'payment_link', label: 'Payment Link', icon: 'link', desc: 'Collection of a specified amount (C81).' },
];

const STATUS_TONE: Record<string, string> = {
  draft: '',
  issued: 'info',
  accepted: 'success',
  paid: 'success',
  partially_paid: 'warn',
  cancelled: 'danger',
  adjusted: 'info',
  expired: 'warn',
};

const TYPE_LABEL: Record<string, string> = Object.fromEntries(TYPES.map((t) => [t.type, t.label]));

export default function SVFinDocsPage() {
  const [docs, setDocs] = useState<SvFinancialDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<SvFinancialDoc | null>(null);
  const [events, setEvents] = useState<Record<string, unknown>[]>([]);
  const [detailErr, setDetailErr] = useState<string | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setErr('Not signed in.');
      setLoading(false);
      return;
    }
    svFinanceApi
      .docs(token)
      .then((r) => setDocs(r.data ?? []))
      .catch((e) => setErr(reasonOf(e).message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token || !openId) return;
    setDetail(null);
    setDetailErr(null);
    setEvents([]);
    svFinanceApi
      .doc(token, openId)
      .then((r) => {
        setDetail(r.data);
        setEvents(r.events ?? []);
      })
      .catch((e) => setDetailErr(reasonOf(e).message));
  }, [openId]);

  if (openId) {
    const row = docs.find((d) => d.id === openId) ?? null;
    const d = detail ?? row;
    return (
      <div>
        <SvBack label="Back to financial documents" onBack={() => setOpenId(null)} />
        {detailErr && (
          <div className="banner warn" style={{ marginTop: 12 }}>
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>GET /finance/docs/{openId.slice(0, 8)} failed</strong>
              <div className="cell-sub">{detailErr}</div>
            </div>
          </div>
        )}
        {d ? (
          <>
            <SvDetailHead
              icon="fileText"
              name={d.doc_no}
              code={`${TYPE_LABEL[d.type] ?? d.type} · ${d.customer_name}`}
              status={d.status}
              statusTone={STATUS_TONE[d.status]}
            />
            <div className="sv-stack" style={{ marginTop: 20 }}>
              <div className="card">
                <div className="card-head">
                  <div className="card-title">Document facts</div>
                </div>
                <SvKv
                  rows={[
                    ['Type', TYPE_LABEL[d.type] ?? d.type],
                    ['Issue date', <span className="num" key="i">{svDate(d.issue_date)}</span>],
                    ['Legal issuer', d.legal_issuer_name],
                    ['Issuer GSTIN', <span className="num" key="ig">{d.legal_issuer_gstin ?? '—'}</span>],
                    ['Customer', d.customer_name],
                    ['Customer GSTIN', <span className="num" key="cg">{d.customer_gstin ?? '—'}</span>],
                    ['Taxable amount', <span className="num" key="t">{inr(d.amount_excl_gst)}</span>],
                    ['GST', <span className="num" key="g">{inr(d.gst_amount)}</span>],
                    ['Total', <span className="num" key="to">{inr(d.total_amount)}</span>],
                    ['Currency', d.currency],
                    ['References document', <span className="num" key="r">{d.references_document_id ?? '—'}</span>],
                    ['Created', <span className="num" key="c">{svDate(d.created_at)}</span>],
                  ]}
                />
              </div>
              <SvTableHead title="Event history" chip={`${events.length} events`} />
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Actor</th>
                      <th>When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {events.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="cell-sub">
                          No event row returned by GET /finance/docs/:id for this document.
                        </td>
                      </tr>
                    ) : (
                      events.map((ev, i) => (
                        <tr key={String(ev.id ?? i)}>
                          <td className="cell-main">{String(ev.action ?? ev.event ?? '—')}</td>
                          <td className="cell-sub num">{String(ev.actor_id ?? ev.created_by ?? '—').slice(0, 12)}</td>
                          <td className="cell-sub num">{svDate(String(ev.created_at ?? ''))}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="empty" style={{ marginTop: 24 }}>
            <Icon name="fileText" size={40} />
            <div className="empty-title">Loading document…</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <SvPageHead
        title="Financial documents"
        sub="Six-document set (C81) · every document has a unique number and issue date, names its legal issuer and customer, and keeps its history."
      />

      <div className="sv-stack" style={{ marginTop: 20 }}>
        <SvBanner
          tone="info"
          title="GST 18% = CGST 9% + SGST 9%"
          body="GST is computed on the taxable amount at 18% and split equally into CGST 9% and SGST 9% (this console’s convention)."
        />
        <SvBanner
          tone="warn"
          title="Not a tax invoice substitute"
          body="Quotations, proformas and receipts are never substitutes for a tax invoice (C81). A tax invoice is the official sales invoice under the seller’s GST rules."
        />

        {err && (
          <div className="banner warn">
            <Icon name="alert" size={18} />
            <div className="grow">
              <strong>GET /finance/docs failed</strong>
              <div className="cell-sub">{err}</div>
            </div>
          </div>
        )}

        <h2 className="sv-org-title">The six-document set</h2>
        <div className="sv-findocs">
          {TYPES.map((t) => {
            const rows = docs.filter((d) => d.type === t.type);
            const last = rows[0];
            return (
              <div className="sv-findoc-card" key={t.type}>
                <div className="sv-findoc-ic">
                  <Icon name={t.icon} size={20} />
                </div>
                <h3>{t.label}</h3>
                <p>{t.desc}</p>
                <div className="sv-findoc-note">
                  <span className="chip primary">{rows.length} on record</span>
                </div>
                {t.type === 'tax_invoice' && (
                  <div className="sv-findoc-note" style={{ marginTop: 2, color: 'var(--warn)' }}>
                    C78/C79 · issued only when I am independently the seller of record.
                  </div>
                )}
                <div className="sv-findoc-acts">
                  {last ? (
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpenId(last.id)}>
                      <Icon name="eye" size={14} /> View latest
                    </button>
                  ) : (
                    <span className="cell-sub">No document of this type yet</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <SvTableHead title="Generated documents" chip={`${docs.length} records`} />
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Document</th>
                <th>Issued</th>
                <th>Customer / GSTIN</th>
                <th>Taxable</th>
                <th>GST</th>
                <th>Total</th>
                <th>Status</th>
                <th>References</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="cell-sub">
                    Loading…
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="cell-sub">
                    No financial document on record — GET /finance/docs returned 0 rows for my scope. Nothing is
                    generated until a document is issued on the backend (C81).
                  </td>
                </tr>
              ) : (
                docs.map((d) => (
                  <tr key={d.id} className="sv-drill" role="button" tabIndex={0} onClick={() => setOpenId(d.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOpenId(d.id); }}>
                    <td>
                      <div className="cell-main num">{d.doc_no}</div>
                      <div className="cell-sub">{TYPE_LABEL[d.type] ?? d.type}</div>
                    </td>
                    <td className="cell-sub num">{svDate(d.issue_date)}</td>
                    <td>
                      <div className="cell-main">{d.customer_name}</div>
                      <div className="cell-sub num">{d.customer_gstin ?? '—'}</div>
                    </td>
                    <td className="num">{inr(d.amount_excl_gst)}</td>
                    <td className="num">{inr(d.gst_amount)}</td>
                    <td className="num cell-main">{inr(d.total_amount)}</td>
                    <td>
                      <SvChip tone={STATUS_TONE[d.status]}>{d.status}</SvChip>
                    </td>
                    <td className="cell-sub num">
                      {d.references_document_id ? d.references_document_id.slice(0, 8) : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <SvLocked
          title="Issue a new document from this console"
          reason="POST /finance/docs (and the only tax-invoice path POST /finance/docs/tax-invoice) exist on the backend, but document issuance is not wired in this wave — this screen is a real read of GET /finance/docs only. Tax invoices additionally require the caller to be the seller of record (C78/C79)."
          who="Not wired in this wave"
        />

        <div className="hint">
          Sources: GET /finance/docs (list) + GET /finance/docs/:id (detail + C81 event history). Counts per card are
          real rows of that `type`; an empty card means no such document exists yet.
        </div>
      </div>
    </div>
  );
}
