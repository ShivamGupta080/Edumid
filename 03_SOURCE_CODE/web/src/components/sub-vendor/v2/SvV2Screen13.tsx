'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import {
  subVendorApi,
  type CreateTaskBody,
  type Task,
  type UpdateTaskBody,
} from '@/lib/api';
import { getToken } from '@/lib/session';

/**
 * Sub Vendor Console v2 — gap-map row **13 Tasks** (prototype nav 14).
 *
 * Prototype (UI truth): `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   route `{ id: 'tasks', label: 'Tasks', icon: 'checkCircle' }` (:2513) ·
 *   `SV_PROTO_ROUTE` maps the doc key `"Vendor-Tasks"` → `tasks` (:2538) ·
 *   body = the embedded `SV_PROTO["Vendor-Tasks"]` document (mounted by
 *   `SV_screens.tasks`). Block for block (the dumped doc):
 *   head   h1 "Tasks" (:30px/800) + "Reminders go out when a task is assigned,
 *          72 hours before it's due, and when it's late" (:34)
 *          · actions right: "All projects" (b2 + chevron) · "New task" (b1, +)
 *   board  3 columns — **To do / In progress / Done** — each `.col` (bg #EDEFF5,
 *          radius 18) with a count chip in the header (:39-83)
 *          · card `.tk` = chips row (priority chip g-bad/g-warn + school chip
 *            g-mute) · title · footer (avatar + person · role | deadline, red
 *            when late) · an overdue card takes the `#F6C9C4` border
 *          · Done cards: line-through title, opacity .85, "✓ 20 Nov" in green
 *   aside  card "What Greenfield sees" (:85-94) — the client-visible
 *          milestones with count avatars + the footnote "Schools see
 *          milestones and actions waiting for them. Your tasks, notes and
 *          staff stay private."
 *   Row clicks are not in the markup: the embedded doc posts `{svDrill:{…}}`
 *   on any `.tk` click; here the card selects the task and opens the real
 *   detail card (status writes need a live control, not a read-only drawer).
 *
 * API — real controller routes, grepped in the backend (never the prototype's
 * mock `api.js`):
 *   GET   /tasks              subVendorApi.tasks        (api.ts) — tasks.controller.ts:42,
 *         tasks.service.ts:199 list; vendor scope = `assigned_to_vendor_id =
 *         user.vendor` (C51), 200 `{ data: [] }` when empty
 *   GET   /tasks/overdue      subVendorApi.tasksOverdue (api.ts) — controller:48,
 *         service:217 (`deadline < now() AND status <> 'done'`)
 *   POST  /tasks              subVendorApi.createTask   (api.ts) — controller:35,
 *         201; a vendor token has no `client` claim so `client_id` is required
 *         and must be owner/servicing of the caller's vendor (service:152 →
 *         404 CLIENT_NOT_FOUND); 400 VALIDATION on a bad status/priority
 *   PATCH /tasks/:id          subVendorApi.updateTask   (api.ts) — controller:60,
 *         service:256; 403 TASK_UPDATE_NOT_PERMITTED unless the caller is the
 *         assigned vendor / creator / Super Admin, 404 TASK_NOT_FOUND
 *   GET   /clients            subVendorApi.listClients  — the school name behind
 *         each `client_id` (the task response carries ids only)
 *   GET   /vendor/projects    subVendorApi.projects     — the "All projects" filter
 *         + the optional project on create
 *
 * HONEST GAPS (named on screen, never faked):
 *   · `GET /tasks` returns NO assignee name (only `assigned_to_user_id`), so the
 *     prototype's "Amit · field" avatar line renders the task's real
 *     visibility/blocker state instead of an invented person.
 *   · No `progress` column exists, so the prototype's 60% bar on an in-progress
 *     card is NOT drawn — a made-up percentage is exactly what this console
 *     must not show.
 *   · `status = 'blocked'` is a real DTO status (tasks.dto.ts:17) that the
 *     prototype's 3 columns would hide; the Blocked column renders only while
 *     at least one blocked task exists — the one deliberate addition, so no
 *     real row is invisible.
 *   · The prototype's "All projects" is a static span; here it is a real
 *     `project_id` filter over the same task list.
 */

/** Honest `—` for anything the endpoint did not send. */
function dash(v: string | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : v;
}

/** The shell turns any `disabled` button into a "Request to Main Vendor" sheet
 *  (SvV2Shell.tsx:559-569) — that lock means a PERMISSION block, not a data
 *  state, so a busy / not-yet-possible button stays enabled with a guard. */
const OFF = { opacity: 0.55, cursor: 'not-allowed' } as const;

/** The server's own error, verbatim: `HTTP 404 · TASK_NOT_FOUND: …`. */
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

const COLUMNS: { status: Task['status']; label: string }[] = [
  { status: 'todo', label: 'To do' },
  { status: 'in_progress', label: 'In progress' },
  { status: 'done', label: 'Done' },
];

const STATUS_LABEL: Record<Task['status'], string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
  blocked: 'Blocked',
};

const PRIORITIES: Task['priority'][] = ['Critical', 'High', 'Medium', 'Low'];

/** Priority chip — the prototype's own colours (:42 High = g-bad, :47 Medium = g-warn). */
function priorityChip(p: Task['priority'] | undefined) {
  if (p === 'Critical' || p === 'High') return <span className="chip danger">{p}</span>;
  if (p === 'Medium') return <span className="chip warn">{p}</span>;
  if (p === 'Low') return <span className="chip">{p}</span>;
  return <span className="chip">—</span>;
}

function statusChip(s: Task['status'] | undefined) {
  if (s === 'done') return <span className="chip success">Done</span>;
  if (s === 'blocked') return <span className="chip danger">Blocked</span>;
  if (s === 'in_progress') return <span className="chip info">In progress</span>;
  if (s === 'todo') return <span className="chip">To do</span>;
  return <span className="chip">—</span>;
}

/** Deadline in the prototype's own words: "Tomorrow" / "Due in 72 h" /
 *  "28 Nov" / a red "Yesterday" (:44, :49, :54, :69). Real dates only. */
function fmtDeadline(
  deadline: string | null | undefined,
  overdue: boolean,
): { text: string; tone: 'danger' | 'warn' | 'mute' } {
  if (!deadline) return { text: 'No deadline', tone: 'mute' };
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return { text: deadline, tone: 'mute' };
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86_400_000);
  const hours = (d.getTime() - now.getTime()) / 3_600_000;
  if (overdue || hours < 0) {
    if (days === 0) return { text: `Overdue ${Math.max(1, Math.round(Math.abs(hours)))} h`, tone: 'danger' };
    if (days === -1) return { text: 'Yesterday', tone: 'danger' };
    return { text: `${Math.abs(days)} days late`, tone: 'danger' };
  }
  if (days === 0) return { text: 'Today', tone: 'warn' };
  if (days === 1) return { text: 'Tomorrow', tone: 'warn' };
  if (hours <= 72) return { text: `Due in ${Math.max(1, Math.round(hours))} h`, tone: 'warn' };
  return { text: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }), tone: 'mute' };
}

function fmtFull(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SvV2Screen13({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [rows, setRows] = useState<Task[]>([]);
  const [overdueIds, setOverdueIds] = useState<Set<string>>(new Set());
  const [overdueCount, setOverdueCount] = useState<number | null>(null);
  const [clients, setClients] = useState<{ id: string; school_code: string; name: string }[]>([]);
  const [projects, setProjects] = useState<
    { id: string; client_id: string | null; client_name: string | null; name: string | null }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [gap, setGap] = useState<string | null>(null);

  /* the "All projects" filter (:35) — a real project_id filter */
  const [projectFilter, setProjectFilter] = useState('');

  /* the selected task → the detail card (the prototype's `.tk` click → svDrill) */
  const [selId, setSelId] = useState<string | null>(null);

  /* "New task" (:35, href="#new") — the create panel */
  const [createOpen, setCreateOpen] = useState(false);
  const [fClient, setFClient] = useState('');
  const [fProject, setFProject] = useState('');
  const [fTitle, setFTitle] = useState('');
  const [fDetail, setFDetail] = useState('');
  const [fStatus, setFStatus] = useState<Task['status']>('todo');
  const [fPriority, setFPriority] = useState<Task['priority']>('Medium');
  const [fDeadline, setFDeadline] = useState('');
  const [fVisible, setFVisible] = useState(false);
  const [fNotes, setFNotes] = useState('');

  /* ------------------------------------------------------ GET /tasks (+ context) */
  const load = useCallback(async (token: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await subVendorApi.tasks(token);
      const data = Array.isArray(res.data) ? res.data : [];
      setRows(data);
      setSelId((cur) => (cur && data.some((r) => r.id === cur) ? cur : null));
    } catch (e) {
      setRows([]);
      setError(errText(e, 'GET /tasks failed'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load tasks.');
      setLoading(false);
      return;
    }
    void load(token);
    /* context calls are soft: a failure dims a chip, it never hides the board */
    void (async () => {
      try {
        const o = await subVendorApi.tasksOverdue(token);
        const list = Array.isArray(o.data) ? o.data : [];
        setOverdueIds(new Set(list.map((t) => t.id)));
        setOverdueCount(list.length);
      } catch {
        setOverdueIds(new Set());
        setOverdueCount(null);
      }
    })();
    void (async () => {
      try {
        const c = await subVendorApi.listClients(token);
        setClients(Array.isArray(c.data) ? c.data : []);
      } catch {
        setClients([]);
      }
    })();
    void (async () => {
      try {
        const p = await subVendorApi.projects(token);
        setProjects(Array.isArray(p.data) ? p.data : []);
      } catch {
        setProjects([]);
      }
    })();
  }, [load]);

  /* ------------------------------------------------------------------ derived */
  const clientName = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [clients]);

  const projectName = useMemo(() => {
    const m = new Map<string, string>();
    projects.forEach((p) => m.set(p.id, p.name ?? p.client_name ?? p.id));
    return m;
  }, [projects]);

  const isOverdue = useCallback(
    (t: Task) => overdueIds.has(t.id) || t.overdue === true || (t.status !== 'done' && !!t.deadline && new Date(t.deadline).getTime() < Date.now()),
    [overdueIds],
  );

  const filtered = useMemo(
    () => (projectFilter ? rows.filter((r) => r.project_id === projectFilter) : rows),
    [rows, projectFilter],
  );

  const byStatus = useMemo(() => {
    const g: Record<Task['status'], Task[]> = { todo: [], in_progress: [], done: [], blocked: [] };
    filtered.forEach((t) => {
      (g[t.status] ?? g.todo).push(t);
    });
    return g;
  }, [filtered]);

  const sel = useMemo(() => rows.find((r) => r.id === selId) ?? null, [rows, selId]);

  /** The prototype's aside "What <school> sees" — the REAL client-visible rows
   *  (C51: the school only ever sees `client_visible = TRUE`). */
  const shared = useMemo(() => filtered.filter((t) => t.client_visible === true), [filtered]);

  const asideSchool = useMemo(() => {
    if (!sel) return null;
    return sel.client_id ? clientName.get(sel.client_id) ?? null : null;
  }, [sel, clientName]);

  /* ------------------------------------------------------- POST /tasks (create) */
  const openCreate = () => {
    setError(null);
    setNote(null);
    setGap(null);
    if (clients.length && !fClient) setFClient(clients[0].id);
    setCreateOpen(true);
  };

  const doCreate = () => {
    const token = getToken();
    if (!token || busy) return;
    if (!fClient) {
      setError(
        'Pick a school first — POST /tasks needs client_id for a vendor token (it carries no client claim). ' +
          'GET /clients returned none for this account, so no task can be created yet.',
      );
      return;
    }
    const title = fTitle.trim();
    if (!title) {
      setError('A task needs a title (POST /tasks → 400 VALIDATION without one).');
      return;
    }
    const body: CreateTaskBody = {
      client_id: fClient,
      title,
      status: fStatus,
      priority: fPriority,
      client_visible: fVisible,
    };
    if (fProject) body.project_id = fProject;
    if (fDetail.trim()) body.detail = fDetail.trim();
    if (fNotes.trim()) body.notes = fNotes.trim();
    if (fDeadline) body.deadline = fDeadline;

    onSheet(
      'New task',
      `${dash(clientName.get(fClient))} · ${title}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          setNote(null);
          try {
            const res = await subVendorApi.createTask(token, body);
            setNote(
              `The server created task ${res.data.id.slice(0, 8)}… “${res.data.title}” with status ` +
                `“${res.data.status}” (POST /tasks, 201).`,
            );
            setFTitle('');
            setFDetail('');
            setFNotes('');
            setFDeadline('');
            setFVisible(false);
            setCreateOpen(false);
            await load(token);
            setSelId(res.data.id);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'CLIENT_NOT_FOUND'
                ? `${errText(e, 'POST /tasks failed')} — that school is not owned or serviced by this vendor. No task was created.`
                : code === 'VALIDATION'
                  ? `${errText(e, 'POST /tasks failed')} — the server accepts only the approved statuses/priorities.`
                  : errText(e, 'POST /tasks failed'),
            );
          } finally {
            setBusy(false);
          }
        })();
      },
      `POST /tasks with ${JSON.stringify(body)}. The server inserts the task (201) and returns it. ` +
        'A 404 CLIENT_NOT_FOUND means the school is not on this vendor account — nothing is created.',
      'Sending the task to the server…',
    );
  };

  /* ------------------------------------------------- PATCH /tasks/:id (write) */
  const doUpdate = (t: Task, body: UpdateTaskBody, what: string) => {
    const token = getToken();
    if (!token || busy) return;
    onSheet(
      what,
      `${dash(t.title)}`,
      () => {
        void (async () => {
          setBusy(true);
          setError(null);
          setNote(null);
          setGap(null);
          try {
            const res = await subVendorApi.updateTask(token, t.id, body);
            setNote(
              `The server saved “${STATUS_LABEL[res.data.status]}” on “${res.data.title}” ` +
                `(PATCH /tasks/${t.id.slice(0, 8)}…).`,
            );
            await load(token);
            setSelId(t.id);
          } catch (e) {
            const code = (e as { code?: string }).code;
            setError(
              code === 'TASK_UPDATE_NOT_PERMITTED'
                ? `${errText(e, 'PATCH /tasks/:id failed')} — only the assigned vendor, the creator or a Super Admin may change this task (C51). Nothing was changed.`
                : code === 'TASK_NOT_FOUND'
                  ? `${errText(e, 'PATCH /tasks/:id failed')} — the task is not in this vendor's scope (or no longer exists). Nothing was changed.`
                  : errText(e, 'PATCH /tasks/:id failed'),
            );
          } finally {
            setBusy(false);
          }
        })();
      },
      `PATCH /tasks/${t.id.slice(0, 8)}… with ${JSON.stringify(body)}. The change is written to the task row ` +
        'and comes back in this list; 403 TASK_UPDATE_NOT_PERMITTED / 404 TASK_NOT_FOUND land here verbatim.',
      'Saving on the server…',
    );
  };

  const selectTask = (t: Task) => {
    setSelId(t.id);
    setGap(null);
  };

  /* ------------------------------------------------------------------ render */
  const cardShell = (t: Task, dim: boolean) => {
    const late = isOverdue(t);
    const dl = fmtDeadline(t.deadline, late);
    const school = t.client_id ? clientName.get(t.client_id) : null;
    const selected = t.id === selId;
    return (
      <article
        key={t.id}
        tabIndex={0}
        role="button"
        aria-pressed={selected}
        title={`Open detail: ${t.title}`}
        onClick={() => selectTask(t)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            selectTask(t);
          }
        }}
        style={{
          background: 'var(--surface-container-lowest, #fff)',
          border: `1px solid ${late ? 'var(--danger)' : selected ? 'var(--primary)' : 'var(--outline-variant)'}`,
          boxShadow: selected ? '0 0 0 3px var(--primary-container)' : '0 1px 2px rgba(14,20,34,.04)',
          borderRadius: 14,
          padding: 14,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          cursor: 'pointer',
          opacity: dim ? 0.85 : 1,
          animation: 'up .55s cubic-bezier(.2,.7,.2,1) both',
        }}
      >
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {priorityChip(t.priority)}
          <span className="chip" title="client_id from GET /tasks → name from GET /clients">
            {dash(school)}
          </span>
          {late && <span className="chip danger">Overdue</span>}
          {t.is_blocker && <span className="chip warn">Blocker</span>}
        </div>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            lineHeight: 1.35,
            color: dim ? 'var(--on-surface-variant)' : undefined,
            textDecoration: dim ? 'line-through' : undefined,
          }}
        >
          {dash(t.title)}
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 12,
            color: 'var(--on-surface-variant)',
          }}
        >
          <span
            style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}
            title="GET /tasks carries no assignee name (only assigned_to_user_id) — this is the task's real visibility"
          >
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 10,
                fontWeight: 700,
                flex: 'none',
                background: t.client_visible ? 'var(--primary-container)' : 'var(--surface-container)',
                color: t.client_visible ? 'var(--on-primary-container)' : 'var(--on-surface-variant)',
              }}
            >
              {t.client_visible ? '↗' : '·'}
            </span>
            {t.client_visible ? 'Shared with the school' : 'Internal'}
          </span>
          <span
            style={{
              fontWeight: 600,
              whiteSpace: 'nowrap',
              color:
                dl.tone === 'danger'
                  ? 'var(--danger)'
                  : dl.tone === 'warn'
                    ? 'var(--warn)'
                    : 'var(--on-surface-variant)',
            }}
          >
            {dl.text}
          </span>
        </div>
      </article>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Tasks</h1>
          <p>Reminders go out when a task is assigned, 72 hours before it’s due, and when it’s late</p>
        </div>
        <div className="head-actions">
          {overdueCount !== null && overdueCount > 0 && (
            <span className="chip danger" title="GET /tasks/overdue — deadline passed and not done">
              <span className="dot" />
              {overdueCount} overdue
            </span>
          )}
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="All projects"
            className="btn btn-outline"
            style={{ minHeight: 40, padding: '0 12px' }}
          >
            <option value="">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {(p.name ?? p.client_name ?? p.id) + (p.client_name && p.name ? ` · ${p.client_name}` : '')}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            data-a11="1"
            aria-disabled={busy ? true : undefined}
            style={busy ? OFF : undefined}
            onClick={() => (busy ? setError('Wait for the current write to finish.') : openCreate())}
          >
            <Icon name="plus" size={16} />
            New task
          </button>
        </div>
      </div>

      {createOpen && (
        <section className="card" style={{ padding: 20, marginTop: 12 }} aria-label="Create a task">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 14 }}>
            <h2 className="card-title" style={{ margin: 0, fontSize: 18 }}>
              New task
            </h2>
            <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={() => setCreateOpen(false)}>
              Close
            </button>
          </div>

          {clients.length === 0 ? (
            <div className="hint">
              GET /clients returned no school for this vendor account — a task is always created for a school
              (client_id is required for a vendor token), so there is nothing to attach it to.
            </div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end' }}>
              <label className="field" style={{ minWidth: 220 }}>
                <span className="lbl">School</span>
                <select value={fClient} onChange={(e) => setFClient(e.target.value)} aria-label="School">
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ minWidth: 200 }}>
                <span className="lbl">Project (optional)</span>
                <select value={fProject} onChange={(e) => setFProject(e.target.value)} aria-label="Project">
                  <option value="">— none —</option>
                  {projects
                    .filter((p) => !fClient || p.client_id === fClient)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name ?? p.client_name ?? p.id}
                      </option>
                    ))}
                </select>
              </label>
              <label className="field" style={{ minWidth: 260, flex: '1 1 260px' }}>
                <span className="lbl">Title</span>
                <input
                  autoComplete="off"
                  value={fTitle}
                  onChange={(e) => setFTitle(e.target.value)}
                  placeholder="e.g. Collect 9 missing photos in class 7-C"
                  aria-label="Title"
                />
              </label>
              <label className="field" style={{ minWidth: 130 }}>
                <span className="lbl">Status</span>
                <select value={fStatus} onChange={(e) => setFStatus(e.target.value as Task['status'])} aria-label="Status">
                  <option value="todo">To do</option>
                  <option value="in_progress">In progress</option>
                  <option value="done">Done</option>
                  <option value="blocked">Blocked</option>
                </select>
              </label>
              <label className="field" style={{ minWidth: 120 }}>
                <span className="lbl">Priority</span>
                <select
                  value={fPriority}
                  onChange={(e) => setFPriority(e.target.value as Task['priority'])}
                  aria-label="Priority"
                >
                  {PRIORITIES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" style={{ minWidth: 160 }}>
                <span className="lbl">Deadline (optional)</span>
                <input
                  type="date"
                  value={fDeadline}
                  onChange={(e) => setFDeadline(e.target.value)}
                  aria-label="Deadline"
                />
              </label>
              <label
                className="field"
                style={{ minWidth: 200, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 0 }}
                title="C51 — only client_visible tasks are ever returned to the school"
              >
                <input
                  type="checkbox"
                  checked={fVisible}
                  onChange={(e) => setFVisible(e.target.checked)}
                  aria-label="Client visible"
                />
                <span className="lbl" style={{ margin: 0 }}>
                  Visible to the school
                </span>
              </label>
              <label className="field" style={{ minWidth: 300, flex: '1 1 300px' }}>
                <span className="lbl">Detail (optional)</span>
                <input
                  autoComplete="off"
                  value={fDetail}
                  onChange={(e) => setFDetail(e.target.value)}
                  placeholder="What has to happen"
                  aria-label="Detail"
                />
              </label>
              <label className="field" style={{ minWidth: 300, flex: '1 1 300px' }}>
                <span className="lbl">Internal note (optional — never sent to a school)</span>
                <input
                  autoComplete="off"
                  value={fNotes}
                  onChange={(e) => setFNotes(e.target.value)}
                  placeholder="notes (C51: internal)"
                  aria-label="Internal note"
                />
              </label>
              <button
                type="button"
                className="btn btn-primary"
                data-a11="1"
                aria-disabled={busy ? true : undefined}
                style={busy ? OFF : undefined}
                onClick={() => (busy ? setError('Wait for the current write to finish.') : doCreate())}
              >
                <Icon name="check" size={16} />
                Create task
              </button>
            </div>
          )}
          <div className="hint" style={{ marginTop: 10 }}>
            POST /tasks writes a real task row for the selected school (a vendor token must name it, the token carries
            no client claim). Internal notes stay vendor-only (C51).
          </div>
        </section>
      )}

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

      {/* ------------------------------------------------ the board (3 columns + aside) */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'flex-start', marginTop: 18 }}>
        {COLUMNS.map((c) => (
          <section
            key={c.status}
            aria-label={c.label}
            style={{
              flex: '1 1 240px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 12,
              borderRadius: 18,
              background: 'var(--surface-container)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px 4px' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>{c.label}</span>
              <span className="chip" style={{ background: 'var(--surface-container-lowest, #fff)' }}>
                {loading ? '…' : byStatus[c.status].length}
              </span>
            </div>
            {loading && (
              <div className="hint">Loading tasks from GET /tasks…</div>
            )}
            {!loading && byStatus[c.status].length === 0 && (
              <div className="hint">
                {rows.length === 0
                  ? 'No tasks'
                  : 'Nothing in this column.'}
              </div>
            )}
            {byStatus[c.status].map((t) => cardShell(t, c.status === 'done'))}
          </section>
        ))}

        {/* Blocked — rendered only when a real blocked task exists (DTO status, no
            prototype column; hiding it would hide a real row). */}
        {byStatus.blocked.length > 0 && (
          <section
            aria-label="Blocked"
            style={{
              flex: '1 1 240px',
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              padding: 12,
              borderRadius: 18,
              background: 'var(--surface-container)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px 4px' }}>
              <span style={{ fontSize: 13, fontWeight: 700 }}>Blocked</span>
              <span className="chip danger">{byStatus.blocked.length}</span>
            </div>
            {byStatus.blocked.map((t) => cardShell(t, false))}
          </section>
        )}

        {/* -------------------------------------------------- right column */}
        <div style={{ flex: '1 1 280px', maxWidth: 340, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {sel && (
            <section className="card" style={{ padding: 18 }} aria-label="Task detail">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10 }}>
                <h2 className="card-title" style={{ margin: 0, fontSize: 16 }}>
                  Task detail
                </h2>
                {statusChip(sel.status)}
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.35, marginBottom: 8 }}>{dash(sel.title)}</div>
              <div className="cell-sub" style={{ marginBottom: 8 }}>
                {dash(sel.client_id ? clientName.get(sel.client_id) : null)}
                {' · '}
                {sel.project_id ? dash(projectName.get(sel.project_id)) : '—'}
              </div>
              <div className="cell-sub" style={{ marginBottom: 8 }}>
                Deadline: {fmtDeadline(sel.deadline, isOverdue(sel)).text} · created {fmtFull(sel.created_at)}
              </div>
              {sel.detail && <div className="cell-sub" style={{ marginBottom: 8 }}>{sel.detail}</div>}
              <div className="cell-sub" style={{ marginBottom: 10 }} title="C51: notes never leave the vendor scope">
                {sel.client_visible ? 'Shared with the school' : 'Internal only'}
                {sel.notes ? ` · note: ${sel.notes}` : ''}
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                {(['todo', 'in_progress', 'done', 'blocked'] as Task['status'][]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="btn btn-sm btn-outline"
                    data-a11="1"
                    aria-pressed={sel.status === s}
                    aria-disabled={busy || sel.status === s ? true : undefined}
                    style={busy || sel.status === s ? OFF : undefined}
                    onClick={() =>
                      busy || sel.status === s
                        ? sel.status === s
                          ? setGap(`Already “${STATUS_LABEL[s]}” — pick a different status.`)
                          : setError('Wait for the current write to finish.')
                        : doUpdate(sel, { status: s }, `Move to ${STATUS_LABEL[s]}`)
                    }
                  >
                    {STATUS_LABEL[s]}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-sm btn-outline"
                data-a11="1"
                aria-disabled={busy ? true : undefined}
                style={busy ? OFF : undefined}
                onClick={() =>
                  busy
                    ? setError('Wait for the current write to finish.')
                    : doUpdate(
                        sel,
                        { client_visible: !sel.client_visible },
                        sel.client_visible ? 'Keep this task internal' : 'Share this task with the school',
                      )
                }
              >
                <Icon name={sel.client_visible ? 'x' : 'check'} size={14} />
                {sel.client_visible ? 'Keep internal' : 'Share with the school'}
              </button>
              <div className="hint" style={{ marginTop: 10 }}>
                PATCH /tasks/:id — the server allows the assigned vendor, the creator or a Super Admin (C51).
              </div>
            </section>
          )}

          {/* The prototype's aside "What Greenfield sees" (:85-94) */}
          <section className="card" style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              {asideSchool ? `What ${asideSchool} sees` : 'What your schools see'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    fontWeight: 700,
                    background: 'var(--success, #0E9F6E)',
                    color: '#fff',
                  }}
                >
                  ✓
                </span>
                {shared.length} shared task{shared.length === 1 ? '' : 's'}
              </span>
              {shared.slice(0, 4).map((t) => (
                <span key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 11,
                      fontWeight: 700,
                      background: 'var(--primary-container)',
                      color: 'var(--on-primary-container)',
                      flex: 'none',
                    }}
                  >
                    {t.status === 'done' ? '✓' : t.status === 'blocked' ? '!' : '•'}
                  </span>
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.title}
                  </span>
                </span>
              ))}
              {shared.length === 0 && (
                <span className="cell-sub">
                  No task of yours is client_visible, so the school currently sees no milestone from this list.
                </span>
              )}
            </div>
            <div
              style={{
                fontSize: 12,
                lineHeight: 1.5,
                color: 'var(--on-surface-variant)',
                borderTop: '1px solid var(--outline-variant)',
                paddingTop: 12,
              }}
            >
              Schools see milestones and actions waiting for them. Your tasks, notes and staff stay private.
            </div>
          </section>
        </div>
      </div>

      {/* the honest empty state, full width under the board */}
      {!loading && rows.length === 0 && !error && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="empty">
            <Icon name="checkCircle" size={36} />
            <div className="empty-title">No tasks</div>
            <div>
              GET /tasks returned no task assigned to this vendor org — a real empty list, not a sample. Create the
              first one with <b>New task</b>.
            </div>
            <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('schools')}>
              Open Schools
            </button>
          </div>
        </div>
      )}

      {!loading && overdueCount !== null && overdueCount > 0 && (
        <div className="hint" style={{ marginTop: 12 }}>
          GET /tasks/overdue reports {overdueCount} task{overdueCount === 1 ? '' : 's'} past the deadline and not done.
        </div>
      )}
    </div>
  );
}
