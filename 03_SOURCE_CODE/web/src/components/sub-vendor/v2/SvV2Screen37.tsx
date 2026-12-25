'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { schoolApi, svFinanceApi, type SvTicket } from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — Screen 37 Complaints (live number via sv2Num;
 * route id `complaints`, sv2Routes.ts:78, Support group).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   doc key `"Vendor-Complaints"` (SV_PROTO_ROUTE :2538 → route `complaints`;
 *   body = the embedded SV_PROTO["Vendor-Complaints"] document). Block for block:
 *   header  `Complaints` 30px/800 · sub-line "Every complaint has an owner and
 *           a deadline. Overdue ones escalate on their own." · right: KPI chips
 *           `1 overdue` (g-bad) · `2 due today` (g-warn) ·
 *           `Avg resolution 1.6 days` (g-mute)
 *   chips   Open / Waiting for school / Resolved — counts computed from the
 *           real rows, never sample values
 *   table   `.tk` rows (tbody tr{cursor:pointer} → window.SV_openDrill
 *           drawer): SLA circle · ticket id (mono) + severity chip · title ·
 *           school line · status chip
 *   detail  aside (prototype): ticket + severity · title · "Raised by … ·
 *           order …" · 3 evidence slots · timeline `.tl` events · buttons
 *           `Ask school for info` / `Free reprint + resolve`
 *   The drawer here is the shell's SV_openDrill panel
 *   (SvV2Shell.tsx:263-266 opens it, :1209-1310 render it), filled from the
 *   list row only.
 *
 * API — real routes grepped from api.ts, never the prototype's mock api.js.
 *   GETs only — no write route exists for this screen:
 *   GET  /school/complaints   schoolApi.complaints (api.ts:1176) —
 *           SLA-aware complaint register (C37), the caller's own school scope
 *           {data: Record<string, unknown>[], meta?: {reason}}
 *   GET  /vendor/tickets      svFinanceApi.tickets (api.ts:2196) —
 *           complaints assigned to this vendor (C37/C53)
 *           {data: SvTicket[] | null, meta?: {reason}}
 *   GET  /school/complaints/:id — NO client method exists in api.ts
 *           (api.ts:1182 is updateComplaint, PATCH). This screen therefore
 *           does not wire it: the drawer renders the list row only and names
 *           the gap. Adding a method is out of scope for this task.
 *
 * HONEST GAPS (`—` + the reason in `title`, never a sample value):
 *   · Severity/SLA read whichever field the endpoint actually sends; anything
 *     missing renders — with the field named in title.
 *   · GET /vendor/tickets sends no SLA column → SLA renders — there.
 *   · Escalate / Resolve have no POST/PATCH route → honest disabled; click
 *     states the gap instead of sending anything.
 *   · Event history needs GET /school/complaints/:id — no client method, so
 *     it renders — and is never invented.
 */

type TabId = 'register' | 'vendor';

const TABS: { id: TabId; label: string; title: string }[] = [
  {
    id: 'register',
    label: 'School register',
    title: 'GET /school/complaints — SLA-aware complaint register (C37), the caller’s own school scope',
  },
  {
    id: 'vendor',
    label: 'Assigned to this vendor',
    title: 'GET /vendor/tickets — complaints assigned to this vendor (C37/C53)',
  },
];

type Complaint = {
  ticket: string;
  subject: string | null;
  school: string | null;
  severity: string | null;
  status: string | null;
  sla: string | null;
  raised_by: string | null;
  linked: string | null;
  category: string | null;
  priority: string | null;
  due: string | null;
  updated: string | null;
};

/** First present field among the aliases — the register’s column names are
 *  not fixed, so we read several aliases and never guess a value. */
function pick(r: Record<string, unknown>, ...names: string[]): string | null {
  for (const n of names) {
    const v = r[n];
    if (v !== null && v !== undefined && v !== '') return String(v);
  }
  return null;
}

function norm(r: Record<string, unknown>, src: TabId): Complaint {
  return {
    ticket:
      src === 'vendor'
        ? pick(r, 'id', 'ticket_id', 'ticket_no') ?? '—'
        : pick(r, 'ticket_id', 'ticket_no', 'id', 'complaint_id') ?? '—',
    subject: pick(r, 'subject', 'title', 'complaint'),
    school: src === 'vendor' ? pick(r, 'client_name', 'school') : pick(r, 'school', 'client_name', 'school_name'),
    severity: pick(r, 'severity', 'priority'),
    status: pick(r, 'status') ?? null,
    sla: src === 'vendor' ? null : pick(r, 'sla', 'sla_state', 'sla_hours', 'deadline', 'due_at'),
    raised_by: pick(r, 'raised_by', 'raisedBy', 'requester', 'created_by'),
    linked: pick(r, 'linked', 'linked_record', 'order', 'order_no', 'po'),
    category: pick(r, 'category', 'cat'),
    priority: pick(r, 'priority'),
    due: pick(r, 'due', 'due_date', 'deadline'),
    updated: pick(r, 'updated_at', 'updated', 'responded_at', 'resolved_at'),
  };
}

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

function sevChip(sev: string | null): { cls: string; label: string } {
  const s = (sev || '').toLowerCase();
  if (s === 'critical') return { cls: 'chip danger', label: 'Critical' };
  if (s === 'high') return { cls: 'chip warn', label: 'High' };
  if (s === 'medium') return { cls: 'chip info', label: 'Medium' };
  if (s === 'low') return { cls: 'chip', label: 'Low' };
  return { cls: 'chip', label: dash(sev) };
}

function stChip(status: string | null): { cls: string; label: string } {
  const s = (status || '').toLowerCase();
  if (s === 'resolved' || s === 'closed') return { cls: 'chip success', label: dash(status) };
  if (s === 'escalated') return { cls: 'chip danger', label: dash(status) };
  if (s === 'in progress' || s === 'assigned') return { cls: 'chip info', label: dash(status) };
  if (s === 'waiting for school' || s === 'pending') return { cls: 'chip warn', label: dash(status) };
  if (s === 'under review') return { cls: 'chip', label: dash(status) };
  return { cls: 'chip', label: dash(status) };
}

function slaChip(sla: string | null): { cls: string; label: string } {
  if (!sla) return { cls: 'chip', label: '—' };
  const s = sla.toLowerCase();
  if (s.includes('overdue')) return { cls: 'chip danger', label: sla };
  if (s.includes('today') || s.includes('due')) return { cls: 'chip warn', label: sla };
  if (s.includes('paused')) return { cls: 'chip', label: sla };
  return { cls: 'chip info', label: sla };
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

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-573) — that lock means a PERMISSION/ROUTE block, not a
 *  data state, so a no-route button stays enabled with an honest guard here. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/* ---------------------------------------------------------------- CSS */
/* Values are the prototype document's own `.x-*`/`.tk`/`.sla`/`.chip` block,
 * prefixed Q37_ so this screen's rules never collide with another screen. */
const Q37_CSS = `
.q37-h { font-family: 'Plus Jakarta Sans', Inter, sans-serif; letter-spacing: -.02em; }
.q37-mono { font-family: var(--mono, 'JetBrains Mono', 'Consolas', ui-monospace, monospace); white-space: nowrap; }
.q37-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--outline-variant, #E5E7EF); overflow-x: auto; }
.q37-tab { appearance: none; background: none; border: 0; border-bottom: 2px solid transparent; margin-bottom: -1px; padding: 10px 14px; font: 600 14px Inter, system-ui, sans-serif; color: var(--on-surface-variant, #646D82); cursor: pointer; white-space: nowrap; }
.q37-tab:hover { color: var(--on-surface, #0E1422); }
.q37-tab.on { color: var(--primary, #3A44E0); border-bottom-color: var(--primary, #4F5BFF); }
.q37-card { background: var(--surface-container-lowest, #fff); border: 1px solid var(--outline-variant, #E5E7EF); border-radius: 18px; box-shadow: 0 1px 2px rgba(14, 20, 34, .04), 0 12px 32px -22px rgba(14, 20, 34, .16); }
.q37-tbl { width: 100%; border-collapse: collapse; font-size: 14px; }
.q37-tbl th { text-align: left; font-size: 11px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--on-surface-variant, #646D82); padding: 10px 14px; background: var(--surface-container-low, #FAFBFD); border-bottom: 1px solid var(--outline-variant, #EEF0F5); white-space: nowrap; }
.q37-tbl td { padding: 12px 14px; border-bottom: 1px solid var(--outline-variant, #EEF0F5); vertical-align: middle; }
.q37-tbl tr:last-child td { border-bottom: 0; }
.q37-tbl tbody tr { cursor: pointer; }
.q37-tbl tbody tr:hover { background: var(--surface-container-low, #F5F6FF); }
.q37-note { display: block; padding: 12px 14px; border-radius: 14px; background: var(--surface-container, #F5F6FA); color: var(--on-surface-variant, #4A5368); font-size: 13px; line-height: 1.5; }
.q37-note.info { background: var(--primary-container, #EEF0FF); color: var(--on-primary-container, #2B33B8); }
.q37-in { animation: q37up .6s cubic-bezier(.2, .7, .2, 1) both; }
@keyframes q37up { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: none; } }
`;

export default function SvV2Screen37({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  /* ------------------------------------------------------------- list state */
  const [tab, setTab] = useState<TabId>('register');
  const [regRows, setRegRows] = useState<Complaint[]>([]);
  const [venRows, setVenRows] = useState<Complaint[]>([]);
  const [regNote, setRegNote] = useState<string | null>(null);
  const [venNote, setVenNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* ---------------------------------------------------------------- load */
  const loadRegister = useCallback(async (token: string) => {
    try {
      const res = (await schoolApi.complaints(token)) as unknown as {
        data?: unknown[];
        meta?: { reason?: string };
      };
      const data = Array.isArray(res.data) ? (res.data as Record<string, unknown>[]) : [];
      setRegRows(data.map((r) => norm(r, 'register')));
      setRegNote(
        !Array.isArray(res.data) && res.meta?.reason
          ? `GET /school/complaints answered 200 with meta.reason “${dash(res.meta.reason)}” — this school has no complaint register yet.`
          : null,
      );
    } catch (e) {
      setRegRows([]);
      setRegNote(errText(e, 'GET /school/complaints failed'));
    }
  }, []);

  const loadVendor = useCallback(async (token: string) => {
    try {
      const res = await svFinanceApi.tickets(token);
      const data = Array.isArray(res.data) ? (res.data as SvTicket[]) : [];
      setVenRows(data.map((r) => norm(r as unknown as Record<string, unknown>, 'vendor')));
      setVenNote(
        res.data === null
          ? `GET /vendor/tickets answered 200 with no tickets assigned to this vendor (meta.reason: ${dash(res.meta?.reason)}).`
          : null,
      );
    } catch (e) {
      setVenRows([]);
      setVenNote(errText(e, 'GET /vendor/tickets failed'));
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load complaints.');
      setLoading(false);
      return;
    }
    void (async () => {
      await loadRegister(token);
      await loadVendor(token);
      setLoading(false);
    })();
  }, [loadRegister, loadVendor]);

  /* ---------------------------------------------------------------- derived */
  const shown = useMemo(() => (tab === 'register' ? regRows : venRows), [tab, regRows, venRows]);
  const tabNote = useMemo(() => (tab === 'register' ? regNote : venNote), [tab, regNote, venNote]);
  const tabCount = useMemo(() => (tab === 'register' ? regRows.length : venRows.length), [tab, regRows, venRows]);

  const counts = useMemo(() => {
    const out = { open: 0, waiting: 0, resolved: 0 };
    shown.forEach((r) => {
      const s = (r.status || '').toLowerCase();
      if (s === 'open' || s === 'new' || s === '') out.open += 1;
      else if (s === 'waiting for school' || s === 'pending') out.waiting += 1;
      else if (s === 'resolved' || s === 'closed') out.resolved += 1;
    });
    return out;
  }, [shown]);

  const drillOf = useCallback((r: Complaint) => ({
    sev: sevChip(r.severity),
    st: stChip(r.status),
    sla: slaChip(r.sla),
  }), []);

  /* ---------------------------------------------------------------- actions */
  const say = (what: string, why: string) => {
    setError(null);
    setGap(`${what} — ${why}`);
  };

  /** Row click = the prototype's `.tk` click → the shell's detail drawer
   *  (window.SV_openDrill, SvV2Shell.tsx:263-266). Every cell below is a real
   *  field of the row; missing ones render — with the field named in title. */
  const openDrill = (r: Complaint) => {
    const { sev, st, sla } = drillOf(r);
    setError(null);
    setGap(null);
    (window as unknown as DrillHook).SV_openDrill?.({
      route: 'complaints',
      entity: 'Complaint',
      id: r.ticket,
      title: `Complaint ${dash(r.ticket)}`,
      heads: [
        'Ticket',
        'Subject',
        'School',
        'Severity',
        'Status',
        'SLA',
        'Raised by',
        'Linked record',
        'Category',
        'Priority',
        'Due',
        'Updated',
        'Event history',
      ],
      cells: [
        dash(r.ticket),
        dash(r.subject),
        dash(r.school),
        sev.label,
        st.label,
        sla.label,
        dash(r.raised_by),
        dash(r.linked),
        dash(r.category),
        dash(r.priority),
        dash(r.due),
        dash(r.updated),
        '— GET /school/complaints/:id has no client method yet, so the event history is not shown — nothing was requested from the server.',
      ],
      chips: [sev.label, st.label, sla.label === '—' ? '' : sla.label].filter(Boolean),
    });
  };

  /* ---------------------------------------------------------------- render */
  const card = { padding: 0, overflow: 'hidden' } as const;

  return (
    <div>
      <style>{Q37_CSS}</style>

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
            <h1 style={{ margin: 0 }}>Complaints</h1>
            <p style={{ margin: 0 }}>
              Every complaint has an owner and a deadline. Overdue ones escalate on their own.
            </p>
          </div>
        </div>

        <div className="head-actions" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span className="chip danger" title="Complaints that need attention in this view">
            {counts.open > 0 || counts.waiting > 0 ? 'Needs attention' : '—'}
          </span>
          {counts.open > 0 && (
            <span className="chip warn" title="Complaints with an open status">
              Open {counts.open}
            </span>
          )}
          {counts.waiting > 0 && (
            <span className="chip" title="Waiting on the school">
              Waiting for school {counts.waiting}
            </span>
          )}
          {counts.resolved > 0 && (
            <span className="chip success" title="Resolved / closed complaints">
              Resolved {counts.resolved}
            </span>
          )}
          <span className="chip info" title="Total complaints in this view">{tabCount}</span>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}
      {!error && tabNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="info" size={18} />
          <div className="grow">{tabNote}</div>
        </div>
      )}
      {gap && !error && !tabNote && (
        <div className="banner info" style={{ marginTop: 12 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{gap}</div>
        </div>
      )}

      {/* tabs — switch views without a new request; counts come from the real rows */}
      <nav className="q37-tabs" style={{ margin: '18px 0 14px' }} aria-label="Complaint view">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`q37-tab${tab === t.id ? ' on' : ''}`}
            data-a11="1"
            aria-pressed={tab === t.id}
            title={t.title}
            onClick={() => {
              setGap(null);
              setError(null);
              setTab(t.id);
            }}
          >
            {t.label} {loading ? '—' : tabCount}
          </button>
        ))}
      </nav>

      {/* complaints table */}
      <section className={`q37-card q37-in`} style={card} aria-label="Complaints list">
        <div style={{ overflowX: 'auto' }}>
          <table className="q37-tbl">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Subject</th>
                <th>School</th>
                <th>Severity</th>
                <th>Status</th>
                <th>SLA</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={6} style={{ color: 'var(--on-surface-variant)' }}>
                    Loading complaints — GET /school/complaints…
                  </td>
                </tr>
              )}
              {!loading &&
                shown.map((r, i) => {
                  const { sev, st, sla } = drillOf(r);
                  return (
                    <tr key={r.ticket + '|' + i} onClick={() => openDrill(r)}>
                      <td>
                        <span className="q37-mono">{dash(r.ticket)}</span>
                        {r.subject && (
                          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                            {dash(r.subject)}
                          </div>
                        )}
                      </td>
                      <td>{dash(r.school)}</td>
                      <td><span className={sev.cls}>{sev.label}</span></td>
                      <td><span className={st.cls}>{st.label}</span></td>
                      <td><span className={sla.cls}>{sla.label}</span></td>
                    </tr>
                  );
                })}
              {!loading && shown.length === 0 && (
                <tr style={{ cursor: 'default' }}>
                  <td colSpan={6} style={{ color: 'var(--on-surface-variant)' }}>
                    {tab === 'register'
                      ? 'GET /school/complaints returned no complaint for this school — a real empty register, not a sample.'
                      : 'GET /vendor/tickets returned no ticket assigned to this vendor — a real empty list, not a sample.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* actions — honest disabled, no write route exists for this screen */}
      <section
        className="q37-card q37-in"
        style={{ padding: 20, marginTop: 18, animationDelay: '.08s' }}
        aria-label="Actions"
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
          <h2 className="q37-h" style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            Actions
          </h2>
          <span className="chip info" title="This screen performs GETs only">GETs only</span>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="No POST/PATCH route exists for this screen — GETs only. Nothing is sent to the server."
            onClick={() =>
              say(
                'Escalate',
                'there is no write route for complaints on this screen, so nothing was sent. Escalation needs a backend route first.',
              )
            }
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon name="shield" size={16} />
              Escalate
            </span>
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            data-a11="1"
            aria-disabled="true"
            style={OFF}
            title="No POST/PATCH route exists for this screen — GETs only. Nothing is sent to the server."
            onClick={() =>
              say(
                'Resolve',
                'there is no write route for complaints on this screen, so nothing was sent. Resolution needs a backend route first.',
              )
            }
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Icon name="shieldCheck" size={16} />
              Resolve
            </span>
          </button>
        </div>
        <p style={{ fontSize: 13, color: 'var(--on-surface-variant)', marginTop: 10, lineHeight: 1.5 }}>
          Escalate and Resolve are writes this screen has no route for. They stay honest-disabled — clicking states the gap, nothing is sent to the server.
        </p>
      </section>

      {/* honest notes under the table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 14 }}>
        <div className="q37-note info">
          <b>No write route on this screen.</b> Escalate / Resolve stay honest-disabled above — no POST or PATCH is fired from here, ever.
        </div>
        <div className="q37-note info">
          <b>Detail read not wired.</b> GET /school/complaints/:id has no client method in api.ts (line 1182 is updateComplaint, PATCH), so the row-click drawer shows the list row only — event history renders — and is never invented.
        </div>
      </div>

      <div className="hint" style={{ marginTop: 12 }}>
        Real reads: GET /school/complaints (schoolApi.complaints, api.ts:1176) · GET /vendor/tickets (svFinanceApi.tickets, api.ts:2196). GETs only — no write route exists for this screen. Row click opens the shell drawer from the list row (window.SV_openDrill). GET /school/complaints/:id has no client method, so the drawer renders the row only and names the gap. Empty lists are real server answers (meta.reason), never sample data.
      </div>
    </div>
  );
}
