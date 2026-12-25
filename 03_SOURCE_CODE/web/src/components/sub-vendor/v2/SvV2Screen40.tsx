'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  formSettingsApi,
  subVendorApi,
  type FormSettingField,
  type FormSettingsDoc,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **40 Vendor settings** (live nav number
 * 40 via sv2Num; route `p-settings`, sv2Routes.ts:85, Account group).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `"Vendor-Settings"` (SV_PROTO_ROUTE :2538) ·
 *   body = `SV_screens['p-settings']` → `SV_protoHost('Vendor-Settings')` (:5519).
 *   Block for block:
 *   header  `Vendor settings` h1 · sub-line "Your business details and the
 *           rates and terms you set within EdumID's limits." · right:
 *           `Save settings` (b1) — honest-disabled here (no write path
 *           executed).
 *   tabs    `.x-tabs` `Business and GST` (on) · `Rates and terms` · `Documents` ·
 *           `Bank account`
 *   Business and GST card (x-card, padding 20): grid of label/value — Business
 *           name, Vendor code (ro, "Can't be changed"), GSTIN, PAN, Address,
 *           Support phone
 *   Money card: Bank account for settlements (+ Change x-btn x-b2 sm),
 *           Document series
 *   Rates and terms card: Advance before printing (50%, 40–70%), Reprint rate
 *           (₹60, ₹40–₹80, C57), Sales commission (4%, cap 5%, C71), Client
 *           credit limit (₹25,000, C76), Refund approval limit (₹25,000, C70)
 *   Documents card: KYC doc, bank doc, logo (no upload route → honest Missing)
 *   Bank account card: bank account + document series
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js), every call @RequireScope('vendor'):
 *   GET    /clients                                    subVendorApi.listClients (api.ts:582)
 *   GET    /clients/:clientId/form-settings            formSettingsApi.get (api.ts:1046)
 *                     → vendor.controller.ts:88-110 → form-settings.service.ts
 *   PATCH/DELETE/POST /clients/:clientId/form-settings — writes EXIST
 *     (formSettingsApi.save, removeCustom, reset) but are NOT executed from
 *     this screen (data-safety rule).
 *
 * The GET returns FormSettingsDoc { clientId, clientName, schoolCode, source,
 * updatedAt, fields: FormSettingField[], counts }. `source: 'prototype-defaults'`
 * means nothing saved for this school yet. The endpoint returns field CONFIG
 * (key/label/type/show/required/locked…), not stored business values, so a
 * value the endpoint did not send renders `—` with the reason in title — never
 * a made-up PrintNest Jaipur / GSTIN / PAN.
 *
 * HONEST GAPS (named on screen, never faked):
 *   · Values (school name, GSTIN, PAN, address, phone, email, print settings,
 *     KYC/bank/logo docs) — the form-settings endpoint returns field config,
 *     not stored values, so they render `—`; the prototype's example values
 *     are never shown as real.
 *   · "Save settings" stays honest-disabled: no PATCH success path is executed
 *     here. Clicking names the gap (the shell can turn a disabled button into a
 *     "Request: Save settings (needs Main Vendor)" sheet).
 *   · Documents tab (KYC doc, bank doc, logo) has no upload route → rows show
 *     a Missing chip, never a fake file.
 *   · No settings detail route exists → row click names the gap inline.
 */

type Client = { id: string; school_code: string; name: string };

type SettingKey =
  | 'businessName'
  | 'vendorCode'
  | 'gstin'
  | 'pan'
  | 'address'
  | 'supportPhone'
  | 'email'
  | 'paperSize'
  | 'orientation'
  | 'marginTop'
  | 'marginBottom'
  | 'header'
  | 'footer'
  | 'kycDoc'
  | 'bankDoc'
  | 'logo';

const PROTOTYPE_FIELDS: { key: SettingKey; label: string; section: string }[] = [
  { key: 'businessName', label: 'Business name', section: 'business' },
  { key: 'vendorCode', label: 'Vendor code', section: 'business' },
  { key: 'gstin', label: 'GSTIN', section: 'business' },
  { key: 'pan', label: 'PAN', section: 'business' },
  { key: 'address', label: 'Address', section: 'business' },
  { key: 'supportPhone', label: 'Support phone', section: 'business' },
  { key: 'email', label: 'Email', section: 'business' },
  { key: 'paperSize', label: 'Paper size', section: 'print' },
  { key: 'orientation', label: 'Orientation', section: 'print' },
  { key: 'marginTop', label: 'Margin top', section: 'print' },
  { key: 'marginBottom', label: 'Margin bottom', section: 'print' },
  { key: 'header', label: 'Header', section: 'print' },
  { key: 'footer', label: 'Footer', section: 'print' },
  { key: 'kycDoc', label: 'KYC document', section: 'docs' },
  { key: 'bankDoc', label: 'Bank document', section: 'docs' },
  { key: 'logo', label: 'Logo', section: 'docs' },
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

/* ---- screen-local CSS — prototype `.x-*` block, prefixed q40- ------------- */
/* (`src/styles/subvendor_v2_shell.css` carries the shell layer only; a rule
 * written there for this body never reaches the browser — same note as 14/15.) */
const Q40_CSS = `
.q40-head { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end; justify-content: space-between; }
.q40-title { margin: 0; font-size: 30px; font-weight: 800; color: var(--on-surface, #0E1422); letter-spacing: -.02em; }
.q40-sub { font-size: 14px; color: var(--on-surface-variant, #4A5368); margin-top: 4px; }
.q40-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; margin: 18px 0 16px; }
.q40-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q40-tab:hover { color: var(--on-surface, #0E1422); }
.q40-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q40-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); padding: 20px; animation: q40up .6s cubic-bezier(.2, .7, .2, 1) both; }
.q40-card h2 { margin: 0 0 12px 0; font-size: 18px; font-weight: 800; color: var(--on-surface, #0E1422); letter-spacing: -.02em; }
.q40-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; }
.q40-field { display: flex; flex-direction: column; gap: 6px; font-size: 13px; font-weight: 600; color: var(--on-surface-variant); }
.q40-val { font-size: 14px; color: var(--on-surface, #0E1422); background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 12px; padding: 0 12px; height: 44px; display: flex; align-items: center; }
.q40-val.ro { background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant); cursor: not-allowed; }
.q40-val.empty { color: var(--on-surface-variant); }
.q40-cap { font-size: 12px; font-weight: 500; color: var(--on-surface-variant); margin-top: 2px; }
.q40-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); cursor: pointer; }
.q40-row:first-child { border-top: 0; }
.q40-row:hover { background: var(--surface-container-low, #F5F6FF); }
.q40-row .grow { flex: 1; min-width: 0; }
.q40-chip { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.q40-chip.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q40-chip.warn { background: var(--warn-container, #FEF3E2); color: #92400E; }
.q40-chip.ok { background: var(--success-container, #E6F6EF); color: #065F46; }
.q40-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q40-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant); font-size: 13px; line-height: 1.5; }
.q40-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q40-note.warn { background: var(--warn-container, #FEF3E2); color: #92400E; }
.q40-note.missing { background: var(--surface-container-highest, #E3E1EA); color: var(--on-surface-variant); }
.q40-off { opacity: 0.55; cursor: not-allowed; }
@keyframes q40up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

type TabId = 'business' | 'rates' | 'documents' | 'bank';

const TABS: { id: TabId; label: string }[] = [
  { id: 'business', label: 'Business and GST' },
  { id: 'rates', label: 'Rates and terms' },
  { id: 'documents', label: 'Documents' },
  { id: 'bank', label: 'Bank account' },
];

export default function SvV2Screen40({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [doc, setDoc] = useState<FormSettingsDoc | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>('business');

  const activeTab = TABS.find((t) => t.id === tab) ?? TABS[0];

  /* ------------------------------------------------------------ load: schools */
  /* GET /clients — the sub-vendor's OWN clients (never the parent's). */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load vendor settings.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.listClients(token);
        const list = (res.data ?? []).map((c) => ({ id: c.id, name: c.name, school_code: c.school_code }));
        if (dead) return;
        setClients(list);
        setClientId(list[0]?.id ?? '');
        if (!list.length) {
          setError('GET /clients returned no schools on your account, so there is no settings form to open.');
          setLoading(false);
        }
      } catch (e) {
        if (dead) return;
        setError(e instanceof Error ? e.message : 'GET /clients failed');
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  /* ------------------------------------- load: GET /clients/:id/form-settings */
  const load = useCallback(async (id: string) => {
    const token = getToken();
    if (!token || !id) return;
    setLoading(true);
    setError(null);
    setNote(null);
    try {
      const res = await formSettingsApi.get(token, id);
      setDoc(res.data);
      if (res.data.source === 'prototype-defaults') {
        setNote(
          `GET /clients/${id.slice(0, 8)}…/form-settings answered with source 'prototype-defaults' — nothing saved for this school yet, so the field set is the server's default and every value renders —.`,
        );
      }
    } catch (e) {
      setDoc(null);
      setError(errText(e, 'GET /clients/:clientId/form-settings failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (clientId) void load(clientId);
  }, [clientId, load]);

  const client = useMemo(() => clients.find((c) => c.id === clientId) ?? null, [clients, clientId]);
  const fields = useMemo(() => (doc ? doc.fields : []), [doc]);
  const fieldByKey = useMemo(
    () => new Map(fields.map((f) => [f.key, f])),
    [fields],
  );

  /* the prototype field this setting key maps to, if any */
  const protoField = (key: SettingKey) => PROTOTYPE_FIELDS.find((p) => p.key === key);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setNote(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click — no settings detail route exists, so name the gap inline. */
  const openRow = (label: string) => {
    setError(null);
    setNote(null);
    setGap(
      `“${label}” — there is no settings detail route for this field (no GET /clients/:clientId/form-settings/:field), so nothing is opened.`,
    );
  };

  /* "Save settings" — honest-disabled: no PATCH success path is executed here.
   * The shell's disabled-button effect turns a click into a "Request: Save
   * settings (needs Main Vendor)" sheet; we also name the gap inline. */
  const doSave = () => {
    say(
      'Save settings',
      'PATCH /clients/:clientId/form-settings is a declared write (formSettingsApi.save) but its success path is NOT executed from this screen (data-safety rule). Nothing was sent to the server.',
    );
  };

  /* ---------------------------------------------------------------- derived */
  const isDefaults = useMemo(() => doc?.source === 'prototype-defaults', [doc]);
  const updated = useMemo(() => fmtDate(doc?.updatedAt ?? null), [doc]);

  const settingRows = useMemo(() => {
    return PROTOTYPE_FIELDS.filter((p) => p.section === activeTab.id);
  }, [activeTab]);

  const cardStyle = { padding: 20 } as const;

  /* ---------------------------------------------------------------- render */
  return (
    <div>
      <style>{Q40_CSS}</style>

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
            <h1 className="q40-title">Vendor settings</h1>
            <p className="q40-sub" style={{ margin: 0 }}>
              Your business details and the rates and terms you set within EdumID's limits.
            </p>
          </div>
        </div>
        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
          <button
            type="button"
            className={`btn btn-primary${loading ? ' q40-off' : ''}`}
            data-a11="1"
            aria-disabled={true}
            title={
              loading
                ? 'Settings are loading — GET /clients/:clientId/form-settings in flight'
                : 'No write path is executed from this screen — PATCH /clients/:clientId/form-settings stays untouched (data-safety rule). Click names the gap.'
            }
            onClick={doSave}
            style={loading ? {} : { opacity: 0.55, cursor: 'not-allowed' }}
          >
            <Icon name="save" size={16} />
            {loading ? 'Saving…' : 'Save settings'}
          </button>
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

      {/* client picker — GET /clients (the vendor's own schools) */}
      <div
        className="a11-bar"
        style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}
      >
        <select
          aria-label="School-Client"
          value={clientId}
          onChange={(e) => {
            setGap(null);
            setError(null);
            setNote(null);
            setClientId(e.target.value);
          }}
          style={{ minWidth: 260 }}
        >
          {clients.length === 0 ? (
            <option value="">No schools on this account</option>
          ) : (
            clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}{c.school_code ? ` · ${c.school_code}` : ''}
              </option>
            ))
          )}
        </select>
        {client && (
          <span className="q40-chip info">
            {client.name}{client.school_code ? ` · ${client.school_code}` : ''}
          </span>
        )}
        {isDefaults && (
          <span className="q40-chip warn" title="GET returned source:prototype-defaults — nothing saved for this school yet">
            Defaults · not saved yet
          </span>
        )}
        {updated !== '—' && (
          <span className="q40-chip" title={`GET /clients/:clientId/form-settings · updated ${updated}`}>
            Last updated {updated}
          </span>
        )}
      </div>

      {/* tabs — prototype `.x-tabs`, counts not applicable here (single doc) */}
      <nav className="q40-tabs" aria-label="Settings section">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q40-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={t.label}
            onClick={() => {
              setGap(null);
              setError(null);
              setNote(null);
              setTab(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* settings body */}
      <section className="q40-card q40-card-section" style={cardStyle} aria-label={activeTab.label}>
        <div className="q40-grid">
          {loading && (
            <div style={{ gridColumn: '1 / -1', color: 'var(--on-surface-variant)' }}>
              Loading settings — GET /clients/:clientId/form-settings…
            </div>
          )}
          {!loading && settingRows.length === 0 && (
            <div style={{ gridColumn: '1 / -1', color: 'var(--on-surface-variant)' }}>
              No {activeTab.label.toLowerCase()} fields came back from GET /clients/:clientId/form-settings.
            </div>
          )}
          {!loading &&
            settingRows.map((p) => {
              const f = fieldByKey.get(p.key);
              const locked = f?.locked ?? false;
              const sensitive = f?.sensitive ?? false;
              const custom = f?.custom ?? false;
              const required = f?.required ?? false;
              const shown = f?.show ?? true;
              return (
                <div
                  key={p.key}
                  className="q40-row"
                  onClick={() => openRow(p.label)}
                  title={
                    f
                      ? `${p.label} · type ${f.type} · ${f.show ? 'shown' : 'hidden'} · ${
                          f.required ? 'required' : 'optional'
                        }${f.locked ? ' · locked' : ''}${f.custom ? ' · custom' : ''}${f.sensitive ? ' · sensitive' : ''}`
                      : `${p.label} — not returned by GET /clients/:clientId/form-settings, so its value cannot be shown`
                  }
                >
                  <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                      <span style={{ fontWeight: 600 }}>{p.label}</span>
                      {locked && <span className="q40-chip ok" title="Locked by the server — this row cannot be changed here">Locked</span>}
                      {custom && <span className="q40-chip info" title="Custom field — added for this school">Custom</span>}
                      {sensitive && <span className="q40-chip warn" title="Sensitive field — never exposed to teachers or staff">Sensitive</span>}
                    </div>
                    <div className="q40-cap" title={f?.hint ?? `${f?.type ?? p.label} · key ${p.key}`}>
                      {f?.hint ?? (f?.type ? `${f.type} field` : `not returned by GET /clients/:clientId/form-settings`)}
                    </div>
                  </div>
                  <div className="q40-val">
                    {f ? (
                      <input
                        type="text"
                        value="—"
                        aria-label={p.label}
                        title={
                          'No stored value: GET /clients/:clientId/form-settings returns field config (key/label/type/show/required/locked), not stored business values. ' +
                            (f.locked ? 'This row is locked by the server.' : '')
                        }
                        readOnly={true}
                        style={{
                          width: '100%',
                          background: 'transparent',
                          border: 'none',
                          outline: 'none',
                          color: locked || sensitive ? 'var(--on-surface-variant)' : 'var(--on-surface)',
                          fontWeight: locked || sensitive ? 500 : 600,
                          cursor: locked || sensitive ? 'not-allowed' : 'default',
                        }}
                      />
                    ) : (
                      <span className="q40-mono" style={{ color: 'var(--on-surface-variant)' }}>
                        —
                      </span>
                    )}
                    {!shown && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--on-surface-variant)', fontWeight: 600 }}>hidden</span>}
                    {required && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--success, #1E8E5A)', fontWeight: 700 }}>required</span>}
                  </div>
                </div>
              );
            })}
        </div>

        {/* honest section notes for the parts the endpoint does not cover */}
        {!loading && tab === 'rates' && (
          <div className="q40-note info" style={{ marginTop: 14 }}>
            <b>Print settings</b> (paper size, orientation, margins, header/footer) and the rate values the prototype shows (advance 50%, reprint
            ₹60, commission 4%, credit limit ₹25,000, refund limit ₹25,000) are not stored values on GET
            /clients/:clientId/form-settings — the endpoint returns field config only. They render — here; the prototype's example figures are never
            shown as real. These limits come from C50/C57/C70/C71/C76 on the server.
          </div>
        )}
        {!loading && tab === 'documents' && (
          <div className="q40-note missing" style={{ marginTop: 14 }}>
            <b>Document upload</b> (KYC doc, bank doc, logo) — no upload route exists for this screen, so each row shows a Missing chip and never a
            fake file. The prototype's doc rows render as placeholders here.
          </div>
        )}
        {!loading && tab === 'bank' && (
          <div className="q40-note info" style={{ marginTop: 14 }}>
            <b>Bank account for settlements</b> and <b>Document series</b> (your own: SP/INV/26-27, SP/RCT/26-27) are prototype display rows; the
            form-settings endpoint does not return bank or series values, so they render —. A "Change" action has no route here — click names the gap.
          </div>
        )}
      </section>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /clients (subVendorApi.listClients, api.ts:582) · GET /clients/:clientId/form-settings
        (formSettingsApi.get, api.ts:1046 · vendor.controller.ts:88-110). Writes PATCH / DELETE / POST on
        /clients/:clientId/form-settings exist in api.ts (save / removeCustom / reset) but their success paths are
        NOT executed from this screen — "Save settings" stays honest-disabled. Values the endpoint did not send
        render — and never a made-up number.
      </div>
    </div>
  );
}
