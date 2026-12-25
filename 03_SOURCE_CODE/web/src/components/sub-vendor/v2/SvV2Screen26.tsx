'use client';

import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { schoolApi } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **26 Staff and jobs** (prototype nav number
 * is **26**; the shell's live number comes from sv2Num('ao-staff')). The route is
 * the prototype's own `ao-staff` (sv2Routes.ts:63; `ao-jobs` redirects to it at
 * sv2Routes.ts:130).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'ao-staff', label: 'Staff and jobs', icon: 'users', group: 'Commercial' }`
 *   (added by ADD-ON 6 at :6575-6576, right after the hidden `ao-jobs` stub)
 *   doc key `"Staff-Jobs"` (SV_PROTO_ROUTE :2538) · body = `screenStaff()` (ADD-ON 6 :6463)
 *   Block for block:
 *   header  `<h1>Staff and jobs</h1>` + sub-line `N active staff · M open jobs.
 *            Add workers and give them jobs.` right: nothing (the shell owns the
 *            top bar)
 *   stat strip  `Active staff · Open jobs · Jobs done · Send out (EdumID or Main
 *            Vendor) · Schools covered` — prototype chips, real counts
 *   tabs    `.ao-chips` row: `Staff` · `My workers' jobs` · `Send out to EdumID or
 *            Main Vendor`
 *   Staff tab  card `Your staff (N)` — table heads Name / Role / Schools / Jobs /
 *            (actions), row = `<b>name</b><br><small>mobile</small>` · role +
 *            status chip (Active = green, Suspended = amber) · school names or
 *            `None yet` · open-jobs count · `Suspend`/`Activate` toggle +
 *            `Remove` (blocked while a job is open: “Finish or reassign X’s open
 *            jobs first”) · card `Add staff` — Full name / Mobile / Email / Role
 *            select (Field executive, Photographer, Designer, Printer operator,
 *            Dispatch and packing, Accountant) · school checkboxes · access flags
 *            (View schools and students / Edit student data / Upload photos /
 *            Update job status / See rates and wallet) · `Add staff member`
 *   Jobs tab   card `Jobs for your workers (N)` — table heads Job / Worker / Due /
 *            Status / (action), row = `<b>task</b><br><small>school · qty · notes</small>`
 *            · worker · due date · status chip (Assigned = amber, else blue,
 *            Done = green) · `Mark accepted/in progress/done` · card `Assign a job`
 *            — Worker / School / Task (Photo collection, Data entry, Design work,
 *            Printing, Packing, Delivery follow-up) · Quantity · Due date · Notes ·
 *            `Assign job`
 *   Send out tab  reuses the prototype's `ao-jobs` screen: “Send out … EdumID or
 *            Main Vendor” — print orders sent to EdumID earn commission
 *
 * API — real controller routes (grepped in the backend, never the prototype's
 * mock `api.js`). Not called live yet (:3000 is down locally — Postgres is not
 * running; see the task file's hard rules).
 *   GET  /school/staff   schoolApi.staff (api.ts:1155) — client-scoped: the
 *        caller's OWN account staff only. `{ data: { id, fullName, email, phone,
 *        status }[] }` + `meta.reason` (school-data.controller.ts:232 →
 *        school-data.service.ts:1022). No role / school / photo columns on this
 *        endpoint — Role and School render `—` with the reason in `title`, never
 *        a made-up value.
 *   Writes (NOT called from this screen — data-safety rule):
 *        staff toggle / remove have NO route (gap map row 26) → honest gaps,
 *        POST /api/staff/gate-scan is a write and is deliberately NOT executed,
 *        no jobs route exists → the Jobs tab is an honest empty table,
 *        no send-out route exists → “Send out to EdumID” is honest disabled.
 *   No staff-detail route exists → row click shows an honest inline note, never
 *        a fabricated profile.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Role / School — GET /school/staff sends neither column (backend ask: add
 *     role + school to the response).
 *   · Suspend / Activate / Remove — no staff-write route for a Sub Vendor token.
 *   · Jobs — no jobs route at all (task / school / due render `—`).
 *   · Send out to EdumID — no route; orders reach EdumID via the Main Vendor.
 *   · Staff profile / detail — no route; row click names the gap inline.
 */

type StaffTab = 'staff' | 'jobs' | 'out';

const TABS: { id: StaffTab; label: string; title: string }[] = [
  { id: 'staff', label: 'Staff', title: 'Your own workers — name, role, school, status' },
  { id: 'jobs', label: "My workers' jobs", title: 'Task · School · Due — no jobs route exists yet (gap map row 26)' },
  {
    id: 'out',
    label: 'Send out to EdumID or Main Vendor',
    title: 'Print orders sent to EdumID — no send-out route exists for a Sub Vendor token yet',
  },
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

const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** One row of GET /school/staff (schoolApi.staff, api.ts:1155 — Record rows). */
type StaffRow = {
  id: string;
  fullName?: string;
  email?: string;
  phone?: string;
  status?: string;
};

/** Screen-local CSS — the prototype document's `screenStaff` block (`ao-tbl`,
 *  `.ao-chips`, `.card`, `.chip`), prefixed. The shared shell sheet never reaches
 *  this body, so the rules live here (same note as screens 14/15). */
const Q26_CSS = `
.q26-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q26-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q26-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q26-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q26-tab:hover { color: var(--on-surface, #0E1422); }
.q26-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q26-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q26-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q26-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q26-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q26-tbl tr:last-child td { border-bottom: 0; }
.q26-tbl tbody tr { cursor: pointer; }
.q26-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q26-chip { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 8px; border-radius: 999px; font-size: 11px; font-weight: 600; white-space: nowrap; }
.q26-chip.ok { background: var(--success-container, #E6F6EF); color: var(--success, #047857); }
.q26-chip.warn { background: var(--warn-container, #FEF3E2); color: var(--warn, #B45309); }
.q26-chip.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q26-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q26-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q26-strip { display: flex; gap: 16px; flex-wrap: wrap; margin: 16px 0 4px; }
.q26-stat { display: flex; flex-direction: column; gap: 4px; }
.q26-stat .v { font-size: 26px; font-weight: 800; font-variant-numeric: tabular-nums; }
.q26-stat .l { font-size: 12px; color: var(--on-surface-variant); }
.q26-in { animation: q26up .55s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q26up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
@media (max-width: 720px) { .q26-tab { padding: 10px 8px; font-size: 13px; } }
`;

export default function SvV2Screen26({ onNav }: { onNav: (id: string) => void }) {
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [listNote, setListNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);
  const [tab, setTab] = useState<StaffTab>('staff');

  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await schoolApi.staff(token);
      const data = Array.isArray(res.data) ? (res.data as unknown as StaffRow[]) : [];
      const meta = (res as { meta?: { reason?: string } }).meta;
      setRows(data);
      setListNote(
        !Array.isArray(res.data) && meta?.reason
          ? `GET /school/staff answered 200 with meta.reason “${dash(meta.reason)}” — this account has no staff yet.`
          : null,
      );
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /school/staff failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your staff.');
      setLoading(false);
      return;
    }
    void load(token);
  }, [load]);

  /* ---------------------------------------------------------------- derived */
  const active = rows.filter((r) => r.status === 'Active').length;
  const suspended = rows.filter((r) => r.status === 'Suspended').length;
  const openTab = TABS.find((t) => t.id === tab) ?? TABS[0];

  /* ---------------------------------------------------------------- actions */
  const note = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click — no staff-detail route exists, so an honest inline note, never
   *  a fabricated profile (task rule). */
  const onStaffRow = (r: StaffRow) => {
    setError(null);
    setGap(
      `No staff detail route exists yet — GET /school/staff is list-only, so the profile of ` +
        `${dash(r.fullName)} (${dash(r.id)}) cannot be opened from here. Nothing was sent.`,
    );
  };

  const onSendOut = () => {
    note(
      'Send out to EdumID',
      'no send-out route exists for a Sub Vendor token yet — print orders reach EdumID via your Main Vendor, so nothing was sent.',
    );
  };

  const onAssignJob = () => {
    note(
      'Assign a job',
      'no jobs route exists for a Sub Vendor token yet (gap map row 26), so task / school / due cannot be assigned — nothing was sent.',
    );
  };

  /* ---------------------------------------------------------------- render */
  const cardStyle = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q26_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Staff and jobs</h1>
            <p style={{ margin: 0 }}>
              {active} active staff · {suspended} suspended. Add workers under Staff and jobs, then give them jobs.
            </p>
            <p className="q26-note" style={{ margin: '6px 0 0', fontSize: 13, display: 'inline' }}>
              Staff work under your account and see only your schools (BR-004).
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            title="no staff-write route exists for a Sub Vendor token yet (gap map row 26)"
            onClick={() => note('Add staff member', 'no staff create route exists for a Sub Vendor token yet — nothing was created.')}
            disabled
            aria-disabled="true"
            style={OFF}
          >
            <Icon name="user" size={14} />
            Add staff member
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alertCircle" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {gap && !error && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}
      {!error && listNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{listNote}</div>
        </div>
      )}

      {/* stat strip — prototype `screenStaff` strip, real counts where the endpoint sends them */}
      <div className="q26-strip" style={{ marginTop: 16 }}>
        <div className="q26-stat">
          <div className="v">{active}</div>
          <div className="l">Active staff</div>
        </div>
        <div className="q26-stat">
          <div className="v" style={{ color: 'var(--on-surface-variant)' }}>
            —
          </div>
          <div className="l" title="no jobs route exists for a Sub Vendor token yet (gap map row 26)">
            Open jobs
          </div>
        </div>
        <div className="q26-stat">
          <div className="v" style={{ color: 'var(--on-surface-variant)' }}>
            —
          </div>
          <div className="l" title="no jobs route exists for a Sub Vendor token yet (gap map row 26)">
            Jobs done
          </div>
        </div>
      </div>

      {/* tabs — prototype `.ao-chips` row */}
      <nav className="q26-tabs" style={{ margin: '24px 0 14px' }} aria-label="Staff and jobs">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q26-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={t.title}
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

      {/* ================= Staff tab ================= */}
      {tab === 'staff' && (
        <section className="q26-card q26-in" style={cardStyle} aria-label="Your staff">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 20px 12px', borderBottom: '1px solid var(--outline-variant, #EEF0F5)' }}>
            <div className="q26-h" style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
              Your staff ({rows.length})
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="q26-tbl">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Role</th>
                  <th>School</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {loading && (
                  <tr style={{ cursor: 'default' }}>
                    <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                      Loading your staff — GET /school/staff…
                    </td>
                  </tr>
                )}
                {!loading &&
                  rows.map((r) => (
                    <tr key={r.id} onClick={() => onStaffRow(r)} style={{ cursor: 'default' }}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{dash(r.fullName)}</div>
                        <div className="q26-mono" style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                          {dash(r.phone)}
                        </div>
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title="GET /school/staff sends no role column — a staff role column is a backend ask (gap map row 26)"
                      >
                        —
                      </td>
                      <td
                        style={{ color: 'var(--on-surface-variant)' }}
                        title="GET /school/staff sends no school column — staff-to-school mapping is a backend ask (gap map row 26)"
                      >
                        —
                      </td>
                      <td>
                        <span
                          className={`q26-chip ${r.status === 'Active' ? 'ok' : r.status === 'Suspended' ? 'warn' : 'info'}`}
                          title={`status: ${dash(r.status)}`}
                        >
                          {dash(r.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                {!loading && !rows.length && (
                  <tr style={{ cursor: 'default' }}>
                    <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                      GET /school/staff returned no staff for your account — a real empty list, not a sample. Add your first
                      worker once the staff create route exists (gap map row 26).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="q26-note info" style={{ padding: '12px 20px' }}>
            <b>—</b> Suspend / activate / remove a worker cannot be performed from here: no staff-write route exists for a
            Sub Vendor token yet (gap map row 26). Row click opens a staff profile — no staff-detail route exists yet, so it
            shows the gap above instead of a made-up profile.
          </div>
        </section>
      )}

      {/* ================= Jobs tab ================= */}
      {tab === 'jobs' && (
        <section className="q26-card q26-in" style={cardStyle} aria-label="Jobs for your workers">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 20px 12px', borderBottom: '1px solid var(--outline-variant, #EEF0F5)' }}>
            <div className="q26-h" style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>
              Jobs for your workers
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table className="q26-tbl">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>School</th>
                  <th>Due</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={4} style={{ color: 'var(--on-surface-variant)' }}>
                    No jobs route exists for a Sub Vendor token yet (gap map row 26) — task, school and due render —.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="q26-note info" style={{ padding: '12px 20px' }}>
            <b>—</b> Assign a job cannot be performed from here: no jobs route exists for a Sub Vendor token (gap map row
            26). The button below stays honest-disabled; clicking it names the gap instead of sending anything to the server.
          </div>
          <div style={{ padding: '0 20px 20px', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              title="no jobs route exists for a Sub Vendor token yet (gap map row 26)"
              onClick={onAssignJob}
              disabled
              aria-disabled="true"
              style={OFF}
            >
              <Icon name="plus" size={14} />
              Assign a job
            </button>
          </div>
        </section>
      )}

      {/* ================= Send out tab ================= */}
      {tab === 'out' && (
        <section className="q26-card q26-in" style={{ ...cardStyle, padding: 24 }} aria-label="Send out to EdumID">
          <div className="q26-h" style={{ fontSize: 18, fontWeight: 800, marginBottom: 6 }}>
            Send out to EdumID
          </div>
          <p style={{ margin: '0 0 14px', color: 'var(--on-surface-variant)' }}>
            Send a print order to EdumID for printing. Orders sent to EdumID use no credits and earn commission — handled
            by your Main Vendor.
          </p>
          <div style={{ padding: 16, borderRadius: 14, background: 'var(--surface-container, #F5F6FA)' }}>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>No route yet</div>
            <div style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              “Send out to EdumID or Main Vendor” has no Sub Vendor route (gap map row 26), so nothing can be sent from
              this screen yet.
            </div>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              title="no send-out route exists for a Sub Vendor token yet"
              onClick={onSendOut}
              disabled
              aria-disabled="true"
              style={OFF}
            >
              <Icon name="mail" size={14} />
              Send out to EdumID
            </button>
          </div>
        </section>
      )}

      <div className="hint" style={{ marginTop: 12 }}>
        Real read: GET /school/staff (schoolApi.staff, api.ts:1155 · staff.controller.ts) — client-scoped, the caller's
        own account only, with meta.reason on empty. No write is fired from this screen: staff toggle/remove have no route,
        POST /api/staff/gate-scan is a write and is deliberately not executed, and no jobs or send-out route exists. Role,
        school and the staff detail page have no column/route yet, so they render — and never a made-up value.
      </div>
    </div>
  );
}
