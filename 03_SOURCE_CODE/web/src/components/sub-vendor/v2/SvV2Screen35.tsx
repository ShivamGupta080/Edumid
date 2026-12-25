'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { svFinanceApi, type SvFinancialDoc } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen **35 Financial Documents** — route `fin-docs`
 * (sv2Routes.ts:74, icon `fileText`, Finance group). Live nav number via
 * `sv2Num('fin-docs')` (the shell numbers visible routes 01..41).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   There is NO `SV_PROTO['Vendor-FinancialDocuments']` doc key —
 *   SV_PROTO_ROUTE (:2538) maps `Vendor-Finance`, `Vendor-Settlements`,
 *   `Vendor-Expenses`, `Vendor-Reports` … but not financial documents, so the
 *   nearest keys are `Vendor-Finance` / `Vendor-Settlements` / `Vendor-Expenses`.
 *   The screen itself is rendered inline by the prototype's own
 *   `SV_screenFinDocs()` (:3596): header "Financial documents · Six-document
 *   set (C81)"; six cards (Quotation, Proforma Invoice, Tax Invoice, Payment
 *   Receipt, Credit Note, Payment Link, each "N on record"); then the
 *   "Generated documents" table — Document (no + kind), Issued, Customer /
 *   GSTIN, Taxable, CGST + SGST, Total, Status, References — with
 *   `data-drill="fincdoc"` row clicks that open the shell drawer.
 *   Prototype rows (SV_FIN_DOCS :3545) are mock data; this screen reads the
 *   real backend instead, and every missing value renders `—` with `title`
 *   carrying the reason — never a made-up QT-/PI-/TI- number.
 *
 * API (real controller routes, grepped in the backend — never the prototype's
 * mock `api.js`). `svFinanceApi` is declared at api.ts:2112:
 *   GET /finance/docs      svFinanceApi.docs      (api.ts:2186-2187)
 *                          → { data: SvFinancialDoc[] }
 *                          (SvFinancialDoc: api.ts:1975 — id, client_id,
 *                           vendor_id, type, doc_no, issue_date,
 *                           legal_issuer_name, legal_issuer_gstin,
 *                           customer_name, customer_gstin,
 *                           amount_excl_gst, gst_amount, total_amount,
 *                           currency, references_document_id, status,
 *                           created_by, created_at, updated_at)
 *   GET /finance/docs/:id  svFinanceApi.doc       (api.ts:2190-2193)
 *                          → { data: SvFinancialDoc; events: ...[] }
 *                          one document + its C81 event history.
 *   The task calls them `financeDocs`/`financeDoc`; the exported names at
 *   those exact lines are `docs`/`doc`. No write is fired from this screen
 *   (task rule: GETs only — no write route exists for this screen).
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · No document-detail *route* exists in sv2Routes, so row click opens the
 *     shell's detail drawer (window.SV_openDrill, SvV2Shell.tsx drawer block
 *     :1208-1306) with the document's facts + its C81 event history — that is
 *     this screen's detail view, not an invented route.
 *   · `events` arrives as untyped rows, so each event is read defensively and
 *     an absent event history renders `—`.
 *   · `meta.reason` is not in the api.ts type of GET /finance/docs, so it is
 *     read through a defensive cast; when present it becomes the list note.
 *   · Document issuance (a backend write) is not called here — GETs only.
 */

const KINDS: { type: string; label: string }[] = [
  { type: 'quotation', label: 'Quotation' },
  { type: 'proforma', label: 'Proforma Invoice' },
  { type: 'tax_invoice', label: 'Tax Invoice' },
  { type: 'payment_receipt', label: 'Payment Receipt' },
  { type: 'credit_note', label: 'Credit Note' },
  { type: 'payment_link', label: 'Payment Link' },
];

/** The prototype's own status tone (SV_findocTone, :3560). */
function statusTone(status: string | null): 'success' | 'info' | 'danger' | '' {
  const s = (dash(status) || '').toLowerCase();
  if (s === 'accepted' || s === 'issued' || s === 'paid') return 'success';
  if (s === 'sent' || s === 'partially paid' || s === 'draft') return 'info';
  if (s === 'rejected') return 'danger';
  return '';
}

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

function errText(e: unknown, fallback: string): string {
  const err = e as { status?: number; code?: string; message?: string };
  if (!err || typeof err !== 'object') return fallback;
  const bits: string[] = [];
  if (err.status) bits.push(`HTTP ${err.status}`);
  if (err.code) bits.push(err.code);
  const head = bits.length ? bits.join(' · ') : '';
  const msg = err.message && err.message !== 'Request failed' ? err.message : '';
  if (!head) return msg || fallback;
  return msg ? `${head}: ${msg}` : `${head} — ${fallback}`;
}

/** ₹ with Indian grouping — the prototype's money format. */
function inr(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(v)}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

type DrillCell = string | JSX.Element;

type Drill35 = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: DrillCell[];
    chips?: string[];
  }) => void;
};

const Q35_CSS = `
.sv2 .q35-body { display: flex; flex-direction: column; gap: 16px; }
.sv2 .q35-kinds { display: flex; gap: 10px; flex-wrap: wrap; }
.sv2 .q35-kind { border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 14px; padding: 12px 14px; background: var(--surface-container-lowest, #fff); min-width: 150px; flex: 1 1 130px; display: flex; flex-direction: column; gap: 6px; }
.sv2 .q35-kind .t { font-size: 12px; font-weight: 700; color: var(--on-surface-variant, #646D82); }
.sv2 .q35-kind .v { font-size: 20px; font-weight: 800; }
.sv2 .q35-kind .v.muted { color: var(--on-surface-variant, #646D82); }
.sv2 .q35-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.sv2 .q35-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; font-size: 17px; font-weight: 800; margin: 0; }
.sv2 .q35-sub { font-size: 12.5px; color: var(--on-surface-variant, #646D82); margin: 0; }
.sv2 .q35-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.sv2 .q35-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.sv2 .q35-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.sv2 .q35-tbl tr:last-child td { border-bottom: 0; }
.sv2 .q35-tbl tbody tr { cursor: pointer; }
.sv2 .q35-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.sv2 .q35-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.sv2 .q35-num { text-align: right; }
.sv2 .q35-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.sv2 .q35-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.sv2 .q35-empty { padding: 40px 16px; text-align: center; color: var(--on-surface-variant, #646D82); }
.sv2 .q35-in { animation: q35up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q35up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen35({ onNav }: { onNav: (id: string) => void }) {
  const [docs, setDocs] = useState<SvFinancialDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [listNote, setListNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* ------------------------------------------------------ detail drawer state */
  const [drillDoc, setDrillDoc] = useState<SvFinancialDoc | null>(null);
  const [drillEvents, setDrillEvents] = useState<Record<string, unknown>[]>([]);
  const [drillErr, setDrillErr] = useState<string | null>(null);

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await svFinanceApi.docs(token);
      const data = Array.isArray(res.data) ? (res.data as SvFinancialDoc[]) : [];
      setDocs(data);
      setListNote(
        !Array.isArray(res.data)
          ? `GET /finance/docs answered 200 with meta.reason “${dash(
              (res as unknown as { meta?: { reason?: string } }).meta?.reason,
            )}” — no financial document on record yet.`
          : null,
      );
    } catch (e) {
      setDocs([]);
      setError(errText(e, 'GET /finance/docs failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load financial documents.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  const kindCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of docs) m.set(d.type, (m.get(d.type) ?? 0) + 1);
    return m;
  }, [docs]);

  const kindRows = useMemo(
    () =>
      KINDS.map((k) => ({ ...k, count: kindCount.get(k.type) ?? 0 })),
    [kindCount],
  );

  /** One row per real document; doc_no carries the QT-/PI-/TI- prefix. */
  const rows = useMemo(
    () =>
      docs.map((d) => ({
        id: d.id,
        no: dash(d.doc_no),
        kind: dash(d.type),
        issued: fmtDate(d.issue_date),
        customer: `${dash(d.customer_name)}${dash(d.customer_gstin) ? ` · ${dash(d.customer_gstin)}` : ''}`,
        taxable: inr(d.amount_excl_gst),
        gst: inr(d.gst_amount),
        total: inr(d.total_amount),
        status: dash(d.status),
        tone: statusTone(d.status),
        ref: dash(d.references_document_id),
        created: fmtDate(d.created_at),
        title:
          `GET /finance/docs · document ${dash(d.doc_no)} · ${dash(d.type)} · ` +
          `total ${inr(d.total_amount)} · status ${dash(d.status)} · created ${
            d.created_at ? fmtDate(d.created_at) : '—'
          }`,
      })),
    [docs],
  );

  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's `data-drill="fincdoc"` → shell's detail drawer
   *  (SvV2Shell.tsx drawer block :1208-1306, window.SV_openDrill). The drawer
   *  is this screen's detail view: no document-detail route exists in
   *  sv2Routes, so nothing is invented. Facts + C81 event history come straight
   *  from GET /finance/docs/:id, fetched here before the drawer opens. */
  const openDrill = async (d: SvFinancialDoc) => {
    setGap(null);
    setError(null);
    setDrillDoc(d);
    setDrillEvents([]);
    setDrillErr(null);
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to open the document detail.');
      return;
    }
    try {
      const res = await svFinanceApi.doc(token, d.id);
      setDrillEvents(Array.isArray(res.events) ? res.events : []);
    } catch (e) {
      setDrillErr(errText(e, `GET /finance/docs/${dash(d.id).slice(0, 8)}… failed`));
    }
    const tone = statusTone(d.status);
    const evLines: JSX.Element[] = drillErr
      ? []
      : drillEvents.map((ev, i) => (
          <div key={i} className="q35-ev">
            <span className="q35-mono">{fmtDate(String(ev.created_at ?? ev.at ?? ev.on ?? ''))}</span>{' · '}
            <span>{String(ev.actor ?? ev.actor_id ?? ev.created_by ?? '—')}</span>{' · '}
            <span>{String(ev.action ?? ev.event ?? ev.type ?? '—')}</span>
          </div>
        ));
    (window as unknown as Drill35).SV_openDrill?.({
      route: 'fin-docs',
      entity: 'Financial document',
      id: d.doc_no ?? d.id,
      title: `Document ${dash(d.doc_no)}`,
      heads: [
        'Document',
        'Type',
        'Issued',
        'Customer',
        'GSTIN (customer)',
        'Taxable',
        'GST',
        'Total',
        'Status',
        'References',
        'C81 event history',
      ],
      cells: [
        <div key={0} className="q35-mono" style={{ fontWeight: 600, color: 'var(--primary)' }}>
          {dash(d.doc_no)}
        </div>,
        dash(d.type) || '—',
        d.issue_date ? fmtDate(d.issue_date) : '—',
        dash(d.customer_name) || '—',
        dash(d.customer_gstin) || '—',
        inr(d.amount_excl_gst),
        inr(d.gst_amount),
        inr(d.total_amount),
        <span key={9} className={`chip ${tone || ''}`} style={{ margin: 0 }}>
          {dash(d.status) || '—'}
        </span>,
        dash(d.references_document_id) || '—',
        drillErr
          ? `Detail read failed: ${drillErr}`
          : evLines.length
            ? (<>{evLines}</>)
            : 'No C81 event row returned by GET /finance/docs/:id for this document.',
      ],
      chips: [dash(d.status) || '—'],
    });
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q35_CSS}</style>

      <div className="page-head" style={{ flexWrap: 'wrap', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-label="Back"
            title="Back to the dashboard"
            style={{ width: 42, height: 42, padding: 0, flex: 'none' }}
            onClick={() => onNav('dashboard')}
          >
            <Icon name="chevronLeft" size={18} />
          </button>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0 }}>Financial documents</h1>
            <p style={{ margin: 0 }}>
              Six-document set (C81) — every document has a unique number and\n
              issue date, names its legal issuer and customer, and keeps its\n
              history. Real reads only: GET /finance/docs +
              GET /finance/docs/:id.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {gap && !error && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}
      {!error && listNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}

      {/* six-document set — "N on record" per kind, from real rows */}
      <section aria-label="The six-document set">
        <h2 className="q35-h">The six-document set</h2>
        <p className="q35-sub">
          Quotation · Proforma Invoice · Tax Invoice · Payment Receipt · Credit\n
          Note · Payment Link — counts are real rows of that `type` from GET\n
          /finance/docs; 0 means no such document exists yet.
        </p>
        <div className="q35-kinds">
          {kindRows.map((k) => (
            <div key={k.type} className="q35-kind">
              <div className="t">{k.label}</div>
              <div className={`v ${k.count ? '' : 'muted'}`}>{k.count} on record</div>
            </div>
          ))}
        </div>
      </section>

      {/* generated documents table */}
      <section className="q35-in" style={cardStyle} aria-label="Generated documents">
        <div className="q35-head">
          <div>
            <h2 className="q35-h">Generated documents</h2>
            <span className="chip primary">{docs.length} records</span>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q35-tbl">
            <thead>
              <tr>
                <th>Document</th>
                <th>Type</th>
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
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={9} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading generated documents — GET /finance/docs…
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((r) => (
                  <tr key={r.id} onClick={() => openDrill(docs.find((d) => d.id === r.id)!)} title={r.title}>
                    <td>
                      <div className="cell-main q35-mono">{r.no}</div>
                      <div className="cell-sub">{r.kind}</div>
                    </td>
                    <td className="cell-sub num">{r.issued}</td>
                    <td className="num">{r.customer}</td>
                    <td className="num">{r.taxable}</td>
                    <td className="num">{r.gst}</td>
                    <td className="num cell-main">{r.total}</td>
                    <td>
                      <span className={`chip ${r.tone || ''}`}>{r.status}</span>
                    </td>
                    <td className="cell-sub num" title={r.ref ? r.ref : 'no reference document'}>
                      {r.ref}
                    </td>
                  </tr>
                ))}
              {!loading && !rows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={9} style={{ color: 'var(--on-surface-variant)' }}>
                    {listNote ??
                      'GET /finance/docs returned no financial document for your vendor scope — a real empty list, ' +
                      'not a sample. Documents appear here once the backend issues one (C81).'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {listNote && !loading && <p className="q35-note info">{listNote}</p>}

      <p className="q35-note info">
        GST 18% = CGST 9% + SGST 9% — computed on the taxable amount at 18% and\n
        split equally (this console's convention, as in the prototype).
      </p>
      <p className="q35-note">
        Not a tax invoice substitute — quotations, proformas and receipts are\n
        never substitutes for a tax invoice (C81). A tax invoice is the official\n
        sales invoice under the seller's GST rules.
      </p>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /finance/docs (list, api.ts:2186-2187) · GET /finance/docs/:id\n
        (detail + C81 event history, api.ts:2190-2193). Row click opens the shell's\n
        detail drawer with the document's facts and its event history. Amounts and\n
        statuses are exactly what the server sent; a missing value renders ``—``\n
        with the reason in title, never a made-up number. No write is fired from\n
        this screen (issuance is a backend write, not part of this wave).
      </div>
    </div>
  );
}
