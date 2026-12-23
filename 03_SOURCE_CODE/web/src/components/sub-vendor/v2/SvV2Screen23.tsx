'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — screen 23 "Product Rates" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` → ADD-ON 2
 * `screenRates()` at :6236-6247, registered as `A.screens['ao-rates']` (:6331)
 * and spliced into the route table after My Orders (:6327-6330).
 *   head('Product rates', 'Set what you charge schools. Each rate must stay
 *        inside the band your Main Vendor allows.')
 *   .ao-chips      All / Cards / Accessories / Print  (btn-sm btn-primary|btn-outline)
 *   .ao-grid tiles .ao-tile:
 *        .ao-art   product name
 *        small     category
 *        line      Your cost ₹<cost>  band ₹<lo> to ₹<hi>
 *        .ao-row   "Your rate ₹ <input class=ao-in>" + chip "Margin N%"
 *        .ao-row   "1000+ pcs: ₹… · 300+ pcs: ₹…"
 * Category rule and band rule are the prototype's own:
 *   cat  = /lanyard|holder|strap/ → Accessories, /card|vcard|qr/ → Cards, else Print
 *   band = cost × CFG.band.min(1.15) … cost × CFG.band.max(2.2)   (:6210)
 *
 * DATA: GET /public/catalog — the shared EDUM_CATALOG (api.ts:485 ·
 * public.controller.ts:22-27 → public.service.ts:65). Real fields used: sku,
 * name, category, rate (the catalogue's public rate), unit. Nothing is sampled.
 * ABSENT: the Sub Vendor's own cost / Main-Vendor band / an existing selling
 * rate — there is no vendor-scoped rate read, so the band is computed with the
 * prototype's own rule and stated as such, and the selling-rate input is the
 * prototype's suggested default (cost × 1.45, :6231) which the user edits.
 *
 * WRITE: NO vendor write endpoint exists for selling rates (grep: no POST/PATCH
 * on a vendor rate route in api.ts or in any controller). "Save changes"
 * therefore opens the real confirm sheet, which says in plain words that
 * confirming records a request to the Main Vendor (BR/C57) and writes nothing
 * to the server. Rows then lock with a "Requested ✓" chip — a request marker,
 * never a fake "saved".
 */

type Tab = 'All' | 'Cards' | 'Accessories' | 'Print';

interface CatItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  rate?: number;
  unit?: string;
}

const TABS: Tab[] = ['All', 'Cards', 'Accessories', 'Print'];

/** The prototype's own category mapping (:6227). */
function protoCat(name: string): Exclude<Tab, 'All'> {
  if (/lanyard|holder|strap/i.test(name)) return 'Accessories';
  if (/card|vcard|qr/i.test(name)) return 'Cards';
  return 'Print';
}

const BAND_MIN = 1.15; // prototype CFG.band.min (:6210)
const BAND_MAX = 2.2; // prototype CFG.band.max (:6210)
const DEFAULT_MARKUP = 1.45; // prototype default sell = cost × 1.45 (:6231)

const inr = (n: number) => '₹' + n.toLocaleString('en-IN');

export default function SvV2Screen23({
  onSheet,
}: {
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [items, setItems] = useState<CatItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('All');
  /** key = sku (falls back to id) → the selling rate the user typed */
  const [sell, setSell] = useState<Record<string, string>>({});
  /** keys locked after the confirm sheet — a request to the Main Vendor, not a save */
  const [requested, setRequested] = useState<Record<string, string>>({});

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load the catalogue.');
      setLoading(false);
      return;
    }
    let dead = false;
    (async () => {
      try {
        const res = await subVendorApi.catalogue(token);
        if (dead) return;
        setItems((res.data ?? []) as CatItem[]);
        setLoading(false);
      } catch (e) {
        if (dead) return;
        setError(e instanceof Error ? e.message : 'GET /public/catalog failed');
        setLoading(false);
      }
    })();
    return () => {
      dead = true;
    };
  }, []);

  const keyOf = (p: CatItem) => p.sku || p.id;

  /** Prototype tile fields, computed from the real catalogue rate. */
  const rows = useMemo(
    () =>
      items.map((p) => {
        const cost = typeof p.rate === 'number' && p.rate > 0 ? p.rate : null;
        const k = keyOf(p);
        const typed = sell[k];
        const value = typed != null ? typed : cost ? String(Math.round(cost * DEFAULT_MARKUP)) : '';
        const sellNum = Number(value);
        const margin = cost && sellNum > 0 ? Math.round(((sellNum - cost) / sellNum) * 100) : null;
        const lo = cost ? Math.ceil(cost * BAND_MIN) : null;
        const hi = cost ? Math.floor(cost * BAND_MAX) : null;
        // prototype rejects a rate outside the band (toast at :6326) — shown here as a chip
        const outOfBand = !!(lo && hi && sellNum > 0 && (sellNum < lo || sellNum > hi));
        return {
          p,
          key: k,
          cat: protoCat(p.name),
          cost,
          lo,
          hi,
          value,
          margin,
          outOfBand,
          locked: requested[k] != null,
        };
      }),
    [items, sell, requested],
  );

  const shown = useMemo(() => (tab === 'All' ? rows : rows.filter((r) => r.cat === tab)), [rows, tab]);

  /** A change = a row the user actually edited to a positive number that differs from the suggestion. */
  const dirty = useMemo(() => {
    const out: string[] = [];
    for (const r of rows) {
      if (r.locked) continue;
      const typed = sell[r.key];
      if (typed == null || typed.trim() === '') continue;
      const n = Number(typed);
      if (!Number.isFinite(n) || n <= 0) continue;
      const suggestion = r.cost ? Math.round(r.cost * DEFAULT_MARKUP) : null;
      if (suggestion == null || n !== suggestion) out.push(r.key);
    }
    return out;
  }, [rows, sell]);

  const save = () => {
    const keys = dirty;
    const ctx = `${keys.length} product${keys.length === 1 ? '' : 's'}`;
    if (keys.length === 0) {
      // Honest no-op: nothing edited, so nothing can be requested.
      onSheet(
        'Save changes',
        'No selling-rate changes yet',
        undefined,
        'You have not changed any selling rate. Edit a tile’s “Your rate” first — the request is only meaningful when at least one rate changed.',
        'No rate changes to request — nothing was logged.',
      );
      return;
    }
    onSheet(
      'Save changes',
      ctx,
      () => {
        setRequested((prev) => {
          const next = { ...prev };
          for (const k of keys) next[k] = sell[k] ?? '';
          return next;
        });
      },
      'There is no vendor write endpoint for selling rates — no POST or PATCH exists for a Sub Vendor rate. ' +
        'Confirming records the new rates as a request to your Main Vendor (BR/C57 keeps rate changes with them). ' +
        'Nothing is written to the server.',
      'Rate request logged — your Main Vendor approves rate changes (C57). Nothing was saved.',
    );
  };

  const setVal = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setSell((prev) => ({ ...prev, [k]: v }));
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Product rates</h1>
          <p>Set what you charge schools. Each rate must stay inside the band your Main Vendor allows.</p>
        </div>
        <div className="head-actions">
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            onClick={save}
          >
            Save changes{dirty.length ? ` (${dirty.length})` : ''}
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      {/* .ao-chips — All / Cards / Accessories / Print, prototype btn-sm pairs */}
      <div className="ao-chips" style={{ marginTop: 16 }}>
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-outline'}`}
            data-a11="1"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <p className="sv2-note" style={{ marginBottom: 14 }}>
        {loading
          ? 'Loading the shared catalogue (GET /public/catalog)…'
          : `${rows.length} product${rows.length === 1 ? '' : 's'} from the shared EDUM_CATALOG · ${shown.length} in ${tab}`}
        <br />
        “Your cost” is the catalogue&apos;s own rate; the band is cost × 1.15–2.20 (the prototype&apos;s own rule —
        no vendor-scoped band read exists). The selling rate starts at the prototype&apos;s suggestion (cost × 1.45);
        edit it to your own.
      </p>

      {!loading && shown.length === 0 ? (
        <section className="card" style={{ padding: 22 }}>
          <h2>{rows.length === 0 ? 'Catalogue returned no products' : `No product in ${tab}`}</h2>
          <p>
            {rows.length === 0
              ? 'GET /public/catalog returned no rows, so every column would be “—”. Nothing is invented here.'
              : 'Switch the tab to All to see the whole catalogue.'}
          </p>
          {rows.length === 0 ? null : (
            <button type="button" className="btn btn-tonal btn-sm" data-a11="1" onClick={() => setTab('All')}>
              Show all
            </button>
          )}
        </section>
      ) : (
        <div className="ao-grid">
          {shown.map((r) => (
            <div className="ao-tile" key={r.key}>
              <div className="ao-art">{r.p.name}</div>
              <small>
                {r.p.category || '—'} · <span className="sv-mono">{r.key}</span>
              </small>

              <div className="sv-rates-cost">
                Your cost <b>{r.cost ? inr(r.cost) : '—'}</b>{' '}
                <small style={{ display: 'inline' }}>
                  band {r.lo && r.hi ? `${inr(r.lo)} to ${inr(r.hi)}` : '—'}
                </small>
              </div>

              <div className="ao-row">
                <label>
                  Your rate ₹{' '}
                  <input
                    className="ao-in"
                    type="number"
                    min={0}
                    inputMode="decimal"
                    placeholder="—"
                    value={r.value}
                    disabled={r.locked}
                    onChange={setVal(r.key)}
                    aria-label={`Your selling rate for ${r.p.name}`}
                  />
                </label>
                {r.locked ? (
                  <span className="chip success">Requested ✓</span>
                ) : r.outOfBand ? (
                  <span className="chip danger">
                    Outside band {r.lo ? inr(r.lo) : '—'}–{r.hi ? inr(r.hi) : '—'}
                  </span>
                ) : r.margin == null ? (
                  <span className="chip">—</span>
                ) : (
                  <span className={`chip ${r.margin >= 25 ? 'success' : 'warn'}`}>Margin {r.margin}%</span>
                )}
              </div>

              <div className="ao-row">
                <small>
                  1000+ pcs: {r.value && Number(r.value) > 0 ? inr(Math.round(Number(r.value) * 0.95)) : '—'} · 300+
                  pcs: {r.value && Number(r.value) > 0 ? inr(Math.round(Number(r.value) * 0.97)) : '—'}
                </small>
              </div>
            </div>
          ))}
        </div>
      )}

      <p className="sv2-note" style={{ marginTop: 16 }}>
        Rate changes are the Main Vendor&apos;s call (BR/C57) and no vendor write endpoint exists, so &quot;Save
        changes&quot; records a request only — the rows lock with “Requested ✓” and nothing is written to the
        server.
      </p>
    </div>
  );
}
