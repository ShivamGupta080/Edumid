'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { svFinanceApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 38 Design Studio (route `designstudio`,
 * sv2Routes.ts:81, Tools group; live number 38 via sv2Num).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'designstudio', label: 'Design Studio', icon: 'layers', group: 'Tools' }`
 *   (sv2Routes.ts:81, :2533) · body = `<section class="sv-panel"><div id="sv-ds-host"
 *   class="edumds-host"></div></section>` (:5543-5545), which mounts
 *   `window.EdumDS` from `design_studio.js` (:1537) with `{ role: 'production',
 *   chrome: false }` (:5546-5549). That mounted module is mock-only (platform +
 *   vendor designs TD-*, batches PB-*, tickets TKT-*), so the web screen is
 *   built from the real GET contract below instead of the mock data.
 *
 * Block for block:
 *   header  `Design Studio` · sub-line "Design documents, change requests and
 *           print batches for my vendor scope." · right: `Create design` +
 *           `Create batch` — both honest-disabled (all three GET routes answer
 *           403 for vendor_admin; the POST writes exist but their success path
 *           is not executed here — data-safety rule)
 *   tabs    Designs · Change requests · Batches
 *   table   Designs: Doc number / Type / Amount / Events (row click → honest
 *           inline note: no design detail route exists in sv2Routes)
 *   table   Change requests: Ref / Amount / Status
 *   table   Batches: Ref / Amount / Status
 *
 * API — real routes grepped from api.ts, never the prototype's mock api.js.
 *   GETs only; every one answers 403 for vendor_admin (no design.* permission
 *   seed), so the screen renders an honest disabled/gap state, never sample data:
 *   GET  /api/designs         svFinanceApi.designs        (api.ts:2202-2203)
 *           { data: SvDesign[] }   SvDesign = { id, name, product_kind,
 *           version, design }  (api.ts:2087-2093)
 *   GET  /api/change-requests svFinanceApi.designChangeRequests (api.ts:2206-2207)
 *           { data: Record<string, unknown>[] }
 *   GET  /api/batches         svFinanceApi.designBatches  (api.ts:2210-2211)
 *           { data: Record<string, unknown>[] }
 *   Writes POST /api/designs, POST /api/batches (+ the design/:id/* writes)
 *   exist in the controller but are NOT called from this screen —
 *   "Create design" / "Create batch" stay honest-disabled and name the gap
 *   on click (data-safety rule).
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Amount / Events on designs — GET /api/designs returns id, name,
 *     product_kind, version, design only; no amount/events column exists in
 *     the response (backend ask).
 *   · Change requests / batches ref & amount — the response is
 *     Record<string, unknown>; the server documents no ref/amount column, so
 *     missing ones render — (backend ask).
 *   · Row click — no design detail route exists in sv2Routes, so a row click
 *     names the gap instead of opening a faked detail.
 */

type Design = {
  id: string;
  name: string | null;
  product_kind: string | null;
  version: number | null;
  design: Record<string, unknown>;
};

type TabId = 'designs' | 'change-requests' | 'batches';

const TABS: { id: TabId; label: string; title: string }[] = [
  {
    id: 'designs',
    label: 'Designs',
    title: 'GET /api/designs — design documents (svFinanceApi.designs, api.ts:2202)',
  },
  {
    id: 'change-requests',
    label: 'Change requests',
    title: 'GET /api/change-requests — change requests (svFinanceApi.designChangeRequests, api.ts:2206)',
  },
  {
    id: 'batches',
    label: 'Batches',
    title: 'GET /api/batches — print batches (svFinanceApi.designBatches, api.ts:2210)',
  },
];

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

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

/** First present field among the aliases — the change-request / batch rows
 *  are untyped (Record<string, unknown>), so we read several aliases and
 *  never guess a value. */
function pick(r: Record<string, unknown>, ...names: string[]): string | null {
  for (const n of names) {
    const v = r[n];
    if (v !== null && v !== undefined && v !== '') return String(v);
  }
  return null;
}

type CrRow = { ref: string; amount: string | null; status: string | null };
function normCr(r: Record<string, unknown>): CrRow {
  return {
    ref: pick(r, 'id', 'change_request_id', 'cr_id', 'ref', 'reference') ?? '—',
    amount: pick(r, 'amount', 'total', 'amount_paise', 'value'),
    status: pick(r, 'status', 'state') ?? '—',
  };
}

type BatchRow = { ref: string; amount: string | null; status: string | null };
function normBatch(r: Record<string, unknown>): BatchRow {
  return {
    ref: pick(r, 'id', 'batch_id', 'ref', 'reference') ?? '—',
    amount: pick(r, 'amount', 'total', 'amount_paise', 'value'),
    status: pick(r, 'status', 'state') ?? '—',
  };
}

type DrillHook = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: string[];
    chips?: string[];
  }) => void;
};

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a no-route button stays enabled with an honest guard here. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/* ---------------------------------------------------------------- CSS */
/* Values are the prototype document's own `.x-*`/`.tk`/`.chip` block,
 * prefixed Q38_ so this screen's rules never collide with another screen. */
const Q38_CSS = `
.q38-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q38-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q38-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q38-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q38-tab:hover { color: var(--on-surface, #0E1422); }
.q38-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q38-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q38-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q38-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q38-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q38-tbl tr:last-child td { border-bottom: 0; }
.q38-tbl tbody tr { cursor: pointer; }
.q38-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q38-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q38-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q38-in { animation: q38up .6s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q38up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen38({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  /* ------------------------------------------------------------- list state */
  const [tab, setTab] = useState<TabId>('designs');
  const [designs, setDesigns] = useState<Design[]>([]);
  const [changeRequests, setChangeRequests] = useState<CrRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [designsNote, setDesignsNote] = useState<string | null>(null);
  const [crNote, setCrNote] = useState<string | null>(null);
  const [batchesNote, setBatchesNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* ---------------------------------------------------------------- load */
  const loadDesigns = useCallback(async (token: string) => {
    try {
      const res = (await svFinanceApi.designs(token)) as unknown as {
        data?: unknown[];
        meta?: { reason?: string };
      };
      const data = Array.isArray(res.data) ? (res.data as Design[]) : [];
      setDesigns(data);
      setDesignsNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /api/designs answered 200 with meta.reason “${dash(res.meta.reason)}” — this vendor has no design documents yet.`
          : null,
      );
    } catch (e) {
      setDesigns([]);
      setDesignsNote(errText(e, 'GET /api/designs failed'));
    }
  }, []);

  const loadChangeRequests = useCallback(async (token: string) => {
    try {
      const res = (await svFinanceApi.designChangeRequests(token)) as unknown as {
        data?: unknown[];
        meta?: { reason?: string };
      };
      const data = Array.isArray(res.data) ? (res.data as Record<string, unknown>[]) : [];
      setChangeRequests(data.map(normCr));
      setCrNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /api/change-requests answered 200 with meta.reason “${dash(res.meta.reason)}” — no change requests yet.`
          : null,
      );
    } catch (e) {
      setChangeRequests([]);
      setCrNote(errText(e, 'GET /api/change-requests failed'));
    }
  }, []);

  const loadBatches = useCallback(async (token: string) => {
    try {
      const res = (await svFinanceApi.designBatches(token)) as unknown as {
        data?: unknown[];
        meta?: { reason?: string };
      };
      const data = Array.isArray(res.data) ? (res.data as Record<string, unknown>[]) : [];
      setBatches(data.map(normBatch));
      setBatchesNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /api/batches answered 200 with meta.reason “${dash(res.meta.reason)}” — no print batches yet.`
          : null,
      );
    } catch (e) {
      setBatches([]);
      setBatchesNote(errText(e, 'GET /api/batches failed'));
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load the Design Studio.');
      setLoading(false);
      return;
    }
    void (async () => {
      await loadDesigns(token);
      await loadChangeRequests(token);
      await loadBatches(token);
      setLoading(false);
    })();
  }, [loadDesigns, loadChangeRequests, loadBatches]);

  /* ---------------------------------------------------------------- derived */
  const shown = useMemo(() => {
    switch (tab) {
      case 'designs':
        return designs;
      case 'change-requests':
        return changeRequests;
      case 'batches':
        return batches;
    }
  }, [tab, designs, changeRequests, batches]);

  const tabNote = useMemo(() => {
    switch (tab) {
      case 'designs':
        return designsNote;
      case 'change-requests':
        return crNote;
      case 'batches':
        return batchesNote;
    }
  }, [tab, designsNote, crNote, batchesNote]);

  const tabCount = useMemo(() => shown.length, [shown]);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  const createDesign = () => {
    say(
      'Create design',
      'POST /api/designs exists as a write, but this screen performs GETs only — its success path is not executed here (data-safety rule). Nothing was sent to the server.',
    );
  };

  const createBatch = () => {
    say(
      'Create batch',
      'POST /api/batches exists as a write, but this screen performs GETs only — its success path is not executed here (data-safety rule). Nothing was sent to the server.',
    );
  };

  /** Row click = honest inline note: no design detail route exists in
   *  sv2Routes, so nothing opens — the click names the gap instead. */
  const openDesign = (d: Design) => {
    setError(null);
    setGap(
      `Open design ${dash(d.id)} — no design detail route exists in sv2Routes (no designs/:id screen), so nothing opens. Real data only: ${dash(d.name)} · ${dash(d.product_kind)} · v${dash(d.version != null ? String(d.version) : null)}.`,
    );
  };

  /* ---------------------------------------------------------------- render */
  const card = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q38_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Design Studio</h1>
            <p style={{ margin: 0 }}>
              Design documents, change requests and print batches for my vendor scope.
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="POST /api/designs is a write — this screen performs GETs only, and every GET answers 403 for vendor_admin (no design.* permission). Click names the gap, nothing is sent."
            onClick={createDesign}
          >
            <Icon name="fileText" size={16} />
            Create design
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="POST /api/batches is a write — this screen performs GETs only, and every GET answers 403 for vendor_admin (no design.* permission). Click names the gap, nothing is sent."
            onClick={createBatch}
          >
            <Icon name="database" size={16} />
            Create batch
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {!error && tabNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{tabNote}</div>
        </div>
      )}
      {gap && !error && !tabNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}

      {/* tabs — switch views without a new request; counts come from the real rows */}
      <nav className="q38-tabs" style={{ margin: '18px 0 14px' }} aria-label="Design Studio view">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q38-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={t.title}
            onClick={() => {
              setGap(null);
              setError(null);
              setTab(t.id);
            }}
          >
            {t.label} {loading ? '—' : tabCount}
          </button>
        ))}
      </nav>

      {/* table */}
      <section className={`q38-card q38-in`} style={card} aria-label="Design Studio list">
        <div style={{ overflowX: 'auto' }}>
          <table className="q38-tbl">
            <thead>
              <tr>
                {tab === 'designs' ? (
                  <>
                    <th>Doc number</th>
                    <th>Type</th>
                    <th>Amount</th>
                    <th>Events</th>
                  </>
                ) : (
                  <>
                    <th>Ref</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td
                    colSpan={tab === 'designs' ? 4 : 3}
                    style={{ color: 'var(--on-surface-variant)' }}
                  >
                    Loading the Design Studio — GET /api/designs…
                  </td>
                </tr>
              )}
              {!loading &&
                (shown as (Design | CrRow | BatchRow)[]).map((r, i) => {
                  if (tab === 'designs') {
                    const d = r as Design;
                    return (
                      <tr key={d.id} onClick={() => openDesign(d)}>
                        <td>
                          <span
                            className="q38-mono"
                            style={{ color: 'var(--primary)', fontWeight: 600 }}
                          >
                            {dash(d.id)}
                          </span>
                          {d.version != null && (
                            <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                              v{String(d.version)}
                            </div>
                          )}
                        </td>
                        <td>{dash(d.product_kind)}</td>
                        <td
                          style={{ color: 'var(--on-surface-variant)' }}
                          title="GET /api/designs returns id, name, product_kind, version, design only — no amount column (backend ask)"
                        >
                          —
                        </td>
                        <td
                          style={{ color: 'var(--on-surface-variant)' }}
                          title="GET /api/designs returns id, name, product_kind, version, design only — no events/audit column (backend ask)"
                        >
                          —
                        </td>
                      </tr>
                    );
                  }
                  const row = r as CrRow;
                  return (
                    <tr
                      key={row.ref + '|' + i}
                      onClick={() =>
                        say(
                          'Open record',
                          'no design detail route exists in sv2Routes, so nothing opens — row click states the gap honestly.',
                        )
                      }
                    >
                      <td>{dash(row.ref)}</td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title={row.amount ? 'Amount from the server row' : 'no amount column documented on the response (backend ask)'}
                      >
                        {dash(row.amount)}
                      </td>
                      <td>
                        <span className="chip" title={dash(row.status)}>
                          {dash(row.status)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              {!loading && shown.length === 0 && (
                <tr style={{ cursor: 'default' }}>
                  <td
                    colSpan={tab === 'designs' ? 4 : 3}
                    style={{ color: 'var(--on-surface-variant)' }}
                  >
                    {tab === 'designs'
                      ? 'GET /api/designs returned no design document for this vendor scope — a real empty list, not a sample.'
                      : tab === 'change-requests'
                      ? 'GET /api/change-requests returned no change request for this vendor scope — a real empty list, not a sample.'
                      : 'GET /api/batches returned no print batch for this vendor scope — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /api/designs (svFinanceApi.designs, api.ts:2202) ·
        GET /api/change-requests (svFinanceApi.designChangeRequests, api.ts:2206) ·
        GET /api/batches (svFinanceApi.designBatches, api.ts:2210). All three answer
        403 for a vendor_admin token (no design.* permission seed), so every table
        renders the server's own answer — never sample data. "Create design" /
        "Create batch" are writes (POST /api/designs, POST /api/batches) and their
        success path is not executed here — honest-disabled, click names the gap.
        Row click: no design detail route exists in sv2Routes, so it names the gap
        instead of opening a faked detail.
      </div>
    </div>
  );
}
