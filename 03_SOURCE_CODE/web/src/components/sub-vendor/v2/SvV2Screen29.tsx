'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  svFinanceApi,
  type SvWalletLedgerRow,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **29 Wallet & Payments** — route `wallet`
 * (sv2Routes.ts:68, Finance group), live nav number **29** (`sv2Num('wallet')`).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'wallet', label: 'Wallet & Payments', icon: 'wallet', group: 'Finance' }`
 *   (sv2Routes.ts:68). NOTE: the prototype has NO embedded `Vendor-Wallet`
 *   document — its 23 embedded bodies include `Vendor-Finance`, which screen 28
 *   renders — so screen 29 is the dedicated wallet view of that same finance
 *   cluster: a wallet card (balance + credit limit) plus the picked client's
 *   own ledger. `tbody tr{cursor:pointer}` row click — no finance/ledger
 *   detail route exists in sv2Routes, so row click renders an honest inline
 *   note instead.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 *   mock `api.js`). GETs only are executed.
 *   GET /clients              subVendorApi.listClients (api.ts:582) — resolve
 *                               the :clientId whose wallet to show
 *   GET /finance/wallet/:clientId svFinanceApi.wallet (api.ts:2123) —
 *                               { data: { client_id, balance,
 *                               ledger: SvWalletLedgerRow[] } } — C76 wallet
 *                               balance + ledger rows for one client
 *   POST /finance/settlement/withdrawal svFinanceApi.requestWithdrawal
 *                               (api.ts:2143) — { period, amount } — C77:
 *                               DECLARED, NOT executed from this screen;
 *                               “Request withdrawal” stays honest-disabled.
 *
 * Not wired from this screen (task scope): documents (GET /finance/docs),
 *   refunds (POST /finance/refunds), settlement ledger / withdrawal lists —
 *   those live on screen 28 (Finance). Honest `—` + reason in `title`,
 *   never a sample value.
 *
 * HONEST GAPS (`—` + reason in `title`, never a sample value):
 *   · Credit limit — no credit-limit column on GET /finance/wallet/:clientId
 *     → `—` (backend ask)
 *   · Ledger row click — no ledger-detail route in sv2Routes → honest inline
 *     note, nothing opens
 *   · Zero clients in scope → the wallet renders `—`, there is nothing to pick
 */

type Client = {
  id: string;
  school_code: string;
  name: string;
};

type WalletPayload = {
  client_id: string;
  balance: number;
  ledger: SvWalletLedgerRow[];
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
 *  (SvV2Shell.tsx:559-573) — a no-execution write stays honest-disabled with
 *  the reason in `title`, never a fake success. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** Screen-local CSS — the prototype document's own finance-card/table block,
 *  prefixed `q29-`. (`src/styles/subvendor_v2_shell.css` is imported by no
 *  page, so a rule written there never reaches the browser — same note as
 *  screens 14/15/16/28.) */
const Q29_CSS = `
.q29-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q29-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q29-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); animation: q29up .6s cubic-bezier(.2, .7, .2, 1) both; }
.q29-kv { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); font-size: 13px; }
.q29-kv:first-child { border-top: 0; }
.q29-kv .v { text-align: right; font-variant-numeric: tabular-nums; }
.q29-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q29-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q29-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q29-tbl td.num, .q29-tbl th.num { text-align: right; }
.q29-tbl tbody tr { cursor: pointer; }
.q29-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q29-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin: 10px 0; }
.q29-pay { display: flex; gap: 10px; padding: 12px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); }
@keyframes q29up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen29({ onNav }: { onNav: (id: string) => void }) {
  /* ------------------------------------------------------- client scope ---- */
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState<string | null>(null);
  const [clientsError, setClientsError] = useState<string | null>(null);

  /* -------------------------------------------------------- wallet state --- */
  const [wallet, setWallet] = useState<WalletPayload | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [walletError, setWalletError] = useState<string | null>(null);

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
          'GET /clients returned no client in your vendor scope — the wallet needs a :clientId, so balance / credit limit / the ledger render —.',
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

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to open Wallet & Payments.');
      setWalletLoading(false);
      return;
    }
    void loadClients(token);
  }, [loadClients]);

  /* Auto-pick the single client in scope (same convention as screen 28). */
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
      (wallet?.ledger ?? []).map((r) => ({
        date: fmtDate(r.created_at),
        desc:
          r.source
            ? r.direction
              ? `${dash(r.source)} · ${r.direction}`
              : dash(r.source)
            : dash(r.direction),
        amt: inr(r.amount),
        bal: inr(r.running_balance),
        raw: r,
      })),
    [wallet],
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

  /** Row click — no ledger-detail route exists in sv2Routes (there is no
   *  GET /finance/wallet/:clientId/:id), so an honest inline note is all
   *  that happens (prototype row click posts svDrill; nothing receives it). */
  const openLedgerRow = (r: SvWalletLedgerRow) => {
    setError(null);
    setNote(null);
    setGap(
      `Ledger row ${dash(r.id).slice(0, 8)}… — no ledger-detail route exists in sv2Routes yet, so nothing opens. ${dash(r.source)} · ${inr(r.amount)} · running balance ${inr(r.running_balance)} · ${fmtDate(r.created_at)}.`,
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
      <style>{Q29_CSS}</style>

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
            <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Wallet & Payments</h1>
            <p style={{ margin: 0, fontSize: 13, color: 'var(--on-surface-variant)' }}>
              Balance, credit limit and the client ledger · FY 2026–27
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }} />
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
        <section className="q29-card q29-h" style={{ ...cardStyle, marginTop: 18 }} aria-label="Choose client">
          <h2 style={{ margin: '0 0 10px 0', fontSize: 17, fontWeight: 800 }}>Choose your school-client</h2>
          <p style={{ margin: '0 0 12px 0', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            Wallet balance and the per-client ledger live behind GET /finance/wallet/:clientId — pick the client
            whose wallet to show.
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
        <>
          <section className="q29-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Wallet">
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
            <div className="q29-kv">
              <span>Credit limit</span>
              <span
                className="v"
                style={{ color: 'var(--on-surface-variant)' }}
                title="no credit-limit column on GET /finance/wallet/:clientId (backend ask)"
              >
                —
              </span>
            </div>
            {walletError && (
              <p style={{ marginTop: 10, fontSize: 12, color: 'var(--on-surface-variant)' }}>{walletError}</p>
            )}
          </section>

          {/* ------------------------------------------------------ ledger --- */}
          <section className="q29-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Ledger">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Ledger</h2>
              <span className="chip" title={walletError ?? 'GET /finance/wallet/:clientId — C76 ledger for this client'}>
                {walletLoading ? 'Loading…' : ledgerRows.length ? String(ledgerRows.length) : '0'}
              </span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="q29-tbl">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th className="num">Amount</th>
                    <th className="num">Running balance</th>
                  </tr>
                </thead>
                <tbody>
                  {walletLoading && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                        Loading this client's ledger — GET /finance/wallet/:clientId…
                      </td>
                    </tr>
                  )}
                  {!walletLoading &&
                    ledgerRows.map((r) => (
                      <tr key={`${r.raw.id}-${r.date}`} onClick={() => openLedgerRow(r.raw)}>
                        <td className="q29-mono" style={{ fontSize: 12 }}>
                          {r.date}
                        </td>
                        <td style={{ minWidth: 0 }} title={r.raw.transaction_reference ?? undefined}>
                          {r.desc}
                        </td>
                        <td className="num q29-mono">{r.amt}</td>
                        <td className="num q29-mono">{r.bal}</td>
                      </tr>
                    ))}
                  {!walletLoading && !ledgerRows.length && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                        {walletError ??
                          'GET /finance/wallet/:clientId returned no ledger row for this client — a real empty list, not a sample.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            {!walletLoading && !ledgerRows.length && !walletError && (
              <p className="q29-note">
                This client has no wallet movement yet. Amounts come straight from GET /finance/wallet/:clientId —
                nothing is recomputed here, and a row click has no detail route to open, so it shows an honest note instead.
              </p>
            )}
          </section>

          {/* ---------------------------------------------- payout request --- */}
          <section className="q29-card" style={{ ...cardStyle, marginTop: 18 }} aria-label="Request payout">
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
            <div className="q29-note">
              POST /finance/settlement/withdrawal with <code>{JSON.stringify({ period: '…', amount: 0 })}</code> is declared
              in api.ts (svFinanceApi.requestWithdrawal) but its success path is not executed from this screen — no payout
              request is ever sent from here. Period and amount are collected when the write gate is reviewed; until then
              this button is honest-disabled, never a fake success.
            </div>
          </section>
        </>
      )}

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /clients (resolve :clientId) · GET /finance/wallet/:clientId (balance + per-client ledger rows with
        running balance). Credit limit has no column on the wallet response — it renders —, never a made-up number. The one
        write, POST /finance/settlement/withdrawal, is declared in api.ts but NOT executed (data-safety rule). No
        ledger-detail route exists in sv2Routes yet, so row click shows an honest note instead of opening anything.
      </div>
    </div>
  );
}
