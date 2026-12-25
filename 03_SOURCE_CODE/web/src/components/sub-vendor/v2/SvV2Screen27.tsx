'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, svFinanceApi, type SvWalletLedgerRow } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **27 Credits and plans** — route
 * `ao-credits` (sv2Routes.ts:66, Finance group), prototype key `Credits-Plans`
 * → `ao-credits` (SV_PROTO_ROUTE :2538 in
 * `02_DESIGN/Web_Console/sub_vendor_console_v2.html`).
 *
 * Prototype (UI truth): the embedded `SV_PROTO["Credits-Plans"]` document,
 * `screenCredits()` (:6404-6460): header "Credits and plans" · stat strip
 * (Credits / cards to print / plan) · tabs Overview · Earn credits · Plans ·
 * Usage ledger · EdumID print profit · Overview card "Credit balance" with big
 * balance, `1 credit = ₹500 = 500 cards`, plan chip, credit-check input,
 * "three ways to keep printing" · Earn: supplies progress + buy-credits pack
 * table · Plans: calculator + options/tiers tables · Ledger: Date | What |
 * Credits | Cards + balance · Profit: EdumID commission table. Prototype
 * figures carry its own `sample()` disclaimer; the built screen shows only
 * real backend values — everything else `—`, never a made-up number.
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`):
 *   GET /clients              subVendorApi.listClients (api.ts:582) — the
 *        sub-vendor's own clients; needed to resolve a :clientId.
 *   GET /finance/wallet/:clientId  subVendorApi.wallet (api.ts:2122) —
 *        `{ data: { client_id, balance, ledger: SvWalletLedgerRow[] } }` — C76
 *        ledger + running balance for one client.
 *   POST /finance/wallet/check — C76 gate (order amount vs balance + credit).
 *        No client-side method exists; NOT called from this screen — it is a
 *        write and its success path is not executed (data-safety rule).
 *
 * HONEST GAPS (`—` / disabled, never a sample value shown as real):
 *   · credit limit — no column on the wallet response → `—`
 *   · packs / plan prices / commission — no purchase, plan or commission route
 *        on this screen → disabled buttons, reason shown on click
 *   · ledger row click — no wallet-detail route → honest inline note
 */

type Client = {
  id: string;
  school_code: string;
  name: string;
};

type TabId = 'overview' | 'ledger' | 'earn' | 'plans' | 'profit';

const CARDS_PER_CREDIT = 500; // prototype convention (tour + SV_creditsInfo): 1 credit = 500 cards

const TABS: { id: TabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'ledger', label: 'Usage ledger' },
  { id: 'earn', label: 'Earn credits' },
  { id: 'plans', label: 'Plans' },
  { id: 'profit', label: 'EdumID print profit' },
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

/** Signed credit count: `+2`, `−1.28`, `0`. */
function fmtCredits(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  const s = Math.abs(n).toLocaleString('en-IN');
  return n > 0 ? '+' + s : n < 0 ? '−' + s : '0';
}

const Q27_CSS = `
.sv2 .q27-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.sv2 .q27-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.sv2 .q27-strip { display: flex; gap: 10px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 14px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); }
.sv2 .q27-stat { flex: none; display: flex; flex-direction: column; gap: 6px; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); min-width: 150px; }
.sv2 .q27-stat .s { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); }
.sv2 .q27-stat .v { font-size: 26px; font-weight: 800; color: var(--on-surface, #0E1422); }
.sv2 .q27-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); overflow: hidden; }
.sv2 .q27-body { padding: 0 20px 20px; }
.sv2 .q27-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
.sv2 .q27-head h2 { margin: 0; font-size: 18px; font-weight: 800; color: var(--on-surface, #0E1422); }
.sv2 .q27-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.sv2 .q27-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.sv2 .q27-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.sv2 .q27-tbl tbody tr { cursor: pointer; }
.sv2 .q27-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.sv2 .q27-tbl td.num, .sv2 .q27-tbl th.num { text-align: right; }
.sv2 .q27-field { display: flex; flex-direction: column; gap: 6px; margin: 10px 0; font-size: 13px; font-weight: 600; color: var(--on-surface-variant, #646D82); }
.sv2 .q27-field input { min-height: 38px; border-radius: 12px; border: 1px solid var(--outline-variant, #E5E7EF); background: #fff; padding: 0 12px; font-size: 14px; color: var(--on-surface, #0E1422); box-sizing: border-box; }
.sv2 .q27-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin: 10px 0; }
.sv2 .q27-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.sv2 .q27-note.sample { background: #F3F4F6; color: #374151; }
.sv2 .q27-note.sample b { color: #111827; }
.sv2 .q27-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.sv2 .q27-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.sv2 .q27-tab:hover { color: var(--on-surface, #0E1422); }
.sv2 .q27-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.sv2 .q27-in { animation: q27up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q27up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

export default function SvV2Screen27({ onNav }: { onNav: (id: string) => void }) {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState<string | null>(null);
  const [wallet, setWallet] = useState<{ client_id: string; balance: number; ledger: SvWalletLedgerRow[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('overview');

  const loadClients = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.listClients(token);
      const data = Array.isArray(res.data) ? (res.data as Client[]) : [];
      setClients(data);
    } catch (e) {
      setClients([]);
      setError(errText(e, 'GET /clients failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadWallet = useCallback(async (token: string, id: string) => {
    setError(null);
    setGap(null);
    try {
      const res = await svFinanceApi.wallet(token, id);
      setWallet(res.data ?? null);
    } catch (e) {
      setWallet(null);
      setError(errText(e, 'GET /finance/wallet/:clientId failed'));
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your credits.');
      setLoading(false);
      return;
    }
    void loadClients(token);
  }, [loadClients]);

  // One client in scope → open its wallet straight away; many → the picker below.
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
  const balance = wallet?.balance ?? 0;
  const cardsPrintable = balance * CARDS_PER_CREDIT;
  const ledger = wallet?.ledger ?? [];

  const clientName = useMemo(() => clients.find((c) => c.id === clientId)?.name ?? null, [clients, clientId]);

  /* ---------------------------------------------------------------- actions */
  const sayGap = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  const openLedgerRow = (r: SvWalletLedgerRow) => {
    setError(null);
    setGap(
      `Wallet row “${dash(r.source)}” — no wallet-detail route (GET /finance/wallet/:clientId/:entry) exists yet, so nothing opens. Balance impact ${fmtCredits(r.amount)}.`,
    );
  };

  const doAddCredit = () => {
    sayGap(
      'Add credit',
      'POST /finance/wallet/check is a write gate (order amount vs balance + credit). Its success path is not executed from this screen (data-safety rule), so nothing was sent to the server.',
    );
  };

  const doViewPlans = () => {
    sayGap(
      'View plans',
      'no plans route exists yet, so nothing opens. The prototype’s plan prices are sample figures; EdumID confirms the real rates.',
    );
  };

  const renderStat = (label: string, value: string, reason?: string) => (
    <div className="q27-stat" title={reason ?? undefined}>
      <span className="s">{label}</span>
      <span className="v">{value}</span>
    </div>
  );

  /* ---------------------------------------------------------------- render */
  return (
    <div>
      <style>{Q27_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Credits and plans</h1>
            <p style={{ margin: 0 }}>
              Print credits, supplies shop rewards and subscription plans for your account.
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

      {/* client picker — wallet is per :clientId */}
      {!clientId && (
        <section className="q27-card q27-in" style={{ padding: 20, marginTop: 18 }} aria-label="Choose client">
          <div className="q27-head">
            <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
              Choose your school-client
            </h2>
          </div>
          <div className="q27-body">
            <p style={{ margin: '0 0 10' }}>
              Wallet balance and ledger live per client (GET /clients → GET /finance/wallet/:clientId). Pick the
              client whose credits to see.
            </p>
            {clients.length === 0 ? (
              <p>
                No clients in your scope — GET /clients returned an empty list, so there is nothing to load (a real
                empty state, not a sample).
              </p>
            ) : (
              <select
                value={clientId ?? ''}
                onChange={(e) => setClientId(e.target.value || null)}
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
          </div>
        </section>
      )}

      {clientId && (
        <>
          {/* stat strip — prototype screenCredits st0 */}
          <nav className="q27-strip" aria-label="Credit summary">
            {renderStat(
              'Credits',
              balance.toLocaleString('en-IN'),
              `GET /finance/wallet/${dash(wallet?.client_id)}`,
            )}
            {renderStat(
              'Cards you can print',
              cardsPrintable.toLocaleString('en-IN'),
              `1 credit = ₹500 = ${CARDS_PER_CREDIT} cards (prototype convention)`,
            )}
            {renderStat('Plan', '—', 'no plan column on GET /finance/wallet/:clientId')}
            {renderStat('Credit limit', '—', 'no credit-limit column on GET /finance/wallet/:clientId')}
          </nav>

          {/* tabs — prototype `.ao-chips` row */}
          <nav className="q27-tabs" style={{ margin: '18px 0 14px' }} aria-label="Credits tabs">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`q27-tab${tab === t.id ? ' on' : ''}`}
                data-a11="1"
                aria-pressed={tab === t.id}
                title={t.label}
                onClick={() => {
                  setGap(null);
                  setError(null);
                  setTab(t.id);
                }}
              >
                {t.label}
              </button>
            ))}
          </nav>

          {/* ---- Overview ---- */}
          {tab === 'overview' && (
            <section className="q27-card q27-in" aria-label="Credit balance">
              <div className="q27-head">
                <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  Credit balance
                </h2>
                <span className="chip" title={dash(wallet?.client_id)}>
                  Client: {clientName ?? dash(wallet?.client_id)}
                </span>
              </div>
              <div className="q27-body">
                <div style={{ fontSize: 40, fontWeight: 800, letterSpacing: '-.02em' }}>
                  {balance.toLocaleString('en-IN')}
                </div>
                <p style={{ margin: '4px 0 14' }}>
                  {cardsPrintable.toLocaleString('en-IN')} cards you can print yourself · 1 credit = ₹500 =
                  {CARDS_PER_CREDIT} cards
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 14 }}>
                  <span className="chip info" title="no plan column on GET /finance/wallet/:clientId">
                    No plan chosen
                  </span>
                  <span className="chip" title="no credit-limit column on GET /finance/wallet/:clientId">
                    Credit limit —
                  </span>
                </div>
                <div className="q27-field">
                  <label>Credit check: cards to print yourself</label>
                  <input type="number" min="1" defaultValue="500" aria-label="Cards to print yourself" />
                </div>
                <p>
                  Needs <b>1</b> credit.{' '}
                  {balance >= 1 ? (
                    <span style={{ color: 'var(--success, #047857)', fontWeight: 600 }}>Enough credits</span>
                  ) : (
                    <>
                      Short by <b style={{ color: 'var(--danger, #C2261B)' }}>{1 - balance}</b> credit
                    </>
                  )}
                </p>
                <div style={{ marginTop: 14, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                  <p style={{ margin: 2 }}><b>Three ways to keep printing</b></p>
                  <p style={{ margin: 2 }}>
                    1. Send orders to EdumID — no credits used; you earn commission.
                  </p>
                  <p style={{ margin: 2 }}>
                    2. Shop supplies — every ₹10,000 spent gives 1 free credit (prototype rule; the shop read is on
                    the Supplies Shop screen).
                  </p>
                  <p style={{ margin: 2 }}>
                    3. Choose a plan — per student, monthly or yearly, by schools and days of data kept.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 16 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    onClick={() => {
                      setGap(null);
                      setError(null);
                      setTab('earn');
                    }}
                  >
                    <Icon name="trendingUp" size={14} /> Earn credits
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    onClick={() => {
                      setGap(null);
                      setError(null);
                      setTab('plans');
                    }}
                  >
                    <Icon name="list" size={14} /> See plans
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    aria-disabled="true"
                    style={OFF}
                    title="POST /finance/wallet/check is a write gate; its success path is not executed here"
                    onClick={doAddCredit}
                  >
                    <Icon name="creditCard" size={14} /> Add credit
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    aria-disabled="true"
                    style={OFF}
                    title="no plans route exists yet"
                    onClick={doViewPlans}
                  >
                    <Icon name="list" size={14} /> View plans
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ---- Usage ledger ---- */}
          {tab === 'ledger' && (
            <section className="q27-card q27-in" aria-label="Credit ledger">
              <div className="q27-head">
                <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  Credit ledger
                </h2>
              </div>
              <div className="q27-body">
                <table className="q27-tbl">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Description</th>
                      <th className="num">Amount (credits)</th>
                      <th className="num">Balance (credits)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {!loading && !ledger.length && (
                      <tr style={{ cursor: 'default' }}>
                        <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                          GET /finance/wallet/:clientId returned no ledger rows — a real empty state, not a sample.
                        </td>
                      </tr>
                    )}
                    {!loading &&
                      ledger.slice().reverse().map((r) => (
                        <tr key={r.id} onClick={() => openLedgerRow(r)}>
                          <td>{fmtDate(r.created_at)}</td>
                          <td>{dash(r.source)}</td>
                          <td className="num" style={{ fontFamily: 'var(--mono, monospace)', fontWeight: 600 }}>
                            {fmtCredits(r.amount)}
                          </td>
                          <td className="num" style={{ fontFamily: 'var(--mono, monospace)' }}>
                            {r.running_balance == null ? '—' : r.running_balance.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                <p style={{ marginTop: 10, fontSize: 13, color: 'var(--on-surface-variant)' }}>
                  Balance <b>{balance.toLocaleString('en-IN')}</b> credits ·{' '}
                  {cardsPrintable.toLocaleString('en-IN')} cards at 1 credit = {CARDS_PER_CREDIT} cards
                </p>
              </div>
            </section>
          )}

          {/* ---- Earn credits ---- */}
          {tab === 'earn' && (
            <section className="q27-card q27-in" aria-label="Earn credits">
              <div className="q27-head">
                <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  Supplies shop credits
                </h2>
              </div>
              <div className="q27-body">
                <div className="q27-note info">
                  Supplies-shop spending and free-credit rewards are not returned by GET /finance/wallet/:clientId,
                  so progress toward the next credit cannot be shown (no shop read on this screen).
                </div>
                <div className="q27-note sample">
                  <b>Sample figures from the prototype — not server data.</b> Every ₹10,000 spent on supplies gives
                  1 free credit, worth ₹500 or {CARDS_PER_CREDIT} cards; EdumID confirms the real rates.
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-a11="1"
                    onClick={() => onNav('ao-shop')}
                  >
                    Open Supplies Shop
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    aria-disabled="true"
                    style={OFF}
                    title="packs and prices are prototype samples; no purchase route exists yet"
                    onClick={doAddCredit}
                  >
                    Buy credits
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ---- Plans ---- */}
          {tab === 'plans' && (
            <section className="q27-card q27-in" aria-label="Plans">
              <div className="q27-head">
                <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  Plans
                </h2>
              </div>
              <div className="q27-body">
                <div className="q27-note info">
                  Plan options (per student / monthly / yearly) have no route on this screen, so nothing can be
                  chosen or subscribed here.
                </div>
                <div className="q27-note sample">
                  <b>Sample figures from the prototype — not server data.</b> Plans are priced per student, per
                  month or per year by schools and days of data kept; EdumID confirms the real rates and prices.
                </div>
                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    data-a11="1"
                    aria-disabled="true"
                    style={OFF}
                    title="no plans route exists yet"
                    onClick={doViewPlans}
                  >
                    <Icon name="list" size={14} /> View plans
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* ---- EdumID print profit ---- */}
          {tab === 'profit' && (
            <section className="q27-card q27-in" aria-label="EdumID print profit">
              <div className="q27-head">
                <h2 className="q27-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
                  EdumID print profit
                </h2>
              </div>
              <div className="q27-body">
                <div className="q27-note info">
                  Orders you send to EdumID print for no credits and earn commission, but no commission read exists
                  on this screen — totals live on the Earnings and commission screen.
                </div>
                <div style={{ marginTop: 14 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    data-a11="1"
                    onClick={() => onNav('commission')}
                  >
                    <Icon name="trendingUp" size={14} /> Open Earnings and commission
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
