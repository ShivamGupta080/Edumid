'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { svFinanceApi, type SvExpense } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **32 Expenses** — route `p-expenses`
 * (sv2Routes.ts:71, Finance group), prototype key `Vendor-Expenses`
 * (`02_DESIGN/Web_Console/sub_vendor_console_v2.html`, embedded document,
 * extracted to `proto_Vendor-Expenses.html`).
 *
 * Prototype (UI truth): header `Expenses` 30px/800 + sub-line
 * "Your business costs, with receipts. Only you and authorised Super Admins see
 * them; a Main Vendor never sees a Sub Vendor's expenses (C83)."; right:
 * `Add expense` (x-btn x-b1). KPI strip: This month / Materials / Labour /
 * Courier and packing. Table `x-tbl` heads Date | Category | Description |
 * Amount | Receipt — chips Attached (x-ok) / Missing (x-warn); `tbody tr{cursor:pointer}`
 * opens the shell drawer (`window.SV_openDrill`). Aside: `New expense` form
 * Date · Category · Amount · Description + Attach receipt (x-b2 sm) + Save
 * (x-b1 sm); foot note "Expenses never change invoices, commission or
 * settlements on their own (C83). They feed the Expense and Profit reports."
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`). GET only is executed; the POST is declared but never called
 * (data-safety rule, same pattern as screen 28's requestWithdrawal).
 *   GET  /finance/expenses   svFinanceApi.expenses (api.ts:2150) — C83: only this
 *        vendor + Super Admin. { data: { scope?, vendor_id?, expenses: SvExpense[] } }
 *        — every row is this vendor's own; nothing cross-vendor ever renders.
 *   POST /finance/expenses   svFinanceApi.createExpense (api.ts:2157) —
 *        { category, amount, exp_date, description } — DECLARED, NOT executed
 *        from this screen; Save states the gap and sends nothing (C83, audited).
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · create is not executed — Save shows the exact body api.ts:2157 would send
 *     and states that nothing leaves the browser.
 *   · receipt attach — no upload endpoint; document_url absent → Missing chip,
 *     never a fake file or link.
 *   · money cards computed from real rows only; no rows → `—`, never a sample ₹.
 */

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** `string | number` money columns (expense amount) → number. */
function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** `₹1,02,359` — Indian grouping, the prototype's own money format. */
function inr(v: number | null | undefined, decimals = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `₹${new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v)}`;
}

/** `23 Nov` — the prototype's own short date (no year in the table). */
function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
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

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a not-yet-executed write stays enabled with an honest guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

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

/** The prototype's own category chips (x-info / x-ok / x-warn / x-mute). */
const CATEGORIES = [
  'Materials',
  'Labour',
  'Courier and packing',
  'Electricity',
  'Packaging',
  'Machinery',
  'Other',
] as const;

/** Screen-local CSS — the prototype document's own `.x-*` block, prefixed.
 *  (`src/styles/subvendor_v2_shell.css` is the shell layer; a rule written
 *  there for this body never reaches the browser, same note as screen 14/15.)
 *
 *  .x-card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .x-tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *           bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px,
 *           border-bottom #EEF0F5 · tr cursor pointer + hover #F5F6FF
 *  .x-chip  height 22px / gap 6 / radius 999px / font 11px 600
 *           x-ok #E6F6EF on #047857 · x-warn #FEF3E2 on #B45309
 *           x-info #EEF0FF on #3A44E0 · x-mute #EEF0F5 on #4A5368
 *  .x-lbl   11px 700 .08em uppercase #646D82
 *  .x-in    min-height 44px / border 1px #E5E7EF / radius 12 / padding 0 12px
 *  .b1      #4F5BFF on #fff · .b2 #fff on #0E1422 border #E5E7EF
 *  @keyframes q32up = up (opacity 0 + translateY(12px) → none, .55s)
 */
const Q32_CSS = `
.q32-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q32-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); overflow: hidden; }
.q32-kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
.q32-kpi .c { padding: 16px; display: flex; flex-direction: column; gap: 6px; }
.q32-kpi .lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.q32-kpi .v { font-family: 'Plus Jakarta Sans', Inter, sans-serif; font-size: 26px; font-weight: 800; color: var(--on-surface, #0E1422); }
.q32-kpi .sub { font-size: 12px; color: var(--on-surface-variant, #646D82); margin-top: 2px; }
.q32-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q32-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q32-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q32-tbl tr:last-child td { border-bottom: 0; }
.q32-tbl tbody tr { cursor: pointer; }
.q32-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q32-chip { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.q32-chip.ok { background: var(--success-container, #E6F6EF); color: var(--success, #047857); }
.q32-chip.warn { background: var(--warn-container, #FEF3E2); color: var(--warn, #B45309); }
.q32-chip.info { background: var(--primary-container, #EEF0FF); color: var(--primary, #4F5BFF); }
.q32-lbl { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.q32-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 14px; }
.q32-form label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; color: var(--on-surface-variant, #4A5368); }
.q32-inp { min-height: 44px; border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 12px; padding: 0 12px; display: flex; align-items: center; gap: 8px; font-size: 14px; color: var(--on-surface, #0E1422); background: #fff; box-sizing: border-box; width: 100; }
.q32-inp::-webkit-calendar-picker-indicator { flex: none; }
.q32-actions { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
.q32-b1 { background: var(--primary, #4F5BFF); color: #fff; }
.q32-b2 { background: #fff; color: var(--on-surface, #0E1422); border: 1px solid var(--outline-variant, #E5E7EF); }
.q32-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 32px; padding: 0 12px; border-radius: 10px; font: 600 13px Inter, system-ui, sans-serif; border: 1px solid transparent; cursor: pointer; text-decoration: none; white-space: nowrap; box-sizing: border-box; }
.q32-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin-top: 10px; }
.q32-in { animation: q32up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q32up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (max-width: 720px) { .q32-btn { font-size: 12px; padding: 0 8px; } }
`;

export default function SvV2Screen32({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  /* --------------------------------------------------------------- list state */
  const [rows, setRows] = useState<SvExpense[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* -------------------------------------------------------------- add state */
  const [addCat, setAddCat] = useState<string>('');
  const [addAmt, setAddAmt] = useState<string>('');
  const [addDate, setAddDate] = useState<string>('');
  const [addDesc, setAddDesc] = useState<string>('');
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);

  /* ------------------------------------------------------------------ load */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    setGap(null);
    try {
      const res = await svFinanceApi.expenses(token);
      const data = Array.isArray(res.data?.expenses) ? (res.data.expenses as SvExpense[]) : [];
      setRows(data);
      setListNote(
        !Array.isArray(res.data?.expenses)
          ? `GET /finance/expenses answered 200 with meta.reason “${dash((res.data as { meta?: { reason?: string } })?.meta?.reason)}” — no expense on record yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /finance/expenses failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load expenses.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  const total = useMemo(
    () => rows.reduce((acc, r) => acc + (toNum(r.amount) ?? 0), 0),
    [rows],
  );
  const byCategory = useMemo(
    () =>
      CATEGORIES.map((cat) => ({
        cat,
        sum: rows
          .filter((r) => r.category === cat)
          .reduce((acc, r) => acc + (toNum(r.amount) ?? 0), 0),
        n: rows.filter((r) => r.category === cat).length,
      })),
    [rows],
  );
  const anyRow = rows.length > 0;

  const catSum = (cat: string) => byCategory.find((b) => b.cat === cat)?.sum ?? 0;
  const catN = (cat: string) => byCategory.find((b) => b.cat === cat)?.n ?? 0;

  /* ---------------------------------------------------------------- actions */
  const receiptChip = (r: SvExpense) => {
    const ok = Boolean(r.document_url);
    return {
      cls: ok ? 'q32-chip ok' : 'q32-chip warn',
      label: ok ? 'Attached' : 'Missing',
      title: ok
        ? `Receipt on record: ${r.document_url}`
        : 'No receipt attach endpoint exists for POST /finance/expenses, so no file was ever stored — document_url is absent on this row.',
    };
  };

  /** Row click = the prototype's `tbody tr{cursor:pointer}` → the shell's
   *  drawer (SvV2Shell.tsx:207 `window.SV_openDrill`, panel `.sv-drawer`). */
  const openDrill = (r: SvExpense) => {
    const rc = receiptChip(r);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'p-expenses',
      entity: 'Expense',
      id: r.id,
      title: `Expense · ${dash(r.description)}`,
      heads: ['Date', 'Category', 'Description', 'Amount', 'Receipt', 'Recorded'],
      cells: [
        fmtDate(r.exp_date),
        r.category,
        dash(r.description),
        inr(toNum(r.amount)),
        rc.label,
        fmtDate(r.created_at),
      ],
      chips: [rc.label],
    });
  };

  const btnStyle = { padding: 0, flex: 'none' } as const;
  const cardStyle = { padding: 22, borderRadius: 18 } as const;

  /** “Add expense” opens the prototype's own New expense panel (the aside
   *  below). Save confirms in a sheet — and then states the gap: POST
   *  /finance/expenses is declared (api.ts:2157) but its success path is NOT
   *  executed here (data-safety rule). Nothing is sent. */
  const doAdd = () => {
    if (busyRef.current) return;
    if (!addCat || !addAmt || !addDate) {
      setError('Fill category, amount and date first.');
      return;
    }
    const amount = Number(addAmt);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Amount must be a number greater than zero.');
      return;
    }
    onSheet(
      'Record expense',
      `${addCat} · ${inr(amount)} · ${fmtDate(addDate)}`,
      () => {
        setBusy(false);
        busyRef.current = false;
        setGap(
          'Record expense — POST /finance/expenses is declared (api.ts:2157, C83, audited) but this screen never executes its success path (data-safety rule): nothing was sent to the server and no expense row was created. Receipt attach has no upload endpoint either, so no file leaves the browser.',
        );
      },
      `POST /finance/expenses { category: "${addCat}", amount: ${amount}, exp_date: "${addDate}", description: "${dash(addDesc)}" } — the exact body svFinanceApi.createExpense (api.ts:2157) would send. The route is real, but the write path stays unexecuted here by design; confirming only names the gap.`,
      'Recording expense…',
    );
    setBusy(true);
    busyRef.current = true;
    setError(null);
  };

  const doAttach = () => {
    setGap(
      'Attach receipt — no receipt upload route exists for /finance/expenses, so nothing was selected and no file was sent to the server.',
    );
  };

  /* ----------------------------------------------------------------- render */
  const headActions = (
    <button
      type="button"
      className="btn btn-primary"
      data-a11="1"
      style={btnStyle}
      title="New expense — opens the New expense panel below; Save only states the gap (POST not executed)"
      onClick={doAdd}
    >
      <Icon name="plus" size={16} /> Add expense
    </button>
  );

  return (
    <div>
      <style>{Q32_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Expenses</h1>
            <p style={{ margin: 0 }}>
              Your business costs, with receipts. Only you and authorised Super
              Admins see them; a Main Vendor never sees a Sub Vendor's expenses
              (C83).
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          {headActions}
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

      {/* KPI strip — real rows only; `—` when nothing came back */ }
      <div className="q32-kpi">
        <div className="q32-card q32-in c" style={{ animationDelay: '0s' }}>
          <div className="lbl">Total</div>
          <div className="v">{anyRow ? inr(total) : '—'}</div>
        </div>
        {byCategory.map((b) => (
          <div key={b.cat} className="q32-card q32-in c" style={{ animationDelay: '.06s' }}>
            <div className="lbl">{b.cat}</div>
            <div className="v">{anyRow ? inr(b.sum) : '—'}</div>
            <div className="sub">{b.n} expense{b.n === 1 ? '' : 's'}</div>
          </div>
        ))}
      </div>

      {/* expenses table */ }
      <section className="q32-card q32-in" style={{ ...cardStyle, marginTop: 18, display: 'flex', flexDirection: 'column', gap: 10 }} aria-label="Expenses">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 2 }}>
          <h2 className="q32-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Expenses
          </h2>
          <span
            className="q32-chip info"
            style={{ fontSize: 12 }}
            title={`GET /finance/expenses — ${rows.length} expense row${rows.length === 1 ? '' : 's'} in this vendor's own scope (C83)`}
          >
            {rows.length}
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q32-tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Receipt</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your expenses — GET /finance/expenses…
                  </td>
                </tr>
              )}
              {!loading &&
                rows.map((r) => {
                  const rc = receiptChip(r);
                  return (
                    <tr key={r.id} onClick={() => openDrill(r)}>
                      <td>{fmtDate(r.exp_date)}</td>
                      <td>
                        <span className="q32-chip info" title={r.category}>
                          {r.category}
                        </span>
                      </td>
                      <td style={{ minWidth: 0 }}>{dash(r.description)}</td>
                      <td>
                        <span className="q32-num">{inr(toNum(r.amount))}</span>
                      </td>
                      <td>
                        <span className={rc.cls} title={rc.title}>
                          {rc.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              {!loading && !rows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={5} style={{ color: 'var(--on-surface-variant)' }}>
                    GET /finance/expenses returned no expense for your vendor
                    scope (C83) — a real empty list, not a sample. Add one from
                    the panel on the right (Save only states the gap — the
                    write path is not executed from this screen).
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* New expense panel — prototype's aside, real controls, honest gaps */}
      <section className="q32-card q32-in" style={{ padding: 20, marginTop: 18, animationDelay: '.12s' }} aria-label="New expense">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 className="q32-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            New expense
          </h2>
        </div>
        <div className="q32-form">
          <label>
            Date
            <input
              type="date"
              className="q32-inp"
              value={addDate}
              onChange={(e) => setAddDate(e.target.value)}
              aria-label="Expense date"
            />
          </label>
          <label>
            Category
            <select
              className="q32-inp"
              value={addCat}
              onChange={(e) => setAddCat(e.target.value)}
              aria-label="Expense category"
            >
              <option value="">Pick a category</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount
            <input
              type="text"
              className="q32-inp"
              value={addAmt}
              onChange={(e) => setAddAmt(e.target.value.replace(/[^0-9.]/g, ''))}
              aria-label="Expense amount"
            />
          </label>
          <label>
            Description
            <input
              type="text"
              className="q32-inp"
              value={addDesc}
              onChange={(e) => setAddDesc(e.target.value)}
              aria-label="Expense description"
            />
          </label>
        </div>
        <div className="q32-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            style={{ ...OFF }}
            title="No receipt upload route exists for /finance/expenses — nothing can be attached yet"
            onClick={doAttach}
          >
            <Icon name="link" size={14} /> Attach receipt
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-a11="1"
            style={{ minHeight: 32, ...(busy ? OFF : {}) }}
            title={
              addCat && addAmt && addDate
                ? `POST /finance/expenses { category, amount, exp_date, description } — declared (api.ts:2157), success path not executed`
                : 'Fill category, amount and date first'
            }
            onClick={doAdd}
            aria-disabled={busy ? true : undefined}
          >
            <Icon name="check" size={14} /> Save
          </button>
        </div>
        <p className="q32-note">
          Expenses never change invoices, commission or settlements on their own
          (C83). They feed the Expense and Profit reports.
        </p>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /finance/expenses (svFinanceApi.expenses, api.ts:2150 ·
        settlement.controller.ts) — this vendor's own rows only, C83. Real write
        declared, not executed: POST /finance/expenses
        (svFinanceApi.createExpense, api.ts:2157) — it takes category, amount,
        exp_date and description; Save states the gap instead, so no success
        path runs and nothing is written. Receipt attach has no upload endpoint
        → Missing chip, never a fake file.
      </div>
    </div>
  );
}
