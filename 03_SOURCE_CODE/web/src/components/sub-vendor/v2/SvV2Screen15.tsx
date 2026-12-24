'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  vendorApi,
  type SvProofRow,
  type SvQuoteDetail,
  type SvQuoteDetailMeta,
  type SvQuoteItem,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **15 Print order wizard** — the prototype's
 * live nav number is **16** (`15` is Quote builder; read off the running
 * `#sv-nav`, the same off-by-one the skill warns about). The route is the LAST
 * step of the wizard.
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'printorder', label: 'Print order wizard', icon: 'printer' }`
 *   (sv2Routes.ts:52) · doc key `"Vendor-PrintOrder"` (SV_PROTO_ROUTE :2538) ·
 *   body = the embedded `SV_PROTO["Vendor-PrintOrder"]` document (step 5
 *   "Review" of the 5-step wizard). Block for block:
 *   header  back arrow · `New print order` + sub-line `<school> · from quote
 *           <mono>Q-…</mono>` · right: `<ol>` stepper `Details · Product ·
 *           Config · Photos and quantity · Review` — done = green ✓ circle
 *           (#0E9F6E) + green label, active = filled primary circle + `ring`
 *           animation, 22px connector bars
 *   main card (radius 18, padding 22) `What will be printed` + chip
 *           `Snapshot saved with the order` · two 84×132 card mock-ups
 *           (front bar/photo/name bars, back text bars) · `.kv` rows
 *           Product / Card / Templates / Proof (green ✓ line)
 *   card    `Quantities` — auto-fit 180px tiles (bg #F5F6FA, label 12px,
 *           value 24px800) + the highlighted `Total cards` tile (#EEF0FF,
 *           primary) + a 13px check line under it
 *   card    `Payment` + mono `Total ₹…` — two tiles: `50% advance`
 *           (border 1.5px #F59E0B, bg #FFFBF4, chip g-warn `Awaiting payment`,
 *           24px800 amount, `Needed before production`, link `Send payment
 *           link →`) and `50% balance` (1px outline, chip g-mute `Later`,
 *           `Needed before dispatch`)
 *   aside (max 380) card `Before you confirm` with 5 `.ck` rows (22px circle:
 *           green ✓, or amber `!`), then the primary `Confirm print order`
 *           button (shadow), then a card holding the locked `Release to
 *           production` button + its 12px note.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`). Every one below was called live on :3000 on 2026-12-24:
 *   GET  /vendor/print-jobs        subVendorApi.printJobs (api.ts:610) — 200
 *        `[{order_id,order_no,status,project_id,project_name,product_kind,
 *        client_id,client_name,confirmed_at,released_at,created_at,
 *        job_count}] + meta.reason` (vendor.controller.ts:115 →
 *        vendor.service.ts:314). The order already made for a project is read
 *        from here, so Confirm never fires twice.
 *   GET  /vendor/quotes            subVendorApi.quotes (api.ts:716) — 200, the
 *        quote picker (a print order is always built "from quote").
 *   GET  /vendor/quotes/:quoteId   subVendorApi.quoteDetail (api.ts:742) — 200
 *        `{data:{…,items,updated_at},meta:{itemsSource,subtotal,taxReason,
 *        discountReason,gstinReason,validUntilReason,advanceReason}}`.
 *   GET  /clients/:id/students/roster-counts  subVendorApi.rosterCounts
 *        (api.ts:583) — 200, the real per-class quantities.
 *   GET  /clients/:id/templates    subVendorApi.clientTemplates (api.ts:641) —
 *        200, the real templates row of the printed card.
 *   GET  /vendor/proofs            subVendorApi.proofs (api.ts:760) — 200
 *        `{data:null,meta:{reason:'no_proofs'}}` when the vendor has none.
 *   POST /projects/:projectId/print-orders  vendorApi.createPrintOrder
 *        (api.ts:334) — orders.controller.ts:33 @RequireScope('vendor') →
 *        orders.service.ts:115: needs `quote.status === 'accepted'` (else 400
 *        `QUOTE_NOT_ACCEPTED`), 404 `PROJECT_NOT_FOUND` / `QUOTE_NOT_FOUND`,
 *        answers `{data:{id,order_no,status:'confirmed'}}`.
 *   POST /print-orders/:orderId/release     vendorApi.releasePrintOrder
 *        (api.ts:341) — orders.service.ts:134: only from `confirmed` (else 400
 *        `BAD_STATE`), then `assertVerifiedAdvance` → 402/400
 *        `ADVANCE_NOT_VERIFIED` when the client has an issued invoice without a
 *        server-verified 50% advance (C69/C82/BR-090/BR-092); 404
 *        `ORDER_NOT_FOUND`. Mounted-proof: a bogus id answers exactly these
 *        codes (no write happened).
 *   GET  /vendor/orders            ❌ 404 — does not exist; the order list is
 *        /vendor/print-jobs.
 *
 * HONEST GAPS (`—` + the server's own `meta.*Reason` in `title`, never a
 * sample value):
 *   · `Card` line (CR80 / mm / sides / finish) — no such column on projects,
 *     quotes or print_orders.
 *   · Template class grouping `Primary (1–8)` — templates carry no class range;
 *     the row lists the client's real approved templates by name + version.
 *   · `50% advance` / `50% balance` amounts — payment terms are not stored on a
 *     quote (`meta.advanceReason`); the split itself is BR-092's server default,
 *     not a field, so both amounts render `—` and the advance chip reads
 *     `Not verified` (no payment row is exposed for a print order).
 *   · `Send payment link` — no route for it here (invoices own payments) → a
 *     locked button that explains the gap on click, never a fake success.
 *   · `N approved photos, M inactive students left out` — the photo/inactive
 *     split is not a column; only the real roster total is shown.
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

type PrintJob = {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_id: string | null;
  project_name: string | null;
  product_kind: string | null;
  client_id: string | null;
  client_name: string | null;
  confirmed_at: string | null;
  released_at: string | null;
  created_at: string | null;
  job_count: number;
  quote_id: string | null;
};

type RosterRow = { class_id: string; class_name: string; student_count: string | number };

type TemplateLite = {
  id: string;
  name: string;
  status: 'approved' | 'draft' | 'empty';
  latest_label: string | null;
  approved_label: string | null;
};

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a busy / not-yet button stays enabled with an honest guard. */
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
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

/** The prototype's 5 wizard steps (:29-35), in its own words. */
const STEPS = ['Details', 'Product', 'Config', 'Photos and quantity', 'Review'] as const;

/**
 * Screen-local CSS, injected with the component (same reason as screen 14:
 * `src/styles/subvendor_v2_shell.css` is imported by no page, so a rule written
 * there never reaches the browser).
 *
 * Values are the prototype document's own CSS block:
 *   .card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *   .kv    flex / space-between / gap 16 / padding 10px 0 / border-top
 *          #EEF0F5 / font 14
 *   .ck    flex / gap 10 / font 14 / padding 9px 0
 *   .ci    22px circle, `pop` keyframes
 *   .ws    flex / gap 8 / font 13 600 · .wd 26px circle
 *   `ring` 0 → 10px primary halo, 1.6s infinite
 */
const Q15_CSS = `
.q15-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q15-mono, .mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q15-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q15-kv { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-top: 1px solid var(--outline-variant); font-size: 14px; }
.q15-kv > span:first-child { color: var(--on-surface-variant); }
.q15-ck { display: flex; align-items: center; gap: 10px; font-size: 14px; padding: 9px 0; }
.q15-ci { width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; font-size: 12px; font-weight: 800; animation: q15pop .4s cubic-bezier(.2, .8, .2, 1.4) both; }
.q15-ws { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; white-space: nowrap; }
.q15-wd { width: 26px; height: 26px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; font-size: 11px; font-weight: 700; }
.q15-wd.on { background: var(--primary); color: var(--on-primary); animation: q15ring 1.6s ease-out infinite; }
.q15-wbar { width: 22px; height: 2px; flex: none; }
.q15-tile { padding: 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); min-width: 0; }
.q15-tile.hl { background: var(--primary-container, #EEF0FF); }
.q15-tile .t { font-size: 12px; color: var(--on-surface-variant); }
.q15-tile .v { font-size: 24px; font-weight: 800; margin-top: 4px; }
.q15-tile.hl .t, .q15-tile.hl .v { color: var(--primary); }
.q15-idc { width: 84px; height: 132px; border-radius: 10px; background: #fff; box-shadow: 0 14px 24px -14px rgba(14, 20, 34, .5), 0 0 0 1px rgba(14, 20, 34, .06); overflow: hidden; flex: none; }
.q15-bars { width: 84px; height: 132px; border-radius: 10px; background: #fff; box-shadow: 0 14px 24px -14px rgba(14, 20, 34, .5), 0 0 0 1px rgba(14, 20, 34, .06); padding: 12px; box-sizing: border-box; display: flex; flex-direction: column; gap: 6px; flex: none; }
.q15-bars span { height: 4px; border-radius: 3px; background: #C5CAD6; display: block; }
@keyframes q15up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@keyframes q15pop { 0% { transform: scale(0); } 100% { transform: scale(1); } }
@keyframes q15ring { 0% { box-shadow: 0 0 0 0 rgba(79, 91, 255, .45); } 100% { box-shadow: 0 0 0 10px rgba(79, 91, 255, 0); } }
.q15-in { animation: q15up .6s cubic-bezier(.2, .7, .2, 1) both; }
@media (max-width: 720px) { .q15-ws { font-size: 12px; } .q15-wbar { width: 12px; } }
`;

export default function SvV2Screen15({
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
  const [jobs, setJobs] = useState<PrintJob[]>([]);
  const [jobsNote, setJobsNote] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [rosterGap, setRosterGap] = useState<string | null>(null);
  const [templates, setTemplates] = useState<TemplateLite[]>([]);
  const [templatesGap, setTemplatesGap] = useState<string | null>(null);
  const [proofs, setProofs] = useState<SvProofRow[]>([]);
  const [proofsNote, setProofsNote] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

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

  const loadJobs = useCallback(async (token: string) => {
    try {
      const res = await subVendorApi.printJobs(token);
      setJobs(Array.isArray(res.data) ? (res.data as PrintJob[]) : []);
      setJobsNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /vendor/print-jobs answered 200 with meta.reason “${res.meta.reason}”.`
          : null,
      );
    } catch (e) {
      setJobs([]);
      setJobsNote(errText(e, 'GET /vendor/print-jobs failed'));
    }
  }, []);

  const loadProofs = useCallback(async (token: string) => {
    try {
      const res = await subVendorApi.proofs(token);
      setProofs(Array.isArray(res.data) ? (res.data as SvProofRow[]) : []);
      setProofsNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /vendor/proofs answered 200 with meta.reason “${res.meta.reason}” — no proof has been uploaded for this vendor yet.`
          : null,
      );
    } catch (e) {
      setProofs([]);
      setProofsNote(errText(e, 'GET /vendor/proofs failed'));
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
          `GET /vendor/quotes/${quoteId.slice(0, 8)}… answered “${r.meta?.reason ?? 'no data'}” — ` +
            'the line items and total are not available, so they render —.',
        );
        return;
      }
      setDetail(r.data);
    } catch (e) {
      setDetailGap(
        `${errText(e, `GET /vendor/quotes/${quoteId.slice(0, 8)}… failed`)} — the single-quote read failed, so the ` +
          'quantities and total render — instead of a made-up order.',
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const loadClientContext = useCallback(async (token: string, clientId: string) => {
    setRoster([]);
    setRosterGap(null);
    setTemplates([]);
    setTemplatesGap(null);
    try {
      const r = await subVendorApi.rosterCounts(token, clientId);
      const data = Array.isArray(r.data) ? (r.data as RosterRow[]) : [];
      setRoster(data);
      if (!data.length) {
        setRosterGap(
          'GET /clients/:id/students/roster-counts returned an empty list — this school has no class with a student yet, ' +
            'so there is no per-class quantity to print.',
        );
      }
    } catch (e) {
      setRosterGap(errText(e, 'GET /clients/:id/students/roster-counts failed'));
    }
    try {
      const t = await subVendorApi.clientTemplates(token, clientId);
      setTemplates(Array.isArray(t.data) ? (t.data as TemplateLite[]) : []);
    } catch (e) {
      setTemplatesGap(errText(e, 'GET /clients/:id/templates failed'));
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load the print order wizard.');
      setLoading(false);
      return;
    }
    void loadList(token);
    void loadJobs(token);
    void loadProofs(token);
  }, [loadList, loadJobs, loadProofs]);

  /* the quote's own project → its roster + templates (one real read each) */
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

  /* the quote's own project → its school → real roster counts + templates */
  useEffect(() => {
    const token = getToken();
    const projectId = selId ? (rows.find((r) => r.id === selId)?.project_id ?? null) : null;
    if (!token || !projectId) return;
    void (async () => {
      try {
        /* the client id comes from GET /vendor/projects, so the roster read is
           client-scoped and real (never guessed from the quote row) */
        const p = await subVendorApi.projects(token);
        const proj = (Array.isArray(p.data) ? p.data : []).find((x) => x.id === projectId);
        if (proj?.client_id) await loadClientContext(token, proj.client_id);
        else setRosterGap('GET /vendor/projects did not return this project, so its school (and the class counts) cannot be resolved — quantities render —.');
      } catch {
        setRosterGap('GET /vendor/projects failed — the school of this project could not be resolved, so the quantities render —.');
      }
    })();
  }, [selId, rows, loadClientContext]);

  /* ---------------------------------------------------------------- derived */
  const sel = useMemo(() => rows.find((r) => r.id === selId) ?? null, [rows, selId]);
  const items: SvQuoteItem[] = useMemo(
    () => (detail && Array.isArray(detail.items) ? detail.items : []),
    [detail],
  );

  /** The quote's real line total (`meta.subtotal`, else the sum of the rows). */
  const quoteTotal = useMemo(() => {
    if (typeof sel?.total_amount === 'number') return sel.total_amount;
    if (typeof dmeta?.subtotal === 'number') return dmeta.subtotal;
    if (!items.length) return null;
    return items.reduce((acc, it) => {
      const amt =
        typeof it.amount === 'number'
          ? it.amount
          : typeof it.qty === 'number' && typeof it.unit_price === 'number'
            ? it.qty * it.unit_price
            : null;
      return amt === null ? acc : acc + amt;
    }, 0);
  }, [sel, dmeta, items]);

  /** Cards the quote actually asks for (`quote_items.qty` sum), else null. */
  const quoteQty = useMemo(() => {
    if (!items.length) return null;
    const q = items.reduce((acc, it) => acc + (typeof it.qty === 'number' ? it.qty : 0), 0);
    return q > 0 ? q : null;
  }, [items]);

  /** Real roster total, from the per-class counts the server returned. */
  const rosterTotal = useMemo(() => {
    if (!roster.length) return null;
    return roster.reduce((acc, r) => acc + Number(r.student_count ?? 0), 0);
  }, [roster]);

  const qtyMatch = rosterTotal !== null && quoteQty !== null ? rosterTotal === quoteQty : null;

  const approvedTemplates = useMemo(() => templates.filter((t) => t.status === 'approved'), [templates]);

  /** The proof that belongs to this quote's project, newest version first. */
  const projectProofs = useMemo(
    () => proofs.filter((p) => sel?.project_id && p.project_id === sel.project_id),
    [proofs, sel],
  );
  const approvedProof = useMemo(
    () => [...projectProofs].sort((a, b) => b.version - a.version).find((p) => p.status === 'approved') ?? null,
    [projectProofs],
  );

  /** The print order already made for this project (GET /vendor/print-jobs).
     Match by quote_id first so a project with two quotes shows its own order;
     fall back to project_id for legacy orders that have no quote_id. */
  const order = useMemo(
    () => {
      if (!sel) return null;
      const byQuote = jobs.find((j) => j.quote_id === sel.id);
      if (byQuote) return byQuote;
      return jobs.find((j) => j.project_id === sel.project_id) ?? null;
    },
    [jobs, sel],
  );

  /* the prototype's stepper, driven by real data: a step is ✓ only when the
     thing it asks for actually exists on the server */
  const stepDone = useMemo(() => {
    const d = [false, false, false, false];
    d[0] = !!sel && !!sel.project_id; // Details — quote + project resolved
    d[1] = !!sel && (items.length > 0 || !!detail?.project_id); // Product
    d[2] = approvedTemplates.length > 0; // Config — an approved template
    d[3] = roster.length > 0; // Photos and quantity — real class counts
    return d;
  }, [sel, items, detail, approvedTemplates, roster]);

  /* ---------------------------------------------------------------- actions */
  const lockedSay = (what: string, why: string) => {
    setError(null);
    setNote(null);
    setGap(`${what} — ${why}`);
  };

  const guard = (fn: () => void, busyMsg: string) => {
    if (busyRef.current) {
      setError(busyMsg);
      return;
    }
    fn();
  };

  const doConfirm = () => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to confirm the print order.');
      return;
    }
    if (!sel) {
      setError('Pick a quote first — a print order is always confirmed from an accepted quote.');
      return;
    }
    if (!sel.project_id) {
      setError('This quote has no project_id, and POST /projects/:projectId/print-orders needs one.');
      return;
    }
    if (sel.status !== 'accepted') {
      setError(
        `The quote is “${dash(sel.status)}”, and the server only confirms a print order from an accepted quote ` +
          '(400 QUOTE_NOT_ACCEPTED, orders.service.ts:120). Accept the quote on the Quote builder screen first — nothing was sent.',
      );
      return;
    }
    if (order && (order.status === 'confirmed' || order.status === 'released')) {
      setError(
        `Project already has print order ${dash(order.order_no)} in status “${dash(order.status)}” ` +
          '(GET /vendor/print-jobs) — nothing was sent, so no duplicate order is created.',
      );
      return;
    }
    const projectId = sel.project_id;
    const quoteId = sel.id;
    onSheet(
      'Confirm print order',
      `${dash(sel.client_name)} · ${dash(sel.project_name)} · ${inr(quoteTotal)}`,
      () => {
        void (async () => {
          busyRef.current = true;
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = (await vendorApi.createPrintOrder(token, projectId, { quote_id: quoteId })) as unknown as {
              data?: { id?: string; order_no?: string; status?: string };
            };
            setNote(
              `The server created print order ${dash(res.data?.order_no)} in status “${dash(res.data?.status)}” ` +
                `(POST /projects/${projectId.slice(0, 8)}…/print-orders, 201). Release to production is the next step.`,
            );
            await loadJobs(token);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'QUOTE_NOT_ACCEPTED'
                ? `${errText(e, 'POST /projects/:projectId/print-orders failed')} — the quote must be accepted before a print order exists. Nothing was created.`
                : code === 'QUOTE_NOT_FOUND' || code === 'PROJECT_NOT_FOUND'
                  ? `${errText(e, 'POST /projects/:projectId/print-orders failed')} — that quote/project is not on this vendor account. Nothing was created.`
                  : errText(e, 'POST /projects/:projectId/print-orders failed'),
            );
          } finally {
            busyRef.current = false;
            setBusy(false);
          }
        })();
      },
      `POST /projects/${projectId.slice(0, 8)}…/print-orders with ${JSON.stringify({ quote_id: quoteId })}. ` +
        'The server inserts the print_orders row (status confirmed, confirmed_at now) and answers 201 with its id, order_no and status.',
      'Creating the print order…',
    );
  };

  const doRelease = () => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to release the order.');
      return;
    }
    if (!order) {
      lockedSay(
        'Release to production',
        'there is no print order for this project yet (GET /vendor/print-jobs) — confirm the print order first, ' +
          'exactly as the prototype note says.',
      );
      return;
    }
    if (order.status !== 'confirmed') {
      lockedSay(
        'Release to production',
        `print order ${dash(order.order_no)} is “${dash(order.status)}”, and the server releases only a confirmed order ` +
          '(400 BAD_STATE, orders.service.ts:138).',
      );
      return;
    }
    const orderId = order.order_id;
    onSheet(
      'Release to production',
      `${dash(order.order_no)} · ${dash(sel?.client_name)}`,
      () => {
        void (async () => {
          busyRef.current = true;
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = (await vendorApi.releasePrintOrder(token, orderId)) as unknown as {
              data?: { print_order_id?: string; job_id?: string; status?: string };
            };
            setNote(
              `Print order ${dash(order.order_no)} is “${dash(res.data?.status)}” and production job ` +
                `${res.data?.job_id ? `${res.data.job_id.slice(0, 8)}…` : '—'} was created ` +
                '(POST /print-orders/:orderId/release). The Production Manager checks the files and starts printing.',
            );
            await loadJobs(token);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'ADVANCE_NOT_VERIFIED'
                ? `${errText(e, 'POST /print-orders/:orderId/release failed')} — the client has an issued invoice and ` +
                  'the 50% advance (BR-092) is not server-verified yet, so release stays locked (C69/C82/BR-090). Nothing changed.'
                : code === 'BAD_STATE'
                  ? `${errText(e, 'POST /print-orders/:orderId/release failed')} — only a confirmed order can be released. Nothing changed.`
                  : errText(e, 'POST /print-orders/:orderId/release failed'),
            );
          } finally {
            busyRef.current = false;
            setBusy(false);
          }
        })();
      },
      `POST /print-orders/${orderId.slice(0, 8)}…/release. The server checks the status is confirmed, checks the ` +
        'verified advance (assertVerifiedAdvance), flips the order to released and creates the production job.',
      'Releasing to production…',
    );
  };

  /* ----------------------------------------------------------------- render */
  const cardStyle = { padding: 22, borderRadius: 18 } as const;
  const quoteLine = sel ? `${dash(sel.client_name)}` : 'No quote selected';

  return (
    <div>
      <style>{Q15_CSS}</style>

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
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0 }}>New print order</h1>
              <span className="chip" title={`quotes.version · ${dash(sel?.status)}`}>
                v{sel?.version ?? '—'}
              </span>
            </div>
            <p style={{ margin: 0 }}>
              {quoteLine}
              {' · from quote '}
              <span
                className="mono"
                style={{ fontSize: 13 }}
                title="No quote_no column exists, so the quote id prefix is the document number (same convention as the Quote builder)"
              >
                {sel ? `#${sel.id.slice(0, 8)}` : '—'}
              </span>
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <select
            value={selId ?? ''}
            onChange={(e) => {
              setGap(null);
              setError(null);
              setNote(null);
              setSelId(e.target.value || null);
            }}
            aria-label="Pick the quote this print order is built from"
            className="btn btn-outline"
            style={{ minHeight: 40, padding: '0 12px', maxWidth: 300 }}
          >
            <option value="">{loading ? 'Loading quotes…' : rows.length ? 'Pick a quote' : 'No quotes yet'}</option>
            {rows.map((r) => (
              <option key={r.id} value={r.id}>
                {`${dash(r.client_name)} · v${r.version} · ${dash(r.status)} · ${inr(r.total_amount)}`}
              </option>
            ))}
          </select>

          {/* the prototype's stepper (:29-35) */}
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            {STEPS.map((label, i) => {
              const done = i < 4 ? stepDone[i] : false;
              const active = i === 4;
              return (
                <li key={label} style={{ display: 'contents' }}>
                  <span className="q15-ws" style={{ color: done ? 'var(--success, #047857)' : active ? 'var(--primary)' : 'var(--on-surface-variant)' }}>
                    <span
                      className={`q15-wd${active ? ' on' : ''}`}
                      style={
                        done
                          ? { background: 'var(--success, #0E9F6E)', color: '#fff' }
                          : active
                            ? undefined
                            : { border: '1.5px solid var(--outline-variant)', color: 'var(--on-surface-variant)' }
                      }
                      title={
                        done
                          ? `${label} — the data for this step exists on the server`
                          : active
                            ? `${label} — the step this screen is on`
                            : `${label} — not ready yet: the data this step needs is missing (see the checklist)`
                      }
                    >
                      {done ? <Icon name="check" size={13} /> : i + 1}
                    </span>
                    {label}
                  </span>
                  {i < STEPS.length - 1 && (
                    <span
                      className="q15-wbar"
                      style={{ background: done ? 'var(--success, #0E9F6E)' : 'var(--outline-variant)' }}
                    />
                  )}
                </li>
              );
            })}
          </ol>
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

      {!sel && (
        <section className="q15-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="No quote">
          <div className="empty">
            <Icon name="printer" size={36} />
            <div className="empty-title">{loading ? 'Loading quotes…' : 'No quote to turn into a print order'}</div>
            <div>
              {listNote ??
                'GET /vendor/quotes returned no quote for this vendor account — a real empty list, not a sample. A print order is confirmed from an accepted quote, so build the quote first.'}
            </div>
            <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('p-quotes')}>
              <Icon name="receipt" size={14} />
              Open Quote builder
            </button>
          </div>
        </section>
      )}

      {sel && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', marginTop: 18 }}>
          {/* ------------------------------------------------------ main column */}
          <div style={{ flex: '999 1 600px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* 1 — What will be printed */}
            <section className="q15-card q15-in" style={cardStyle} aria-label="What will be printed">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 6 }}>
                <div className="q15-h" style={{ fontSize: 18, fontWeight: 700 }}>
                  What will be printed
                </div>
                <span className="chip info">Snapshot saved with the order</span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'center', padding: '14px 0' }}>
                <div style={{ display: 'flex', gap: 10 }}>
                  <div
                    className="q15-idc"
                    title="Card artwork placeholder — the print-order snapshot has no rendered preview endpoint, so no design is faked here"
                    style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}
                  >
                    <div style={{ width: '100%', height: 26, background: 'var(--primary, #4F5BFF)' }} />
                    <div style={{ width: 36, height: 36, borderRadius: 7, background: '#DCE3F5', marginTop: 12 }} />
                    <div style={{ width: 50, height: 5, borderRadius: 3, background: '#0E1422', marginTop: 8 }} />
                    <div style={{ width: 36, height: 4, borderRadius: 3, background: '#C5CAD6', marginTop: 5 }} />
                  </div>
                  <div className="q15-bars" title="Back side — same placeholder">
                    <span />
                    <span style={{ width: '70%' }} />
                    <span />
                    <span style={{ width: '50%' }} />
                  </div>
                </div>

                <div style={{ flex: 1, minWidth: 240 }}>
                  <div className="q15-kv" style={{ borderTop: 0 }}>
                    <span>Product</span>
                    <span style={{ fontWeight: 600, textAlign: 'right' }}>
                      {items.length ? (
                        <>
                          {items.map((it) => dash(it.description)).join(' · ')}
                          {items.length === 1 && quoteQty !== null ? (
                            <>
                              {' × '}
                              {String(quoteQty)}
                            </>
                          ) : null}
                        </>
                      ) : (
                        <span style={{ color: 'var(--on-surface-variant)' }} title={detailGap ?? 'GET /vendor/quotes/:id sent no line item'}>
                          —
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="q15-kv">
                    <span>Card</span>
                    <span
                      style={{ color: 'var(--on-surface-variant)' }}
                      title="no card-spec column (size / thickness / sides / finish) on projects, quotes or print_orders (backend ask)"
                    >
                      —
                    </span>
                  </div>
                  <div className="q15-kv">
                    <span>Templates</span>
                    <span style={{ textAlign: 'right' }}>
                      {templatesGap ? (
                        <span style={{ color: 'var(--on-surface-variant)' }} title={templatesGap}>
                          —
                        </span>
                      ) : approvedTemplates.length ? (
                        approvedTemplates
                          .map((t) => `${dash(t.name)} ${dash(t.approved_label ?? t.latest_label)}`)
                          .join(' · ')
                      ) : (
                        <span
                          style={{ color: 'var(--on-surface-variant)' }}
                          title="GET /clients/:id/templates returned no approved template for this school"
                        >
                          —
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="q15-kv">
                    <span>Proof</span>
                    {approvedProof ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--success, #047857)', fontWeight: 600 }}>
                        <Icon name="check" size={14} />
                        {`v${approvedProof.version} approved · ${fmtDate(approvedProof.updated_at ?? approvedProof.created_at)}`}
                      </span>
                    ) : (
                      <span
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={
                          proofsNote ??
                          (projectProofs.length
                            ? 'the project has proofs, but none is in status approved (GET /vendor/proofs)'
                            : 'no proof exists for this project (GET /vendor/proofs)')
                        }
                      >
                        —
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 2 — Quantities */}
            <section className="q15-card q15-in" style={{ ...cardStyle, animationDelay: '.06s' }} aria-label="Quantities">
              <div className="q15-h" style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>
                Quantities
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
                {roster.map((r) => (
                  <div key={r.class_id} className="q15-tile">
                    <div className="t">{dash(r.class_name)}</div>
                    <div className="v q15-h">{Number(r.student_count ?? 0).toLocaleString('en-IN')}</div>
                  </div>
                ))}
                {!roster.length && (
                  <div className="q15-tile">
                    <div className="t" title={rosterGap ?? 'GET /clients/:id/students/roster-counts'}>
                      Classes
                    </div>
                    <div className="v q15-h" style={{ color: 'var(--on-surface-variant)' }}>
                      —
                    </div>
                  </div>
                )}
                <div className="q15-tile hl">
                  <div className="t">Total cards</div>
                  <div className="v q15-h">{rosterTotal === null ? '—' : rosterTotal.toLocaleString('en-IN')}</div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginTop: 14, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                {qtyMatch === true ? (
                  <>
                    <span style={{ color: 'var(--success, #047857)', flex: 'none', display: 'flex' }}>
                      <Icon name="check" size={16} />
                    </span>
                    <span>
                      Matches the accepted quote: {quoteQty?.toLocaleString('en-IN')} cards from the quote items and{' '}
                      {rosterTotal?.toLocaleString('en-IN')} from the school roster.
                    </span>
                  </>
                ) : qtyMatch === false ? (
                  <>
                    <span style={{ color: 'var(--warn, #B45309)', flex: 'none', display: 'flex' }}>
                      <Icon name="alert" size={16} />
                    </span>
                    <span>
                      The quote asks for {quoteQty?.toLocaleString('en-IN')} cards but the roster has{' '}
                      {rosterTotal?.toLocaleString('en-IN')} students — the server does not block the order on this, so
                      check the quantity before confirming.
                    </span>
                  </>
                ) : (
                  <>
                    <span style={{ flex: 'none', display: 'flex' }}>
                      <Icon name="info" size={16} />
                    </span>
                    <span>
                      {rosterGap
                        ? rosterGap
                        : detailGap
                          ? detailGap
                          : 'The quote has no line quantity, so the match with the roster cannot be checked.'}{' '}
                      The photo/inactive split (“N approved photos, M left out”) is not a column anywhere, so it is not
                      shown.
                    </span>
                  </>
                )}
              </div>
            </section>

            {/* 3 — Payment */}
            <section className="q15-card q15-in" style={{ ...cardStyle, animationDelay: '.12s' }} aria-label="Payment">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, marginBottom: 12 }}>
                <div className="q15-h" style={{ fontSize: 18, fontWeight: 700 }}>
                  Payment
                </div>
                <span className="mono" style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
                  Total {inr(quoteTotal)}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ flex: '1 1 220px', padding: 16, borderRadius: 14, border: '1.5px solid var(--warn, #F59E0B)', background: 'var(--warn-container, #FFFBF4)', minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>50% advance</span>
                    <span className="chip warn" title="no payment row is exposed for a print order, so the advance cannot be shown as received">
                      Not verified
                    </span>
                  </div>
                  <div className="q15-h" style={{ fontSize: 24, fontWeight: 800, marginTop: 8 }} title={dmeta?.advanceReason ?? 'no payment-terms column on quotes (backend ask)'}>
                    —
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                    Needed before production
                  </div>
                  <button
                    type="button"
                    data-a11="1"
                    aria-disabled="true"
                    className="btn btn-text btn-sm"
                    style={{ marginTop: 10, fontSize: 13, fontWeight: 600, padding: 0, minHeight: 30, color: 'var(--primary)' }}
                    title="no payment-link route for a print order (backend ask)"
                    onClick={() =>
                      lockedSay(
                        'Send payment link',
                        'payments are owned by the invoice routes (POST /invoices/:invoiceId/initiate-payment) and this ' +
                          'print order has no invoice id on screen — no request was sent.',
                      )
                    }
                  >
                    Send payment link <Icon name="arrowRight" size={14} />
                  </button>
                </div>

                <div style={{ flex: '1 1 220px', padding: 16, borderRadius: 14, border: '1px solid var(--outline-variant)', minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 13, fontWeight: 700 }}>50% balance</span>
                    <span className="chip">Later</span>
                  </div>
                  <div className="q15-h" style={{ fontSize: 24, fontWeight: 800, marginTop: 8 }} title={dmeta?.advanceReason ?? 'no payment-terms column on quotes (backend ask)'}>
                    —
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 2 }}>
                    Needed before dispatch
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* ------------------------------------------------------------ aside */}
          <aside style={{ flex: '1 1 340px', maxWidth: 380, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
            <section className="q15-card q15-in" style={{ padding: 20, animationDelay: '.1s' }} aria-label="Before you confirm">
              <div className="q15-h" style={{ fontSize: 17, fontWeight: 700, marginBottom: 6 }}>
                Before you confirm
              </div>

              {[
                {
                  ok: sel.status === 'accepted',
                  text: 'Quote accepted, prices locked',
                  title:
                    sel.status === 'accepted'
                      ? `accepted_at ${fmtDate(sel.accepted_at)}`
                      : `the quote is “${dash(sel.status)}” — the server needs an accepted quote (QUOTE_NOT_ACCEPTED)`,
                },
                {
                  ok: !!approvedProof,
                  text: 'Latest proof approved',
                  title: approvedProof
                    ? `GET /vendor/proofs · v${approvedProof.version} approved`
                    : (proofsNote ?? 'GET /vendor/proofs returned no approved proof for this project'),
                },
                {
                  ok: roster.length > 0,
                  text: 'All classes verified and locked',
                  title:
                    roster.length > 0
                      ? `${roster.length} class(es) counted by GET /clients/:id/students/roster-counts (a per-class “locked” flag is not a column)`
                      : (rosterGap ?? 'no class count came back from GET /clients/:id/students/roster-counts'),
                },
                {
                  ok: qtyMatch === true,
                  text: 'Quantities match the quote',
                  title:
                    qtyMatch === null
                      ? 'the quote quantity or the roster is missing, so the match cannot be checked'
                      : `quote ${dash(quoteQty === null ? null : String(quoteQty))} · roster ${dash(rosterTotal === null ? null : String(rosterTotal))}`,
                },
                {
                  ok: false,
                  text: 'Advance not received yet',
                  title: dmeta?.advanceReason ?? 'no payment / advance column is exposed for a print order (backend ask)',
                },
              ].map((c, i) => (
                <div key={c.text} className="q15-ck">
                  <span
                    className="q15-ci"
                    style={{
                      background: c.ok ? 'var(--success, #0E9F6E)' : 'var(--warn, #F59E0B)',
                      color: '#fff',
                      animationDelay: `${0.4 + i * 0.15}s`,
                    }}
                    title={c.title}
                  >
                    {c.ok ? <Icon name="check" size={11} /> : '!'}
                  </span>
                  <span style={{ minWidth: 0 }}>{c.text}</span>
                </div>
              ))}

              <div className="q15-kv" style={{ fontSize: 13 }}>
                <span>Print order</span>
                <span className="mono" style={{ textAlign: 'right' }} title={jobsNote ?? 'GET /vendor/print-jobs'}>
                  {order
                    ? `${dash(order.order_no)} · ${dash(order.status)}${order.released_at ? ' · released' : ''}`
                    : '— none yet'}
                </span>
              </div>
            </section>

            <button
              type="button"
              className="btn btn-primary"
              data-a11="1"
              aria-disabled={busy ? true : undefined}
              style={{ minHeight: 46, boxShadow: '0 12px 24px -12px rgba(79, 91, 255, .8)', ...(busy ? OFF : {}) }}
              title={
                sel.status !== 'accepted'
                  ? 'the quote must be accepted first (QUOTE_NOT_ACCEPTED)'
                  : order
                    ? 'this project already has a print order'
                    : 'POST /projects/:projectId/print-orders'
              }
              onClick={() => guard(doConfirm, 'Wait for the current write to finish.')}
            >
              <Icon name="check" size={16} />
              Confirm print order
            </button>

            <section className="q15-card q15-in" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, animationDelay: '.24s' }}>
              <button
                type="button"
                className="btn"
                data-a11="1"
                aria-disabled={busy ? true : undefined}
                style={{
                  background: order && order.status === 'confirmed' ? 'var(--primary)' : 'var(--surface-container, #F5F6FA)',
                  color: order && order.status === 'confirmed' ? 'var(--on-primary)' : 'var(--on-surface-variant)',
                  minHeight: 42,
                  ...(busy ? OFF : {}),
                }}
                title={
                  order
                    ? 'POST /print-orders/:orderId/release'
                    : 'no print order exists for this project yet'
                }
                onClick={() => guard(doRelease, 'Wait for the current write to finish.')}
              >
                <Icon name={order && order.status === 'confirmed' ? 'printer' : 'lock'} size={16} />
                Release to production
              </button>
              <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--on-surface-variant)' }}>
                Unlocks when the advance is verified by the payment gateway. Then the Production Manager checks files
                and starts printing. The server enforces this too: release answers ADVANCE_NOT_VERIFIED while the
                client&apos;s issued invoice has no server-verified 50% advance.
              </div>
            </section>
          </aside>
        </div>
      )}

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /vendor/quotes · GET /vendor/quotes/:id (items + meta reasons) · GET /vendor/print-jobs ·
        GET /vendor/proofs · GET /vendor/projects · GET /clients/:id/students/roster-counts ·
        GET /clients/:id/templates. Real writes: POST /projects/:projectId/print-orders and
        POST /print-orders/:orderId/release. Card spec, payment terms and the payment link have no route or column
        yet, so they render — and never a made-up number.
      </div>
    </div>
  );
}
