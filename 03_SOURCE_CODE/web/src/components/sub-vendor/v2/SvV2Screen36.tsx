'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  svFinanceApi,
  type SvProfit,
  type SvReprintReport,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen **36 Reports and commission**
 * (live number via sv2Num('p-reports'); route id `p-reports`, sv2Routes.ts:75,
 * Finance group, icon `barChart`).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `SV_PROTO["Vendor-Reports"]` (SV_PROTO_ROUTE :2538) · body =
 *   the embedded document. Block for block:
 *   header  h1 "Reports" · sub "Your numbers only. Sub Vendor internal costs
 *           are never shown here." · right: period pill "November 2026" +
 *           `Export` (href="#export")
 *   tab row  Sales · Collections · Expenses · Commission · Settlement ·
 *           Profit (Profit active — bg #0E1422, #fff)
 *   grid 12  span 7 "Revenue and costs" (legend Revenue no GST #4F5BFF /
 *           All costs #C5CAD6, six monthly groups Jun..Nov) · span 5
 *           "November profit" (Revenue excl GST / Direct costs / Running
 *           costs / Sales commission / Net profit + margin bar) · span 12
 *           "Sales commission" — table Sales person | Orders | Eligible
 *           sales | Rate | Commission | Status with g-ok/g-warn/g-mute chips
 *   rows are `tbody tr{cursor:pointer}` → the prototype posts {svDrill} to
 *   the parent; here that is `window.SV_openDrill` (SvV2Shell.tsx:367).
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js). GETs only — no write route exists for this screen:
 *   GET /vendor/overview   subVendorApi.overview (api.ts:903) →
 *           vendor.controller.ts:176 → vendor.service.ts:724 — the caller's
 *           own scope (owner OR servicing, C53): clients / students /
 *           projects / open_orders / awaiting_confirm / in_production
 *   GET /reprint/report    svFinanceApi.reprintReport (api.ts:2118) →
 *           reprint.controller.ts:116 → reprint.service.ts:1139 — C38 reprint
 *           liability report, caller-scoped
 *   GET /finance/profit    svFinanceApi.profit (api.ts:2170) →
 *           settlement.controller.ts:104 → settlement.service.ts:726 — C83:
 *           revenue / direct_costs / operating_expenses / commissions /
 *           net_profit
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Collections / Settlement — no vendor-scoped read for them among the
 *     three routes (GET /finance/* is client-scoped, so a sub-vendor token
 *     gets 403); both cards render — and name the cause.
 *   · Monthly series — no endpoint returns Jun..Nov pairs, so the
 *     "Revenue and costs" bars stay empty; the card keeps the prototype's
 *     legend and shows the aggregates the server did send instead of
 *     inventing a chart.
 *   · Period — no endpoint returns a period, so every report-table row
 *     carries the UI-selected pill (November 2026, the prototype's own
 *     static picker) and says so in title.
 *   · Commission breakdown (sales person | orders | eligible sales | rate |
 *     commission | status) — GET /commission/report holds per-sales-person
 *     earnings but is not one of this screen's reads; the table keeps its
 *     prototype headers with an honest empty state, no fabricated row.
 *   · Export — no export route for this screen → the button stays disabled
 *     and explains the gap on click. Row click → no report-detail route,
 *     honest inline note instead of a fake drill.
 *   · Tab pills render the prototype's set (Profit highlighted as in the
 *     prototype); no per-tab endpoint exists, so no tab hides or swaps data.
 */

type Overview = {
  clients: number;
  students: number;
  projects: number;
  open_orders: number;
  awaiting_confirm: number;
  in_production: number;
};

const EMPTY_OV: Overview = {
  clients: 0,
  students: 0,
  projects: 0,
  open_orders: 0,
  awaiting_confirm: 0,
  in_production: 0,
};

type ReportRow = {
  period: string;
  metric: string;
  value: string;
  title: string;
};

/** The prototype's own period pill — static UI state; no endpoint returns a period. */
const PERIOD = 'November 2026';

type TabId =
  | 'Sales'
  | 'Collections'
  | 'Expenses'
  | 'Commission'
  | 'Settlement'
  | 'Profit';

const TABS: TabId[] = [
  'Sales',
  'Collections',
  'Expenses',
  'Commission',
  'Settlement',
  'Profit',
];

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** `₹1,02,359` — Indian grouping, the prototype's own money format. */
function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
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

function metaOf(res: unknown): string | null {
  const m = (res as { meta?: { reason?: string } | null })?.meta;
  return m?.reason ?? null;
}

/** Screen-local CSS — the prototype document's own style block, prefixed.
 *  `.card` radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  `.lbl` 11px 700 .08em uppercase #646D82 · `.chip` pill 24px · `.btn` b1/b2
 *  `.tbl` th 11px 700 / td 12px · `.bd` 11px 0 border-top #EEF0F5
 *  `@keyframes q36up` = opacity 0 + translateY(12px) → none, .6s
 */
const Q36_CSS = `
.q36-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q36-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q36-lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.q36-chip { display: inline-flex; align-items: center; gap: 6px; height: 24px; padding: 0 9px; border-radius: 999px; font-size: 12px; font-weight: 600; white-space: nowrap; }
.q36-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 12px; font: 600 14px Inter, system-ui, sans-serif; border: 1px solid transparent; cursor: pointer; text-decoration: none; }
.q36-btn:disabled { cursor: not-allowed; opacity: .6; }
.q36-b1 { background: var(--primary, #4F5BFF); color: #fff; border-color: transparent; }
.q36-b2 { background: #fff; color: var(--on-surface, #0E1422); border-color: var(--outline-variant, #E5E7EF); }
.q36-b2.on { background: #0E1422; color: #fff; border-color: #0E1422; }
.q36-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); animation: q36up .6s cubic-bezier(.2, .7, .2, 1) both; }
.q36-tile { padding: 16px; border-radius: 14px; border: 1px solid var(--outline-variant); background: #fff; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.q36-tile .v { font-size: 22px; font-weight: 800; font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q36-tile .s { font-size: 12px; color: var(--on-surface-variant); line-height: 1.4; }
.q36-tile .r { font-size: 11px; color: var(--on-surface-variant); line-height: 1.4; margin-top: 4px; }
.q36-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q36-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q36-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q36-tbl .q36-n { text-align: right; }
.q36-tbl tbody tr { cursor: pointer; }
.q36-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q36-bd { display: flex; justify-content: space-between; align-items: center; padding: 11px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); font-size: 14px; }
.q36-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q36-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
@keyframes q36up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen36({ onNav }: { onNav: (id: string) => void }) {
  /* -------------------------------------------------------------- state */
  const [overview, setOverview] = useState<Overview | null>(null);
  const [profit, setProfit] = useState<SvProfit | null>(null);
  const [reprint, setReprint] = useState<SvReprintReport | null>(null);
  const [ovReason, setOvReason] = useState<string | null>(null);
  const [pReason, setPReason] = useState<string | null>(null);
  const [rReason, setRReason] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('Profit');
  const [gap, setGap] = useState<string | null>(null);
  const [rowNote, setRowNote] = useState<string | null>(null);

  const pMissing = profit === null;
  const rMissing = reprint === null;

  /* ------------------------------------------------------------- load */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    const results = await Promise.allSettled([
      subVendorApi.overview(token),
      svFinanceApi.profit(token),
      svFinanceApi.reprintReport(token),
    ]);

    if (results[0].status === 'fulfilled') {
      const res = results[0].value;
      if (res.data) setOverview({ ...EMPTY_OV, ...res.data });
      else
        setOvReason(
          `GET /vendor/overview answered 200 with meta.reason “${dash(
            metaOf(res),
          )}” — the scope counts render —.`,
        );
    } else setOvReason(errText(results[0].reason, 'GET /vendor/overview failed'));

    if (results[1].status === 'fulfilled') {
      const res = results[1].value;
      if (res.data) setProfit(res.data);
      else
        setPReason(
          `GET /finance/profit answered 200 with no data payload${
            metaOf(res) ? ` (meta.reason “${metaOf(res)}”)` : ''
          } — the profit figures render —.`,
        );
    } else setPReason(errText(results[1].reason, 'GET /finance/profit failed'));

    if (results[2].status === 'fulfilled') {
      const res = results[2].value;
      if (res.data) setReprint(res.data);
      else
        setRReason(
          `GET /reprint/report answered 200 with no data payload${
            metaOf(res) ? ` (meta.reason “${metaOf(res)}”)` : ''
          } — the reprint figures render —.`,
        );
    } else setRReason(errText(results[2].reason, 'GET /reprint/report failed'));

    setLoading(false);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to open Reports and commission.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ------------------------------------------------------------- derived */
  const rev = typeof profit?.revenue === 'number' ? profit.revenue : null;
  const dc = typeof profit?.direct_costs === 'number' ? profit.direct_costs : null;
  const oc =
    typeof profit?.operating_expenses === 'number'
      ? profit.operating_expenses
      : null;
  const comm = typeof profit?.commissions === 'number' ? profit.commissions : null;
  const np = typeof profit?.net_profit === 'number' ? profit.net_profit : null;
  const costs =
    dc != null && oc != null ? dc + oc : null;
  const margin =
    rev != null && rev !== 0 && np != null ? (np / rev) * 100 : null;

  const cardValue = (label: TabId): string => {
    switch (label) {
      case 'Sales': return rev == null ? '—' : inr(rev);
      case 'Collections': return '—';
      case 'Expenses': return costs == null ? '—' : inr(costs);
      case 'Commission': return comm == null ? '—' : inr(comm);
      case 'Settlement': return '—';
      case 'Profit': return np == null ? '—' : inr(np);
      default: return '—';
    }
  };

  const cardReason = (label: TabId): string | null => {
    switch (label) {
      case 'Collections':
        return 'no vendor-scoped collections read among the three routes — GET /finance/* is client-scoped, so a sub-vendor token gets 403';
      case 'Settlement':
        return 'no vendor-scoped settlement read among the three routes — backend ask';
      case 'Sales':
      case 'Expenses':
      case 'Commission':
      case 'Profit':
        return pMissing ? pReason : null;
      default: return null;
    }
  };

  const reportRows = useMemo((): ReportRow[] => {
    const row = (
      metric: string,
      value: string,
      extra: string | null,
      missing: boolean,
    ): ReportRow => ({
      period: PERIOD,
      metric,
      value,
      title:
        missing && pReason
          ? `GET /finance/profit — ${pReason}`
          : missing && rReason
            ? `GET /reprint/report — ${rReason}`
            : extra ?? `period is the UI-selected pill (“${PERIOD}”); no endpoint returns a period`,
    });
    const out: ReportRow[] = [];
    out.push(row('Revenue (excl. GST)', rev == null ? '—' : inr(rev), null, pMissing));
    out.push(row('Direct costs · cards, ink, lamination', dc == null ? '—' : `−${inr(dc)}`, null, pMissing));
    out.push(row('Running costs · staff, power, courier', oc == null ? '—' : `−${inr(oc)}`, null, pMissing));
    out.push(row('Sales commission', comm == null ? '—' : `−${inr(comm)}`, null, pMissing));
    out.push(row('Net profit', np == null ? '—' : inr(np), null, pMissing));
    const cb = reprint?.customer_billing;
    out.push(
      row(
        'Reprints billed to customer',
        cb?.total == null ? '—' : inr(cb.total),
        cb ? `billable_count ${dash(String(cb.billable_count))}` : null,
        rMissing,
      ),
    );
    const fr = reprint?.free_replacements;
    out.push(
      row(
        'Free replacements',
        fr?.count == null ? '—' : String(fr.count),
        fr ? `quantity ${fr.quantity}` : null,
        rMissing,
      ),
    );
    const icl = reprint?.internal_cost_liability;
    out.push(
      row(
        'Internal reprint liability',
        icl?.total == null ? '—' : inr(icl.total),
        icl ? `count ${icl.count}` : null,
        rMissing,
      ),
    );
    const vr = reprint?.vendor_reprints;
    out.push(
      row(
        'Vendor reprints',
        vr?.count == null ? '—' : String(vr.count),
        vr
          ? `quantity ${vr.quantity} · internal cost liability ${inr(
              vr.internal_cost_liability,
            )}`
          : null,
        rMissing,
      ),
    );
    const tot = reprint?.totals;
    out.push(
      row(
        'Total reprints',
        tot?.reprints == null ? '—' : String(tot.reprints),
        tot ? `quantity ${tot.quantity}` : null,
        rMissing,
      ),
    );
    return out;
  }, [profit, reprint, pMissing, rMissing, pReason, rReason]);

  /* ------------------------------------------------------------- actions */
  const sayGap = (what: string, why: string) => {
    setError(null);
    setRowNote(null);
    setGap(`${what} — ${why}`);
  };

  const openRow = (metric: string) => {
    setError(null);
    setGap(null);
    setRowNote(
      `No report-detail route exists for this screen — “${metric}” cannot be drilled into (` +
        `GET /reprint/report and GET /finance/profit each return one aggregate payload); nothing was requested.`,
    );
  };

  /* ------------------------------------------------------------- render */
  const cardStyle = { padding: 16, borderRadius: 14, border: '1px solid var(--outline-variant)', background: '#fff', minWidth: 160, flex: 'none' } as const;

  return (
    <div>
      <style>{Q36_CSS}</style>

      <div className="page-head" style={{ flexWrap: 'wrap', gap: 16, alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ minWidth: 0 }}>
          <h1 className="q36-h" style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>
            Reports
          </h1>
          <div style={{ fontSize: 14, color: 'var(--on-surface-variant)', marginTop: 4 }}>
            Your numbers only. Sub Vendor internal costs are never shown here.
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <span className="q36-btn q36-b2">{PERIOD}</span>
          <button
            type="button"
            className="q36-btn q36-b2"
            data-a11="1"
            disabled
            title="no export route exists for this screen (backend ask)"
            onClick={() =>
              sayGap(
                'Export',
                'no export route exists for Reports and commission — nothing was downloaded.',
              )
            }
          >
            <Icon name="download" size={14} />
            Export
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: '#fff', border: '1px solid var(--outline-variant)', fontSize: 13, fontWeight: 600, flexWrap: 'wrap', alignSelf: 'flex-start', marginTop: 8 }}>
        {TABS.map((t) => (
          <a
            key={t}
            href={`#${t.toLowerCase()}`}
            style={{
              padding: '8px 14px',
              borderRadius: 9,
              color: tab === t ? '#fff' : '#4A5368',
              textDecoration: 'none',
              background: tab === t ? '#0E1422' : 'transparent',
            }}
            onClick={(e) => {
              e.preventDefault();
              setGap(null);
              setError(null);
              setRowNote(null);
              setTab(t);
            }}
          >
            {t}
          </a>
        ))}
      </div>

      {overview ? (
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', margin: '10px 0 4px' }}>
          Your scope:{' '}
          <b>{overview.clients} schools</b> ·{' '}
          <b>{overview.students} students</b> · <b>{overview.projects} projects</b> ·
          <b>{overview.open_orders} open orders</b> ·{' '}
          <b>{overview.awaiting_confirm} awaiting confirm</b> ·{' '}
          <b>{overview.in_production} in production</b>
        </div>
      ) : null}
      {ovReason && !error && (
        <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', margin: '10px 0 4px' }}>{ovReason}</div>
      )}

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
      {rowNote && !error && !gap && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{rowNote}</div>
        </div>
      )}
      {!error && !loading && !overview && !profit && !reprint && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">GET /vendor/overview · GET /finance/profit · GET /reprint/report answered 200 with no data — all figures render —.</div>
        </div>
      )}

      {/* summary cards — one per prototype tab pill; values only where a read sent them */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, margin: '16px 0 4px' }}>
        {TABS.map((t) => {
          const value = cardValue(t);
          const reason = cardReason(t);
          return (
            <div key={t} style={cardStyle} title={reason ?? `GET /finance/profit · ${t.toLowerCase()}`}>
              <div className="q36-lbl">{t}</div>
              <div className="v" style={{ color: reason ? 'var(--on-surface-variant)' : undefined }}>{value}</div>
              <div className="s">{t === 'Sales' ? 'Revenue, excl. GST' : t === 'Collections' ? 'Payments received this period' : t === 'Expenses' ? 'Direct + running costs' : t === 'Commission' ? 'Paid after verified delivery, excl. GST' : t === 'Settlement' ? 'Settled to your account' : 'Revenue − direct − running − commission'}</div>
              {reason ? <div className="r">{reason}</div> : null}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 16, marginTop: 18 }}>
        {/* 1 — Revenue and costs */}
        <section className="q36-card" style={{ gridColumn: 'span 7', padding: 20, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div className="q36-h" style={{ fontSize: 18, fontWeight: 700 }}>
              Revenue and costs
            </div>
            <div style={{ display: 'flex', gap: 14, fontSize: 12, color: '#4A5368' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--primary, #4F5BFF)' }} />
                Revenue (excl. GST)
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 3, background: '#C5CAD6' }} />
                All costs
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 18, height: 200, paddingTop: 8, borderBottom: '1px solid #EEF0F5', alignItems: 'center', justifyContent: 'center', color: 'var(--on-surface-variant)', fontSize: 12 }}>
            No monthly series comes back from GET /vendor/overview · GET /finance/profit · GET /reprint/report — the bars stay empty; the aggregates the server did send are in the cards and tables below.
          </div>
          <div className="q36-mono" style={{ display: 'flex', justifyContent: 'space-around', fontSize: 11, color: '#646D82', marginTop: 8 }}>
            <span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
            <b>{inr(rev)}</b> revenue ·{' '}
            <b>{inr(costs)}</b> direct + running costs ·{' '}
            <b>{inr(comm)}</b> sales commission{' '}
            {margin != null ? `· ${margin.toFixed(1)}% margin` : ''}
          </div>
        </section>

        {/* 2 — November profit */}
        <section className="q36-card" style={{ gridColumn: 'span 5', padding: 20, minWidth: 0 }}>
          <div className="q36-h" style={{ fontSize: 18, fontWeight: 700, marginBottom: 6 }}>
            {PERIOD} profit
          </div>
          <div className="q36-bd" style={{ borderTop: 0 }}>
            <span>Revenue, excluding GST</span>
            <span className="q36-mono" style={{ fontWeight: 600 }}>{inr(rev)}</span>
          </div>
          <div className="q36-bd">
            <span style={{ color: '#4A5368' }}>Direct costs · cards, ink, lamination</span>
            <span className="q36-mono">−{inr(dc)}</span>
          </div>
          <div className="q36-bd">
            <span style={{ color: '#4A5368' }}>Running costs · staff, power, courier</span>
            <span className="q36-mono">−{inr(oc)}</span>
          </div>
          <div className="q36-bd">
            <span style={{ color: '#4A5368' }}>Sales commission</span>
            <span className="q36-mono">−{inr(comm)}</span>
          </div>
          <div className="q36-bd" style={{ borderTop: '2px solid #0E1422', paddingTop: 14 }}>
            <span className="q36-h" style={{ fontSize: 16, fontWeight: 800 }}>
              Net profit
            </span>
            <span className="q36-h" style={{ fontSize: 22, fontWeight: 800, color: '#047857' }}>
              {inr(np)}
            </span>
          </div>
          <div style={{ height: 8, borderRadius: 9999, background: '#EEF0F5', overflow: 'hidden', marginTop: 6 }}>
            <div
              style={{
                width: margin == null ? 0 : Math.min(100, Math.max(0, margin)),
                height: '100%',
                borderRadius: 9999,
                background: '#0E9F6E',
                animation: 'q36up .6s ease .2s both',
              }}
            />
          </div>
          <div style={{ fontSize: 12, color: '#646D82', marginTop: 6, lineHeight: 1.5 }}>
            {margin != null ? `${margin.toFixed(1)}% margin · ` : ''}GST collected is not counted as revenue.
            {pReason ? ` ${pReason}` : ''}
          </div>
        </section>

        {/* 3 — Sales commission: report table + commission breakdown */}
        <section className="q36-card" style={{ gridColumn: 'span 12', overflow: 'hidden', minWidth: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px' }}>
            <div className="q36-h" style={{ fontSize: 18, fontWeight: 700 }}>
              Sales commission
            </div>
            <span style={{ fontSize: 12, color: '#646D82' }}>
              Paid after delivery and verified payment · excludes GST, cancellations and refunds
            </span>
          </div>
          <div style={{ overflowX: 'auto', padding: '0 18px' }}>
            <table className="q36-tbl">
              <thead>
                <tr>
                  <th>Period</th>
                  <th>Metric</th>
                  <th className="q36-n">Value</th>
                  <th>Source / note</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr style={{ cursor: 'default' }}>
                    <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                      Loading your numbers — GET /finance/profit · GET /reprint/report…
                    </td>
                  </tr>
                ) : null}
                {!loading &&
                  reportRows.map((r) => (
                    <tr key={r.metric} onClick={() => openRow(r.metric)} style={{ cursor: 'pointer' }}>
                      <td style={{ color: 'var(--on-surface-variant)' }}>{r.period}</td>
                      <td>{r.metric}</td>
                      <td className="q36-n" title={r.title}>
                        {r.value}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>{r.title.split(' — ')[1] ?? r.title.split(' — ')[0]}</td>
                    </tr>
                  ))}
                {!loading && reportRows.length === 0 && (
                  <tr style={{ cursor: 'default' }}>
                    <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                      No report row came back from GET /finance/profit or GET /reprint/report — a real empty payload, not a sample.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ padding: '0 18px 18px' }}>
            <div className="q36-h" style={{ fontSize: 16, fontWeight: 700, marginBottom: 6, marginTop: 18 }}>
              Commission breakdown
            </div>
            <div style={{ overflowX: 'auto', padding: '0 18px' }}>
              <table className="q36-tbl">
                <thead>
                  <tr>
                    <th>Sales person</th>
                    <th className="q36-n">Orders</th>
                    <th className="q36-n">Eligible sales</th>
                    <th className="q36-n">Rate</th>
                    <th className="q36-n">Commission</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  <tr style={{ cursor: 'default' }}>
                    <td colSpan={6} style={{ color: 'var(--on-surface-variant)' }}>
                      Per-sales-person commission is not returned by any of this screen's reads —
                      GET /commission/report (api.ts:2178) holds it but is not wired here, so no row is fabricated.
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="q36-note info" style={{ marginTop: 10 }}>
              The breakdown table keeps the prototype's headers (Sales person · Orders · Eligible sales · Rate ·
              Commission · Status). GET /commission/report holds sales-person earnings and vendor commissions, but
              this screen wires only GET /vendor/overview, GET /reprint/report and GET /finance/profit — the
              breakdown stays empty until that read is added (backend task).
            </p>
          </div>
        </section>
      </div>

      <div className="hint" style={{ marginTop: 14 }}>
        Real reads: GET /vendor/overview (scope counts) · GET /finance/profit (revenue / direct / operating /
        commission / net) · GET /reprint/report (C38 reprint liability). Collections and settlement have no
        vendor-scoped read among these routes, so they render —. There is no export route and no report-detail
        route for this screen — Export stays disabled and row click names the gap instead of opening a fake
        detail. No sample value anywhere: a missing figure is —, never a made-up number.
      </div>
    </div>
  );
}
