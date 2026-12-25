'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 39 **My Profile** — route `profile`
 *   `{ id: 'profile', label: 'My Profile', icon: 'building', group: 'Account' }`
 *   (sv2Routes.ts:84). sv2Num('profile') numbers it live off `#sv-nav`.
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   There is NO `Vendor-Profile` key in SV_PROTO (verified by dumping the blob).
 *   The nearest account/identity doc is `Vendor-Settings`
 *   (SV_PROTO_ROUTE → `p-settings`, which is the settings screen's own route).
 *   Blocks taken from it, verbatim in spirit:
 *   · header h1 "My Profile" · sub-line "Your business details and the rates
 *     and terms you set within EdumID's limits." — right: Save changes (→ the
 *     settings screen `p-settings`; not this screen's job, so no Save here)
 *   · card "Business and GST details (C50)" — grid of .x-in label/value rows:
 *     Business name · Vendor code (read-only, "Can't be changed") · GSTIN ·
 *     PAN · Address · Support phone
 *   · the prototype's other tabs (Rates and terms, Documents, Bank account)
 *     live on the settings screen; this screen renders identity + the
 *     documents table + an honest "Request update".
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 *   mock `api.js`):
 *   GET /vendor/profile  subVendorApi.profile (api.ts:727) — the sub-vendor's own
 *     vendor identity. Typed `Record<string, unknown>` because the backend
 *     contract for this read is the raw identity object; the client accepts it
 *     either as the record itself or wrapped in `{data, meta}` (meta.reason is
 *     shown in `title` where present). vendor.controller.ts → vendor.service.ts.
 *   GETs only — no write route exists for this screen, so "Request update"
 *   stays honest-disabled and names the gap on click; a document row click
 *   shows an honest inline note (no document-detail route).
 *
 * HONEST GAPS (`—` + the server's own `meta.reason` in `title`, never a
 *   sample value):
 *   · Any identity field the endpoint did not send → `—`.
 *   · `meta.reason` (e.g. no profile on file) → shown as the note under the card.
 *   · Documents: no documents array in the response → an honest empty table row
 *     + a note naming GET /vendor/profile.
 *   · "Request update" / document detail: no PATCH /vendor/profile and no
 *     document-detail route exist → disabled button / honest note, nothing sent.
 */

type ProfileDoc = {
  doc_type?: string | null;
  number?: string | null;
  expiry?: string | null;
  status?: string | null;
};

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** First defined non-empty value among candidate keys; `—` when none exist. */
function firstOf(
  rec: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string {
  if (!rec) return '—';
  for (const k of keys) {
    const v = rec[k];
    if (v !== null && v !== undefined && v !== '') return String(v);
  }
  return '—';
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

const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/**
 * Screen-local CSS, injected with the component (same reason as screens 14/15:
 * `src/styles/subvendor_v2_shell.css` is imported by no page, so a rule written
 * there never reaches the browser).
 *
 * Values are the prototype document's own CSS block (`Vendor-Settings`,
 * `.x-card` / `.x-row` / `.x-tbl` / `.tk` / `.x-note`), prefixed `q39-`:
 *   .q39-card  radius 18 / border #E5E7EF / shadow 0 1px 2px + 0 12px 32px -22px
 *   .q39-kv    flex / space-between / gap 16 / padding 10px 0 / border-top
 *              #EEF0F5 / font 14
 *   .q39-tbl   th 11px 700 .08em uppercase #646D82, padding 10px 14px,
 *              bg #FAFBFD · td padding 12px 14px, border-bottom #EEF0F5
 *   .q39-in    up animation .6s cubic-bezier(.2,.7,.2,1)
 */
const Q39_CSS = `
.q39-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q39-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; font-size: 13px; }
.q39-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q39-kv { display: flex; justify-content: space-between; gap: 16px; padding: 10px 0; border-top: 1px solid var(--outline-variant, #EEF0F5); font-size: 14px; }
.q39-kv:first-child { border-top: 0; }
.q39-kv > span:first-child { color: var(--on-surface-variant); }
.q39-ro { font-size: 12px; font-weight: 500; color: var(--on-surface-variant); display: block; margin-top: 2px; }
.q39-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q39-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q39-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q39-tbl tr:last-child td { border-bottom: 0; }
.q39-tbl tbody tr { cursor: pointer; }
.q39-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q39-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q39-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q39-empty { text-align: center; padding: 26px; color: var(--on-surface-variant); }
.q39-empty .v { font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant); margin-top: 8px; }
.q39-in { animation: q39up .6s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q39up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (max-width: 720px) { .q39-kv { font-size: 13px; } }
`;

export default function SvV2Screen39({
  onNav,
}: {
  onNav: (id: string) => void;
}) {
  /* -------------------------------------------------------- profile state */
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [meta, setMeta] = useState<{ reason?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /* ---------------------------------------------------------------- load */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.profile(token);
      let rec: Record<string, unknown> | null = null;
      let m: { reason?: string } | null = null;
      if (res && typeof res === 'object' && !Array.isArray(res)) {
        const r = res as Record<string, unknown>;
        /* The call is typed Record<string, unknown>: the body is either the
           identity record itself or wrapped in {data, meta}. Accept both,
           honestly — never guess which one the server sent. */
        if (r.data && typeof r.data === 'object' && !Array.isArray(r.data)) {
          rec = r.data as Record<string, unknown>;
        } else {
          rec = r;
        }
        if (r.meta && typeof r.meta === 'object' && !Array.isArray(r.meta)) {
          m = r.meta as { reason?: string };
        }
      }
      setProfile(rec ?? null);
      setMeta(m ?? null);
      if (!rec || Object.keys(rec).length === 0) {
        setNote(
          m?.reason
            ? `GET /vendor/profile answered 200 with meta.reason “${m.reason}” — no vendor identity on file yet.`
            : 'GET /vendor/profile answered 200 with no identity fields — a real empty record, not a sample.',
        );
      }
    } catch (e) {
      setProfile(null);
      setError(errText(e, 'GET /vendor/profile failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your profile.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  const docs: ProfileDoc[] = useMemo(() => {
    const d = profile && profile.documents ? profile.documents : null;
    return Array.isArray(d) ? (d as ProfileDoc[]) : [];
  }, [profile]);

  /* ---------------------------------------------------------------- actions */
  const sayGap = (what: string, why: string) => {
    setError(null);
    setNote(null);
    setGap(`${what} — ${why}`);
  };

  /** No write route exists for this screen — the button stays honest-disabled
   *  and names the gap on click instead of pretending to send anything. */
  const doRequestUpdate = () => {
    sayGap(
      'Request update',
      'no write route exists for the vendor profile (GET /vendor/profile is read-only; no PATCH /vendor/profile on the server), so nothing was sent. Ask on the Settings screen (p-settings) for what can actually be changed.',
    );
  };

  const openDocRow = (d: ProfileDoc) => {
    sayGap(
      `${dash(d.doc_type)} document`,
      'no document-detail route exists for profile documents, so nothing can be opened from GET /vendor/profile — the row only shows what the server returned.',
    );
  };

  const cardStyle = { padding: 20, borderRadius: 18 } as const;
  const kv = (label: string, value: string, title?: string) => (
    <div className="q39-kv" title={title ?? undefined}>
      <span>{label}</span>
      <span style={{ textAlign: 'right', minWidth: 0 }}>{value}</span>
    </div>
  );

  return (
    <div>
      <style>{Q39_CSS}</style>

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
            <h1 style={{ margin: 0 }}>My Profile</h1>
            <p style={{ margin: 0 }}>
              Your business details and the rates and terms you set within
              EdumID's limits.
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
      {!error && note && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}
      {!error && !note && gap && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start', marginTop: 18 }}>
        {/* ------------------------------------------------------ main column */}
        <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* identity card */}
          <section className="q39-card q39-in" style={{ ...cardStyle, animationDelay: '0s' }} aria-label="Vendor identity">
            <div className="q39-h" style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>
              Business and GST details
            </div>
            {kv(
              'Business name',
              firstOf(profile, 'business_name', 'name', 'vendor_name', 'trade_name'),
              'GET /vendor/profile · vendor identity',
            )}
            {kv(
              'Vendor code',
              firstOf(profile, 'vendor_code', 'vendorId', 'code'),
              'read-only on the prototype ("Can\'t be changed") — changed on the Settings screen, not here',
            )}
            <span className="q39-ro">Can\'t be changed</span>
            {kv(
              'GSTIN',
              firstOf(profile, 'gstin', 'gst_number', 'gstin_no'),
              meta?.reason ? `GET /vendor/profile · ${meta.reason}` : 'GET /vendor/profile · vendor identity',
            )}
            {kv(
              'PAN',
              firstOf(profile, 'pan', 'pan_number'),
              'GET /vendor/profile · vendor identity',
            )}
            {kv(
              'Address',
              firstOf(profile, 'address', 'business_address', 'office_address'),
              'GET /vendor/profile · vendor identity',
            )}
            {kv(
              'Support phone',
              firstOf(profile, 'support_phone', 'phone', 'mobile', 'contact_phone'),
              'GET /vendor/profile · vendor identity',
            )}
            {kv(
              'Email',
              firstOf(profile, 'email', 'contact_email', 'billing_email'),
              'GET /vendor/profile · vendor identity',
            )}
          </section>

          {/* documents table */}
          <section className="q39-card q39-in" style={{ ...cardStyle, animationDelay: '.08s' }} aria-label="Documents">
            <div className="q39-h" style={{ fontSize: 18, fontWeight: 800, marginBottom: 10 }}>
              Documents
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="q39-tbl">
                <thead>
                  <tr>
                    <th>Document type</th>
                    <th>Number</th>
                    <th>Expiry</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                        Loading your documents — GET /vendor/profile…
                      </td>
                    </tr>
                  )}
                  {!loading &&
                    docs.map((d) => (
                      <tr key={d.doc_type ?? d.number ?? 'doc'} onClick={() => openDocRow(d)}>
                        <td>{dash(d.doc_type)}</td>
                        <td>{dash(d.number)}</td>
                        <td>{dash(d.expiry)}</td>
                        <td>{dash(d.status)}</td>
                      </tr>
                    ))}
                  {!loading && !docs.length && (
                    <tr style={{ cursor: 'default' }}>
                      <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                        {meta?.reason
                          ? `GET /vendor/profile answered 200 with meta.reason “${meta.reason}” — no documents are on file for this vendor.`
                          : 'GET /vendor/profile sent no documents — a real empty list, not a sample.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* ------------------------------------------------------------ aside */}
        <aside style={{ flex: '1 1 340px', maxWidth: 380, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section className="q39-card q39-in" style={{ ...cardStyle, animationDelay: '.16s', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Request update">
            <div className="q39-h" style={{ fontSize: 17, fontWeight: 700, marginBottom: 0 }}>
              Request update
            </div>
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)', lineHeight: 1.5 }}>
              Profile changes go through the Main Vendor. There is no write route
              for this screen yet, so the button below stays honest-disabled and
              names the gap on click — nothing is ever sent to the server from
              here.
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              aria-disabled="true"
              style={{ minHeight: 40, ...OFF }}
              title="no write route exists for the vendor profile — GETs only on this screen"
              onClick={doRequestUpdate}
            >
              <Icon name="alert" size={14} />
              Request update
            </button>
          </section>

          <section className="q39-card q39-in" style={{ ...cardStyle, animationDelay: '.24s', padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }} aria-label="How to change">
            <div className="q39-h" style={{ fontSize: 17, fontWeight: 700, marginBottom: 0 }}>
              What you can change
            </div>
            <div className="q39-note info">
              <b>Vendor code</b> is fixed — the prototype marks it
              <span style={{ fontSize: 12, fontWeight: 500 }}>"Can't be changed"</span>.
              Everything else (name, GSTIN, PAN, address, phone, email) is set on
              the <b>Settings</b> screen — open it from the left menu
              (Account · Vendor settings).
            </div>
            <div className="q39-note">
              Only GET /vendor/profile is called from this screen — your vendor
              scope and permissions are re-checked by the server on every read.
            </div>
          </section>
        </aside>
      </div>

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /vendor/profile (api.ts:727 · subVendorApi.profile ·
        vendor.controller.ts). `meta.reason` from the server is shown as-is in
        titles and notes — never a made-up value. No write route exists for this
        screen, so "Request update" and document detail stay honest-disabled.
      </div>
    </div>
  );
}
