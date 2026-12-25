'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  svFinanceApi,
  type SvSettlementLedger,
  type SvWithdrawal,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **33 Settlements** — route `settlements`
 * (sv2Routes.ts:72, Finance group), live nav number `sv2Num('settlements')`.
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'settlements', label: 'Settlements', icon: 'creditCard', group: 'Finance' }`
 *   (sv2Routes.ts:72) · doc key `"Vendor-Settlements"` (SV_PROTO_ROUTE) ·
 *   body = the embedded `SV_PROTO["Vendor-Settlements"]` document. Block for block:
 *   header  `Settlements` + sub "What EdumID owes you after fees, commission and
 *           refunds, and your own month-end closing (C77, C85)."
 *   wallet card · monthly totals: Collected / Deductions / Available now /
 *           Minimum payout
 *   table   `Date | Entry | Amount | Balance` — `tbody tr{cursor:pointer}` row
 *           click posts `{svDrill}` → no settlement-detail route exists in
 *           sv2Routes, so an honest inline note is shown instead
 *   section `Withdrawals` — ref · amount · status (SET-0092 Requested today,
 *           SET-0091 Paid 18 Nov · HDFC ••4412 Paid)
 *   section `Period closing` — October 2026 Closed 3 Nov by Kunal Arora;
 *           November 2026 Open · 2 payments to reconcile first · "Close
 *           November" button
 *   note    "Sub Vendors request withdrawals through you (C77). Closed months
 *           are read-only. Fixes are adjustment entries, never edits (C85)."
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 *   mock `api.js`). GETs only are executed.
 *   GET /finance/settlement/ledger   svFinanceApi.settlementLedger (api.ts:2129)
 *                               → { data: { scope, vendor_id?,
 *                               ledgers: SvSettlementLedger[] } } — C77, the
 *                               caller's own settlement ledger
 *   GET /finance/settlement/withdrawals svFinanceApi.settlementWithdrawals
 *                               (api.ts:2136) → { data: { requests: SvWithdrawal[] } }
 *                               — C77, own withdrawal requests
 *   POST /finance/settlement/withdrawal svFinanceApi.requestWithdrawal
 *                               (api.ts:2142) → { period, amount } — C77:
 *                               DECLARED, NOT executed from this screen;
 *                               “Request withdrawal” stays honest-disabled.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Balance column — SvSettlementLedger has no running-balance field → `—`
 *   · Minimum payout — no vendor-level payout-threshold endpoint; the smallest
 *     min_payout_threshold among withdrawal requests is shown, else `—`
 *   · Period closing — no close-period route exists → “Close November” stays
 *     honest-disabled; month state comes from ledger.status
 *   · Row click — no settlement-detail route in sv2Routes → honest inline note
 */

type LedgerRow = {
  date: string;
  entry: string;
  amount: string;
  balance: string;
  raw: SvSettlementLedger;
};

type WithdrawalRow = {
  ref: string;
  amount: string;
  status: string;
  when: string;
  raw: SvWithdrawal;
};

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

/** Signed money: `−₹31,500` for a negative, `—` when absent. */
function money(v: number | null): string {
  if (v === null) return '—';
  return v < 0 ? `−${inr(-v)}` : inr(v);
}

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

/** Coerce gross_collections / deductions / net_payable / amount, which arrive
 *  as string | number from the server. */
function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** The shell turns any `disabled` button into a “Request to Main Vendor” sheet
 *  (SvV2Shell.tsx:559-573) — a no-execution write stays honest-disabled with
 *  the reason in `title`, never a fake success. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Screen-local CSS — the prototype document's own settlement-card/table block,
 *  prefixed `q33-`. (`src/styles/subvendor_v2_shell.css` is imported by no
 *  page, so a rule written there never reaches the browser — same note as
 *  screens 14/15/16/28/29.) */
const Q33_CSS = `
.q33-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q33-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q33-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); animation: q33up .6s cubic-bezier(.2, .7, .2, 1) both; }
.q33-totals { display: flex; flex-wrap: wrap; gap: 12px 24px; margin: 10px 0 4px; }
.q33-tile { flex: 1 1 160px; min-width: 0; padding: 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); }
.q33-tile .t { font-size: 12px; color: var(--on-surface-variant); }
.q33-tile .v { font-size: 22px; font-weight: 800; margin-top: 6px; font-variant-numeric: tabular-nums; }
.q33-kv { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); font-size: 13px; }
.q33-kv:first-child { border-top: 0; }
.q33-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q33-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q33-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q33-tbl td.num, .q33-tbl th.num { text-align: right; }
.q33-tbl tbody tr { cursor: pointer; }
.q33-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q33-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin: 10px 0; }
.q33-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q33-pay { display: flex; gap: 10px; padding: 12px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); }
@keyframes q33up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen33({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------- ledger state --- */
  const [ledgers, setLedgers] = useState<SvSettlementLedger[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);
  const [ledgerNote, setLedgerNote] = useState<string | null>(null);

  /* ----------------------------------------------------- withdrawals state -- */
  const [withdrawals, setWithdrawals] = useState<SvWithdrawal[]>([]);
  const [wdLoading, setWdLoading] = useState(true);
  const [wdError, setWdError] = useState<string | null>(null);
  const [wdNote, setWdNote] = useState<string | null>(null);

  /* -------------------------------------------------------- notes & errors - */
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  /* ---------------------------------------------------------------- load --- */
  const loadLedger = useCallback(async (token: string) => {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const res = await svFinanceApi.settlementLedger(token);
      const data = Array.isArray(res.data?.ledgers) ? (res.data.ledgers as SvSettlementLedger[]) : [];
      setLedgers(data);
      if (!Array.isArray(res.data?.ledgers)) {
        setLedgerNote(
          `GET /finance/settlement/ledger answered 200 without a ledger list — this vendor's settlement periods render —.`,
        );
      }
    } catch (e) {
      setLedgers([]);
      setLedgerError(errText(e, 'GET /finance/settlement/ledger failed'));
    } finally {
      setLedgerLoading(false);
    }
  }, []);

  const loadWithdrawals = useCallback(async (token: string) => {
    setWdLoading(true);
    setWdError(null);
    try {
      const res = await svFinanceApi.settlementWithdrawals(token);
      const data = Array.isArray(res.data?.requests) ? (res.data.requests as SvWithdrawal[]) : [];
      setWithdrawals(data);
      if (!Array.isArray(res.data?.requests)) {
        setWdNote(
          `GET /finance/settlement/withdrawals answered 200 without a request list — withdrawals render —.`,
        );
      }
    } catch (e) {
      setWithdrawals([]);
      setWdError(errText(e, 'GET /finance/settlement/withdrawals failed'));
    } finally {
      setWdLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to open Settlements.');
      setLedgerLoading(false);
      setWdLoading(false);
      return;
    }
    void loadLedger(token);
    void loadWithdrawals(token);
  }, [loadLedger, loadWithdrawals]);

  /* ---------------------------------------------------------------- derived */
  const collected = useMemo(
    () => ledgers.reduce((acc, r) => acc + (toNum(r.gross_collections) ?? 0), 0),
    [ledgers],
  );
  const deductions = useMemo(
    () => ledgers.reduce((acc, r) => acc + (toNum(r.deductions) ?? 0), 0),
    [ledgers],
  );
  const available = useMemo(
    () => ledgers.reduce((acc, r) => acc + (toNum(r.net_payable) ?? 0), 0),
    [ledgers],
  );

  const minPayout = useMemo(() => {
    const thresholds = withdrawals
      .map((r) => toNum(r.min_payout_threshold))
      .filter((v): v is number => v !== null);
    return thresholds.length ? Math.min(...thresholds) : null;
  }, [withdrawals]);

  const ledgerRows = useMemo(
    () =>
      ledgers.map((r) => ({
        date: fmtDate(r.updated_at),
        entry: dash(r.period),
        amount: money(toNum(r.net_payable)),
        balance: '—',
        raw: r,
      })),
    [ledgers],
  );

  const withdrawalRows = useMemo(
    () =>
      withdrawals.map((r) => ({
        ref: `#${dash(r.id).slice(0, 8)}`,
        amount: money(toNum(r.amount)),
        status: dash(r.status),
        when: fmtDate(r.created_at),
        raw: r,
      })),
    [withdrawals],
  );

  const closedPeriods = useMemo(
    () => ledgers.filter((r) => /closed/i.test(dash(r.status))),
    [ledgers],
  );
  const openPeriods = useMemo(
    () => ledgers.filter((r) => !/closed/i.test(dash(r.status))),
    [ledgers],
  );

  /* ---------------------------------------------------------------- actions */
  const sayGap = (what: string, why: string) => {
    setError(null);
    setNote(null);
    setGap(`${what} — ${why}`);
  };

  const setNoteOnly = (text: string) => {
    setError(null);
    setGap(null);
    setNote(text);
  };

  /** Row click — no settlement-detail route exists in sv2Routes (there is no
   *  GET /finance/settlement/ledger/:id), so an honest inline note is all
   *  that happens (prototype row click posts svDrill; nothing receives it). */
  const openLedgerRow = (r: SvSettlementLedger) => {
    setError(null);
    setNote(null);
    setGap(
      `Settlement period ${dash(r.period)} — no settlement-detail route exists in sv2Routes yet, so nothing opens. ${dash(r.status)} · net payable ${money(toNum(r.net_payable))} · ${fmtDate(r.updated_at)}.`,
    );
  };

  /** POST /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal,
   *  api.ts:2142) is declared but its success path is NOT executed from this
   *  screen (data-safety rule). The button stays honest-disabled. */
  const doRequestWithdrawal = () => {
    sayGap(
      'Request withdrawal',
      'POST /finance/settlement/withdrawal is declared in api.ts (svFinanceApi.requestWithdrawal: { period, amount }) but its success path is not executed here (data-safety rule) — no payout request was sent. Enable it when the write gate is reviewed.',
    );
  };

  const doClosePeriod = () => {
    sayGap(
      'Close period',
      'No close-period route exists in this backend, so a month cannot be closed from here — nothing was sent to the server. Fixes go in as adjustment entries, never edits to a closed month (C85).',
    );
  };

  const wdChip = (status: string) => {
    const s = (status || '').toLowerCase();
    if (s === 'paid' || s === 'completed') return 'chip success';
    if (s === 'requested' || s === 'pending') return 'chip warn';
    return 'chip';
  };

  /* ---------------------------------------------------------------- render */
  const cardStyle = { padding: 20 } as const;

  return (
    <div>
      <style>{Q33_CSS}</style>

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
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Settlements</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
              What EdumID owes you after fees, commission and refunds, and your own month-end closing (C77, C85).
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={{ minHeight: 38, width: '100%', ...OFF }}
            title="POST /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal, api.ts:2142) is declared but its success path is NOT executed from this screen (data-safety rule)"
            onClick={doRequestWithdrawal}
          >
            <Icon name="banknote" size={15} /> Request withdrawal
          </button>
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
      {note && !error && !gap && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="check" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}
      {!error && ledgerNote && !gap && !note && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{ledgerNote}</div>
        </div>
      )}
      {!error && wdNote && !gap && !note && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{wdNote}</div>
        </div>
      )}

      {/* ---------------------------------------------------- wallet card ---- */}
      <section className="q33-card q33-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Settlement wallet">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Settlement wallet</h2>
          <span className="chip" title={ledgerError ?? 'GET /finance/settlement/ledger — C77 settlement ledger for this vendor'}>
            {ledgerLoading ? 'Loading…' : ledgers.length ? String(ledgers.length) : '0'}
          </span>
        </div>
        <div className="q33-totals">
          <div className="q33-tile">
            <div className="t">Collected</div>
            <div className="v">{ledgerLoading ? 'Loading…' : inr(collected)}</div>
          </div>
          <div className="q33-tile">
            <div className="t">Deductions</div>
            <div className="v">{ledgerLoading ? 'Loading…' : deductions > 0 ? `−${inr(deductions)}` : inr(deductions)}</div>
          </div>
          <div className="q33-tile">
            <div className="t">Available now</div>
            <div className="v">{ledgerLoading ? 'Loading…' : inr(available)}</div>
          </div>
          <div className="q33-tile">
            <div className="t">Minimum payout</div>
            <div
              className="v"
              style={{ color: 'var(--on-surface-variant)' }}
              title={
                minPayout === null
                  ? 'no vendor-level payout-threshold endpoint; min_payout_threshold comes per withdrawal request (backend ask)'
                  : undefined
              }
            >
              {minPayout === null ? '—' : inr(minPayout)}
            </div>
          </div>
        </div>
        {ledgerError && (
          <p style={{ marginTop: 10, fontSize: 12, color: 'var(--on-surface-variant)' }}>{ledgerError}</p>
        )}
      </section>

      {/* -------------------------------------------------------- ledger ---- */}
      <section className="q33-card q33-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Settlement ledger">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Ledger</h2>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q33-tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Entry</th>
                <th className="num">Amount</th>
                <th className="num">Balance</th>
              </tr>
            </thead>
            <tbody>
              {ledgerLoading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your settlement ledger — GET /finance/settlement/ledger…
                  </td>
                </tr>
              )}
              {!ledgerLoading &&
                ledgerRows.map((r) => (
                  <tr key={r.raw.id} onClick={() => openLedgerRow(r.raw)}>
                    <td className="q33-mono" style={{ fontSize: 12 }}>
                      {r.date}
                    </td>
                    <td style={{ minWidth: 0 }} title={r.raw.period}>
                      {r.entry}
                    </td>
                    <td className="num q33-mono">{r.amount}</td>
                    <td className="num q33-mono" title="SvSettlementLedger has no running-balance field (backend ask)">
                      —
                    </td>
                  </tr>
                ))}
              {!ledgerLoading && !ledgerRows.length && !ledgerError && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    GET /finance/settlement/ledger returned no settlement period for this vendor — a real empty list, not a sample.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!ledgerLoading && !ledgerRows.length && !ledgerError && (
          <p className="q33-note">
            Amounts come straight from GET /finance/settlement/ledger — nothing is recomputed here. The Balance column has no
            server field yet, so it renders —. A row click has no settlement-detail route to open, so it shows an honest note
            instead.
          </p>
        )}
      </section>

      {/* ---------------------------------------------------- withdrawals --- */}
      <section className="q33-card q33-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Withdrawals">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Withdrawals</h2>
          <span className="chip" title={wdError ?? 'GET /finance/settlement/withdrawals — C77 own withdrawal requests'}>
            {wdLoading ? 'Loading…' : withdrawals.length ? String(withdrawals.length) : '0'}
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q33-tbl">
            <thead>
              <tr>
                <th>Ref</th>
                <th className="num">Amount</th>
                <th>Status</th>
                <th>Requested</th>
              </tr>
            </thead>
            <tbody>
              {wdLoading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your withdrawal requests — GET /finance/settlement/withdrawals…
                  </td>
                </tr>
              )}
              {!wdLoading &&
                withdrawalRows.map((r) => (
                  <tr key={r.raw.id}>
                    <td className="q33-mono" style={{ fontSize: 12 }}>{r.ref}</td>
                    <td className="num q33-mono">{r.amount}</td>
                    <td>
                      <span className={wdChip(r.status)}>{r.status}</span>
                    </td>
                    <td className="q33-mono" style={{ fontSize: 12 }}>{r.when}</td>
                  </tr>
                ))}
              {!wdLoading && !withdrawalRows.length && !wdError && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    GET /finance/settlement/withdrawals returned no withdrawal request for this vendor — a real empty list, not a sample.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!wdLoading && !withdrawalRows.length && !wdError && (
          <p className="q33-note">
            Withdrawal requests come straight from GET /finance/settlement/withdrawals — nothing is recomputed here. A payout
            request is started with the “Request withdrawal” button above.
          </p>
        )}
      </section>

      {/* ------------------------------------------------- period closing --- */}
      <section className="q33-card q33-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Period closing">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Period closing</h2>
        </div>
        {closedPeriods.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            {closedPeriods.map((r) => (
              <div key={r.id} className="q33-kv">
                <span>{dash(r.period)}</span>
                <span className="chip success" title={`GET /finance/settlement/ledger · status ${dash(r.status)}`}>
                  Closed {fmtDate(r.updated_at) !== '—' ? fmtDate(r.updated_at) : ''}
                </span>
              </div>
            ))}
          </div>
        )}
        {openPeriods.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
            {openPeriods.map((r) => (
              <div key={r.id} className="q33-kv">
                <span>{dash(r.period)}</span>
                <span className="chip warn" title={`GET /finance/settlement/ledger · status ${dash(r.status)}`}>
                  Open · {fmtDate(r.updated_at)}
                </span>
              </div>
            ))}
          </div>
        )}
        {!closedPeriods.length && !openPeriods.length && !ledgerLoading && !ledgerError && (
          <p className="q33-note">No settlement period has been posted yet — nothing to close.</p>
        )}
        <button
          type="button"
          className="btn btn-outline btn-sm"
          data-a11="1"
          aria-disabled="true"
          style={{ minHeight: 36, ...OFF }}
          title="No close-period route exists in this backend — a month cannot be closed from this screen (data-safety rule)"
          onClick={doClosePeriod}
        >
          Close November
        </button>
        <p className="q33-note">
          Sub Vendors request withdrawals through you (C77). Closed months are read-only. Fixes are adjustment entries, never
          edits (C85).
        </p>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /finance/settlement/ledger (svFinanceApi.settlementLedger, api.ts:2129) · GET
        /finance/settlement/withdrawals (svFinanceApi.settlementWithdrawals, api.ts:2136). Wallet totals and the ledger /
        withdrawals rows are computed straight off the returned rows — nothing is recomputed or invented here. The Balance
        column and a vendor-level minimum payout have no server field yet, so they render —. POST /finance/settlement/withdrawal
        (svFinanceApi.requestWithdrawal, api.ts:2142) and any close-period write are declared in api.ts but NOT executed
        (data-safety rule) — “Request withdrawal” and “Close November” stay honest-disabled, never a fake success. Row click
        has no settlement-detail route in sv2Routes yet, so it shows an honest note instead.
      </div>
    </div>
  );
}
