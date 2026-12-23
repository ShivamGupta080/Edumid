'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { mapLimit, sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — screen 04 "Schools" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html` → the screen
 * body is an IFRAME srcdoc, `SV_PROTO["Vendor-Schools"]`, mounted by
 * `SV_screens.schools` (:5498) and routed by `SV_PROTO_ROUTE["Vendor-Schools"]
 * = "schools"` (:2538). Blocks, in prototype order:
 *   1. head  — "Schools" + "N schools · every campus is its own school with its
 *              own code" + search field (300×42, placeholder
 *              "Search by name or school code")
 *   2. table — School (avatar + name + "City · Principal") / Code / Students /
 *              Owner · servicing / Status
 *   3. foot  — "Schools can't be deleted here. Ask Super Admin with a reason;
 *              blocked while orders or payments exist."
 *   4. aside "Add school" — School name, School code (+ Available chip),
 *              Principal, Mobile, Email, State, City, PIN, GSTIN (optional),
 *              the "we create the Principal's login" note, Cancel / Create school
 *
 * DATA (real, vendor-scoped — parity map screen 04 row):
 *   GET /clients                                    (api.ts:407 · clients.controller.ts:24)
 *     → id, school_code, name, owns, servicing
 *   GET /clients/:id/students/roster-counts          (api.ts:413 · data/students.controller.ts)
 *     → per-class student_count, summed per school (bounded concurrency)
 *   GET /vendor/profile                              (api.ts:481 · vendor.controller.ts:61)
 *     → the servicing vendor's own name for the "Owner · servicing" column
 * ABSENT in the API → rendered "—" (never a sample): city, principal name,
 * GSTIN and the school status chip. GET /clients does not return them.
 *
 * WRITE: POST /clients exists (clients.controller.ts:68) but is NOT wired in
 * this console — the Create school button opens the real confirm sheet and
 * records a local request only; nothing is sent to the server. The sheet says
 * so in plain words and the aside keeps a "not wired" chip, so there is no
 * fake success anywhere.
 */

interface ClientRow {
  id: string;
  name: string;
  school_code: string;
  owns: boolean;
  servicing: boolean;
  /** null = the roster-counts read failed → "—", never 0 */
  students: number | null;
}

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

const EMPTY_FORM = {
  name: '',
  code: '',
  principal: '',
  mobile: '',
  email: '',
  state: '',
  city: '',
  pin: '',
  gstin: '',
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

export default function SvV2Screen04({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vendorName, setVendorName] = useState<string | null>(null);
  const [q, setQ] = useState('');

  const [form, setForm] = useState(EMPTY_FORM);
  /** Set only after the confirm sheet is confirmed — a local request, not a create. */
  const [request, setRequest] = useState<{ name: string; code: string } | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your schools.');
      setLoading(false);
      return;
    }
    let dead = false;

    (async () => {
      // The servicing vendor's own name — best effort, never blocks the list.
      const pf = await Promise.allSettled([subVendorApi.profile(token)]);
      if (!dead && pf[0].status === 'fulfilled') {
        const d = pf[0].value?.data as { vendor?: { name?: string | null } } | null;
        setVendorName(d?.vendor?.name ?? null);
      }

      try {
        const res = await subVendorApi.listClients(token);
        const list: ClientRow[] = (res.data ?? []).map((s) => {
          // owns / servicing are returned by the controller (clients.controller.ts:44-52)
          // but are not in api.ts's declared shape — read them without touching api.ts.
          const extra = s as unknown as { owns?: boolean; servicing?: boolean };
          return {
            id: s.id,
            name: s.name,
            school_code: s.school_code,
            owns: extra.owns === true,
            servicing: extra.servicing === true,
            students: null,
          };
        });
        if (dead) return;
        setRows(list);
        setLoading(false);

        // Per-school roster counts, bounded concurrency (same helper as the dashboard).
        await mapLimit(list, 4, async (s) => {
          let n: number | null = null;
          try {
            const rc = await subVendorApi.rosterCounts(token, s.id);
            n = sumRoster(rc);
          } catch {
            n = null; // unknown → "—"
          }
          if (!dead) setRows((prev) => prev.map((r) => (r.id === s.id ? { ...r, students: n } : r)));
          return null;
        });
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

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return rows;
    return rows.filter(
      (r) => r.name.toLowerCase().includes(t) || r.school_code.toLowerCase().includes(t),
    );
  }, [q, rows]);

  const ownerCell = useCallback(
    (r: ClientRow) => {
      const who = vendorName ?? 'You';
      if (r.owns) return who + ' · owner';
      if (r.servicing) return who + ' · servicing';
      return '—';
    },
    [vendorName],
  );

  const openDrill = (r: ClientRow) => {
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'schools',
      entity: 'School',
      id: r.school_code,
      title: r.name,
      heads: ['School', 'Code', 'Students', 'Owner · servicing', 'Status'],
      cells: [
        r.name,
        r.school_code,
        r.students == null ? '—' : String(r.students),
        ownerCell(r),
        '—',
      ],
      chips: [],
    });
  };

  const createSchool = () => {
    const name = form.name.trim();
    const code = form.code.trim();
    onSheet(
      'Create school',
      name ? `${name}${code ? ' (' + code + ')' : ''}` : 'New school',
      () => {
        setRequest({ name: name || 'Unnamed school', code: code || '—' });
      },
      'POST /clients exists on the server (clients.controller.ts:68) but is not wired into this console yet. ' +
        'Confirming records the request in this browser only — no school is created and nothing is sent to the server.',
      'Create school: request logged locally. Nothing was sent to the server.',
    );
  };

  const set = (k: keyof typeof EMPTY_FORM) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Schools</h1>
          <p>
            {loading
              ? 'Loading your schools…'
              : `${rows.length} school${rows.length === 1 ? '' : 's'} · every campus is its own school with its own code`}
          </p>
        </div>
        <div className="head-actions">
          <label className="sv-search">
            <Icon name="search" size={16} />
            <input
              aria-label="Search schools"
              placeholder="Search by name or school code"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      <div className="sv-schools" style={{ marginTop: 18 }}>
        <section className="card">
          <div style={{ overflowX: 'auto' }}>
            <table className="data" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>School</th>
                  <th>Code</th>
                  <th>Students</th>
                  <th>Owner · servicing</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((r) => (
                  <tr key={r.id} onClick={() => openDrill(r)} style={{ cursor: 'pointer' }}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="av">{initials(r.name)}</span>
                        <div style={{ minWidth: 0 }}>
                          <button
                            type="button"
                            className="sv-school-name"
                            data-a11="1"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNav('clients');
                            }}
                            title="Open the School hub"
                          >
                            {r.name}
                          </button>
                          <div className="cell-sub">—</div>
                        </div>
                      </div>
                    </td>
                    <td className="sv-mono">{r.school_code}</td>
                    <td>{r.students == null ? '—' : r.students.toLocaleString('en-IN')}</td>
                    <td className="cell-sub">{ownerCell(r)}</td>
                    <td className="cell-sub">—</td>
                  </tr>
                ))}
                {!loading && shown.length === 0 && (
                  <tr>
                    <td colSpan={5} className="cell-sub" style={{ padding: 16 }}>
                      {rows.length === 0
                        ? 'No schools on your account yet. GET /clients returned no rows.'
                        : `No school matches “${q.trim()}”.`}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '12px 14px', fontSize: 13, color: 'var(--on-surface-variant)' }}>
            Schools can&apos;t be deleted here. Ask Super Admin with a reason; blocked while orders or payments
            exist.
            <br />
            City, principal name, GSTIN and status are not returned by GET /clients — they show “—”, never a
            sample value.
          </div>
        </section>

        <aside className="card" aria-label="Add school">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700 }}>Add school</h2>
            <span className="chip warn">Coming soon · POST not wired</span>
          </div>

          {request && (
            <div className="sv-note-box">
              <Icon name="alert" size={18} />
              <div>
                <b>Requested ✓ {request.name}</b>
                <br />
                Logged in this browser only ({request.code}). No school was created — POST /clients is not wired
                for this console yet.
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="sv-s-name">School name</label>
            <input id="sv-s-name" value={form.name} onChange={set('name')} placeholder="e.g. Lotus Valley School, Noida" />
          </div>
          <div className="field">
            <label htmlFor="sv-s-code">School code</label>
            <input
              id="sv-s-code"
              className="sv-mono"
              value={form.code}
              onChange={set('code')}
              placeholder="SDS-NOIDA"
            />
            <span className="hint">
              Availability can’t be checked yet — no vendor-scoped code-check endpoint exists, so no “Available”
              chip is shown.
            </span>
          </div>
          <div className="sv-grid-2">
            <div className="field">
              <label htmlFor="sv-s-pr">Principal</label>
              <input id="sv-s-pr" value={form.principal} onChange={set('principal')} />
            </div>
            <div className="field">
              <label htmlFor="sv-s-mo">Mobile</label>
              <input id="sv-s-mo" value={form.mobile} onChange={set('mobile')} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="sv-s-em">Email</label>
            <input id="sv-s-em" value={form.email} onChange={set('email')} />
          </div>
          <div className="sv-grid-3">
            <div className="field">
              <label htmlFor="sv-s-st">State</label>
              <input id="sv-s-st" value={form.state} onChange={set('state')} />
            </div>
            <div className="field">
              <label htmlFor="sv-s-ci">City</label>
              <input id="sv-s-ci" value={form.city} onChange={set('city')} />
            </div>
            <div className="field">
              <label htmlFor="sv-s-pin">PIN</label>
              <input id="sv-s-pin" className="sv-mono" value={form.pin} onChange={set('pin')} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="sv-s-gst">GSTIN (optional)</label>
            <input id="sv-s-gst" className="sv-mono" value={form.gstin} onChange={set('gstin')} placeholder="09AAACS1234F1Z5" />
          </div>

          <div className="sv-note-box">
            <Icon name="shield" size={18} />
            <div>We create the Principal&apos;s login and send it by email and SMS. You never see the password.</div>
          </div>

          <div className="sv-aside-actions">
            <button type="button" className="btn btn-outline" data-a11="1" onClick={() => setForm(EMPTY_FORM)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary" data-a11="1" onClick={createSchool}>
              <Icon name="plus" size={16} />
              Create school
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
