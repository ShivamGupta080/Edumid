'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  svFinanceApi,
  type SvCommissionReport,
  type SvCommissionRule,
  type SvSalesPerson,
} from '@/lib/api';
import { getToken } from '@/lib/session';
import { inr } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — Screen **34 Earnings and commission** — route `commission`
 * (sv2Routes.ts:73, label "Earnings and commission", icon percent, Finance group).
 * Live nav number via sv2Num('commission'); the shell's badge/numbering is the
 * source of truth, the task's "screen 34" is the file number (same off-by-one the
 * skill warns about for other screens).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   There is no `SV_PROTO['Vendor-Earnings']` doc — checked; the task falls back to
 *   the nearest earnings/commission key, which is `SV_PROTO['Vendor-Reports']` → its
 *   "Commission" section: header "Sales commission · Paid after delivery and
 *   verified payment · excludes GST, cancellations and refunds"; table
 *   Sales person | Orders | Eligible sales | Rate | Commission | Status
 *   (Amit Verma 6 ₹4,82,000 3% ₹14,460 Ready to pay;
 *   Neha Kapoor 4 ₹3,10,500 3% ₹9,315 Waiting for delivery;
 *   Sameer Khan 2 ₹1,25,000 ₹2 / card ₹3,120 Paid 18 Nov).
 *
 * API (real controller routes, grepped in the backend — never the prototype's
 * mock api.js):
 *   GET /commission/rules        subVendorApi.commissionRules  (api.ts:2174)
 *                              → { data: SvCommissionRule[]
 *                                {id, scope, vendor_id, type, rate, max_rate, active} }
 *   GET /commission/report       subVendorApi.commissionReport (api.ts:2178)
 *                              → { data: SvCommissionReport { scope,
 *                                sales_person_earnings[{sales_person_id,
 *                                sales_person_name, vendor_id, payable_earnings,
 *                                paid_earnings, attributed_amount_excl_gst,
 *                                pending_orders}],
 *                                vendor_commissions[{vendor_id, payable, settled,
 *                                attributed_amount_excl_gst}],
 *                                pending_payouts[{vendor_id, pending_payout}],
 *                                completed_settlements[{vendor_id, completed_settlement}] } }
 *   GET /commission/sales-persons subVendorApi.salesPersons     (api.ts:2182)
 *                              → { data: SvSalesPerson[] {id, name, vendor_id} }
 *   Writes exist but are NOT executed from this screen (data-safety rule):
 *     POST /commission/rules, POST /commission/sales-persons,
 *     POST /commission/orders/:orderId/attribution,
 *     POST /commission/orders/:orderId/compute
 *
 * Mapping to the prototype's three tables:
 *   · Commission rules   → rule = type, rate = rate, condition = scope (+ max cap),
 *                          active badge — GET /commission/rules
 *   · Commission report  → period = scope, sales = attributed_amount_excl_gst,
 *                          commission = payable, net = payable − settled
 *                          — GET /commission/report (vendor_commissions)
 *   · Sales persons      → name, orders = pending_orders,
 *                          commission = payable_earnings
 *                          — salesPersons joined with sales_person_earnings
 *
 * Honest gaps: missing value → `—` with the server's meta.reason in `title`; a
 * failed call → HTTP status + server message, never swallowed. Write buttons are
 * visually disabled (aria-disabled + title) and never fire a POST.
 */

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

const Q34_CSS = `
.sv2 .q34-body { display: flex; flex-direction: column; gap: 16px; }
.sv2 .q34-kpis { display: flex; gap: 12px; flex-wrap: wrap; }
.sv2 .q34-tile { border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 14px; padding: 14px 16px; background: var(--surface-container-lowest, #fff); min-width: 150px; flex: 1 1 140px; }
.sv2 .q34-tile .t { font-size: 12px; font-weight: 600; color: var(--on-surface-variant, #646D82); }
.sv2 .q34-tile .v { font-size: 26px; font-weight: 800; margin-top: 4px; letter-spacing: -0.01em; }
.sv2 .q34-tile .v.muted { color: var(--on-surface-variant, #646D82); }
.sv2 .q34-sec { margin-top: 18px; }
.sv2 .q34-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }
.sv2 .q34-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -0.02em; font-size: 17px; font-weight: 800; margin: 0; }
.sv2 .q34-sub { font-size: 12.5px; color: var(--on-surface-variant, #646D82); margin: 0; }
.sv2 .q34-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.sv2 .q34-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.sv2 .q34-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.sv2 .q34-tbl tr:last-child td { border-bottom: 0; }
.sv2 .q34-tbl tbody tr { cursor: pointer; }
.sv2 .q34-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.sv2 .q34-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.sv2 .q34-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.sv2 .q34-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.sv2 .q34-empty { padding: 40px 16px; text-align: center; color: var(--on-surface-variant, #646D82); }
`;

type RuleRow = { rule: string; rate: string; condition: string; active: boolean; title: string };
type ReportRow = { period: string; sales: string; commission: string; net: string; title: string };
type PersonRow = { name: string; orders: string; commission: string; title: string };

export default function SvV2Screen34({ onNav }: { onNav: (id: string) => void }) {
  const [rules, setRules] = useState<SvCommissionRule[]>([]);
  const [report, setReport] = useState<SvCommissionReport | null>(null);
  const [persons, setPersons] = useState<SvSalesPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [rulesNote, setRulesNote] = useState<string | null>(null);
  const [reportNote, setReportNote] = useState<string | null>(null);
  const [personsNote, setPersonsNote] = useState<string | null>(null);

  const loadAll = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    await Promise.all([
      (async () => {
        try {
          const res = await svFinanceApi.commissionRules(token);
          const data = Array.isArray(res.data) ? (res.data as SvCommissionRule[]) : [];
          setRules(data);
          setRulesNote(
            !Array.isArray(res.data) && res.meta?.reason
              ? `GET /commission/rules answered 200 with meta.reason “${dash(res.meta.reason)}” — no rules returned.`
              : null,
          );
        } catch (e) {
          setRules([]);
          setRulesNote(errText(e, 'GET /commission/rules failed'));
        }
      })(),
      (async () => {
        try {
          const res = await svFinanceApi.commissionReport(token);
          setReport(res.data ?? null);
          setReportNote(
            !res.data && res.meta?.reason
              ? `GET /commission/report answered 200 with meta.reason “${dash(res.meta.reason)}” — no report yet.`
              : null,
          );
        } catch (e) {
          setReport(null);
          setReportNote(errText(e, 'GET /commission/report failed'));
        }
      })(),
      (async () => {
        try {
          const res = await svFinanceApi.salesPersons(token);
          const data = Array.isArray(res.data) ? (res.data as SvSalesPerson[]) : [];
          setPersons(data);
          setPersonsNote(
            !Array.isArray(res.data) && res.meta?.reason
              ? `GET /commission/sales-persons answered 200 with meta.reason “${dash(res.meta.reason)}” — no sales persons yet.`
              : null,
          );
        } catch (e) {
          setPersons([]);
          setPersonsNote(errText(e, 'GET /commission/sales-persons failed'));
        }
      })(),
    ]);
    setLoading(false);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load earnings and commission.');
      setLoading(false);
      return;
    }
    void loadAll(token);
  }, [loadAll]);

  /* ---------------------------------------------------------------- derived */
  const ruleRows = useMemo((): RuleRow[] => {
    return rules.map((r) => {
      const condParts = [dash(r.scope)];
      if (typeof r.max_rate === 'number' && Number.isFinite(r.max_rate)) {
        condParts.push(`cap ${inr(r.max_rate)}`);
      }
      const condition = condParts.filter(Boolean).join(' · ') || '—';
      const rate = typeof r.rate === 'number' && Number.isFinite(r.rate) ? `${String(r.rate)}%` : '—';
      return {
        rule: dash(r.type) || '—',
        rate,
        condition,
        active: !!r.active,
        title: `GET /commission/rules · id ${dash(r.id)} · scope ${dash(r.scope)} · vendor ${dash(r.vendor_id)} · ${r.active ? 'active' : 'inactive'}`,
      };
    });
  }, [rules]);

  const earningsByPerson = useMemo(() => {
    const m = new Map<string, NonNullable<SvCommissionReport['sales_person_earnings']>[number]>();
    (report?.sales_person_earnings ?? []).forEach((e) => m.set(e.sales_person_id, e));
    return m;
  }, [report]);

  const reportRows = useMemo((): ReportRow[] => {
    const rows: ReportRow[] = (report?.vendor_commissions ?? []).map((vc) => {
      const sales = typeof vc.attributed_amount_excl_gst === 'number' ? inr(vc.attributed_amount_excl_gst) : '—';
      const commission = typeof vc.payable === 'number' ? inr(vc.payable) : '—';
      const settled = typeof vc.settled === 'number' ? vc.settled : null;
      const net = typeof vc.payable === 'number' && settled !== null ? inr(vc.payable - settled) : '—';
      return {
        period: dash(report?.scope) || '—',
        sales,
        commission,
        net,
        title: `GET /commission/report · vendor ${dash(vc.vendor_id)} · payable ${inr(vc.payable)} · settled ${inr(vc.settled)} · attributed ${inr(vc.attributed_amount_excl_gst)}`,
      };
    });
    if (!rows.length) {
      rows.push({
        period: dash(report?.scope) || '—',
        sales: '—',
        commission: '—',
        net: '—',
        title: reportNote ?? 'GET /commission/report returned no vendor commission rows.',
      });
    }
    return rows;
  }, [report, reportNote]);

  const personRows = useMemo((): PersonRow[] => {
    return persons.map((p) => {
      const e = earningsByPerson.get(p.id);
      const orders = e ? String(e.pending_orders) : '—';
      const commission = e && typeof e.payable_earnings === 'number' ? inr(e.payable_earnings) : '—';
      return {
        name: dash(p.name) || '—',
        orders,
        commission,
        title: `GET /commission/sales-persons · id ${dash(p.id)} · vendor ${dash(p.vendor_id)} · ${e ? `payable ${inr(e.payable_earnings)} · pending orders ${e.pending_orders}` : 'no earnings row in GET /commission/report'}`,
      };
    });
  }, [persons, earningsByPerson]);

  const sumNumber = useMemo(
    () => (rows: { value: number | null }[]): { sum: number; any: boolean } => {
      let sum = 0;
      let any = false;
      for (const r of rows) {
        if (r.value !== null) { sum += r.value; any = true; }
      }
      return { sum, any };
    },
    [],
  );

  const totalCommission = useMemo(() => {
    const { sum, any } = sumNumber((report?.vendor_commissions ?? []).map((vc) => ({ value: typeof vc.payable === 'number' ? vc.payable : null })));
    return any ? inr(sum) : '—';
  }, [report]);

  const totalPending = useMemo(() => {
    const { sum, any } = sumNumber((report?.pending_payouts ?? []).map((pp) => ({ value: typeof pp.pending_payout === 'number' ? pp.pending_payout : null })));
    return any ? inr(sum) : '—';
  }, [report]);

  const totalSettled = useMemo(() => {
    const { sum, any } = sumNumber((report?.completed_settlements ?? []).map((cs) => ({ value: typeof cs.completed_settlement === 'number' ? cs.completed_settlement : null })));
    return any ? inr(sum) : '—';
  }, [report]);

  /* ---------------------------------------------------------------- actions */
  const sayGap = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  const onSetRules = () => {
    sayGap(
      'Set commission rules',
      'POST /commission/rules exists but its success path is not executed from this screen (data-safety rule). No rule was sent to the server.',
    );
  };
  const onAddPerson = () => {
    sayGap(
      'Add sales person',
      'POST /commission/sales-persons exists but its success path is not executed from this screen (data-safety rule). No sales person was created.',
    );
  };
  const onRowClick = () => {
    sayGap(
      'Commission detail',
      'No commission detail route exists yet (no GET /commission/orders/:id or similar), so a row click opens nothing — this is the prototype’s flat commission table.',
    );
  };

  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q34_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Earnings and commission</h1>
            <p style={{ margin: 0 }}>
              Commission rules, the earnings report and sales persons — Sub Vendor
              scope only (GET /commission/rules · GET /commission/report ·
              GET /commission/sales-persons).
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

      {/* KPIs */}
      <section aria-label="Commission totals">
        <div className="q34-kpis">
          <div className="q34-tile">
            <div className="t">Total commission</div>
            <div className="v">{totalCommission}</div>
          </div>
          <div className="q34-tile">
            <div className="t">Pending payouts</div>
            <div className="v muted">{totalPending}</div>
          </div>
          <div className="q34-tile">
            <div className="t">Settled</div>
            <div className="v muted">{totalSettled}</div>
          </div>
        </div>
        <p className="q34-note" style={{ marginTop: -6 }}>
          Totals come from GET /commission/report (vendor_commissions /
          pending_payouts / completed_settlements). `—` means the server sent no
          number for this vendor scope — never a made-up value.
        </p>
      </section>

      {/* 1 — Commission rules */}
      <section className="q34-sec">
        <div className="q34-head">
          <div>
            <h2 className="q34-h">Commission rules</h2>
            <p className="q34-sub">
              Platform + own vendor rules from GET /commission/rules (api.ts:2174 ·
              C71). Rule = type, Rate = rate, Condition = scope + max cap,
              Active = the rule's active flag. “Set commission rules” is a write
              (POST /commission/rules) and is not executed here.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={{ opacity: 0.55, cursor: 'not-allowed' }}
            title="POST /commission/rules exists but its success path is not executed from this screen (data-safety rule)."
            onClick={onSetRules}
          >
            <Icon name="sliders" size={14} />
            Set commission rules
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q34-tbl">
            <thead>
              <tr>
                <th>Rule</th>
                <th>Rate</th>
                <th>Condition</th>
                <th>Active</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading commission rules — GET /commission/rules…
                  </td>
                </tr>
              )}
              {!loading &&
                ruleRows.map((r) => (
                  <tr key={r.rule + '|' + r.condition} onClick={onRowClick} title={r.title}>
                    <td><span className="q34-mono">{r.rule}</span></td>
                    <td>{r.rate}</td>
                    <td>{r.condition}</td>
                    <td>
                      <span className={`chip ${r.active ? 'success' : ''}`}>
                        {r.active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              {!loading && !ruleRows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    {rulesNote ??
                      'GET /commission/rules returned no commission rules for this vendor scope — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {rulesNote && !loading && <p className="q34-note info">{rulesNote}</p>}
      </section>

      {/* 2 — Commission report */}
      <section className="q34-sec">
        <div className="q34-head">
          <div>
            <h2 className="q34-h">Commission report</h2>
            <p className="q34-sub">
              Period, sales, commission and net from GET /commission/report
              (api.ts:2178 · C71). Vendor commissions are caller-scoped: this
              vendor only. Net = commission − settled.
            </p>
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q34-tbl">
            <thead>
              <tr>
                <th>Period</th>
                <th>Sales</th>
                <th>Commission</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading commission report — GET /commission/report…
                  </td>
                </tr>
              )}
              {!loading &&
                reportRows.map((r) => (
                  <tr key={r.period + '|' + r.sales} onClick={onRowClick} title={r.title}>
                    <td><span className="q34-mono">{r.period}</span></td>
                    <td>{r.sales}</td>
                    <td>{r.commission}</td>
                    <td>{r.net}</td>
                  </tr>
                ))}
              {!loading && !report && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    {reportNote ??
                      'GET /commission/report returned no data — a real empty state, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {reportNote && !loading && <p className="q34-note info">{reportNote}</p>}
      </section>

      {/* 3 — Sales persons */}
      <section className="q34-sec">
        <div className="q34-head">
          <div>
            <h2 className="q34-h">Sales persons</h2>
            <p className="q34-sub">
              Name, orders and commission — GET /commission/sales-persons
              (api.ts:2182 · C72) joined with the earnings rows of
              GET /commission/report. “Add sales person” is a write and is not
              executed here.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={{ opacity: 0.55, cursor: 'not-allowed' }}
            title="POST /commission/sales-persons exists but its success path is not executed from this screen (data-safety rule)."
            onClick={onAddPerson}
          >
            <Icon name="userPlus" size={14} />
            Add sales person
          </button>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q34-tbl">
            <thead>
              <tr>
                <th>Name</th>
                <th>Orders</th>
                <th>Commission</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={3} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading sales persons — GET /commission/sales-persons…
                  </td>
                </tr>
              )}
              {!loading &&
                personRows.map((r) => (
                  <tr key={r.name} onClick={onRowClick} title={r.title}>
                    <td>{r.name}</td>
                    <td>{r.orders}</td>
                    <td>{r.commission}</td>
                  </tr>
                ))}
              {!loading && !personRows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={3} style={{ color: 'var(--on-surface-variant)' }}>
                    {personsNote ??
                      'GET /commission/sales-persons returned no sales persons for this vendor scope — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {personsNote && !loading && <p className="q34-note info">{personsNote}</p>}
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /commission/rules (api.ts:2174) · GET /commission/report
        (api.ts:2178) · GET /commission/sales-persons (api.ts:2182). Every call
        re-checks permission + scope server-side; the console never decides
        authorization. Writes POST /commission/rules, POST /commission/sales-persons,
        POST /commission/orders/:orderId/attribution and
        POST /commission/orders/:orderId/compute exist in api.ts but are NOT
        executed from this screen — the write buttons stay disabled and explain
        the gap on click. Nothing here is filled with sample data; a missing
        value renders “—” with the server's meta.reason in title.
      </div>
    </div>
  );
}
