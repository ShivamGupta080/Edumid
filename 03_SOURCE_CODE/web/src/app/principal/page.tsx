'use client';

/**
 * Principal console — the active screen (driven by the rail section in
 * console-context).
 *
 * Faithful port of the approved prototype's operational screens:
 *   02_DESIGN/Mobile_Design/principal_app_prototype.html — screenPrincipal
 *   (Home KPI dashboard), screenDataHome/Data, screenAttendance,
 *   screenProofs (Correction requests), screenOrders, screenDelivery,
 *   screenReprints, screenComplaints. Same class names as the verbatim CSS.
 *
 * DATA CONTRACT — real backend or honest-empty, NEVER a mock number:
 *   Every figure is derived from the live school-scoped API via principalApi
 *   (src/lib/api.ts). Where the backend has no endpoint for a prototype metric
 *   (active projects, per-class attendance series, orders/delivery/transport
 *   for the school_admin role), the tile renders an honest "—" / "No data"
 *   state instead of a fabricated value. The prototype's demo numbers (431
 *   students, 3 projects, Dr. Rajesh Khanna, …) are deliberately NOT shown.
 *
 * The rail is a VIEW control only — every figure is scoped server-side by the
 * backend to the signed-in principal's own school.
 */

import { useMemo, useState } from 'react';
import Icon from '@/components/Icon';
import { usePrincipal, usePrincipalData } from './principal-data';
import type { SectionKey } from './console-context';
import { Studio, Projects } from './studio';
import { Store } from './store';
import { NewStudent } from './newstudent';

/* ---------- tiny presentational helpers (prototype's own classes) ---------- */

function ScreenHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="screen-head">
      <h2 className="headline-small sh-title">{title}</h2>
      {children}
    </div>
  );
}

/** An honest-empty tile value: the real figure, or "—" when the backend has none. */
function Val({ n, suffix }: { n: number | null | undefined; suffix?: string }) {
  if (n === null || n === undefined) return <span className="st-val">—</span>;
  return (
    <span className="st-val">
      {n}
      {suffix}
    </span>
  );
}

function Empty({ icon, title, note }: { icon: string; title: string; note?: string }) {
  return (
    <div className="empty-state">
      <div className="es-ic">
        <Icon name={icon} />
      </div>
      <h3>{title}</h3>
      {note ? <p>{note}</p> : null}
    </div>
  );
}

function Note({ icon, children }: { icon: string; children: React.ReactNode }) {
  return (
    <div className="campus-note">
      <Icon name={icon} />
      <div>{children}</div>
    </div>
  );
}

/* ---------- HOME (screenPrincipal) ---------- */

function Home() {
  const { setSection } = usePrincipal();
  const data = usePrincipalData();
  const ov = data?.overview;

  const students = data?.students?.length ?? 0;
  const classes = data?.classes?.length ?? 0;
  const teachers = data?.teachers?.length ?? 0;
  const staff = data?.staff?.length ?? 0;
  const openComplaints = data?.complaints?.length ?? 0;
  const pendingProofs = data?.proofs?.length ?? 0;
  const pendingReprints = data?.reprints?.length ?? 0;

  // attendanceToday is a single live figure from /school/overview (or null).
  const att = ov?.attendanceToday ?? null;
  const attPct = att && typeof att.pct === 'number' ? att.pct : null;

  // active projects: no school-scoped endpoint in this phase → honest-empty.
  const activeProjects = null;

  const stat = (icon: string, val: number | null, label: string, act: SectionKey) => (
    <div className="stat-card tap" role="button" tabIndex={0} onClick={() => setSection(act)}>
      <div className="st-ic">
        <Icon name={icon} />
      </div>
      <Val n={val} />
      <div className="st-label">{label}</div>
      <span className="st-chev">
        <Icon name="chevronRight" size={16} />
      </span>
    </div>
  );

  const sn = (icon: string, val: number | string, label: string, act?: SectionKey) => (
    <button
      className="snap-tile"
      onClick={act ? () => setSection(act) : undefined}
      aria-label={`${label}: ${val}`}
    >
      <span className="sn-ic">
        <Icon name={icon} />
      </span>
      <div>
        <div className="sn-val">{val}</div>
        <div className="sn-lab">{label}</div>
      </div>
      <span className="sn-chev">
        <Icon name="chevronRight" size={16} />
      </span>
    </button>
  );

  const queue = [
    { t: 'Correction request pending', n: pendingProofs, icon: 'clipboardCheck', act: 'proofs' as SectionKey, sub: 'C36 · default final approver' },
    { t: 'Reprints with you', n: pendingReprints, icon: 'refresh', act: 'reprints' as SectionKey, sub: 'C25 · final approval' },
    { t: 'Delivery discrepancies', n: null as number | null, icon: 'truck', act: 'delivery' as SectionKey, sub: 'C26 · receipt confirm' },
    { t: 'Open complaints', n: openComplaints, icon: 'octagonAlert', act: 'complaints' as SectionKey, sub: 'C37 · SLA aware' },
  ];

  const quick: { act: SectionKey; icon: string; title: string; sub: string }[] = [
    { act: 'attendance', icon: 'calendar', title: 'Attendance', sub: 'Monitor + override (C34)' },
    { act: 'datahome', icon: 'users', title: 'School Data', sub: `${students} enrolled` },
    { act: 'orders', icon: 'printer', title: 'Order progress', sub: 'Production summary' },
    { act: 'delivery', icon: 'truck', title: 'Delivery', sub: 'Sign-off (C26)' },
    { act: 'reprints', icon: 'refresh', title: 'Reprints', sub: `${pendingReprints} to approve` },
    { act: 'complaints', icon: 'octagonAlert', title: 'Complaints', sub: 'SLA aware (C37)' },
  ];

  return (
    <section className="screen" data-screen="principal">
      <div className="content">
        {/* profile card — real auth user (NOT the prototype's demo principal) */}
        <div className="p-hero">
          <div className="pr-avatar pr-hero-avatar">
            {(ov?.principalName || 'P').slice(0, 1).toUpperCase()}
          </div>
          <div style={{ position: 'relative', zIndex: 1, minWidth: 0 }}>
            <div className="hero-name">{ov?.principalName || 'Principal'}</div>
            <div className="hero-sub">Principal · School Admin</div>
            <div className="hero-sub" style={{ opacity: 0.75 }}>
              {ov?.academicYear ? `Academic Year ${ov.academicYear}` : 'Academic Year —'}
            </div>
            <span className="hero-tag">
              <Icon name="shieldCheck" size={14} /> {ov?.schoolName || 'School'}
            </span>
          </div>
        </div>

        {/* KPI cards — real counts, honest "—" where no endpoint */}
        <div className="stat-grid" style={{ marginTop: 16 }}>
          {stat('clipboardList', activeProjects, 'Active projects', 'projects')}
          {stat('users', students, 'Students (school)', 'datahome')}
          {stat('octagonAlert', openComplaints, 'Open complaints', 'complaints')}
        </div>

        <ScreenHead title="School snapshot">
          <span className="pill ok">
            <span className="dot" />
            {classes} classes
          </span>
        </ScreenHead>
        <div className="snap-grid">
          {sn('userCheck', teachers, 'Teachers', 'datahome')}
          {sn('badge', staff, 'School staff', 'datahome')}
          {sn('school', classes, 'Classes', 'datahome')}
          {sn('today', attPct === null ? '—' : `${attPct}%`, 'Attendance today', 'attendance')}
          {sn('clipboardCheck', pendingProofs, 'Proofs pending', 'proofs')}
          {sn('refresh', pendingReprints, 'Reprints pending', 'reprints')}
        </div>

        <ScreenHead title="Action needed">
          <button className="chip assist" onClick={() => setSection('proofs')}>
            Review all
          </button>
        </ScreenHead>
        <div className="card flat">
          {queue.map((q) => (
            <div className="list-item" key={q.t} onClick={() => setSection(q.act)}>
              <div className="li-lead">
                <Icon name={q.icon} />
              </div>
              <div className="li-body">
                <div className="li-title">{q.t}</div>
                <div className="li-sub">{q.sub}</div>
              </div>
              <div className="li-trail">
                <span className="badge">{q.n ?? '—'}</span>
                <Icon name="chevronRight" />
              </div>
            </div>
          ))}
        </div>

        <ScreenHead title="Quick actions" />
        <div className="quick-row">
          {quick.map((q) => (
            <button className="kpi-tile" key={q.title} onClick={() => setSection(q.act)}>
              <span className="kt-ic">
                <Icon name={q.icon} />
              </span>
              <span className="kt-title">{q.title}</span>
              <span className="kt-sub">{q.sub}</span>
            </button>
          ))}
        </div>

        <div className="two-col" style={{ marginTop: 20 }}>
          <div className="stack gap-12">
            <ScreenHead title="Attendance today">
              <button className="chip assist" onClick={() => setSection('attendance')}>
                <Icon name="barChart" size={16} /> Monitor
              </button>
            </ScreenHead>
            <div className="card flat">
              <div className="row" style={{ marginBottom: 8 }}>
                <span
                  className="li-lead"
                  style={{ width: 44, height: 44, background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)' }}
                >
                  <Icon name="today" />
                </span>
                <div style={{ flex: 1 }}>
                  <div className="big-num">
                    {attPct === null ? '—' : attPct}
                    {attPct === null ? '' : <small>%</small>}
                  </div>
                  <div className="body-small t-muted">
                    {att && typeof att.present === 'number' && typeof att.total === 'number'
                      ? `${att.present} of ${att.total} present`
                      : 'No attendance recorded today'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <Note icon="shield">
          <b>Multi-campus:</b> every count above is restricted to your authorized school. The
          consolidated multi-campus school-level view is not developed yet (PRS §15).
        </Note>
      </div>
    </section>
  );
}

/* ---------- DATA (screenDataHome) ---------- */

function DataHome() {
  const { search, setSection, setImportMode } = usePrincipal();
  const data = usePrincipalData();
  const [tab, setTab] = useState<'students' | 'classes' | 'teachers' | 'staff'>('students');

  const openNewStudent = (mode: 'single' | 'multi') => {
    setImportMode(mode);
    setSection('newstudent');
  };

  const q = search.trim().toLowerCase();
  const students = useMemo(() => {
    const rows = data?.students ?? [];
    if (!q) return rows;
    return rows.filter(
      (s) =>
        (s.fullName ?? '').toLowerCase().includes(q) ||
        (s.admissionNo ?? '').toLowerCase().includes(q),
    );
  }, [data?.students, q]);

  const counts = {
    students: data?.students?.length ?? 0,
    classes: data?.classes?.length ?? 0,
    teachers: data?.teachers?.length ?? 0,
    staff: data?.staff?.length ?? 0,
  };

  return (
    <section className="screen" data-screen="datahome">
      <div className="content">
        <div className="stat-grid">
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="users" />
            </div>
            <Val n={counts.students} />
            <div className="st-label">Students</div>
          </div>
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="school" />
            </div>
            <Val n={counts.classes} />
            <div className="st-label">Classes</div>
          </div>
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="userCheck" />
            </div>
            <Val n={counts.teachers} />
            <div className="st-label">Teachers</div>
          </div>
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="badge" />
            </div>
            <Val n={counts.staff} />
            <div className="st-label">Staff</div>
          </div>
        </div>

        <div className="chips" style={{ marginTop: 16 }}>
          {(['students', 'classes', 'teachers', 'staff'] as const).map((t) => (
            <button
              key={t}
              className={`chip${tab === t ? ' active' : ''}`}
              onClick={() => setTab(t)}
            >
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'students' ? (
          <div className="stack horiz wrap gap-8" style={{ marginTop: 12 }}>
            <button className="chip assist" onClick={() => openNewStudent('single')}>
              <Icon name="userPlus" size={16} /> Add student
            </button>
            <button className="chip assist" onClick={() => openNewStudent('multi')}>
              <Icon name="upload" size={16} /> Bulk import
            </button>
          </div>
        ) : null}

        <div className="card flat" style={{ marginTop: 12 }}>
          {tab === 'students' ? (
            students.length ? (
              students.map((s) => (
                <div className="list-item" key={s.id}>
                  <div className="li-lead">
                    <Icon name="user" />
                  </div>
                  <div className="li-body">
                    <div className="li-title">{s.fullName || '—'}</div>
                    <div className="li-sub">
                      {[s.admissionNo, s.className, s.rollNo != null ? `Roll ${s.rollNo}` : null]
                        .filter(Boolean)
                        .join(' · ') || '—'}
                    </div>
                  </div>
                  {s.status ? <span className="pill">{s.status}</span> : null}
                </div>
              ))
            ) : (
              <Empty icon="users" title="No students" note={q ? 'No match for your search' : 'No students enrolled yet'} />
            )
          ) : null}

          {tab === 'classes' ? data?.classes?.length ? (
            data.classes.map((c) => (
              <div className="list-item" key={c.id}>
                <div className="li-lead">
                  <Icon name="school" />
                </div>
                <div className="li-body">
                  <div className="li-title">{c.name}</div>
                  <div className="li-sub">{c.classScope || '—'}</div>
                </div>
                <div className="li-trail">{c.studentCount ?? '—'}</div>
              </div>
            ))
          ) : (
            <Empty icon="school" title="No classes" />
          ) : null}

          {tab === 'teachers' ? data?.teachers?.length ? (
            data.teachers.map((t) => (
              <div className="list-item" key={t.id}>
                <div className="li-lead">
                  <Icon name="userCheck" />
                </div>
                <div className="li-body">
                  <div className="li-title">{t.fullName || '—'}</div>
                  <div className="li-sub">{t.email || t.phone || '—'}</div>
                </div>
              </div>
            ))
          ) : (
            <Empty icon="userCheck" title="No teachers" />
          ) : null}

          {tab === 'staff' ? data?.staff?.length ? (
            data.staff.map((s) => (
              <div className="list-item" key={s.id}>
                <div className="li-lead">
                  <Icon name="badge" />
                </div>
                <div className="li-body">
                  <div className="li-title">{s.fullName || '—'}</div>
                  <div className="li-sub">{s.email || s.phone || '—'}</div>
                </div>
              </div>
            ))
          ) : (
            <Empty icon="badge" title="No staff" />
          ) : null}
        </div>

        <Note icon="lock">
          Roster is scoped to your school server-side (C23 · C28). DELETE is soft only (C6).
        </Note>
      </div>
    </section>
  );
}

/* ---------- ATTENDANCE (screenAttendance) — summary only (no series endpoint) ---------- */

function Attendance() {
  const data = usePrincipalData();
  const ov = data?.overview;
  const att = ov?.attendanceToday ?? null;
  const pct = att && typeof att.pct === 'number' ? att.pct : null;

  return (
    <section className="screen" data-screen="attendance">
      <div className="content">
        <div className="stat-grid">
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="today" />
            </div>
            <Val n={pct} suffix={pct === null ? '' : '%'} />
            <div className="st-label">Present today</div>
          </div>
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="users" />
            </div>
            <Val n={att?.present ?? null} />
            <div className="st-label">Present</div>
          </div>
          <div className="stat-card">
            <div className="st-ic">
              <Icon name="groups" />
            </div>
            <Val n={att?.total ?? null} />
            <div className="st-label">Total</div>
          </div>
        </div>

        {pct === null ? (
          <Empty
            icon="calendar"
            title="No attendance recorded"
            note="The school_admin role has no attendance-series endpoint yet, so no daily/class-wise trend can be shown. This is not a zero — it is an honest empty state."
          />
        ) : (
          <div className="card flat" style={{ marginTop: 16 }}>
            <div className="list-item">
              <div className="li-lead">
                <Icon name="info" />
              </div>
              <div className="li-body">
                <div className="li-title">Today's school-wide attendance</div>
                <div className="li-sub">
                  {att?.present} of {att?.total} present
                </div>
                </div>
            </div>
          </div>
        )}

        <Note icon="shield">
          Class-wise override + alerts (C34) open from a teacher/class context and are not part of
          this Phase A school-wide monitor.
        </Note>
      </div>
    </section>
  );
}

/* ---------- CORRECTION REQUESTS (screenProofs) ---------- */

function Proofs() {
  const { search } = usePrincipal();
  const data = usePrincipalData();
  const rows = data?.proofs ?? [];
  const q = search.trim().toLowerCase();
  const list = q
    ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q))
    : rows;

  return (
    <section className="screen" data-screen="proofs">
      <div className="content">
        <ScreenHead title="Pending sign-off">
          <span className="pill">
            <span className="dot" />
            {rows.length} request{rows.length === 1 ? '' : 's'}
          </span>
        </ScreenHead>

        {list.length ? (
          <div className="card flat">
            {list.map((r, i) => (
              <div className="list-item" key={(r.id as string) ?? i}>
                <div className="li-lead">
                  <Icon name="clipboardCheck" />
                </div>
                <div className="li-body">
                  <div className="li-title">
                    {(r.title as string) || (r.student_name as string) || (r.request_id as string) || 'Correction request'}
                  </div>
                  <span className="li-sub">
                    {[
                      (r.class_name as string) ?? (r.className as string),
                      (r.field as string),
                      (r.status as string),
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Awaiting final approval'}
                  </span>
                </div>
                <div className="li-trail">
                  <Icon name="chevronRight" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            icon="clipboardCheck"
            title="No correction requests"
            note="You are the default final approver (C36). New student-data correction requests appear here for sign-off."
          />
        )}
      </div>
    </section>
  );
}

/* ---------- ORDERS (screenOrders) — honest-empty (no endpoint) ---------- */

function Orders() {
  const { setStoreView } = usePrincipal();
  return (
    <section className="screen" data-screen="orders">
      <div className="content">
        <Empty
          icon="printer"
          title="No orders to show"
          note="Order progress for the school_admin role is not exposed by the backend yet, so this screen is intentionally empty rather than showing sample data."
        />
        <div className="stack horiz gap-8" style={{ marginTop: 16 }}>
          <button className="btn filled" onClick={() => setStoreView('gallery')}>
            <Icon name="store" size={16} /> Shop products
          </button>
          <button className="btn tonal" onClick={() => setStoreView('checkout')}>
            <Icon name="shoppingBag" size={16} /> View cart / checkout
          </button>
        </div>
        <p className="body-small t-muted" style={{ marginTop: 10 }}>
          Browse the published catalogue and raise an order from the e-commerce gallery.
        </p>
      </div>
    </section>
  );
}

/* ---------- DELIVERY (screenDelivery) — honest-empty (no endpoint) ---------- */

function Delivery() {
  return (
    <section className="screen" data-screen="delivery">
      <div className="content">
        <Empty
          icon="truck"
          title="No deliveries to acknowledge"
          note="Receipt acknowledgement (C26) has no school_admin endpoint yet. Discrepancies will surface here once dispatch is wired to the school console."
        />
      </div>
    </section>
  );
}

/* ---------- REPRINTS (screenReprints) ---------- */

function Reprints() {
  const { search } = usePrincipal();
  const data = usePrincipalData();
  const rows = data?.reprints ?? [];
  const q = search.trim().toLowerCase();
  const list = q ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q)) : rows;

  return (
    <section className="screen" data-screen="reprints">
      <div className="content">
        <ScreenHead title="Final approval (C25)">
          <span className="pill">
            <span className="dot" />
            {rows.length} request{rows.length === 1 ? '' : 's'}
          </span>
        </ScreenHead>
        {list.length ? (
          <div className="card flat">
            {list.map((r, i) => (
              <div className="list-item" key={(r.id as string) ?? i}>
                <div className="li-lead">
                  <Icon name="refresh" />
                </div>
                <div className="li-body">
                  <div className="li-title">
                    {(r.student_name as string) || (r.request_id as string) || 'Reprint request'}
                  </div>
                  <div className="li-sub">
                    {[(r.reason as string), (r.status as string)].filter(Boolean).join(' · ') || '—'}
                  </div>
                </div>
                <div className="li-trail">
                  <Icon name="chevronRight" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            icon="refresh"
            title="No reprint requests"
            note="Reprint requests awaiting the Principal's final approval (C25) will appear here."
          />
        )}
      </div>
    </section>
  );
}

/* ---------- COMPLAINTS (screenComplaints) ---------- */

function Complaints() {
  const { search } = usePrincipal();
  const data = usePrincipalData();
  const rows = data?.complaints ?? [];
  const q = search.trim().toLowerCase();
  const list = q ? rows.filter((r) => JSON.stringify(r).toLowerCase().includes(q)) : rows;

  return (
    <section className="screen" data-screen="complaints">
      <div className="content">
        <ScreenHead title="SLA aware (C37)">
          <span className="pill">
            <span className="dot" />
            {rows.length} open
          </span>
        </ScreenHead>
        {list.length ? (
          <div className="card flat">
            {list.map((r, i) => (
              <div className="list-item" key={(r.id as string) ?? i}>
                <div className="li-lead">
                  <Icon name="octagonAlert" />
                </div>
                <div className="li-body">
                  <div className="li-title">
                    {(r.title as string) || (r.subject as string) || 'Complaint'}
                  </div>
                  <span className="li-sub">
                    {[
                      (r.priority as string),
                      (r.status as string),
                      (r.due_at as string) ?? (r.dueAt as string),
                    ]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </span>
                </div>
                <div className="li-trail">
                  <Icon name="chevronRight" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Empty
            icon="octagonAlert"
            title="No open complaints"
            note="School-level complaints (C37 · C44) are SLA-aware and priority-tagged; overdue items escalate to the Vendor Manager / Super Admin."
          />
        )}
      </div>
    </section>
  );
}

/* ---------- router ---------- */

export default function PrincipalPage() {
  const { section, storeView } = usePrincipal();
  switch (section) {
    case 'principal':
      return <Home />;
    case 'projects':
      return <Projects />;
    case 'studio':
      return <Studio />;
    case 'newstudent':
      return <NewStudent />;
    case 'datahome':
      return <DataHome />;
    case 'attendance':
      return <Attendance />;
    case 'proofs':
      return <Proofs />;
    case 'orders':
      // The Orders section hosts the e-commerce gallery + checkout (Phase B);
      // the plain production-summary view is the default sub-view.
      return storeView === 'orders' ? <Orders /> : <Store />;
    case 'delivery':
      return <Delivery />;
    case 'reprints':
      return <Reprints />;
    case 'complaints':
      return <Complaints />;
    default:
      return <Home />;
  }
}
