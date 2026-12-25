'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { svFinanceApi, type SvRate } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **31 Reprint Rates** — live nav number **31**
 * (`sv2Num('rates') === '31'`; route `rates`, sv2Routes.ts:70, Finance group).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'rates', label: 'Reprint Rates', icon: 'percent', group: 'Finance' }`
 *   (sv2Routes.ts:70). NO `Vendor-ReprintRates` doc key exists in SV_PROTO — the
 *   nearest key is `Vendor-Reprints` (screen 20, route `reprints`), a different
 *   screen. Screen body is ported from the detailed spec instead:
 *   `02_DESIGN/Web_Console/sub_vendor_v2_specs/EdumID Sub Vendor Console Detailed
 *   Screen Reference.md` §31 — page title "Reprint rates", subtitle below;
 *   "Edit buttons are locked for Sub Vendors and send a change request to the
 *   Main Vendor"; read-only rate card.
 *   There is no embedded document, so there is no `SV_openDrill` drill — row
 *   click shows an honest inline note instead (nothing is sent to the server).
 *
 * Page title: Reprint rates
 * Subtitle: I quote reprints at my parent Main Vendor's rates (C57). These are
 * inherited and read-only for a Sub Vendor.
 *
 * API — the ONE real read (grepped in the backend, never the prototype's mock
 * api.js), callable on a Sub Vendor token:
 *   GET /reprint/rates  svFinanceApi.reprintRates (api.ts:2114-2115) — 200
 *     { data: SvRate[], meta?: { reason } }
 *     SvRate = { id, scope, vendor_id, unit_price, max_price, set_by, active,
 *     created_at, updated_at } (api.ts:1899-1909).
 *     Controller: reprint.controller.ts:52 (@Get('rates')) →
 *     reprint.service.ts:476 (listRates). A Sub Vendor sees the platform rates
 *     plus its Main Vendor's approved rates — inherited, read-only (C57).
 *     POST /reprint/rates exists but a Sub Vendor is blocked from it, and this
 *     screen never calls it: GETs only, no write route.
 *
 * Tabs: All · Cards · Accessories · Print. The response has no category column,
 * so Cards / Accessories / Print stay at 0 with the reason in `title`
 * (honest, not hidden — same pattern as screen 16's "On hold" tab).
 *
 * Columns: SKU (id), Name (—), Category (—), Rate (unit_price), Own selling
 * rate (—), Status (active), Edit (locked disabled button — the shell converts
 * the click into a "Request: Edit" sheet to the Main Vendor,
 * SvV2Shell.tsx:520-543). Absent columns render `—` with the reason in `title`
 * — never a made-up value.
 *
 * Row click: no rate-detail route exists → honest inline note (nothing sent to
 * the server).
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · Name — GET /reprint/rates sends no name column (backend ask).
 *   · Category — no category column on the response, so the Cards /
 *     Accessories / Print tabs stay 0 (backend ask: add category).
 *   · Own selling rate — no own-selling-rate column; max_price is the inherited
 *     rate cap, not a selling rate (backend ask).
 *   · Row detail — no rate-detail route, so row click renders a note.
 *   · Edit — locked for Sub Vendors (C57): disabled button; the shell sends a
 *     change request to the Main Vendor on click.
 */

const TABS: { id: string; label: string; title: string }[] = [
  { id: 'all', label: 'All', title: 'every inherited reprint rate (read-only, C57)' },
  {
    id: 'cards',
    label: 'Cards',
    title: 'no category column on GET /reprint/rates — no rate is filed under Cards yet (backend ask)',
  },
  {
    id: 'accessories',
    label: 'Accessories',
    title: 'no category column on GET /reprint/rates — no rate is filed under Accessories yet (backend ask)',
  },
  {
    id: 'print',
    label: 'Print',
    title: 'no category column on GET /reprint/rates — no rate is filed under Print yet (backend ask)',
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
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
}

/** Locked button look — the shell flips disabled → aria-disabled + data-fxlock
 *  and opens a "Request: …" Main Vendor sheet on click (SvV2Shell.tsx:578-587). */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

const Q31_CSS = `
.q31-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q31-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q31-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q31-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q31-tab:hover { color: var(--on-surface, #0E1422); }
.q31-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q31-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); overflow: hidden; }
.q31-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q31-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q31-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q31-tbl tr:last-child td { border-bottom: 0; }
.q31-tbl tbody tr { cursor: pointer; }
.q31-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q31-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q31-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q31-in { animation: q31up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q31up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen31({ onNav }: { onNav: (id: string) => void }) {
  /* --------------------------------------------------------------- list state */
  const [rows, setRows] = useState<SvRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<string>('all');

  /* --------------------------------------------------------------- load ----- */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await svFinanceApi.reprintRates(token);
      const data = Array.isArray(res.data) ? (res.data as SvRate[]) : [];
      setRows(data);
      setListNote(
        data.length === 0
          ? 'GET /reprint/rates returned no inherited reprint rate for your vendor scope — a real empty list, not a sample. Rates are inherited from the parent Main Vendor (C57): if the parent has no active reprint rate, there is nothing to quote here.'
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /reprint/rates failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load reprint rates.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ------------------------------------------------------------- derived ---- */
  const counts = useMemo(
    () => ({ all: rows.length, cards: 0, accessories: 0, print: 0 }),
    [rows],
  );

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0];
  const shown = useMemo(() => (tab === 'all' ? rows : []), [rows, tab]);

  /* ------------------------------------------------------------- actions ---- */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click — no rate-detail route exists yet, honest inline note. */
  const openRateNote = (r: SvRate) => {
    setError(null);
    setGap(
      `Rate detail — ${dash(r.id)}: GET /reprint/rates returns one flat row per rate and no rate-detail route exists yet, so a row click has no target. Nothing was sent to the server. Fields the server does not send (name, category, own selling rate) render —.`,
    );
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q31_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Reprint rates</h1>
            <p style={{ margin: 0 }}>
              I quote reprints at my parent Main Vendor's rates (C57). These are inherited and read-only
              for a Sub Vendor.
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

      {/* rate tabs — counts from the real rows; non-All tabs honestly 0 */}
      <nav className="q31-tabs" style={{ margin: '18px 0 16px' }} aria-label="Rate category">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q31-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={`${t.label} ${counts[t.id as keyof typeof counts]} — ${t.title}`}
            onClick={() => {
              setGap(null);
              setError(null);
              setTab(t.id);
            }}
          >
            {`${t.label} ${loading ? '—' : counts[t.id as keyof typeof counts]}`}
          </button>
        ))}
      </nav>

      {/* rates table */}
      <section className="q31-card q31-in" style={cardStyle} aria-label="Inherited reprint rates">
        <div style={{ overflowX: 'auto' }}>
          <table className="q31-tbl">
            <thead>
              <tr>
                <th>SKU</th>
                <th>Name</th>
                <th>Category</th>
                <th>Rate</th>
                <th>Own selling rate</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Edit</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={7} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading inherited reprint rates — GET /reprint/rates…
                  </td>
                </tr>
              )}

              {!loading &&
                shown.map((r) => (
                  <tr key={r.id} onClick={() => openRateNote(r)}>
                    <td>
                      <span className="q31-mono" style={{ color: 'var(--primary, #3A44E0)', fontWeight: 600 }}>
                        {dash(r.id)}
                      </span>
                    </td>
                    <td style={{ color: 'var(--on-surface-variant)' }} title="GET /reprint/rates sends no name column (backend ask: add name to the response)">
                      —
                    </td>
                    <td style={{ color: 'var(--on-surface-variant)' }} title="no category column on GET /reprint/rates (backend ask: add category to the response)">
                      —
                    </td>
                    <td>
                      <span className="q31-mono" style={{ fontWeight: 600 }} title={`unit_price from GET /reprint/rates · ${fmtDate(r.updated_at)}`}>
                        {inr(r.unit_price)}
                      </span>
                    </td>
                    <td style={{ color: 'var(--on-surface-variant)' }} title="no own-selling-rate column; max_price is the inherited rate cap, not a selling rate (backend ask)">
                      —
                    </td>
                    <td>
                      <span
                        className={`chip ${r.active ? 'success' : ''}`}
                        style={{ color: r.active ? undefined : 'var(--on-surface-variant)' }}
                      >
                        {r.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        data-a11="1"
                        disabled
                        aria-disabled="true"
                        style={OFF}
                        title="Locked for Sub Vendors — rates are inherited from the parent Main Vendor (C57). Click to send a change request to your Main Vendor."
                      >
                        <Icon name="edit" size={14} /> Edit
                      </button>
                    </td>
                  </tr>
                ))}

              {!loading && !shown.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={7} style={{ color: 'var(--on-surface-variant)' }}>
                    {rows.length
                      ? `GET /reprint/rates returned no inherited reprint rate in the “${activeTab.label}” category — no category column exists on the response yet (backend ask).`
                      : 'GET /reprint/rates returned no inherited reprint rate for your vendor scope — a real empty list, not a sample. Rates are inherited from the parent Main Vendor (C57): if the parent has no active reprint rate, there is nothing to quote here.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* honest notes under the table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
        {!loading && tab !== 'all' && (
          <div className="q31-note info">
            <b>{tab.charAt(0).toUpperCase() + tab.slice(1)} 0</b> — {activeTab.title}.
          </div>
        )}
        {!loading && (
          <div className="q31-note info">
            <b>Read-only (C57).</b> Rates are inherited from the parent Main Vendor — this screen only reads
            GET /reprint/rates and never writes. 'Edit' is disabled for Sub Vendors: click it and the shell
            opens a "Request: Edit" sheet to your Main Vendor (no write route exists on this screen).
          </div>
        )}
      </div>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /reprint/rates (svFinanceApi.reprintRates, api.ts:2115 → reprint.controller.ts:52 →
        reprint.service.ts:476). The Sub Vendor sees platform rates plus its Main Vendor's approved rates —
        inherited and read-only (C57); POST /reprint/rates exists but is blocked for Sub Vendors and is never
        called here. Columns name / category / own selling rate have no column on the response yet, so they
        render —; the response does return scope, vendor_id, max_price, set_by, created_at and updated_at.
      </div>
    </div>
  );
}
