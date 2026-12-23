'use client';

import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { SV2_ROUTES, sv2Groups, sv2Num, sv2Visible } from './sv2Routes';

/**
 * Sub Vendor Console v2 — screen 02 "All Screens" (Phase B body).
 *
 * PURE CLIENT-SIDE: no endpoint, no fetch. The index is built from the
 * prototype's own route table, ported in `sv2Routes.ts`.
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` → ADD-ON 3
 * `screenIndex()` at :7250-7260
 *   head('All screens', 'Every page has a number. Click a card, or type the
 *        number in the Go to box (shortcut: press G).')
 *   for each group:  <h3>Group</h3> + <div class="ao-idx">
 *                      <button data-nav=id>
 *                        <span class="ao-num">NN</span><b>Label</b>
 *                        <small>N records</small> | <small>Open screen</small>
 *                      </button>
 * The prototype's per-screen record counts come from its mockup arrays
 * (`cnt = { clients: A.data.clients.length, projects: … }` at :7249) — those
 * are prototype-only numbers, so every card honestly reads "Open screen"
 * instead of inventing a count. Route id `ao-index` (:7259) is the real id.
 */

export default function SvV2Screen02({ onNav }: { onNav: (id: string) => void }) {
  const [q, setQ] = useState('');

  const groups = useMemo(() => sv2Groups(), []);
  const total = useMemo(() => sv2Visible().length, []);
  const groupCount = groups.length;

  /** Filter box: matches the screen number, the label, or the group name. */
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return groups;
    return groups
      .map((g) => ({
        group: g.group,
        items: g.items.filter(
          (r) =>
            sv2Num(r.id).includes(t) ||
            r.id.toLowerCase().includes(t) ||
            r.label.toLowerCase().includes(t) ||
            g.group.toLowerCase().includes(t),
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [q, groups]);

  const shownCount = shown.reduce((a, g) => a + g.items.length, 0);

  return (
    <div className="sv-all-screens">
      {/* head — prototype copy, verbatim */}
      <div className="page-head">
        <div>
          <h1>All screens</h1>
          <p>
            Every page has a number. Click a card, or type the number in the Go to box (shortcut: press G).
          </p>
        </div>
        <div className="head-actions">
          <label className="sv-search">
            <Icon name="search" size={16} />
            <input
              aria-label="Filter screens"
              placeholder="Filter by number, name or group"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        </div>
      </div>

      <p className="sv2-note" style={{ marginTop: 10 }}>
        {q.trim()
          ? `${shownCount} of ${total} screens match “${q.trim()}”`
          : `${total} screens in ${groupCount} groups — exactly the prototype’s own route table. This screen needs no server call.`}
      </p>

      {shown.length === 0 ? (
        <section className="card" style={{ padding: 22 }}>
          <h2>No screen matches “{q.trim()}”</h2>
          <p>Try a number (01–41), a name, or a group such as Commercial.</p>
          <button type="button" className="btn btn-tonal btn-sm" data-a11="1" onClick={() => setQ('')}>
            Show all screens
          </button>
        </section>
      ) : (
        shown.map((g) => (
          <div key={g.group}>
            <h3 className="sv-idx-group">{g.group}</h3>
            <div className="ao-idx">
              {g.items.map((r) => (
                <button key={r.id} type="button" data-a11="1" onClick={() => onNav(r.id)}>
                  <span className="ao-num">{sv2Num(r.id)}</span>
                  <b>{r.label}</b>
                  <small>Open screen</small>
                </button>
              ))}
            </div>
          </div>
        ))
      )}

      <p className="sv2-note" style={{ marginTop: 18 }}>
        {SV2_ROUTES.filter((r) => r.hidden).length} route
        {SV2_ROUTES.filter((r) => r.hidden).length === 1 ? '' : 's'} in the prototype are hidden redirects
        (Assign Jobs → Staff and jobs) and are not listed here — the prototype numbers only visible screens.
      </p>
    </div>
  );
}
