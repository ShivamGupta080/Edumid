'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { subVendorApi, svFinanceApi } from '@/lib/api';
import { getToken } from '@/lib/session';
import { sumRoster } from '@/components/sub-vendor/SvShared';

/**
 * Sub Vendor Console v2 — screen 05 "Project workspace" (Phase B body).
 *
 * Prototype: `02_DESIGN/Web_Console/sub_vendor_console_v2.html`
 *   · menu entry          :2506   { id: 'p-projects', label: 'Project workspace', icon: 'layers',
 *                                  group: 'Schools and projects' }
 *   · screen body         :5499   SV_screens['p-projects'] = SV_protoHost('Vendor-Project')
 *   · body HTML           :1718   SV_PROTO["Vendor-Project"] (extracted to a 98-line document)
 * Blocks, in prototype order:
 *   1. head        — breadcrumb "Projects / PRJ-000123", h1 "<school> · Student IDs 2026–27",
 *                    chips: stage ("Proof sent · v2"), "Owner: …", "Servicing: …", "Due 6 Dec";
 *                    actions "Import data" (white) + "Send quote" (dark)
 *   2. stage strip — 7 steps: Data collected / Verified and locked / Design /
 *                    Proof with Principal / Quote accepted / Print order / Production
 *                    (done = filled circle + check, current = white circle + glow, rest = outline)
 *   3. KPI cards   — Students (N · "38 classes · 2 groups"), Photos approved (n / total + bar),
 *                    Needs review (n + "Open Photo Studio →"), Change requests (n · "after Verify and Lock")
 *   4. student card— tab pills All students / Needs review n / Change requests n / Inactive n,
 *                    filter chips "Class: 8-A" + "Group: Primary template",
 *                    table Photo / Student / Adm. no. / Class · Roll / Blood · DOB / Photo status,
 *                    footer "Showing 1–5 of 42 in 8-A" + the class-lock note
 *
 * DATA — every number is a real vendor-scoped read (parity map §1 row 5):
 *   GET /vendor/projects                     (api.ts:492 · vendor.controller.ts:122)
 *   GET /vendor/proofs                       (api.ts:526 · vendor.controller.ts:136)
 *   GET /vendor/print-jobs                   (api.ts:440 · vendor.controller.ts:115)
 *   GET /vendor/quotes                       (api.ts:508 · vendor.controller.ts:129) — the
 *                                            "Quote accepted" step of the strip
 *   GET /clients                             (api.ts:407 · clients.controller.ts:24)
 *   GET /clients/:id/students/roster-counts  (api.ts:413 · data/students.controller.ts:41)
 *   GET /clients/:id/students                (api.ts:422 · data/students.service.ts:51)
 *   GET /clients/:id/photos                  (api.ts:428 · photos/photos.service.ts:66)
 *   GET /clients/:id/templates               (api.ts:470 · photos/templates.controller.ts:24)
 *   GET /vendor/profile                      (api.ts:481 · vendor.controller.ts:61)
 *   GET /api/change-requests                 (svFinanceApi.designChangeRequests, api.ts:1701 ·
 *                                            design/design.controller.ts:92) — 403 for a vendor
 *                                            token today (missing design.change.list grant)
 *
 * WHAT THE PROTOTYPE SHOWS THAT THE API DOES NOT RETURN → rendered "—", never a sample:
 *   · a project code (PRJ-000123)      — GET /vendor/projects returns the uuid only
 *   · a due date (Due 6 Dec)           — no due-date column on a vendor project
 *   · "38 classes · 2 groups" groups   — students carry no group field
 *   · Verified-and-locked state        — no vendor-scoped verify/lock read (design proof lock
 *                                        is @RequireScope('client'))
 *   · "Class locked by Ms. Ananya Iyer"— no lock owner/actor read for a vendor token
 *   · blood group / DOB                — read from students.profile / custom_fields when the
 *                                        school supplied them; otherwise "—"
 *
 * TABS (each one filters the REAL roster, no invented rows):
 *   All students     — every active row of the client roster
 *   Needs review     — a matched photo_assets row whose review_status !== 'approved'
 *                      (ai_status needs_review / failed / queued / processing)
 *   Change requests  — the real GET /api/change-requests rows (403 today → honest note); the
 *                      endpoint returns proof_id, not project_id, so they cannot be attached
 *                      to one project — stated on the tab, not faked
 *   Inactive         — students.status !== 'active'
 *
 * ACTIONS — every control does something real:
 *   Import data        → navTo('import')      (screen 09, Student data import)
 *   Send quote         → navTo('p-quotes')    (screen 15, Quote builder)
 *   Open Photo Studio  → navTo('photostudio') (AI Photo Studio)
 *   Projects (breadcrumb) → back to this screen's project list
 *   Export CSV         → the shell action engine's real file download (window.SV_act + rows)
 *   Row click          → the shell's detail drawer with the real cells
 */

interface Project {
  id: string;
  client_id: string | null;
  client_name: string | null;
  name: string | null;
  product_kind: string | null;
  status: string | null;
  created_at: string | null;
  updated_at: string | null;
}
interface Proof {
  id: string;
  project_id: string | null;
  version: number;
  status: string | null;
  created_at: string | null;
}
interface Quote {
  id: string;
  project_id: string | null;
  version: number;
  status: string | null;
}
interface Job {
  order_id: string;
  order_no: string | null;
  status: string | null;
  project_id: string | null;
  job_count: number;
}
interface Client {
  id: string;
  name: string;
  school_code: string;
}
interface RosterClass {
  class_id: string;
  class_name: string;
  student_count: string | number;
}
interface StudentRow {
  id: string;
  admission_no: string;
  roll_no?: string | number | null;
  full_name: string;
  class_id?: string | null;
  status?: string | null;
  profile?: unknown;
  custom_fields?: unknown;
}
interface PhotoRow {
  id: string;
  match_key: string | null;
  ai_status: string | null;
  review_status: string | null;
}
interface ChangeRow {
  id: string;
  proof_id: string | null;
  reason: string | null;
  scope: string | null;
  status: string | null;
  decision_at: string | null;
}

type PhotoState = 'approved' | 'review' | 'processing' | 'failed' | 'none';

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

type Tab = 'all' | 'review' | 'changes' | 'inactive';

/** Prototype strip, verbatim order (:48-54). */
const STAGES = [
  'Data collected',
  'Verified and locked',
  'Design',
  'Proof with Principal',
  'Quote accepted',
  'Print order',
  'Production',
] as const;

const PAGE = 10;

const PHOTO_LABEL: Record<PhotoState, string> = {
  approved: 'Approved',
  review: 'Needs review',
  processing: 'Processing',
  failed: 'Failed',
  none: 'No photo',
};

const PHOTO_CHIP: Record<PhotoState, string> = {
  approved: 'chip success',
  review: 'chip warn',
  processing: 'chip info',
  failed: 'chip danger',
  none: 'chip',
};

function fmtDay(ts: string | null | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

/** The prototype shows a project code (PRJ-000123); the API returns a uuid only. */
function shortId(id: string): string {
  return id.slice(0, 8).toUpperCase();
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase();
}

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** students.profile is either an object (dob / blood group) or a bare photo path string. */
function profilePhoto(profile: unknown, custom: unknown): string | null {
  const p = asRecord(profile);
  const c = asRecord(custom);
  const cand = p?.photo_url ?? p?.photoUrl ?? c?.photo_url ?? (typeof profile === 'string' ? profile : null);
  if (typeof cand !== 'string' || !cand) return null;
  return /^https?:\/\//i.test(cand) ? cand : null; // a local device path is not a URL → no <img>
}

function profileFact(profile: unknown, custom: unknown, key: string): string {
  const p = asRecord(profile);
  const c = asRecord(custom);
  const v = p?.[key] ?? c?.[key];
  return typeof v === 'string' && v.trim() ? v.trim() : '—';
}

function q(v: string | number | null | undefined): string {
  return '"' + String(v ?? '').replace(/\s+/g, ' ').replace(/"/g, '""') + '"';
}

export default function SvV2Screen05({
  onNav,
  onSheet,
}: {
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [proofs, setProofs] = useState<Proof[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [vendorName, setVendorName] = useState<string | null>(null);

  const [changeReqs, setChangeReqs] = useState<ChangeRow[] | null>(null);
  const [changeReason, setChangeReason] = useState<string | null>(null);

  /** null = the screen's project list (the prototype's "Projects /" breadcrumb target). */
  const [picked, setPicked] = useState<string | null>(null);
  const [wsLoading, setWsLoading] = useState(false);
  const [roster, setRoster] = useState<RosterClass[] | null>(null);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [templates, setTemplates] = useState<number | null>(null);

  const [tab, setTab] = useState<Tab>('all');
  const [classId, setClassId] = useState<string>('');
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ------------------------------- read: scope ------------------------------- */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in. Sign in again to load your project workspace.');
      setLoading(false);
      return;
    }
    let dead = false;

    (async () => {
      const [pj, pr, jb, qt, cl, pf, cr] = await Promise.allSettled([
        subVendorApi.projects(token),
        subVendorApi.proofs(token),
        subVendorApi.printJobs(token),
        subVendorApi.quotes(token),
        subVendorApi.listClients(token),
        subVendorApi.profile(token),
        svFinanceApi.designChangeRequests(token),
      ]);
      if (dead) return;

      if (pj.status === 'fulfilled') {
        const list = (pj.value.data ?? []) as Project[];
        setProjects(list);
        setPicked((prev) => prev ?? (list[0]?.id ?? null));
      } else {
        setError(pj.reason instanceof Error ? pj.reason.message : 'GET /vendor/projects failed');
      }
      if (pr.status === 'fulfilled') setProofs((pr.value.data ?? []) as Proof[]);
      if (jb.status === 'fulfilled') setJobs((jb.value.data ?? []) as Job[]);
      if (qt.status === 'fulfilled') setQuotes((qt.value.data ?? []) as Quote[]);
      if (cl.status === 'fulfilled') setClients((cl.value.data ?? []) as Client[]);
      if (pf.status === 'fulfilled') {
        const d = pf.value as { data?: { vendor?: { name?: string | null } } };
        setVendorName(d?.data?.vendor?.name ?? null);
      }
      if (cr.status === 'fulfilled') setChangeReqs((cr.value.data ?? []) as unknown as ChangeRow[]);
      else setChangeReason(cr.reason instanceof Error ? cr.reason.message : 'GET /api/change-requests unavailable');

      setLoading(false);
    })();

    return () => {
      dead = true;
    };
  }, []);

  /* --------------------------- read: the selected project --------------------------- */
  useEffect(() => {
    if (!picked) return;
    const token = getToken();
    const project = projects.find((p) => p.id === picked);
    const clientId = project?.client_id ?? null;
    setTab('all');
    setClassId('');
    setPage(0);
    if (!token || !clientId) {
      setRoster(null);
      setStudents([]);
      setPhotos([]);
      setTemplates(null);
      setWsLoading(false);
      return;
    }
    let dead = false;
    setWsLoading(true);

    (async () => {
      const [rc, st, ph, tp] = await Promise.allSettled([
        subVendorApi.rosterCounts(token, clientId),
        subVendorApi.listStudents(token, clientId),
        subVendorApi.listPhotos(token, clientId),
        subVendorApi.clientTemplates(token, clientId),
      ]);
      if (dead) return;
      setRoster(rc.status === 'fulfilled' ? ((rc.value.data ?? []) as RosterClass[]) : null);
      setStudents(st.status === 'fulfilled' ? ((st.value.data ?? []) as unknown as StudentRow[]) : []);
      setPhotos(ph.status === 'fulfilled' ? ((ph.value.data ?? []) as unknown as PhotoRow[]) : []);
      setTemplates(tp.status === 'fulfilled' ? (tp.value.data ?? []).length : null);
      setWsLoading(false);
    })();

    return () => {
      dead = true;
    };
  }, [picked, projects]);

  const project = useMemo(() => projects.find((p) => p.id === picked) ?? null, [projects, picked]);

  /* ------------------------------- derived facts ------------------------------- */
  const projectProofs = useMemo(
    () => proofs.filter((p) => p.project_id === picked).sort((a, b) => b.version - a.version),
    [proofs, picked],
  );
  const projectQuotes = useMemo(
    () => quotes.filter((x) => x.project_id === picked).sort((a, b) => b.version - a.version),
    [quotes, picked],
  );
  const projectJobs = useMemo(() => jobs.filter((j) => j.project_id === picked), [jobs, picked]);

  const classNames = useMemo(() => {
    const m = new Map<string, string>();
    (roster ?? []).forEach((c) => m.set(c.class_id, c.class_name));
    return m;
  }, [roster]);

  const photoByKey = useMemo(() => {
    const m = new Map<string, PhotoRow>();
    photos.forEach((p) => {
      if (p.match_key) m.set(String(p.match_key).trim().toLowerCase(), p);
    });
    return m;
  }, [photos]);

  const photoState = useCallback(
    (photo: PhotoRow | undefined): PhotoState => {
      if (!photo) return 'none';
      const ai = (photo.ai_status ?? '').toLowerCase();
      if (ai === 'failed') return 'failed';
      if (ai === 'queued' || ai === 'processing') return 'processing';
      if ((photo.review_status ?? '').toLowerCase() === 'approved') return 'approved';
      return 'review';
    },
    [],
  );

  /** Roster rows with the real photo match. photo_assets.match_key holds EITHER the
   *  student id (bulk-match writes the uuid) or the admission number, so both keys are
   *  tried — never a guess, the same two keys students.service.ts:217 uses. */
  const rows = useMemo(() => {
    return students.map((s) => {
      const byAdm = photoByKey.get(String(s.admission_no ?? '').trim().toLowerCase());
      const byId = photoByKey.get(String(s.id).trim().toLowerCase());
      const photo = byAdm ?? byId;
      const st = photoState(photo);
      return {
        ...s,
        photo: photo ?? null,
        photoState: st,
        className: s.class_id ? (classNames.get(s.class_id) ?? '—') : '—',
        avatar: profilePhoto(s.profile, s.custom_fields),
        dob: profileFact(s.profile, s.custom_fields, 'dob'),
        blood: profileFact(s.profile, s.custom_fields, 'blood_group'),
        active: (s.status ?? 'active').toLowerCase() === 'active',
      };
    });
  }, [students, photoByKey, photoState, classNames]);

  const counts = useMemo(() => {
    const review = rows.filter((r) => r.photoState === 'review' || r.photoState === 'processing' || r.photoState === 'failed');
    const inactive = rows.filter((r) => !r.active);
    const approved = rows.filter((r) => r.photoState === 'approved').length;
    const classCount = roster && roster.length ? roster.length : 0;
    const total = classCount ? sumRoster({ data: roster ?? [] }) : rows.length;
    return { review: review.length, inactive: inactive.length, approved, classCount, total };
  }, [rows, roster]);

  const visible = useMemo(() => {
    const base = classId ? rows.filter((r) => r.class_id === classId) : rows;
    if (tab === 'review') {
      return base.filter((r) => r.photoState === 'review' || r.photoState === 'processing' || r.photoState === 'failed');
    }
    if (tab === 'inactive') return base.filter((r) => !r.active);
    if (tab === 'changes') return [];
    return base;
  }, [rows, classId, tab]);

  const pageRows = useMemo(() => visible.slice(page * PAGE, page * PAGE + PAGE), [visible, page]);
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE));

  /* ------------------------------ stage strip state ------------------------------ */
  const done = useMemo(() => {
    const productionDone = projectJobs.some((j) =>
      ['released', 'in_production', 'production', 'printing', 'dispatched', 'completed', 'closed'].includes(
        (j.status ?? '').toLowerCase(),
      ),
    );
    return [
      counts.total > 0 || rows.length > 0,
      false, // no vendor-scoped verify/lock read exists → never claimed
      (templates ?? 0) > 0,
      projectProofs.length > 0,
      projectQuotes.some((x) => (x.status ?? '').toLowerCase() === 'accepted'),
      projectJobs.length > 0,
      productionDone,
    ];
  }, [counts.total, rows.length, templates, projectProofs, projectQuotes, projectJobs]);

  /**
   * The stage the project is working on = one past the furthest stage the real records
   * prove. The prototype's "Verified and locked" step can never be proven (no vendor
   * read for lock state), so it must not pin the pointer there — it stays an outline
   * step with a "—" sub-line and the footer says why.
   */
  const current = useMemo(() => {
    const lastDone = done.reduce((acc, d, i) => (d ? i : acc), -1);
    if (lastDone < 0) return 0;
    return Math.min(lastDone + 1, STAGES.length - 1);
  }, [done]);

  const stageSub = useMemo(() => {
    const latestProof = projectProofs[0];
    const latestQuote = projectQuotes[0];
    return [
      counts.total ? `${counts.total.toLocaleString('en-IN')} students` : '—',
      '—', // no vendor read for verify/lock
      templates == null ? '—' : `${templates} template${templates === 1 ? '' : 's'}`,
      latestProof ? `v${latestProof.version} · ${latestProof.status ?? '—'}` : 'Not sent',
      latestQuote ? `v${latestQuote.version} · ${latestQuote.status ?? '—'}` : 'Not sent',
      projectJobs.length ? projectJobs.map((j) => j.order_no ?? shortId(j.order_id)).join(', ') : '—',
      projectJobs.length ? (projectJobs[0].status ?? '—') : '—',
    ];
  }, [counts.total, templates, projectProofs, projectQuotes, projectJobs]);

  /* ------------------------------- CSV / drawer ------------------------------- */
  const csv = useMemo(() => {
    const head = ['Photo', 'Student', 'Adm. no.', 'Class', 'Roll', 'Blood', 'DOB', 'Photo status', 'Status'];
    const body = visible.map((r) =>
      [
        r.avatar ?? '',
        r.full_name,
        r.admission_no,
        r.className,
        r.roll_no ?? '',
        r.blood,
        r.dob,
        PHOTO_LABEL[r.photoState],
        r.active ? 'active' : (r.status ?? 'inactive'),
      ]
        .map(q)
        .join(','),
    );
    return [head.map(q).join(','), ...body].join('\n');
  }, [visible]);

  const openDrill = useCallback(
    (r: (typeof rows)[number]) => {
      (window as unknown as DrillHook).SV_openDrill?.({
        route: 'p-projects',
        entity: 'Student',
        id: r.admission_no,
        title: r.full_name,
        heads: ['Student', 'Adm. no.', 'Class', 'Roll', 'Blood · DOB', 'Photo status'],
        cells: [
          r.full_name,
          r.admission_no,
          r.className,
          r.roll_no == null ? '—' : String(r.roll_no),
          `${r.blood} · ${r.dob}`,
          PHOTO_LABEL[r.photoState],
        ],
        chips: [PHOTO_LABEL[r.photoState]],
      });
    },
    [],
  );

  const clientName = useMemo(() => {
    if (!project) return null;
    return project.client_name ?? clients.find((c) => c.id === project.client_id)?.name ?? null;
  }, [project, clients]);

  /* --------------------------------- project list --------------------------------- */
  if (!picked) {
    return (
      <div>
        <div className="page-head">
          <div>
            <h1>Projects</h1>
            <p>
              One ID-card project per school. Open one to see its students, photos, quote and stage.
              {loading ? ' Loading…' : ` ${projects.length} project${projects.length === 1 ? '' : 's'} under your own schools.`}
            </p>
          </div>
        </div>

        {error && (
          <div className="banner warn" style={{ marginTop: 16 }}>
            <Icon name="alert" size={18} />
            <div className="grow">{error}</div>
          </div>
        )}

        {loading ? (
          <section className="card" style={{ marginTop: 18 }}>
            <div className="empty">
              <Icon name="layers" size={36} />
              <div className="empty-title">Loading your projects…</div>
              <div>GET /vendor/projects</div>
            </div>
          </section>
        ) : projects.length === 0 ? (
          <section className="card" style={{ marginTop: 18 }}>
            <div className="empty">
              <Icon name="layers" size={36} />
              <div className="empty-title">No projects yet</div>
              <div>
                GET /vendor/projects returned no project for the schools you own or service (C53) — a real empty
                list, not a sample.
              </div>
            </div>
          </section>
        ) : (
          <div style={{ display: 'grid', gap: 12, marginTop: 18 }}>
            {projects.map((p) => {
              const pProofs = proofs.filter((x) => x.project_id === p.id);
              const pJobs = jobs.filter((x) => x.project_id === p.id);
              const idx = pJobs.length ? 5 : pProofs.length ? 3 : p.status === 'active' ? 0 : 0;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-a11="1"
                  className="card"
                  onClick={() => setPicked(p.id)}
                  style={{
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 14,
                    padding: '16px 18px',
                    cursor: 'pointer',
                    width: '100%',
                  }}
                >
                  <span
                    className="sv-dash-ic info"
                    style={{ width: 40, height: 40, borderRadius: 12, display: 'grid', placeItems: 'center', flex: '0 0 auto' }}
                  >
                    <Icon name="layers" size={18} />
                  </span>
                  <span style={{ minWidth: 0, flex: 1 }}>
                    <span style={{ display: 'block', fontWeight: 700 }}>
                      {p.client_name ?? '—'} · {p.name ?? '—'}
                    </span>
                    <span className="cell-sub" style={{ display: 'block' }}>
                      <span className="sv-mono">{shortId(p.id)}</span> · {p.product_kind ?? '—'} · updated{' '}
                      {fmtDay(p.updated_at)}
                    </span>
                  </span>
                  <span className="chip primary">{STAGES[idx]}</span>
                  <Icon name="chevronRight" size={16} />
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* -------------------------------- workspace --------------------------------- */
  return (
    <div className="sv-project">
      {error && (
        <div className="banner warn" style={{ marginBottom: 16 }}>
          <Icon name="alert" size={18} />
          <div className="grow">{error}</div>
        </div>
      )}

      {/* head — prototype :29-44 */}
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--on-surface-variant)' }}>
            <button
              type="button"
              data-a11="1"
              onClick={() => setPicked(null)}
              style={{ background: 'none', border: 0, padding: 0, color: 'inherit', cursor: 'pointer', font: 'inherit' }}
            >
              Projects
            </button>
            <span>/</span>
            <span className="sv-mono">{project ? shortId(project.id) : '—'}</span>
          </div>
          <h1 style={{ marginTop: 6 }}>
            {clientName ?? '—'} · {project?.name ?? '—'}
          </h1>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            <span className={`chip ${done.every(Boolean) ? 'success' : 'primary'}`}>
              {STAGES[current]}
              {stageSub[current] && stageSub[current] !== '—' ? ` · ${stageSub[current]}` : ''}
            </span>
            <span className="chip">{vendorName ? `Owner: ${vendorName}` : 'Owner: —'}</span>
            <span className="chip">Servicing: {vendorName ?? '—'}</span>
            {/* the prototype shows "Due 6 Dec"; no due-date column exists on a vendor project */}
            <span className="chip" title="No due-date column is returned by GET /vendor/projects">
              Due —
            </span>
          </div>
        </div>
        <div className="head-actions">
          <button type="button" className="btn btn-outline btn-sm" data-a11="1" onClick={() => onNav('import')}>
            <Icon name="upload" size={16} />
            Import data
          </button>
          <button type="button" className="btn btn-primary btn-sm" data-a11="1" onClick={() => onNav('p-quotes')}>
            <Icon name="receipt" size={16} />
            Send quote
          </button>
        </div>
      </div>

      {/* stage strip — prototype :46-56 */}
      <section className="card" style={{ padding: '20px 24px', marginTop: 18 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
          {STAGES.map((label, i) => {
            const isDone = done[i];
            const isCur = i === current;
            return (
              <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 110 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: '50%',
                      flex: '0 0 auto',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxSizing: 'border-box',
                      background: isDone ? 'var(--primary)' : 'var(--surface)',
                      border: isDone
                        ? '1px solid var(--primary)'
                        : `2${isCur ? '.5' : ''}px solid ${isCur ? 'var(--primary)' : 'var(--outline-variant)'}`,
                      color: isDone ? 'var(--on-primary)' : 'transparent',
                      boxShadow: isCur ? '0 0 0 4px var(--primary-container)' : 'none',
                    }}
                  >
                    <Icon name="check" size={13} />
                  </span>
                  <span
                    style={{
                      flex: 1,
                      height: 2,
                      background: i < current ? 'var(--primary)' : 'var(--outline-variant)',
                    }}
                  />
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: isCur ? 700 : isDone ? 700 : 600,
                    color: isCur ? 'var(--primary)' : isDone ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                  }}
                >
                  {label}
                </div>
                <div style={{ fontSize: 12, color: 'var(--on-surface-variant)' }}>
                  {wsLoading && i === 0 ? 'Loading…' : stageSub[i]}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* KPI cards — prototype :58-63 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: 16,
          marginTop: 18,
        }}
      >
        <div className="card" style={{ padding: 18 }}>
          <div className="lbl" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
            Students
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>
            {wsLoading ? '—' : counts.total.toLocaleString('en-IN')}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 2 }}>
            {counts.classCount} classes · groups —
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div className="lbl" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
            Photos approved
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
            <span style={{ fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
              {wsLoading ? '—' : counts.approved.toLocaleString('en-IN')}
            </span>
            <span style={{ fontSize: 13, color: 'var(--on-surface-variant)' }}>
              / {counts.total.toLocaleString('en-IN')}
            </span>
          </div>
          <div
            style={{
              height: 6,
              borderRadius: 99,
              background: 'var(--surface-container)',
              marginTop: 10,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${counts.total ? Math.round((counts.approved / counts.total) * 100) : 0}%`,
                height: '100%',
                background: 'var(--primary)',
                borderRadius: 99,
              }}
            />
          </div>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div className="lbl" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
            Needs review
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8, color: 'var(--warn)', fontVariantNumeric: 'tabular-nums' }}>
            {wsLoading ? '—' : counts.review.toLocaleString('en-IN')}
          </div>
          <button
            type="button"
            data-a11="1"
            onClick={() => onNav('photostudio')}
            style={{
              background: 'none',
              border: 0,
              padding: 0,
              marginTop: 2,
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--primary)',
              cursor: 'pointer',
              font: 'inherit',
            }}
          >
            Open Photo Studio →
          </button>
        </div>

        <div className="card" style={{ padding: 18 }}>
          <div className="lbl" style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--on-surface-variant)' }}>
            Change requests
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, marginTop: 8, fontVariantNumeric: 'tabular-nums' }}>
            {changeReqs ? changeReqs.length.toLocaleString('en-IN') : '—'}
          </div>
          <div style={{ fontSize: 12, color: 'var(--on-surface-variant)', marginTop: 2 }}>
            {changeReqs ? 'after Verify and Lock' : changeReason ? 'read unavailable — see the tab' : '—'}
          </div>
        </div>
      </div>

      {/* student card — prototype :65-82 */}
      <section className="card" style={{ marginTop: 18, overflow: 'hidden' }}>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 12,
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: 16,
          }}
        >
          <div style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 12, background: 'var(--surface-container)' }}>
            {(
              [
                { id: 'all' as Tab, label: `All students ${rows.length}` },
                { id: 'review' as Tab, label: `Needs review ${counts.review}` },
                { id: 'changes' as Tab, label: `Change requests ${changeReqs ? changeReqs.length : '—'}` },
                { id: 'inactive' as Tab, label: `Inactive ${counts.inactive}` },
              ]
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                data-a11="1"
                aria-pressed={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setPage(0);
                }}
                style={{
                  padding: '7px 12px',
                  borderRadius: 9,
                  border: 0,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 600,
                  background: tab === t.id ? 'var(--surface)' : 'transparent',
                  boxShadow: tab === t.id ? 'var(--elev-1)' : 'none',
                  color: tab === t.id ? 'var(--on-surface)' : 'var(--on-surface-variant)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <label className="chip" style={{ height: 36, padding: '0 12px', borderRadius: 10, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 13 }}>Class:</span>
              <select
                aria-label="Filter by class"
                value={classId}
                onChange={(e) => {
                  setClassId(e.target.value);
                  setPage(0);
                }}
                style={{ border: 0, background: 'transparent', font: 'inherit', fontSize: 13, color: 'inherit' }}
              >
                <option value="">All classes</option>
                {(roster ?? []).map((c) => (
                  <option key={c.class_id} value={c.class_id}>
                    {c.class_name} ({c.student_count})
                  </option>
                ))}
              </select>
            </label>
            <span className="chip" style={{ height: 36, padding: '0 12px', borderRadius: 10 }} title="Students carry no group field in the API">
              Group: —
            </span>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              data-a11="1"
              onClick={() =>
                window.SV_act?.('Export students', `${clientName ?? 'project'} · ${tab}`, undefined, csv)
              }
            >
              <Icon name="download" size={16} />
              Export CSV
            </button>
          </div>
        </div>

        {tab === 'changes' ? (
          <div style={{ padding: '4px 16px 18px' }}>
            {changeReqs === null ? (
              <div className="sv-note-box">
                <Icon name="alert" size={18} />
                <div>
                  <b>Change requests are not readable with this login.</b>
                  <br />
                  GET /api/change-requests answered: {changeReason ?? 'unavailable'}. The route exists and is
                  vendor-scoped (design.controller.ts:92), but the role needs the <code>design.change.list</code>{' '}
                  grant — a backend RBAC task, not a UI choice. Nothing is shown here instead of the rows.
                </div>
              </div>
            ) : changeReqs.length === 0 ? (
              <div className="empty" style={{ padding: 24 }}>
                <Icon name="checkCircle" size={36} />
                <div className="empty-title">No change requests</div>
                <div>GET /api/change-requests returned an empty list for your scope.</div>
              </div>
            ) : (
              <>
                <div className="table-wrap">
                  <table className="data" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th>Change request</th>
                        <th>Proof</th>
                        <th>Scope</th>
                        <th>Status</th>
                        <th>Decided</th>
                      </tr>
                    </thead>
                    <tbody>
                      {changeReqs.map((c) => (
                        <tr key={c.id}>
                          <td>
                            <div className="cell-main">{c.reason ?? '—'}</div>
                            <div className="cell-sub sv-mono">{c.id}</div>
                          </td>
                          <td className="cell-sub sv-mono">{c.proof_id ? shortId(c.proof_id) : '—'}</td>
                          <td className="cell-sub">{c.scope ?? '—'}</td>
                          <td>
                            <span className="chip">{c.status ?? '—'}</span>
                          </td>
                          <td className="cell-sub num">{fmtDay(c.decision_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="sv2-note" style={{ margin: '10px 0 0' }}>
                  These rows are real, but GET /api/change-requests returns <code>proof_id</code> only — no{' '}
                  <code>project_id</code> — so they cannot be attached to this project yet. Backend task: add the
                  project to that response.
                </p>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="data" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Photo</th>
                    <th>Student</th>
                    <th>Adm. no.</th>
                    <th>Class · Roll</th>
                    <th>Blood · DOB</th>
                    <th>Photo status</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((r) => (
                    <tr key={r.id} onClick={() => openDrill(r)} style={{ cursor: 'pointer' }}>
                      <td>
                        {r.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={r.avatar}
                            alt={r.full_name}
                            width={36}
                            height={36}
                            style={{ width: 36, height: 36, borderRadius: 9, objectFit: 'cover' }}
                          />
                        ) : (
                          <span
                            className="av"
                            aria-hidden="true"
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 9,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: 'var(--surface-container)',
                              color: 'var(--on-surface-variant)',
                              fontWeight: 700,
                              fontSize: 12,
                            }}
                          >
                            {initials(r.full_name)}
                          </span>
                        )}
                      </td>
                      <td className="cell-main">{r.full_name}</td>
                      <td className="sv-mono cell-sub">{r.admission_no}</td>
                      <td>
                        {r.className} · {r.roll_no == null || r.roll_no === '' ? '—' : r.roll_no}
                      </td>
                      <td className="cell-sub">
                        {r.blood} · {r.dob}
                      </td>
                      <td>
                        <span className={PHOTO_CHIP[r.photoState]}>{PHOTO_LABEL[r.photoState]}</span>
                      </td>
                    </tr>
                  ))}
                  {!wsLoading && visible.length === 0 && (
                    <tr>
                      <td colSpan={6} className="cell-sub" style={{ padding: 16 }}>
                        {rows.length === 0
                          ? 'GET /clients/:id/students returned no student for this project’s school — a real empty roster, not a sample.'
                          : tab === 'review'
                            ? 'No photo on this school is waiting for review (GET /clients/:id/photos).'
                            : tab === 'inactive'
                              ? 'Every student on this roster is active.'
                              : `No student matches this class filter.`}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                flexWrap: 'wrap',
                padding: '12px 16px',
                fontSize: 13,
                color: 'var(--on-surface-variant)',
              }}
            >
              <span className="num">
                {wsLoading
                  ? 'Loading roster…'
                  : visible.length === 0
                    ? 'Showing 0 of 0'
                    : `Showing ${page * PAGE + 1}–${Math.min(visible.length, page * PAGE + PAGE)} of ${visible.length}${
                        classId ? ` in ${classNames.get(classId) ?? '—'}` : ''
                      }`}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  data-a11="1"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  Prev
                </button>
                <span className="num">
                  {page + 1} / {pageCount}
                </span>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  data-a11="1"
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                >
                  Next
                </button>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Icon name="lock" size={14} />
                  Class lock state is not returned by any vendor read yet
                </span>
              </span>
            </div>
          </>
        )}
      </section>

      {/* honest footer — what is real, what is absent */}
      <p className="sv2-note" style={{ marginTop: 14 }}>
        Every number here is a real vendor-scoped read: GET /vendor/projects · /vendor/proofs · /vendor/quotes ·
        /vendor/print-jobs · /clients · /clients/:id/students/roster-counts · /clients/:id/students ·
        /clients/:id/photos · /clients/:id/templates · /vendor/profile. The prototype’s project code (PRJ-000123),
        due date, student groups and the “Verified and locked” step are not returned by any of those endpoints, so
        they render “—”; blood group and DOB appear only where the school supplied them in the student profile.
        Photo status is derived from <code>photo_assets</code> matched by <code>match_key</code> (student id or
        admission number).
      </p>
    </div>
  );
}
