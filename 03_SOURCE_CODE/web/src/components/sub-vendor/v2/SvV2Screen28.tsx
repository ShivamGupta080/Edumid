'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  svFinanceApi,
  type SvSettlementLedger,
  type SvWalletLedgerRow,
  type SvWithdrawal,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **28 Finance** — route `finance`
 * (sv2Routes.ts:67, Finance group), prototype key `Vendor-Finance`
 * (`02_DESIGN/Web_Console/sub_vendor_console_v2.html`, embedded document,
 * proto_Vendor-Finance.html in the lead scratch cache).
 *
 * Prototype (UI truth): header `Finance` 30px/800 + sub-line
 * “Invoices, payments, wallets and refunds · FY 2026–27”; right actions
 * `Record offline payment` / `Create payment link`; KPI strip Collected /
 * Outstanding / Overdue / GST collected; Documents tab table
 * Number | Type | School | Amount | Status; Incoming payments (live dot pulse);
 * Greenfield wallet card — credit limit ₹50,000 · balance ₹12,400 · 25% fill
 * bar · note “Orders above balance plus credit stay out of production until
 * paid.” `tbody tr{cursor:pointer}` + the prototype's `svDrill` click — no
 * finance detail route exists in sv2Routes, so row click renders an honest
 * inline note instead.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`). GETs only are executed; the one POST is declared but never
 * called (data-safety rule).
 *   GET /clients                 subVendorApi.listClients (api.ts:582) —
 *                                resolve the :clientId whose wallet to show
 *   GET /finance/wallet/:clientId svFinanceApi.wallet (api.ts:2123) —
 *                                { data: { client_id, balance,
 *                                ledger: SvWalletLedgerRow[] } } — C76 wallet
 *                                balance + ledger rows for one client
 *   GET /finance/settlement/ledger svFinanceApi.settlementLedger (api.ts:2130)
 *                                { data: { scope, vendor_id?,
 *                                ledgers: SvSettlementLedger[] } } — C77 the
 *                                caller's own settlement ledger
 *   GET /finance/settlement/withdrawals svFinanceApi.settlementWithdrawals
 *                                (api.ts:2137) — { data: { requests:
 *                                SvWithdrawal[] } } — C77 own withdrawal
 *                                requests
 *   POST /finance/settlement/withdrawal svFinanceApi.requestWithdrawal
 *                                (api.ts:2143) — { period, amount } — C77
 *                                request payout: DECLARED, NOT executed from
 *                                this screen; “Request withdrawal” stays
 *                                honest-disabled.
 *
 * Not wired from this screen (task scope): GET /finance/docs (documents
 * table), POST /finance/refunds, POST /finance/wallet/check — honest `—` +
 * reason in `title`, never a sample value.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · credit limit / cards printed / packs — no such column on the wallet
 *     response → `—` (backend ask)
 *   · ledger / withdrawal row click — no finance detail route in sv2Routes
 *     → honest inline note, nothing opens
 *   · zero clients in scope → wallet renders `—`, ledger & withdrawals still
 *     load for the caller's own scope
 */

/** A sub vendor's own school-clients (GET /clients), used to pick :clientId. */
type Client = {
  id: string;
  school_code: string;
  name: string;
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

/** `string | number` money columns (settlement ledger / withdrawals) → number. */
function toNum(v: string | number | null | undefined): number | null {
  if (v === null || v === undefined) return null;
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : null;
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

/** The shell turns any `disabled` button into a “Request to Main Vendor” sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a not-yet-implemented write stays enabled-looking only in the
 *  prototype; here it is honest-disabled with a reason in `title`. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Prototype chip colours per real withdrawal status (g-ok / g-warn / g-bad / g-mute). */
function statusChip(status: string | null): { cls: string; label: string } {
  switch ((status ?? '').toLowerCase()) {
    case 'pending':
      return { cls: 'chip warn', label: 'Pending' };
    case 'approved':
      return { cls: 'chip success', label: 'Approved' };
    case 'rejected':
      return { cls: 'chip danger', label: 'Rejected' };
    case 'paid':
      return { cls: 'chip success', label: 'Paid' };
    case 'held':
      return { cls: 'chip warn', label: 'Held' };
    default:
      return { cls: 'chip', label: dash(status) };
  }
}

/** Screen-local CSS — the prototype document's own block, prefixed `q28-`.
 *  (`src/styles/subvendor_v2_shell.css` is imported by no page, so a rule
 *  written there never reaches the browser — same note as screens 14/15/16.)
 *
 *  .card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *  .kv    flex / space-between / gap 12 / padding 8px 0 / border-top #EEF0F5
 *  .tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *         bg #FAFBFD, border-bottom #EEF0F5 · td padding 12px 14px
 *  @keyframes q28up = opacity 0 + translateY(12px) → none, .6s
 */
const Q28_CSS = `
.q28-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q28-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q28-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); animation: q28up .6s cubic-bezier(.2, .7, .2, 1) both; }
.q28-kv { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); font-size: 13px; }
.q28-kv:first-child { border-top: 0; }
.q28-kv .v { text-align: right; font-variant-numeric: tabular-nums; }
.q28-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q28-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q28-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q28-tbl td.num, .q28-tbl th.num { text-align: right; }
.q28-tbl tbody tr { cursor: pointer; }
.q28-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q28-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin: 10px 0; }
.q28-pay { display: flex; gap: 10px; padding: 12px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); }
@keyframes q28up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen28({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------- client scope ---- */
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientsError, setClientsError] = useState<string | null>(null);

  /* ------------------------------------------------------ wallet state ----- */
  const [wallet, setWallet] = useState<{
    client_id: string;
    balance: number;
    ledger: SvWalletLedgerRow[];
  } | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

  /* ------------------------------------------------- settlement ledger ----- */
  const [ledgers, setLedgers] = useState<SvSettlementLedger[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(true);
  const [ledgerError, setLedgerError] = useState<string | null>(null);

  /* ------------------------------------------------- withdrawals ----------- */
  const [withdrawals, setWithdrawals] = useState<SvWithdrawal[]>([]);
  const [withdrawalLoading, setWithdrawalLoading] = useState(true);
  const [withdrawalError, setWithdrawalError] = useState<string | null>(null);

  /* -------------------------------------------------------- notes & errors - */
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  /* ---------------------------------------------------------------- load --- */
  const loadClients = useCallback(async (token: string) => {
    setClientsError(null);
    try {
      const res = await subVendorApi.listClients(token);
      const data = Array.isArray(res.data) ? (res.data as Client[]) : [];
      setClients(data);
      if (!data.length) {
        setClientsError(
          'GET /clients returned no client in your vendor scope — the wallet needs a :clientId, so balance / credit limit / cards printed / packs render —. Ledger and withdrawals still load for your own scope.',
        );
      }
    } catch (e) {
      setClients([]);
      setClientsError(errText(e, 'GET /clients failed'));
    }
  }, []);

  const loadWallet = useCallback(async (token: string, id: string) => {
    setWalletLoading(true);
    setWalletError(null);
    try {
      const res = await svFinanceApi.wallet(token, id);
      setWallet(res.data ?? null);
      if (!res.data) {
        setWalletError(
          `GET /finance/wallet/${dash(id).slice(0, 8)}… answered 200 without data — this client's wallet renders —.`,
        );
      }
    } catch (e) {
      setWallet(null);
      setWalletError(errText(e, `GET /finance/wallet/:clientId (${dash(id).slice(0, 8)}…) failed`));
    } finally {
      setWalletLoading(false);
    }
  }, []);

  const loadLedger = useCallback(async (token: string) => {
    setLedgerLoading(true);
    setLedgerError(null);
    try {
      const res = await svFinanceApi.settlementLedger(token);
      const data = Array.isArray(res.data?.ledgers) ? (res.data.ledgers as SvSettlementLedger[]) : [];
      setLedgers(data);
      if (!Array.isArray(res.data?.ledgers)) {
        setLedgerError(
          'GET /finance/settlement/ledger answered without a ledgers array — the settlement ledger renders —.',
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
    setWithdrawalLoading(true);
    setWithdrawalError(null);
    try {
      const res = await svFinanceApi.settlementWithdrawals(token);
      const data = Array.isArray(res.data?.requests) ? (res.data.requests as SvWithdrawal[]) : [];
      setWithdrawals(data);
      if (!Array.isArray(res.data?.requests)) {
        setWithdrawalError(
          'GET /finance/settlement/withdrawals answered without a requests array — withdrawals render —.',
        );
      }
    } catch (e) {
      setWithdrawals([]);
      setWithdrawalError(errText(e, 'GET /finance/settlement/withdrawals failed'));
    } finally {
      setWithdrawalLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to open Finance.');
      setLedgerLoading(false);
      setWithdrawalLoading(false);
      return;
    }
    void loadClients(token);
    void loadLedger(token);
    void loadWithdrawals(token);
  }, [loadClients, loadLedger, loadWithdrawals]);

  /* Auto-pick the single client in scope (same convention as screen 27). */
  useEffect(() => {
    if (clients.length === 1 && !clientId) setClientId(clients[0].id);
  }, [clients, clientId]);

  useEffect(() => {
    const token = getToken();
    if (!token || !clientId) {
      setWallet(null);
      return;
    }
    void loadWallet(token, clientId);
  }, [clientId, loadWallet]);

  /* ---------------------------------------------------------------- derived */
  const clientName = useMemo(
    () => (clientId ? clients.find((c) => c.id === clientId)?.name ?? null : null),
    [clients, clientId],
  );
  const balance = wallet?.balance ?? null;

  const ledgerRows = useMemo(
    () =>
      ledgers.map((r) => ({
        date: fmtDate(r.updated_at ?? r.period ?? null),
        desc: `${dash(r.status)}${r.period ? ` · ${String(r.period)}` : ''}`,
        amt: inr(toNum(r.gross_collections)),
        bal: inr(toNum(r.net_payable)),
        raw: r,
      })),
    [ledgers],
  );

  const withdrawalRows = useMemo(
    () =>
      withdrawals.map((r) => ({
        amt: inr(toNum(r.amount)),
        date: fmtDate(r.created_at),
        status: statusChip(r.status),
        raw: r,
      })),
    [withdrawals],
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

  /** Row click — no document/detail route exists in sv2Routes for finance
   *  rows, so an honest inline note is all that happens (prototype row click
   *  posts svDrill; there is no finance detail screen to receive it). */
  const openLedgerRow = (r: SvSettlementLedger) => {
    setError(null);
    setNote(null);
    setGap(
      `Ledger row “${dash(r.period)}” — no settlement-detail route (GET /finance/settlement/ledger/:id) exists in sv2Routes yet, so nothing opens. Amount ${inr(toNum(r.gross_collections))} · payable ${inr(toNum(r.net_payable))}.`,
    );
  };

  const openWithdrawalRow = (r: SvWithdrawal) => {
    setError(null);
    setNote(null);
    setGap(
      `Withdrawal ${dash(r.id).slice(0, 8)}… — no withdrawal-detail route exists yet, so nothing opens. ${inr(toNum(r.amount))} · status ${dash(r.status)} · requested ${fmtDate(r.created_at)}.`,
    );
  };

  /** POST /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal,
   *  api.ts:2143) is declared but its success path is NOT executed from this
   *  screen (data-safety rule). The button stays honest-disabled. */
  const doRequestWithdrawal = () => {
    sayGap(
      'Request withdrawal',
      'POST /finance/settlement/withdrawal is declared in api.ts (svFinanceApi.requestWithdrawal: { period, amount }) but its success path is not executed here (data-safety rule) — no payout request was sent. Enable it when the write gate is reviewed.',
    );
  };

  /* ---------------------------------------------------------------- render */
  const cardStyle = { padding: 20 } as const;

  return (
    <div>
      <style>{Q28_CSS}</style>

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
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Finance</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
              Wallet, settlement ledger and payouts · FY 2026–27
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={{ minHeight: 34, ...OFF }}
            title="no offline-payment route on this screen — nothing was recorded"
            onClick={() => sayGap('Record offline payment', 'there is no POST route for an offline payment on this screen, so nothing was recorded. Payments live on the invoice/payment routes (backend ask).')}
          >
            Record offline payment
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={{ minHeight: 34, ...OFF }}
            title="no payment-link route exists yet — nothing was created"
            onClick={() => sayGap('Create payment link', 'no payment-link route exists yet, so no link was created. The prototype’s link figures are sample; EdumID confirms the real route.')}
          >
            <Icon name="plus" size={14} /> Create payment link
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

      {/* ------------------------------------------------ choose / wallet ---- */}
      {!clientId ? (
        <section className="q28-card q28-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Choose client">
          <h2 style={{ margin: '0 0 10px 0', fontSize: 17, fontWeight: 800 }}>Choose your school-client</h2>
          <p style={{ margin: '0 0 12px 0', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            Wallet balance and the per-client ledger live behind GET /finance/wallet/:clientId — pick the client
            whose wallet to show. Ledger and withdrawals load for your own scope regardless.
          </p>
          {clients.length === 0 ? (
            <p style={{ color: 'var(--on-surface-variant)' }}>
              {clientsError ?? 'GET /clients returned no client in your scope.'}
            </p>
          ) : (
            <select
              value={clientId ?? ''}
              onChange={(e) => {
                setGap(null);
                setError(null);
                setNote(null);
                setClientId(e.target.value || null);
              }}
              aria-label="Pick a client"
              className="btn btn-outline"
              style={{ minHeight: 40, padding: '0 12px', maxWidth: 340 }}
            >
              <option value="">— Select a client —</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.school_code})
                </option>
              ))}
            </select>
          )}
        </section>
      ) : (
        <section className="q28-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Wallet">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Wallet</h2>
            <span className="chip" title={dash(wallet?.client_id)}>
              Client: {clientName ?? dash(wallet?.client_id)}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 12 }}>
            <span style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-.02em' }}>
              {balance === null ? (walletLoading ? 'Loading…' : '—') : inr(balance, 0)}
            </span>
            <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>balance</span>
          </div>
          <div className="q28-kv">
            <span>Credit limit</span>
            <span className="v" style={{ color: 'var(--on-surface-variant)' }} title="no credit-limit column on GET /finance/wallet/:clientId (backend ask)">
              —
            </span>
          </div>
          <div className="q28-kv">
            <span>Cards printed</span>
            <span className="v" style={{ color: 'var(--on-surface-variant)' }} title="no cards-printed column on the wallet response (backend ask)">
              —
            </span>
          </div>
          <div className="q28-kv">
            <span>Packs</span>
            <span className="v" style={{ color: 'var(--on-surface-variant)' }} title="no packs column on the wallet response (backend ask)">
              —
            </span>
          </div>
          {walletError && (
            <p style={{ marginTop: 10, fontSize: 12, color: 'var(--on-surface-variant)' }}>{walletError}</p>
          )}
          <p style={{ marginTop: 12, fontSize: 12, color: 'var(--on-surface-variant)' }}>
            Orders above balance plus credit stay out of production until paid. Ledger rows below come from
            GET /finance/settlement/ledger — the wallet's own ledger rows come with GET /finance/wallet/:clientId
            once a client is picked.
          </p>
        </section>
      )}

      {/* ------------------------------------------------ settlement ledger -- */}
      <section className="q28-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Settlement ledger">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Settlement ledger</h2>
          <span
            className="chip"
            title={ledgerError ?? 'GET /finance/settlement/ledger — the caller’s own settlement ledger (C77)'}
          >
            {ledgerLoading ? 'Loading…' : ledgers.length ? String(ledgers.length) : '0'}
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q28-tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Description</th>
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
                  <tr key={`${r.raw.id}-${r.date}`} onClick={() => openLedgerRow(r.raw)}>
                    <td className="q28-mono" style={{ fontSize: 12 }}>
                      {r.date}
                    </td>
                    <td style={{ minWidth: 0 }}>{r.desc}</td>
                    <td className="num q28-mono">{r.amt}</td>
                    <td className="num q28-mono">{r.bal}</td>
                  </tr>
                ))}
              {!ledgerLoading && !ledgerRows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    {ledgerError ??
                      'GET /finance/settlement/ledger returned no ledger row for your scope — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!ledgerLoading && !ledgers.length && !ledgerError && (
          <p className="q28-note">
            No settlement period has been posted for your vendor scope yet. Amounts come straight from
            GET /finance/settlement/ledger (gross collections → Amount, net payable → Balance) — nothing is
            recomputed here.
          </p>
        )}
      </section>

      {/* ------------------------------------------------ withdrawals -------- */}
      <section className="q28-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Withdrawals">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Withdrawals</h2>
          <span
            className="chip"
            title={withdrawalError ?? 'GET /finance/settlement/withdrawals — your own withdrawal requests (C77)'}
          >
            {withdrawalLoading ? 'Loading…' : withdrawals.length ? String(withdrawals.length) : '0'}
          </span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="q28-tbl">
            <thead>
              <tr>
                <th className="num">Amount</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {withdrawalLoading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={3} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading your withdrawal requests — GET /finance/settlement/withdrawals…
                  </td>
                </tr>
              )}
              {!withdrawalLoading &&
                withdrawalRows.map((r) => (
                  <tr key={`${r.raw.id}-${r.date}`} onClick={() => openWithdrawalRow(r.raw)}>
                    <td className="num q28-mono">{r.amt}</td>
                    <td className="q28-mono" style={{ fontSize: 12 }}>
                      {r.date}
                    </td>
                    <td>
                      <span className={r.status.cls} title={`${r.raw.status} · min payout ${inr(toNum(r.raw.min_payout_threshold))}`}>
                        {r.status.label}
                      </span>
                    </td>
                  </tr>
                ))}
              {!withdrawalLoading && !withdrawalRows.length && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={3} style={{ color: 'var(--on-surface-variant)' }}>
                    {withdrawalError ??
                      'GET /finance/settlement/withdrawals returned no request yet — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* ---------------------------------------------- payout request ------- */}
      <section className="q28-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Request payout">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Request payout</h2>
          <span className="chip warn" title="write declared, not executed">Not enabled</span>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          data-a11="1"
          aria-disabled="true"
          style={{ minHeight: 38, width: '100%', ...OFF }}
          title="POST /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal, api.ts:2143) is declared but its success path is NOT executed from this screen (data-safety rule)"
          onClick={doRequestWithdrawal}
        >
          <Icon name="banknote" size={15} /> Request withdrawal
        </button>
        <div className="q28-note">
          POST /finance/settlement/withdrawal with <code>{JSON.stringify({ period: '…', amount: 0 })}</code> is declared
          in api.ts (svFinanceApi.requestWithdrawal) but its success path is not executed from this screen — no payout
          request is ever sent from here. Period and amount are collected when the write gate is reviewed; until then
          this button is honest-disabled, never a fake success.
        </div>
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /clients (resolve :clientId) · GET /finance/wallet/:clientId (balance + its ledger rows) ·
        GET /finance/settlement/ledger · GET /finance/settlement/withdrawals. Credit limit, cards printed and packs
        have no column on the wallet response — they render —, never a made-up number. The one write,
        POST /finance/settlement/withdrawal, is declared in api.ts but NOT executed (data-safety rule). Documents
        (GET /finance/docs) and refunds (POST /finance/refunds) are not wired from this screen — their rows render —.
      </div>
    </div>
  );
}
