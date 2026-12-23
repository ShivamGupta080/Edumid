'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { mapLimit, sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — screen 41 "My School" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`.
 * The route entry is `{ id: 'clients', label: 'My School', icon: 'school',
 * group: 'Hidden', hidden: true }` (:2536) — the one place per school:
 * students, project status, data completeness. Two prototype layers make this
 * screen and BOTH are ported here, in the prototype's own order:
 *   1. the original `SV_screenClients` body (:2681-2706) — head "My School",
 *      banner, "N owned by me" chip, All / Active / Onboarding chips, the
 *      School / ID / GSTIN / Students / Status table with Projects ·
 *      Request change · view, and the BR-004 locked block ("Hidden")
 *   2. ADD-ON 4 `A.screens.clients` (:7294-7325) — 4 clickable KPI tiles
 *      (Schools / Students / Open projects / Data completeness), the per-school
 *      card grid (Students · Project · Data complete + progress bar, actions
 *      "Open school" / "Students (N to fix)") and the working chips, inserted
 *      ABOVE the original stack (`overview() + html`).
 *
 * Route: `myschool` / `my-school` → `clients` (SV2_REDIRECTS), menu item
 * "School hub" (#5, the prototype unhides this route as School hub in ADD-ON 8
 * `:7571-7573`), Go-to box `41` (see the shell's go-to alias note) and
 * `navTo('myschool')`.
 *
 * DATA (real, vendor-scoped — no sample values anywhere):
 *   GET /clients                                subVendorApi.listClients  (api.ts:407 · clients.controller.ts:24)
 *     → id, school_code, name, owns, servicing
 *   GET /clients/:id/data-hub/summary           local read (data-hub.controller.ts:55 · service:147)
 *     → total (students), fix (data_status>0), review (photo_status=1)
 *       → "Students", "N to fix", "Data complete"
 *   GET /clients/:id/students/roster-counts     subVendorApi.rosterCounts  (api.ts:413)
 *     → fallback student count when the summary read fails for a school
 *   GET /vendor/projects                        subVendorApi.projects      (api.ts:492 · vendor.controller.ts:122)
 *     → per-school project name/status; open = draft|active (projects.status enum,
 *       migrations_chain/0002_projects_data.sql:30)
 * The summary read uses a local fetch wrapper (same base + Bearer header as
 * api.ts:12,241) because `src/lib/api.ts` is not modified in this task —
 * identical to the pattern SvV2Screen06/07 already use.
 *
 * ABSENT in the API → rendered "—", never a sample: city, principal name,
 * GSTIN, and `clients.status` (Active / Onboarding). GET /clients returns only
 * id/school_code/name/owns/servicing, so the Active / Onboarding chips are
 * DERIVED from the real roster count and say so on screen.
 *
 * WRITE: none of this screen's writes exist for a vendor token —
 * POST /clients exists but is not wired in this console (same honest request
 * sheet as screen 04), and an assignment change is a Main-Vendor action, so
 * "Request change" opens the real confirm sheet and logs a request locally.
 * Every other button navigates, opens the detail drawer, or downloads a CSV.
 */

const API = '/api/v1';

interface ClientRow {
  id: string;
  name: string;
  school_code: string;
  owns: boolean;
  servicing: boolean;
}

interface ProjectRow {
  id: string;
  client_id: string | null;
  name: string | null;
  status: string | null;
  updated_at: string | null;
}

/** Per-school measurement. `null` = the read failed → "—", never 0. */
type Measure = { students: number; toFix: number | null; complete: number | null } | null;

type Filter = 'All' | 'Active' | 'Onboarding';
const FILTERS: Filter[] = ['All', 'Active', 'Onboarding'];

/** projects.status is `draft|active|locked|archived` (0002_projects_data.sql:30). */
const OPEN_PROJECT = new Set(['draft', 'active']);

type Hooks = {
  SV_openDrill?: (x: {
    title: string;
    route?: string;
    entity?: string;
    id?: string;
    heads?: string[];
    cells?: string[];
    chips?: string[];
  }) => void;
  SV_act?: (label: string, ctx?: string, done?: (txt: string) => void, csv?: string) => void;
};

/** Same base + header as api.ts's module-private `request()` (api.ts:12,241). */
async function readJson<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: 'Bearer ' + token },
    cache: 'no-store',
  });
  const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    const msg = (body?.message as string) || (body?.code as string) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return body as T;
}

interface SummaryBody {
  data?: {
    total?: number;
    review?: number;
    fix?: number;
    ready?: number;
    today?: number;
    ordered?: number;
  } | null;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function num(v: number | null | undefined): string {
  return v == null ? '—' : v.toLocaleString('en-IN');
}

export default function SvV2Screen41({
  onNav,
  onSheet,
  onStudents,
}: {
  onNav: (id: string) => void;
  onSheet: (
    label: string,
    ctx: string,
    done?: (txt: string) => void,
    body?: string,
    msg?: string,
  ) => void;
  /** Opens Students & Photos (screen 08) focused on one school's problems. */
  onStudents: (clientId: string) => void;
}) {
  const [rows, setRows] = useState<ClientRow[]>([]);
  const [measures, setMeasures] = useState<Record<string, Measure>>({});
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('All');

  /* ---------------------------------------------------------------- reads */

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your schools.');
      setLoading(false);
      return;
    }
    let dead = false;

    (async () => {
      /* Projects: best effort — one call, never blocks the school list. */
      subVendorApi
        .projects(token)
        .then((res) => {
          if (!dead) setProjects((res.data ?? []) as ProjectRow[]);
        })
        .catch(() => {
          if (!dead) setProjects([]);
        });

      try {
        const res = await subVendorApi.listClients(token);
        const list: ClientRow[] = (res.data ?? []).map((s) => {
          // owns / servicing are returned by clients.controller.ts:44-52 but are
          // not in api.ts's declared shape — read them without touching api.ts.
          const extra = s as unknown as { owns?: boolean; servicing?: boolean };
          return {
            id: s.id,
            name: s.name,
            school_code: s.school_code,
            owns: extra.owns === true,
            servicing: extra.servicing === true,
          };
        });
        if (dead) return;
        setRows(list);
        setLoading(false);

        /* Per-school students / to-fix / completeness, bounded concurrency. */
        await mapLimit(list, 6, async (c) => {
          let m: Measure = null;
          try {
            const body = await readJson<SummaryBody>(token, `/clients/${c.id}/data-hub/summary`);
            const d = body?.data;
            if (d) {
              const total = Number(d.total) || 0;
              const fix = Number(d.fix) || 0;
              const review = Number(d.review) || 0;
              m = {
                students: total,
                toFix: fix + review,
                complete: total > 0 ? Math.round(((total - fix - review) / total) * 100) : null,
              };
            }
          } catch {
            /* Summary unavailable → fall back to the roster count for students only. */
            try {
              const rc = await subVendorApi.rosterCounts(token, c.id);
              m = { students: sumRoster(rc), toFix: null, complete: null };
            } catch {
              m = null; // both reads failed → "—"
            }
          }
          if (!dead) setMeasures((prev) => ({ ...prev, [c.id]: m }));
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

  /* -------------------------------------------------------------- derived */

  const projectsByClient = useMemo(() => {
    const m = new Map<string, ProjectRow[]>();
    projects.forEach((p) => {
      if (!p.client_id) return;
      const arr = m.get(p.client_id) ?? [];
      arr.push(p);
      m.set(p.client_id, arr);
    });
    m.forEach((arr) =>
      arr.sort((a, b) => (b.updated_at ?? '').localeCompare(a.updated_at ?? '')),
    );
    return m;
  }, [projects]);

  const latestProject = useCallback(
    (clientId: string): ProjectRow | null => projectsByClient.get(clientId)?.[0] ?? null,
    [projectsByClient],
  );

  /** Active = the roster has at least one student. clients.status is not returned. */
  const statusOf = useCallback(
    (c: ClientRow): Filter | null => {
      const m = measures[c.id];
      if (m === undefined || m === null) return null; // not measured → unclassified
      return m.students > 0 ? 'Active' : 'Onboarding';
    },
    [measures],
  );

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (t && !r.name.toLowerCase().includes(t) && !r.school_code.toLowerCase().includes(t)) return false;
      if (filter !== 'All' && statusOf(r) !== filter) return false;
      return true;
    });
  }, [rows, q, filter, statusOf]);

  const measured = useMemo(() => rows.filter((r) => measures[r.id] != null), [rows, measures]);
  const studentsTotal = useMemo(
    () => measured.reduce((a, r) => a + (measures[r.id]?.students ?? 0), 0),
    [measured, measures],
  );
  const activeCount = useMemo(() => rows.filter((r) => statusOf(r) === 'Active').length, [rows, statusOf]);
  const onboardingCount = useMemo(
    () => rows.filter((r) => statusOf(r) === 'Onboarding').length,
    [rows, statusOf],
  );
  const openProjects = useMemo(
    () => projects.filter((p) => p.status != null && OPEN_PROJECT.has(p.status)).length,
    [projects],
  );
  const withRoster = useMemo(
    () => measured.filter((r) => (measures[r.id]?.students ?? 0) > 0),
    [measured, measures],
  );
  const avgComplete = useMemo(() => {
    const vals = withRoster
      .map((r) => measures[r.id]?.complete)
      .filter((v): v is number => typeof v === 'number');
    if (!vals.length) return null;
    return Math.round(vals.reduce((a, v) => a + v, 0) / vals.length);
  }, [withRoster, measures]);

  /* -------------------------------------------------------------- actions */

  const hooks = (): Hooks => window as unknown as Hooks;

  const openSchool = (c: ClientRow) => {
    const m = measures[c.id];
    const p = latestProject(c.id);
    hooks().SV_openDrill?.({
      route: 'clients',
      entity: 'School',
      id: c.school_code,
      title: c.name,
      chips: [c.owns ? 'Owned by me' : 'Servicing', filter === 'All' ? '' : `Filter: ${filter}`].filter(Boolean),
      heads: ['School', 'Code', 'Students', 'To fix', 'Data complete', 'Project', 'Scope'],
      cells: [
        c.name,
        c.school_code,
        m ? num(m.students) : '—',
        m ? num(m.toFix) : '—',
        m && m.complete != null ? m.complete + '%' : '—',
        p ? `${p.name ?? 'Project'} · ${p.status ?? '—'}` : 'No project yet',
        c.owns ? 'Owned by me' : c.servicing ? 'Servicing' : '—',
      ],
    });
  };

  const requestChange = (c: ClientRow) =>
    onSheet(
      'Request change',
      c.name + ' (' + c.school_code + ')',
      () => {},
      'An assignment change is a Main Vendor action (BR-004): there is no vendor-side endpoint for it. ' +
        'Confirming logs the request in this browser\'s Activity log only — nothing is sent to the server.',
      'Change request logged in the Activity log. Nothing was sent to the server.',
    );

  const addClient = () =>
    onSheet(
      'Create school',
      'New school',
      () => {},
      'POST /clients exists on the server (clients.controller.ts:68) but is not wired into this console yet. ' +
        'Confirming records the request in this browser only — no school is created and nothing is sent to the server.',
      'Create school: request logged locally. Nothing was sent to the server.',
    );

  const exportCsv = () => {
    const fn = hooks().SV_act;
    if (!fn) return;
    fn('Export CSV', 'My School');
  };

  const focusList = () => {
    setFilter('All');
    document.getElementById('sv2-my-schools')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const measuredLabel = `${measured.length} of ${rows.length} schools measured`;

  /* --------------------------------------------------------------- render */

  return (
    <div>
      <div className="page-head">
        <div className="grow">
          <h1>My School</h1>
          <p className="cell-sub">
            Schools owned by me (workflow 19.3, own scope) · each Principal gets a login with credentials by
            email + SMS.
          </p>
        </div>
        <div className="head-actions">
          <label className="sv-search">
            <Icon name="search" size={16} />
            <input
              aria-label="Search my schools"
              placeholder="Search by name or school code"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <button type="button" className="btn btn-outline" data-a11="1" onClick={exportCsv}>
            <Icon name="download" size={16} />
            Export CSV
          </button>
          <button type="button" className="btn btn-outline" data-a11="1" onClick={() => onNav('ao-data')}>
            <Icon name="database" size={16} />
            Open Data hub
          </button>
          <button type="button" className="btn btn-primary" data-a11="1" onClick={addClient}>
            <Icon name="userPlus" size={16} />
            Add client
          </button>
        </div>
      </div>

      {error && (
        <div className="banner warn" style={{ marginTop: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      {/* ---- 4 clickable KPI tiles (ADD-ON 4 :7305-7310) ----
          The prototype's `.sv-kpis` grid (6-col, :705) with the prototype's
          sentence-case `.kpi-top` — deliberately NOT `.sv-dash-kpis`, whose
          ported rule uppercases the label for the dashboard only. */}
      <div
        className="sv-kpis"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 14,
          marginTop: 20,
          marginBottom: 18,
        }}
      >
        <button type="button" className="kpi sv-kpi"
          data-a11="1"
          style={{ font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={focusList}>
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="school" size={19} />
            </span>
            Schools
            <span className="kpi-open">
              <Icon name="chevronRight" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{loading ? '—' : num(rows.length)}</div>
          <div className="kpi-compare">
            <span>•</span>{' '}
            {loading ? 'loading your scope' : `${activeCount} active, ${onboardingCount} onboarding (from roster)`}
          </div>
        </button>

        <button type="button" className="kpi sv-kpi"
          data-a11="1"
          style={{ font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => onNav('students')}>
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="graduationCap" size={19} />
            </span>
            Students
            <span className="kpi-open">
              <Icon name="externalLink" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{measured.length ? num(studentsTotal) : '—'}</div>
          <div className="kpi-compare">
            <span>•</span>{' '}
            {measured.length ? `across my schools · ${measuredLabel}` : 'across my schools'}
          </div>
        </button>

        <button type="button" className="kpi sv-kpi"
          data-a11="1"
          style={{ font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => onNav('p-projects')}>
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="layers" size={19} />
            </span>
            Open projects
            <span className="kpi-open">
              <Icon name="externalLink" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{num(openProjects)}</div>
          <div className="kpi-compare">
            <span>•</span> not yet locked or archived
          </div>
        </button>

        <button type="button" className="kpi sv-kpi"
          data-a11="1"
          style={{ font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer' }} onClick={() => onNav('students')}>
          <div className="kpi-top">
            <span className="kpi-icon">
              <Icon name="database" size={19} />
            </span>
            Data completeness
            <span className="kpi-open">
              <Icon name="externalLink" size={16} />
            </span>
          </div>
          <div className="kpi-value num">{avgComplete == null ? '—' : avgComplete + '%'}</div>
          <div className="kpi-compare">
            <span>•</span>{' '}
            {avgComplete == null
              ? 'no school measured yet'
              : `average over ${withRoster.length} of ${rows.length} schools measured`}
          </div>
        </button>
      </div>

      {/* ---- per-school cards (ADD-ON 4 :7312-7318) ---- */}
      <div className="grid-12" style={{ marginTop: 16 }}>
        <div
          className="span-12"
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 16 }}
        >
          {shown.map((c) => {
            const m = measures[c.id];
            const p = latestProject(c.id);
            const pct = m?.complete ?? null;
            return (
              <div className="card" key={c.id}>
                <div className="card-head">
                  <div style={{ minWidth: 0 }}>
                    <div className="card-title">{c.name}</div>
                    <div className="card-sub">
                      — · <span className="sv-mono">{c.school_code}</span>
                    </div>
                  </div>
                  <span
                    className={`card-action chip ${
                      statusOf(c) === 'Active' ? 'success' : statusOf(c) === 'Onboarding' ? 'info' : ''
                    }`}
                  >
                    {statusOf(c) ?? '—'}
                  </span>
                </div>

                <div className="stat-list">
                  <div className="stat-row">
                    <span className="stat-label">Students</span>
                    <span className="stat-val num">{m ? num(m.students) : '—'}</span>
                  </div>
                  <div className="stat-row">
                    <span className="stat-label">Project</span>
                    <span className="stat-val">{p ? `${p.name ?? 'Project'} · ${p.status ?? '—'}` : 'No project yet'}</span>
                  </div>
                  <div className="stat-row">
                    <span className="stat-label">Data complete</span>
                    <span className="stat-val num">{pct == null ? '—' : pct + '%'}</span>
                  </div>
                </div>

                <div className={`progress${pct != null && pct >= 90 ? ' success' : pct != null && pct < 60 ? ' warn' : ''}`} style={{ margin: '10px 0' }}>
                  <span style={{ width: (pct ?? 0) + '%' }} />
                </div>

                <div className="row-actions" style={{ justifyContent: 'flex-start', flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm btn-tonal" data-a11="1" onClick={() => openSchool(c)}>
                    Open school
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    data-a11="1"
                    onClick={() => onStudents(c.id)}
                    title="Open Students & Photos for this school"
                  >
                    Students{m && m.toFix ? ` (${m.toFix} to fix)` : ''}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ---- the original My School body (:2681-2706) ---- */}
      <div className="sv-stack" id="sv2-my-schools" style={{ marginTop: 20 }}>
        <div className="banner info">
          <Icon name="info" size={18} />
          <div className="grow">
            <strong>Manage staff for this account. </strong>
            <span className="cell-sub">
              Use Staff and jobs: add workers, suspend or remove them, and give them jobs.
            </span>
          </div>
          <button type="button" className="btn btn-sm btn-outline" data-a11="1" onClick={() => onNav('ao-staff')}>
            Staff and jobs
          </button>
        </div>

        <div className="sv-table-head">
          <h2>My School</h2>
          <span className="chip primary">{loading ? '—' : `${rows.length} owned by me`}</span>
          <span className="spacer" />
          <div className="filter-row">
            {FILTERS.map((f) => (
              <button
                type="button"
                key={f}
                className={`chip clickable${filter === f ? ' primary' : ''}`}
                aria-pressed={filter === f}
                data-a11="1"
                onClick={() => setFilter(f)}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <div className="cell-sub" style={{ marginTop: -6 }}>
          `clients.status` is not returned by GET /clients, so Active / Onboarding here are derived from the real
          roster count (Active = at least one student). City, principal and GSTIN are absent too and show “—”.
        </div>

        {loading ? (
          <section className="card">
            <div className="empty">
              <Icon name="school" size={40} />
              <div className="empty-title">Loading your schools…</div>
            </div>
          </section>
        ) : shown.length === 0 ? (
          <section className="card">
            <div className="empty">
              <Icon name="school" size={40} />
              <div className="empty-title">
                {rows.length === 0 ? 'No schools assigned yet' : 'No school matches this view'}
              </div>
              <div>
                {rows.length === 0
                  ? 'Your Main Vendor will assign schools to you. You can request an assignment change, but only the Main Vendor can assign.'
                  : `Filter “${filter}” with “${q.trim()}” matched nothing.`}
              </div>
            </div>
            <div style={{ marginTop: 12, padding: '0 4px 4px' }}>
              <button
                type="button"
                className="btn btn-outline"
                data-a11="1"
                onClick={() => requestChange({ id: '', name: 'New assignment', school_code: '—', owns: false, servicing: false })}
              >
                <Icon name="edit" size={16} />
                Request assignment change
              </button>
            </div>
          </section>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>School</th>
                  <th>ID</th>
                  <th>GSTIN</th>
                  <th>Students</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shown.map((c) => {
                  const m = measures[c.id];
                  return (
                    <tr key={c.id} onClick={() => openSchool(c)} style={{ cursor: 'pointer' }}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span className="av">{initials(c.name)}</span>
                          <div style={{ minWidth: 0 }}>
                            <div className="cell-main">{c.name}</div>
                            <div className="cell-sub">{c.owns ? 'Owned by me' : 'Servicing'} · Principal: —</div>
                          </div>
                        </div>
                      </td>
                      <td className="cell-sub num sv-mono">{c.school_code}</td>
                      <td className="cell-sub num">—</td>
                      <td className="num">{m ? num(m.students) : '—'}</td>
                      <td>
                        <span
                          className={`chip ${
                            statusOf(c) === 'Active' ? 'success' : statusOf(c) === 'Onboarding' ? 'info' : ''
                          }`}
                        >
                          {statusOf(c) ?? '—'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-sm btn-tonal"
                            data-a11="1"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNav('p-projects');
                            }}
                          >
                            Projects
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            data-a11="1"
                            onClick={(e) => {
                              e.stopPropagation();
                              requestChange(c);
                            }}
                          >
                            Request change
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            data-a11="1"
                            aria-label={`View ${c.name}`}
                            title="Open school"
                            onClick={(e) => {
                              e.stopPropagation();
                              openSchool(c);
                            }}
                          >
                            <Icon name="eye" size={20} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* BR-004 boundary — the prototype's SV_locked block (:2704) */}
        <div className="sv-locked">
          <div className="r-name">
            <Icon name="lock" size={16} /> View your parent Main Vendor&apos;s direct clients
          </div>
          <div className="r-sub">
            BR-004 — a Sub Vendor can never read its parent&apos;s own clients or sibling Sub Vendors&apos; data.
          </div>
          <span className="chip">Hidden</span>
        </div>
      </div>
    </div>
  );
}
