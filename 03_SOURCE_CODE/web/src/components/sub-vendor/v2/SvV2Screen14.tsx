'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  vendorApi,
  type SvQuoteDetail,
  type SvQuoteDetailMeta,
  type SvQuoteItem,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **14 Quote builder** (prototype nav 15).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'p-quotes', label: 'Quote builder', icon: 'receipt' }`
 *   (sv2Routes.ts:51, alias `quotes: 'p-quotes'` :92) · doc key `"Vendor-Quote"`
 *   (SV_PROTO_ROUTE) · body = the embedded `SV_PROTO["Vendor-Quote"]` document.
 *   Block for block:
 *   header  back arrow · `Quote` + mono quote no + `Draft` chip (g-mute) ·
 *           sub-line `<school> · <project>` · right: `Preview PDF` (b2, eye) +
 *           `Send quote` (b1, send)
 *   main card (radius 18, padding 28/30), three blocks:
 *     `From` (lbl) / vendor name 15px700 / address 13px / `GSTIN …` mono 12px
 *     `Bill to` (lbl) / school name / address / `GSTIN …`
 *     right: `Issued` → date · `Valid until` → date · `Tax` → chip
 *            `Intra-state · CGST + SGST` (g-info, height 20)
 *     items grid `.li` = `minmax(0,3fr) 80px 100px 80px 110px`, header `.lbl`
 *       uppercase 11px: Item / Qty / Unit price / Discount / Amount, numbers
 *       right-aligned mono, editable values dashed (`.ed`)
 *     `+ Add item or charge` (dashed bottom, 14px 600)
 *     bottom row (border-top): left `Payment terms` + 50%/50% chips + hint,
 *       right (min 300) totals: Subtotal / CGST 9% / SGST 9% / Total 18px800 /
 *       `Advance due on order` 13px
 *   aside (max 360): card `Quote journey` (17px700) with 5 `.st` steps
 *     (26px circle + connector, active = filled #4F5BFF + ring animation) and
 *     the lock card "Once the school accepts, prices can't change…".
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`):
 *   GET  /vendor/quotes                    subVendorApi.quotes      (api.ts:716)
 *        vendor.controller.ts:129 → vendor.service.ts:402 — 200
 *        `{data:null, meta:{reason:'no_quotes'}}` when the vendor has none.
 *   GET  /vendor/quotes/:quoteId           subVendorApi.quoteDetail (api.ts:742)
 *        contract: `{data:{…,items,updated_at}, meta:{…Reason}}`,
 *        unknown id → `{data:null, meta:{reason:'QUOTE_NOT_FOUND'}}`.
 *        **VERIFIED LIVE**: 200 with the quote + its `quote_items` rows and
 *        meta `itemsSource/taxReason/discountReason/gstinReason/
 *        validUntilReason/advanceReason`; a bogus id answers
 *        `QUOTE_NOT_FOUND`. Every `null` it sends renders `—` here.
 *   GET  /vendor/projects                  subVendorApi.projects    (api.ts:700)
 *        — the project picker for a new draft quote.
 *   POST /projects/:projectId/quotes       api.createQuote          (api.ts:326)
 *        orders.controller.ts:10 @RequireScope('vendor') → 201
 *        `{data:{quote_id,status:'draft'}}` (orders.service.ts:65-79).
 *   POST /quotes/:quoteId/accept           subVendorApi.acceptQuote (api.ts:753 — added to api.ts,
 *        but NOT called from screen 14 UI; accept is a school-side action via POST /client/quotes/:id/accept,
 *        orders.controller.ts:17 — draft|sent → accepted; 404 QUOTE_NOT_FOUND.)
 *
 * HONEST GAPS (`—`, never a sample number):
 *   · per-line discount — no column (`meta.discountReason`)
 *   · `Tax` chip + CGST/SGST rows — only when `meta.taxRatePct` arrives
 *     (`meta.taxReason`)
 *   · `Valid until` (`meta.validUntilReason`) · `Advance due on order`
 *     (`meta.advanceReason`) · GSTIN From/Bill to (`meta.gstinReason`)
 *   · `Payment terms` — no field on a quote at all (no meta reason exists)
 *   · `Preview PDF` — no PDF route · `Send quote` — no send route (grep: only
 *     accept exists). Both render as locked buttons with the ask in `title`
 *     and explain it on click; neither fires a request.
 */

type QuoteRow = {
  id: string;
  project_id: string | null;
  project_name: string | null;
  client_name: string | null;
  version: number;
  status: string | null;
  total_amount: number | null;
  currency: string;
  accepted_at: string | null;
  created_at: string | null;
};

type DraftRow = { description: string; qty: string; unit_price: string };

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:565-573) — that lock means a PERMISSION block, not a data
 *  state, so a busy / no-route button stays enabled with an honest guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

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

/** `₹1,02,359` — Indian grouping, the prototype's own money format. */
function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  const s = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);
  return `₹${s}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** The prototype's chip map (:29): draft g-mute, sent g-info, accepted g-ok,
 *  rejected g-warn, expired g-mute. */
function statusChip(s: string | null | undefined) {
  switch (s) {
    case 'draft':
      return <span className="chip">Draft</span>;
    case 'sent':
      return <span className="chip info">Sent</span>;
    case 'accepted':
      return <span className="chip success">Accepted</span>;
    case 'rejected':
      return <span className="chip warn">Rejected</span>;
    case 'expired':
      return <span className="chip">Expired</span>;
    default:
      return <span className="chip">—</span>;
  }
}

/** Quote journey (:72-76). Active step = the quote's own status. */
function activeStep(status: string | null | undefined): number {
  if (status === 'draft') return 1;
  if (status === 'sent') return 2;
  if (status === 'accepted') return 4;
  return 1;
}

const JOURNEY: { title: string; sub?: (expires: string) => string }[] = [
  { title: 'Draft', sub: () => "You're editing now" },
  { title: 'Sent', sub: () => 'Email, WhatsApp or link' },
  { title: 'Viewed by school' },
  { title: 'Accepted · prices locked', sub: (expires) => `or rejected, or expires ${expires}` },
  { title: 'Turned into a print order', sub: () => 'A separate step you confirm' },
];

/**
 * Screen-local CSS, injected with the component.
 *
 * `src/styles/subvendor_v2_shell.css` is NOT imported by any page (grep: 0
 * `import … .css` hits; the only global sheets are `app/globals.css` +
 * `styles/m3_console.css` via `app/layout.tsx`), so a rule written there never
 * reaches the browser. Keeping this screen's rules in its own file is the only
 * way they actually load — same reason the shell carries its frame CSS inline.
 *
 * Values are the prototype document's own CSS block:
 *   .li   grid minmax(0,3fr) 80px 100px 80px 110px / gap 12 / padding 12 0 /
 *         border-top #EEF0F5 / font 14
 *   .ed   border-bottom 1px dashed #C5CAD6
 *   .tot  flex / space-between / 14 / padding 6 0
 *   .st   26px circle + 2px connector, `ring` keyframes
 *   .card radius 18 / padding 28 30
 */
const Q14_CSS = `
.q14-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q14-mono, .mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q14-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q14-grid { display: grid; grid-template-columns: minmax(0, 3fr) 80px 100px 80px 110px; gap: 12px; align-items: center; padding: 12px 0; border-top: 1px solid var(--outline-variant); font-size: 14px; }
.q14-grid.q14-head { border-top: 0; padding-top: 0; padding-bottom: 12px; }
.q14-n { text-align: right; }
.q14-ed { border-bottom: 1px dashed var(--outline); padding-bottom: 1px; }
.q14-tot { display: flex; justify-content: space-between; font-size: 14px; padding: 6px 0; }
.q14-st { display: flex; gap: 14px; position: relative; padding-bottom: 18px; }
.q14-st .d { width: 26px; height: 26px; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; position: relative; z-index: 1; font-size: 11px; font-weight: 700; background: var(--surface-container-lowest, #fff); border: 2px solid var(--outline-variant); box-sizing: border-box; color: var(--on-surface-variant); }
.q14-st .d.on { background: var(--primary); border-color: var(--primary); color: var(--on-primary); animation: q14ring 1.6s ease-out infinite; }
.q14-st .l { position: absolute; left: 12px; top: 26px; bottom: 0; width: 2px; background: var(--outline-variant); }
.q14-lock { flex: none; margin-top: 1px; color: var(--primary); }
@keyframes q14ring { 0% { box-shadow: 0 0 0 0 rgba(91, 92, 240, .45); } 100% { box-shadow: 0 0 0 10px rgba(91, 92, 240, 0); } }
@media (max-width: 900px) { .q14-grid { grid-template-columns: minmax(0, 2fr) 56px 84px 64px 92px; gap: 8px; font-size: 13px; } }
`;

export default function SvV2Screen14({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  /* ------------------------------------------------------------- list state */
  const [rows, setRows] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [selId, setSelId] = useState<string | null>(null);

  /* ----------------------------------------------------------- detail state */
  const [detail, setDetail] = useState<SvQuoteDetail | null>(null);
  const [dmeta, setDmeta] = useState<SvQuoteDetailMeta | null>(null);
  const [detailGap, setDetailGap] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  /* ---------------------------------------------------------- context state */
  const [vendorName, setVendorName] = useState<string | null>(null);
  const [projects, setProjects] = useState<
    { id: string; client_id: string | null; client_name: string | null; name: string | null }[]
  >([]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* --------------------------------------------- new draft quote (the editor) */
  const [panelOpen, setPanelOpen] = useState(false);
  const [fProject, setFProject] = useState('');
  const [draft, setDraft] = useState<DraftRow[]>([{ description: '', qty: '', unit_price: '' }]);

  /* ------------------------------------------------------------------ load */
  const loadList = useCallback(async (token: string, keep?: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.quotes(token);
      const data = Array.isArray(res.data) ? (res.data as QuoteRow[]) : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /vendor/quotes answered 200 with meta.reason “${res.meta.reason}” — this vendor has no quote yet.`
          : null,
      );
      setSelId((cur) => (cur && data.some((r) => r.id === cur) ? cur : keep ?? data[0]?.id ?? null));
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /vendor/quotes failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async (token: string, quoteId: string) => {
    setDetailLoading(true);
    setDetail(null);
    setDmeta(null);
    setDetailGap(null);
    try {
      const r = await subVendorApi.quoteDetail(token, quoteId);
      setDmeta(r.meta ?? null);
      if (!r.data) {
        setDetailGap(
          `GET /vendor/quotes/${quoteId.slice(0, 8)}… answered ${r.meta?.reason ?? 'no data'} — ` +
            'the line items and totals are not available, so they render —.',
        );
        return;
      }
      setDetail(r.data);
    } catch (e) {
      setDetailGap(
        `${errText(e, `GET /vendor/quotes/${quoteId.slice(0, 8)}… failed`)} — the single-quote read failed, so the ` +
          'line items, tax and validity render — instead of a made-up document.',
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load quotes.');
      setLoading(false);
      return;
    }
    void loadList(token);
    void (async () => {
      try {
        const p = await subVendorApi.profile(token);
        const d = (p as { data?: { vendor?: { name?: string | null } } }).data;
        setVendorName(d?.vendor?.name ?? null);
      } catch {
        setVendorName(null);
      }
    })();
    void (async () => {
      try {
        const p = await subVendorApi.projects(token);
        setProjects(Array.isArray(p.data) ? p.data : []);
      } catch {
        setProjects([]);
      }
    })();
  }, [loadList]);

  /* detail follows the selection (a real read per quote) */
  useEffect(() => {
    const token = getToken();
    if (!token || !selId) {
      setDetail(null);
      setDmeta(null);
      setDetailGap(null);
      return;
    }
    void loadDetail(token, selId);
  }, [selId, loadDetail]);

  /* ---------------------------------------------------------------- derived */
  const sel = useMemo(() => rows.find((r) => r.id === selId) ?? null, [rows, selId]);

  const items: SvQuoteItem[] = useMemo(
    () => (detail && Array.isArray(detail.items) ? detail.items : []),
    [detail],
  );

  /** Subtotal: the server's own `meta.subtotal`, else the sum of the real line
   *  amounts (never a made-up number; `—` when there is nothing to add). */
  const subtotal = useMemo(() => {
    if (typeof dmeta?.subtotal === 'number') return dmeta.subtotal;
    if (!items.length) return null;
    const sum = items.reduce((acc, it) => {
      const amt =
        typeof it.amount === 'number'
          ? it.amount
          : typeof it.qty === 'number' && typeof it.unit_price === 'number'
            ? it.qty * it.unit_price
            : null;
      return amt === null ? acc : acc + amt;
    }, 0);
    return sum;
  }, [dmeta, items]);

  const taxRate = typeof dmeta?.taxRatePct === 'number' ? dmeta.taxRatePct : null;
  const halfTax = taxRate !== null && subtotal !== null ? (subtotal * taxRate) / 200 : null;

  const expires = '—'; /* no valid_until column exists (meta.validUntilReason) */
  const active = activeStep(sel?.status ?? null);

  const liveSubtotal = useMemo(
    () =>
      draft.reduce((acc, r) => {
        const q = Number(r.qty);
        const p = Number(r.unit_price);
        if (!r.description.trim() || !Number.isFinite(q) || !Number.isFinite(p)) return acc;
        return acc + q * p;
      }, 0),
    [draft],
  );
  const usableRows = draft.filter(
    (r) => r.description.trim() && Number(r.qty) > 0 && Number.isFinite(Number(r.unit_price)),
  );

  /* ---------------------------------------------------------------- actions */
  const lockedSay = (what: string, why: string) => {
    setError(null);
    setNote(null);
    setGap(`${what} — ${why}`);
  };

  const openNewQuote = (projectId?: string) => {
    setError(null);
    setNote(null);
    setGap(null);
    setFProject(projectId ?? sel?.project_id ?? projects[0]?.id ?? '');
    setDraft([{ description: '', qty: '', unit_price: '' }]);
    setPanelOpen(true);
  };

  const addRow = () => {
    setError(null);
    setNote(null);
    setGap(null);
    if (!panelOpen) openNewQuote();
    setDraft((d) => [...d, { description: '', qty: '', unit_price: '' }]);
  };

  const doCreate = () => {
    const token = getToken();
    if (!token || busy) return;
    if (!fProject) {
      setError(
        'Pick a project first — POST /projects/:projectId/quotes needs one, and GET /vendor/projects returned ' +
          'no project for this vendor account.',
      );
      return;
    }
    if (!usableRows.length) {
      setError('Add at least one line with a description, a quantity and a unit price — nothing is sent otherwise.');
      return;
    }
    const body = {
      total_amount: liveSubtotal,
      items: usableRows.map((r) => ({
        description: r.description.trim(),
        qty: Number(r.qty),
        unit_price: Number(r.unit_price),
      })),
    };
    onSheet(
      'Create draft quote',
      `${dash(projects.find((p) => p.id === fProject)?.name ?? sel?.project_name)} · ${inr(liveSubtotal)}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = (await vendorApi.createQuote(token, fProject, body)) as unknown as {
              data?: { quote_id?: string; status?: string };
            };
            const newId = res.data?.quote_id ?? null;
            setNote(
              `The server created quote ${newId ? newId.slice(0, 8) + '…' : '—'} with status ` +
                `“${res.data?.status ?? 'draft'}” (POST /projects/${fProject.slice(0, 8)}…/quotes, 201).`,
            );
            setPanelOpen(false);
            setDraft([{ description: '', qty: '', unit_price: '' }]);
            await loadList(token, newId ?? undefined);
            if (newId) setSelId(newId);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'PROJECT_NOT_FOUND'
                ? `${errText(e, 'POST /projects/:projectId/quotes failed')} — that project is not on this vendor account. Nothing was created.`
                : errText(e, 'POST /projects/:projectId/quotes failed'),
            );
          } finally {
            setBusy(false);
          }
        })();
      },
      `POST /projects/${fProject.slice(0, 8)}…/quotes with ${JSON.stringify(body)}. The server inserts the quote ` +
        '(status draft) and its quote_items rows (orders.service.ts:65-79) and answers 201.',
      'Sending the quote to the server…',
    );
  };

  /* ----------------------------------------------------------------- render */
  const cardStyle = { padding: '28px 30px', borderRadius: 18 } as const;

  return (
    <div>
      <style>{Q14_CSS}</style>
      <div className="page-head">
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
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
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>Quote</h1>
              <span
                className="mono"
                style={{ fontSize: 14, color: 'var(--on-surface-variant)' }}
                title="The quote id (no quote_no column exists, so the id prefix is the document number)"
              >
                {sel ? `#${sel.id.slice(0, 8)}` : '—'}
              </span>
              {statusChip(sel?.status)}
              {sel && typeof sel.version === 'number' && (
                <span className="chip" title="quotes.version">
                  v{sel.version}
                </span>
              )}
            </div>
            <p>{sel ? `${dash(sel.client_name)} · ${dash(sel.project_name)}` : 'No quote selected'}</p>
          </div>
        </div>

        <div className="head-actions">
          <select
            value={selId ?? ''}
            onChange={(e) => {
              setGap(null);
              setError(null);
              setNote(null);
              setSelId(e.target.value || null);
            }}
            aria-label="Pick a quote"
            className="btn btn-outline"
            style={{ minHeight: 40, padding: '0 12px', maxWidth: 280 }}
          >
            <option value="">{loading ? 'Loading quotes…' : rows.length ? 'Pick a quote' : 'No quotes yet'}</option>
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {`${dash(r.project_name)} · v${r.version} · ${dash(r.status)} · ${inr(r.total_amount)}`}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-disabled={busy ? true : undefined}
            style={busy ? OFF : undefined}
            onClick={() => (busy ? setError('Wait for the current write to finish.') : openNewQuote())}
          >
            <Icon name="plus" size={16} />
            New quote
          </button>

          <button
            type="button"
            className="btn btn-outline"
            data-a11="1"
            aria-disabled="true"
            title="no quote PDF route (backend ask)"
            onClick={() => lockedSay('Preview PDF', 'no quote PDF route (backend ask)')}
          >
            <Icon name="eye" size={16} />
            Preview PDF
          </button>

          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled="true"
            title="no send-quote route (backend ask)"
            onClick={() => lockedSay('Send quote', 'no send-quote route (backend ask)')}
          >
            Send quote
            <Icon name="send" size={16} />
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {note && !error && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="check" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}
      {gap && !error && !note && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}

      {/* ------------------------------------------------ new draft quote editor */}
      {panelOpen && (
        <section className="card" style={{ padding: 20, marginTop: 12 }} aria-label="New draft quote">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
            <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
              New draft quote
            </h2>
            <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={() => setPanelOpen(false)}>
              Close
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', marginBottom: 12 }}>
            <label className="field" style={{ minWidth: 300, flex: '1 1 300px' }}>
              <span className="lbl">Project</span>
              <select value={fProject} onChange={(e) => setFProject(e.target.value)} aria-label="Project">
                <option value="">{projects.length ? 'Pick a project' : 'GET /vendor/projects returned none'}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {`${dash(p.name)} · ${dash(p.client_name)}`}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {draft.map((r, i) => (
              <div
                key={i}
                style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}
                aria-label={`Line ${i + 1}`}
              >
                <label className="field" style={{ minWidth: 260, flex: '1 1 260px' }}>
                  <span className="lbl">Item {i + 1}</span>
                  <input
                    autoComplete="off"
                    value={r.description}
                    aria-label={`Description ${i + 1}`}
                    placeholder="e.g. PVC student ID card"
                    onChange={(e) =>
                      setDraft((d) => d.map((x, j) => (j === i ? { ...x, description: e.target.value } : x)))
                    }
                  />
                </label>
                <label className="field" style={{ width: 90 }}>
                  <span className="lbl">Qty</span>
                  <input
                    inputMode="numeric"
                    value={r.qty}
                    aria-label={`Quantity ${i + 1}`}
                    onChange={(e) => setDraft((d) => d.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))}
                  />
                </label>
                <label className="field" style={{ width: 120 }}>
                  <span className="lbl">Unit price</span>
                  <input
                    inputMode="decimal"
                    value={r.unit_price}
                    aria-label={`Unit price ${i + 1}`}
                    onChange={(e) =>
                      setDraft((d) => d.map((x, j) => (j === i ? { ...x, unit_price: e.target.value } : x)))
                    }
                  />
                </label>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  data-a11="1"
                  aria-label={`Remove line ${i + 1}`}
                  onClick={() => setDraft((d) => (d.length === 1 ? [{ description: '', qty: '', unit_price: '' }] : d.filter((_, j) => j !== i)))}
                >
                  <Icon name="trash" size={14} />
                </button>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', marginTop: 14 }}>
            <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={addRow}>
              <Icon name="plus" size={14} />
              Add item or charge
            </button>
            <span className="q14-tot" style={{ marginLeft: 'auto', minWidth: 220, gap: 16, padding: 0 }}>
              <span style={{ color: 'var(--on-surface-variant)' }}>Subtotal (live)</span>
              <span className="mono">{inr(liveSubtotal, 2)}</span>
            </span>
            <button
              type="button"
              className="btn btn-primary"
              data-a11="1"
              aria-disabled={busy ? true : undefined}
              style={busy ? OFF : undefined}
              onClick={() => (busy ? setError('Wait for the current write to finish.') : doCreate())}
            >
              <Icon name="check" size={16} />
              Create draft quote
            </button>
          </div>
          <div className="hint" style={{ marginTop: 10 }}>
            POST /projects/:projectId/quotes writes the quote (status draft) and its quote_items rows. There is no
            add-line route, so rows added to an existing quote are saved as a new draft for the same project.
          </div>
        </section>
      )}

      {/* ---------------------------------------------------- the quote document */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', marginTop: 18 }}>
        <section className="q14-card" style={{ ...cardStyle, flex: '999 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {!sel && (
            <div className="empty">
              <Icon name="receipt" size={36} />
              <div className="empty-title">{loading ? 'Loading quotes…' : 'No quote yet'}</div>
              <div>
                {listNote ??
                  'GET /vendor/quotes returned no quote for this vendor account — a real empty list, not a sample. Create the first draft with New quote.'}
              </div>
              <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => openNewQuote()}>
                <Icon name="plus" size={14} />
                New quote
              </button>
            </div>
          )}

          {sel && (
            <>
              {/* 1 — From / Bill to / Issued·Valid until·Tax */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <div className="lbl">From</div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{dash(vendorName)}</div>
                  <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                    <span title="GET /vendor/profile returns no address column">—</span>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    <span title={dmeta?.gstinReason ?? 'no GSTIN column on vendors/quotes (backend ask)'}>
                      GSTIN {dash(null)}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <div className="lbl">Bill to</div>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{dash(sel.client_name)}</div>
                  <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                    <span title="no address column on clients">—</span>
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                    <span title={dmeta?.gstinReason ?? 'no GSTIN column on clients/quotes (backend ask)'}>
                      GSTIN {dash(null)}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18 }}>
                    <span style={{ color: 'var(--on-surface-variant)' }}>Issued</span>
                    <span className="q14-ed">{fmtDate(sel.created_at)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18 }}>
                    <span style={{ color: 'var(--on-surface-variant)' }}>Valid until</span>
                    <span
                      className="q14-ed"
                      title={dmeta?.validUntilReason ?? 'no valid_until column on quotes (backend ask)'}
                    >
                      —
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 18, alignItems: 'center' }}>
                    <span style={{ color: 'var(--on-surface-variant)' }}>Tax</span>
                    {taxRate !== null ? (
                      <span className="chip info" style={{ height: 20 }}>
                        Intra-state · CGST + SGST
                      </span>
                    ) : (
                      <span className="chip" style={{ height: 20 }} title={dmeta?.taxReason ?? 'no tax rate on the quote (backend ask)'}>
                        —
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 2 — items grid */}
              <div>
                <div style={{ overflowX: 'auto' }}>
                  <div style={{ minWidth: 460 }}>
                    <div className="q14-grid q14-head">
                      <span className="lbl" style={{ margin: 0 }}>
                        Item
                      </span>
                      <span className="lbl q14-n" style={{ margin: 0 }}>
                        Qty
                      </span>
                      <span className="lbl q14-n" style={{ margin: 0 }}>
                        Unit price
                      </span>
                      <span className="lbl q14-n" style={{ margin: 0 }}>
                        Discount
                      </span>
                      <span className="lbl q14-n" style={{ margin: 0 }}>
                        Amount
                      </span>
                    </div>

                    {detailLoading && <div className="hint">Loading the quote document…</div>}

                    {!detailLoading && items.length === 0 && (
                      <div className="hint" style={{ paddingTop: 10 }}>
                        {detailGap
                          ? detailGap
                          : 'No line items on this quote yet.'}
                      </div>
                    )}

                    {items.map((it) => (
                      <div key={it.id} className="q14-grid">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600 }}>{dash(it.description)}</div>
                          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                            {dmeta?.itemsSource ? `source: ${dmeta.itemsSource}` : 'quote_items row'}
                          </div>
                        </div>
                        <span className="q14-n mono q14-ed">{typeof it.qty === 'number' ? it.qty.toLocaleString('en-IN') : '—'}</span>
                        <span className="q14-n mono q14-ed">{inr(it.unit_price, 2)}</span>
                        <span
                          className="q14-n"
                          style={{ color: 'var(--on-surface-variant)' }}
                          title={dmeta?.discountReason ?? 'no discount column on quote_items (backend ask)'}
                        >
                          —
                        </span>
                        <span className="q14-n mono" style={{ fontWeight: 600 }}>
                          {inr(
                            typeof it.amount === 'number'
                              ? it.amount
                              : typeof it.qty === 'number' && typeof it.unit_price === 'number'
                                ? it.qty * it.unit_price
                                : null,
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  data-a11="1"
                  className="btn btn-text btn-sm"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    marginTop: 10,
                    fontSize: 14,
                    fontWeight: 600,
                    minHeight: 34,
                    padding: '0 2px',
                  }}
                  onClick={addRow}
                >
                  <Icon name="plus" size={16} />
                  Add item or charge
                </button>
              </div>

              {/* 3 — payment terms + totals */}
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 24,
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                  borderTop: '1px solid var(--outline-variant)',
                  paddingTop: 18,
                }}
              >
                <div style={{ maxWidth: 360, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="lbl">Payment terms</div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <span
                      className="chip"
                      style={{ height: 30, padding: '0 12px' }}
                      title="no payment-terms field on a quote (backend ask)"
                    >
                      —
                    </span>
                  </div>
                  <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--on-surface-variant)' }}>
                    No payment-terms field is stored on a quote yet, so this renders —. Once the field exists the
                    vendor default (within the limits set by EdumID) shows here and can be changed for this quote.
                  </div>
                </div>

                <div style={{ minWidth: 300, width: 300, flex: 'none', maxWidth: 360 }}>
                  <div className="q14-tot">
                    <span style={{ color: 'var(--on-surface-variant)' }}>Subtotal</span>
                    <span className="mono">{inr(subtotal)}</span>
                  </div>
                  <div className="q14-tot">
                    <span style={{ color: 'var(--on-surface-variant)' }}>
                      {taxRate !== null ? `CGST ${taxRate / 2}%` : 'CGST 9%'}
                    </span>
                    <span
                      className="mono"
                      title={taxRate === null ? (dmeta?.taxReason ?? 'no tax rate on the quote (backend ask)') : undefined}
                    >
                      {inr(halfTax)}
                    </span>
                  </div>
                  <div className="q14-tot">
                    <span style={{ color: 'var(--on-surface-variant)' }}>
                      {taxRate !== null ? `SGST ${taxRate / 2}%` : 'SGST 9%'}
                    </span>
                    <span
                      className="mono"
                      title={taxRate === null ? (dmeta?.taxReason ?? 'no tax rate on the quote (backend ask)') : undefined}
                    >
                      {inr(halfTax)}
                    </span>
                  </div>
                  <div
                    className="q14-tot"
                    style={{
                      borderTop: '1px solid var(--outline-variant)',
                      marginTop: 6,
                      paddingTop: 12,
                      fontSize: 18,
                      fontWeight: 800,
                    }}
                  >
                    <span className="q14-h">Total</span>
                    <span className="q14-h" title={`quotes.total_amount · ${sel.currency}`}>
                      {inr(sel.total_amount)}
                    </span>
                  </div>
                  <div className="q14-tot" style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                    <span>Advance due on order</span>
                    <span
                      className="mono"
                      title={dmeta?.advanceReason ?? 'no advance / payment-terms column on quotes (backend ask)'}
                    >
                      —
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ---------------------------------------------------------------- aside */}
        <aside style={{ flex: '1 1 320px', maxWidth: 360, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="q14-card" style={{ padding: 20 }} aria-label="Quote journey">
            <div className="q14-h" style={{ fontSize: 17, fontWeight: 700, marginBottom: 16 }}>
              Quote journey
            </div>
            {JOURNEY.map((s, i) => {
              const n = i + 1;
              const on = n === active;
              return (
                <div key={s.title} className="q14-st" style={{ paddingBottom: n === JOURNEY.length ? 0 : 18 }}>
                  <span className={`d${on ? ' on' : ''}`}>{n}</span>
                  {n !== JOURNEY.length && <span className="l" />}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: on ? 700 : 600,
                        color: on ? 'var(--primary)' : undefined,
                      }}
                    >
                      {s.title}
                    </div>
                    {s.sub && (
                      <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{s.sub(expires)}</div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="hint" style={{ marginTop: 12 }}>
              Active step follows the quote's real status ({dash(sel?.status)}).
            </div>
          </section>

          <section className="q14-card" style={{ padding: 18, display: 'flex', gap: 12 }} aria-label="Price lock">
            <Icon name="lock" size={20} className="q14-lock" />
            <div style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--on-surface-variant)' }}>
              Once the school accepts, prices can&apos;t change. Any edit after that creates{' '}
              <strong style={{ color: 'var(--on-surface)' }}>version 2</strong> for fresh acceptance.
            </div>
          </section>
        </aside>
      </div>

      {sel && (
        <div className="hint" style={{ marginTop: 12 }}>
          Real reads: GET /vendor/quotes (list) · GET /vendor/quotes/:id (the quote with its quote_items) ·
          GET /vendor/projects. Real writes: POST /projects/:projectId/quotes. Preview PDF and Send quote have no
          route, so they stay locked.
        </div>
      )}
    </div>
  );
}
