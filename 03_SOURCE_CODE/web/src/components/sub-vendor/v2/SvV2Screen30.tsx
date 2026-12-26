'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **30 V-card Fee / Payment** (the shell's
 * live nav number is **30**, verified on the running prototype's #sv-nav).
 * Route id is the prototype's own `vcard-fee` (sv2Routes.ts:69, Finance group).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `Vendor-...` embedded body = `SV_screenVcardFee()` (:5141-5186),
 *   `case 'save-vcard-fee': SV_saveVcardFee()` (:5912):
 *   head  'V-card Fee / Payment' + sub 'School apne public V-card par
 *          fee/payment block khud set karta hai. Ye settings school ke student
 *          V-card par render hoti hain (settings store → vcard_extras).'
 *   card  'School ke liye configure karein' — grid-12, fields:
 *          School/Client (select, SV_clients), UPI ID (school@upi; QR khud
 *          generate hoga), Fee QR image link, Fee amount (₹), Payment link
 *          (Pay Online button), Hero video (mp4), YouTube channel URL +
 *          primary 'Save Fee / Payment' button (:5165).
 *   card  'Preview — is school ka V-card fee block' — fee amount KPI, QR
 *          image (qrserver from UPI, or feeQr img), Pay Online link; empty
 *          state 'Abhi kuch set nahi — upar fields bharo aur Save karo.'
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock api.js). `src/lib/api.ts` has NO vcard methods and this task must not
 * add any (these are client-scoped school routes, not vendor-scoped), so the
 * reads/write below use a local fetch wrapper, exactly like SvV2Screen06/07
 * (api.ts's `request()` is module-private):
 *   GET  /school/vcard-profile   → { data: { school_name, upiId, feeQr,
 *          feeAmount, paymentLink, heroVideo, youtube } }  (school-scoped;
 *          caller's own campus only, PRS C22; scope enforced server-side)
 *   PUT  /school/vcard-profile   → same shape back, 200 = saved vcard_extras
 *   GET  /school/vcard-designs   → { data: [...] } designs of this school
 *   A Sub Vendor/vendor_main token answers 403 SCOPE on all three — that is
 *   the real server answer, shown honestly on screen (never a sample value,
 *   never a fake success).
 *
 * HONEST GAP (this screen is the honest-gap row): client-scoped school routes
 * are not in Sub Vendor scope, so on 403 SCOPE the screen renders the locked
 * prototype UI (fields show —, Save explains the gap on click) instead of
 * pretending the school's fee block can be configured from here.
 */

const API = '/api/v1';

type VcardProfile = {
  school_name?: string | null;
  upiId?: string | null;
  feeQr?: string | null;
  feeAmount?: string | number | null;
  paymentLink?: string | null;
  heroVideo?: string | null;
  youtube?: string | null;
};

async function vcardFetch(
  path: string,
  init?: { method?: string; json?: unknown },
) {
  const token = getToken();
  const res = await fetch(`${API}${path}`, {
    method: init?.method ?? 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: init?.json !== undefined ? JSON.stringify(init.json) : undefined,
    credentials: 'include',
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const code = typeof body.code === 'string' ? body.code : `HTTP ${res.status}`;
    const message =
      typeof body.message === 'string' ? body.message : 'Request failed';
    throw Object.assign(new Error(`${code}: ${message}`), {
      code,
      status: res.status,
    });
  }
  return body;
}

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** `₹1,500` — Indian grouping, the prototype's own money format. */
function inr(v: string | number | null | undefined): string {
  const n =
    typeof v === 'number' ? v : v == null ? null : Number(String(v));
  if (n == null || !Number.isFinite(n)) return '—';
  return `₹${new Intl.NumberFormat('en-IN').format(n)}`;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION block, not a data
 *  state, so a scope-blocked button stays enabled and explains itself on click. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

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

const Q30_CSS = `
.q30-head { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q30-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q30-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q30-card-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 14px 16px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); }
.q30-card-title { font-weight: 800; font-size: 17px; }
.q30-card-sub { font-size: 12px; color: var(--on-surface-variant, #4A5368); }
.q30-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; padding: 16px; }
.q30-field { display: flex; flex-direction: column; gap: 6px; }
.q30-field label { font-size: 13px; font-weight: 600; color: var(--on-surface-variant, #4A5368); }
.q30-field input, .q30-field select { width: 100%; min-height: 40px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--outline-variant, #C5CAD6); background: var(--surface-container-lowest, #fff); color: var(--on-surface, #0E1422); font-size: 14px; }
.q30-field input[readOnly] { background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); cursor: not-allowed; }
.q30-field input::placeholder { color: var(--on-surface-variant, #4A5368); opacity: .6; }
.q30-save { margin-top: 14px; }
.q30-save-note { font-size: 12px; color: var(--on-surface-variant, #4A5368); margin-top: 6px; line-height: 1.4; }
.q30-preview { display: flex; gap: 20px; align-items: flex-start; flex-wrap: wrap; padding: 16px; }
.q30-kpi { display: flex; flex-direction: column; align-items: center; text-align: center; }
.q30-kpi-value { font-size: 26px; font-weight: 800; font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); }
.q30-qr { border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 10px; padding: 8px; background: #fff; display: inline-block; }
.q30-qr img { display: block; width: 130px; height: 130px; }
.q30-empty { color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; margin-top: 10px; }
.q30-hint { font-size: 12px; color: var(--on-surface-variant, #4A5368); line-height: 1.5; }
@media (max-width: 720px) { .q30-grid { grid-template-columns: 1fr; } }
`;

export default function SvV2Screen30({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (
    label: string,
    ctx: string,
    done?: (txt: string) => void,
    body?: string,
    msg?: string,
  ) => void;
}) {
  const [profile, setProfile] = useState<VcardProfile | null>(null);
  const [draft, setDraft] = useState<VcardProfile>({});
  const [designs, setDesigns] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    const token = getToken();
    setLoading(true);
    setError(null);
    setGap(null);
    if (!token) {
      setError('Not signed in. Sign in again to open V-card Fee / Payment.');
      setLoading(false);
      return;
    }
    try {
      const [p, d] = await Promise.all([
        vcardFetch('/school/vcard-profile'),
        vcardFetch('/school/vcard-designs'),
      ]);
      const prof = ((p as Record<string, unknown>).data ?? p) as VcardProfile;
      setProfile(prof);
      setDraft({ ...prof });
      setDesigns(
        Array.isArray((d as Record<string, unknown>).data)
          ? ((d as Record<string, unknown>).data as Record<string, unknown>[])
          : [],
      );
    } catch (e) {
      const err = e as { status?: number; code?: string; message?: string };
      if (err?.status === 403 || err?.code === 'SCOPE') {
        setGap(
          'V-card Fee / Payment is a school-scoped route — the server answered 403 SCOPE for this Sub Vendor token. ' +
            "The school's fee/payment block is set from the school's own client portal (GET/PUT /school/vcard-profile), not from this console. " +
            'Nothing here was read and nothing can be saved until the route is opened in school scope.',
        );
      } else {
        setError(errText(e, 'GET /school/vcard-profile failed'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const scopeBlocked = useMemo(() => gap != null && error == null, [gap, error]);
  const saveDisabled = scopeBlocked || busy || loading;

  const setField =
    (k: keyof VcardProfile) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setGap(null);
      setError(null);
      setNote(null);
      setDraft((d) => ({ ...d, [k]: e.target.value.trim() }));
    };

  const doSave = () => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to save V-card fee / payment.');
      return;
    }
    onSheet(
      'Save V-card fee / payment',
      `${dash(profile?.school_name)} · UPI ${dash(draft.upiId)} · fee ${inr(draft.feeAmount)}`,
      () => {
        void (async () => {
          busyRef.current = true;
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = await vcardFetch('/school/vcard-profile', {
              method: 'PUT',
              json: {
                upiId: draft.upiId ?? '',
                feeQr: draft.feeQr ?? '',
                feeAmount: draft.feeAmount ?? '',
                paymentLink: draft.paymentLink ?? '',
                heroVideo: draft.heroVideo ?? '',
                youtube: draft.youtube ?? '',
              },
            });
            const saved = (res as Record<string, unknown>).data ?? res;
            setProfile(saved as VcardProfile);
            setDraft(saved as VcardProfile);
            setNote(
              'Saved — PUT /school/vcard-profile answered 200; the school\'s V-card fee/payment block now shows on student V-cards.',
            );
          } catch (e) {
            setError(errText(e, 'PUT /school/vcard-profile failed'));
          } finally {
            busyRef.current = false;
            setBusy(false);
          }
        })();
      },
      'PUT /school/vcard-profile with { upiId, feeQr, feeAmount, paymentLink, heroVideo, youtube }. The client-scoped school route answers 200 with the saved vcard_extras; a Sub Vendor token gets 403 SCOPE and nothing is written.',
      'Saving fee / payment settings…',
    );
  };

  const lockedSay = () => {
    setError(null);
    setNote(null);
    setGap(
      'Save Fee / Payment — 403 SCOPE: /school/vcard-profile is client-scoped to the school, ' +
        'so a Sub Vendor token cannot write it. Open this screen from the school\'s own client portal; ' +
        'nothing was sent to the server.',
    );
  };

  const upiQrUrl = useMemo(() => {
    const am = draft.feeAmount ?? profile?.feeAmount;
    const upi = draft.upiId || (profile ? profile.upiId : null);
    const name = draft.school_name || (profile ? profile.school_name : '');
    if (!upi) return null;
    return `upi://pay?pa=${encodeURIComponent(upi)}&pn=${encodeURIComponent(name)}&cu=INR${
      am != null ? '&am=' + String(am).replace(/[^0-9.]/g, '') : ''
    }`;
  }, [draft, profile]);

  const hasPreview = Boolean(
    (draft.upiId || profile?.upiId) ||
    (draft.feeQr || profile?.feeQr) ||
    (draft.feeAmount || profile?.feeAmount) ||
    (draft.paymentLink || profile?.paymentLink),
  );

  return (
    <div>
      <style>{Q30_CSS}</style>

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
            <h1 style={{ margin: 0 }} className="q30-head">
              V-card Fee / Payment
            </h1>
            <p style={{ margin: 0 }}>
              The school sets its own fee/payment block on its public V-card — these settings render on the school's student V-cards (settings store → vcard_extras).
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
      {note && !error && (
        <div className="banner" style={{ marginTop: 12 }}>
          <Icon name="check" size={18} />
          <div className="grow">{note}</div>
        </div>
      )}

      <section
        className="q30-card"
        style={{ padding: 0, overflow: 'hidden', marginTop: 18 }}
        aria-label="Configure V-card fee / payment"
      >
        <div className="q30-card-head">
          <span className="q30-card-title">School ke liye configure karein</span>
          <span className="q30-card-sub">
            {loading
              ? 'Loading — GET /school/vcard-profile…'
              : scopeBlocked
                ? 'Scope locked — 403 SCOPE (client-scoped school route)'
                : 'GET /school/vcard-profile · client-scoped to your own school'}
          </span>
        </div>
        <div className="q30-grid">
          <div className="q30-field">
            <label>School / Client</label>
            <input
              readOnly
              value={dash(draft.school_name ?? profile?.school_name)}
              title="PRS C22: /school/* is scoped to the caller's own campus — the server never lets you name another school"
            />
          </div>
          <div className="q30-field">
            <label>UPI ID (school@upi) — QR khud generate hoga</label>
            <input
              readOnly={scopeBlocked}
              value={draft.upiId ?? ''}
              onChange={setField('upiId')}
              placeholder="school@upi"
              disabled={loading}
            />
          </div>
          <div className="q30-field">
            <label>Fee QR image link (ya upar UPI ID)</label>
            <input
              readOnly={scopeBlocked}
              value={draft.feeQr ?? ''}
              onChange={setField('feeQr')}
              placeholder="https://cdn/fee.png"
              disabled={loading}
            />
          </div>
          <div className="q30-field">
            <label>Fee amount (₹)</label>
            <input
              readOnly={scopeBlocked}
              value={typeof draft.feeAmount === 'number' ? String(draft.feeAmount) : draft.feeAmount ?? ''}
              onChange={setField('feeAmount')}
              placeholder="1500"
              disabled={loading}
            />
          </div>
          <div className="q30-field">
            <label>Payment link (Pay Online button)</label>
            <input
              readOnly={scopeBlocked}
              value={draft.paymentLink ?? ''}
              onChange={setField('paymentLink')}
              placeholder="https://razorpay.me/…"
              disabled={loading}
            />
          </div>
          <div className="q30-field">
            <label>Hero video (page ke sabse upar mp4)</label>
            <input
              readOnly={scopeBlocked}
              value={draft.heroVideo ?? ''}
              onChange={setField('heroVideo')}
              placeholder="https://cdn/hero.mp4"
              disabled={loading}
            />
          </div>
          <div className="q30-field">
            <label>YouTube channel URL</label>
            <input
              readOnly={scopeBlocked}
              value={draft.youtube ?? ''}
              onChange={setField('youtube')}
              placeholder="https://youtube.com/@school"
              disabled={loading}
            />
          </div>
        </div>
        <div className="q30-save">
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={saveDisabled ? true : undefined}
            style={{
              minHeight: 46,
              boxShadow: '0 12px 24px -12px rgba(79, 91, 255, .8)',
              ...(saveDisabled ? OFF : {}),
            }}
            title={
              scopeBlocked
                ? '403 SCOPE — client-scoped school route, not writable from this console'
                : loading
                  ? 'Load finished karne ke baad save karein'
                  : 'PUT /school/vcard-profile'
            }
            onClick={() => (scopeBlocked ? lockedSay() : doSave())}
          >
            <Icon name="check" size={16} /> Save Fee / Payment
          </button>
          <div className="q30-save-note">
            {scopeBlocked
              ? 'School-scoped route: a Sub Vendor token gets 403 SCOPE, so Save is locked here. The school sets this from its own client portal.'
              : `Sends PUT /school/vcard-profile with the draft above; the server answers 200 with the saved vcard_extras. Designs on file: ${designs.length}.`}
          </div>
        </div>
      </section>

      <section
        className="q30-card"
        style={{ padding: 0, overflow: 'hidden', marginTop: 18 }}
        aria-label="Preview — is school ka V-card fee block"
      >
        <div className="q30-card-head">
          <span className="q30-card-title">
            <span style={{ marginRight: 6 }}><Icon name="qrCode" size={16} /></span> Preview — is school ka V-card fee block
          </span>
          <span className="q30-card-sub">
            {scopeBlocked
              ? 'Preview locked — route answered 403 SCOPE'
              : `GET /school/vcard-designs · ${designs.length} design${designs.length !== 1 ? 's' : ''}`}
          </span>
        </div>
        <div className="q30-preview">
          <div className="q30-kpi">
            <div className="q30-kpi-value">{inr(draft.feeAmount ?? profile?.feeAmount)}</div>
            <div className="cell-sub" style={{ fontSize: 12 }}>Fee amount</div>
          </div>
          {upiQrUrl ? (
            <div style={{ textAlign: 'center' }}>
              <div className="q30-qr">
                <img src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&color=00696e&bgcolor=ffffff&margin=0&data=${encodeURIComponent(upiQrUrl)}`} alt="Fee QR" />
              </div>
              <div className="cell-sub" style={{ marginTop: 6 }}>
                {dash(draft.upiId ?? profile?.upiId)}
              </div>
            </div>
          ) : draft.feeQr || profile?.feeQr ? (
            <div style={{ textAlign: 'center' }}>
              <div className="q30-qr">
                <img src={draft.feeQr ?? profile?.feeQr ?? ''} alt="Fee QR" style={{ objectFit: 'contain' }} />
              </div>
              <div className="cell-sub" style={{ marginTop: 6 }}>Fee QR</div>
            </div>
          ) : null}
          {draft.paymentLink || profile?.paymentLink ? (
            <a
              className="btn btn-primary"
              href={draft.paymentLink ?? profile?.paymentLink ?? ''}
              target="_blank"
              rel="noopener"
              style={{ marginTop: 14 }}
            >
              <Icon name="link" size={14} /> Pay Online
            </a>
          ) : null}
          {!hasPreview && (
            <div className="q30-empty">
              Abhi kuch set nahi — upar fields bharo aur Save karo. (Scope blocked hai, toh Save school ke client portal se karega.)
            </div>
          )}
        </div>
      </section>

      <div className="q30-hint" style={{ marginTop: 12 }}>
        Real reads: GET /school/vcard-profile · GET /school/vcard-designs. Real write: PUT /school/vcard-profile.
        These are client-scoped school routes — a Sub Vendor token receives 403 SCOPE, so this screen renders an honest gap,
        never a sample value and never a fake success.
      </div>
    </div>
  );
}
