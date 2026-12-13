'use client';

/**
 * Principal (school_admin) console — Material You shell.
 *
 * Faithful port of the approved mobile prototype's chrome:
 *   02_DESIGN/Mobile_Design/principal_app_prototype.html
 * Markup mirrors the prototype's own builders exactly:
 *   render()   -> #stage > .device-frame > #app > [.rail + .app-column(.appbar+.main+.navbar)]
 *   rail()     -> .rail-item x N (+ .rail-spacer + .rail-more + theme toggle)
 *   navbar()   -> .nav-item > .nav-ic + label
 *   appbar()   -> .appbar > .bar-title(.scr-num + .title-large + .bar-sub) + .bar-actions
 * The active class is `active` (not `on`), matching `.rail .rail-item.active` in
 * the verbatim CSS.
 *
 * Responsive (mirrors the prototype's device-frame container query, expressed as
 * a viewport media query in m3_principal.css): left RAIL on desktop (>=768px),
 * bottom NAVBAR + a "More" sheet on mobile (<768px). The rail is a VIEW control
 * only — it never grants authority; the backend re-checks scope per call.
 *
 * The ENTIRE prototype <style> block is imported verbatim here (scoped under
 * `.pr-app`); this component only renders the prototype's own class names.
 */

import Icon from '@/components/Icon';
import '@/styles/m3_principal.css';
import { PrincipalDataProvider, usePrincipal, usePrincipalData } from './principal-data';
import type { SectionKey } from './console-context';

/* ---- RAIL (desktop) — the prototype's 10 sections, verbatim order/label/icon ---- */
const RAIL: { key: SectionKey; icon: string; label: string; badge?: boolean }[] = [
  { key: 'principal', icon: 'home', label: 'Home' },
  { key: 'projects', icon: 'clipboardList', label: 'Projects' },
  { key: 'studio', icon: 'palette', label: 'Studio' },
  { key: 'datahome', icon: 'users', label: 'Data' },
  { key: 'attendance', icon: 'calendar', label: 'Attendance' },
  { key: 'proofs', icon: 'clipboardCheck', label: 'Requests', badge: true },
  { key: 'orders', icon: 'printer', label: 'Orders' },
  { key: 'delivery', icon: 'truck', label: 'Delivery' },
  { key: 'reprints', icon: 'refresh', label: 'Reprints' },
  { key: 'complaints', icon: 'octagonAlert', label: 'Complaints' },
];

/* ---- mobile NAVBAR (the prototype's bottom 4 + overflow "More") ---- */
const NAV: { key: SectionKey; icon: string; label: string }[] = [
  { key: 'principal', icon: 'home', label: 'Home' },
  { key: 'datahome', icon: 'users', label: 'Data' },
  { key: 'attendance', icon: 'calendar', label: 'Attendance' },
  { key: 'proofs', icon: 'clipboardCheck', label: 'Requests' },
];

/* ---- per-section appbar titles/subtitles (appbarFor map, principal console) ---- */
const TITLES: Record<SectionKey, { title: string; sub: string }> = {
  principal: { title: 'EdumID Principal', sub: '' }, // sub = real school name
  projects: { title: 'Projects', sub: 'Client projects' },
  studio: { title: 'Design & Proof Studio', sub: 'Design · assign · approve' },
  datahome: { title: 'School Data', sub: 'School-wide roster' },
  newstudent: { title: 'Add Students', sub: 'Single entry · bulk import' },
  attendance: { title: 'Attendance', sub: 'School-wide monitor' },
  proofs: { title: 'Correction request pending', sub: 'C36 · final approver' },
  orders: { title: 'Order Progress', sub: 'Production summary' },
  delivery: { title: 'Delivery', sub: 'Receipt acknowledgement' },
  reprints: { title: 'Reprints', sub: 'Final approval' },
  complaints: { title: 'Complaints', sub: 'SLA aware' },
};

/* ---- the prototype's "More" sheet groups (reaches what the navbar omits) ---- */
const MORE_GROUPS: {
  title: string;
  items: { key: SectionKey; icon: string; label: string; sub?: string }[];
}[] = [
  {
    title: 'Operations',
    items: [
      { key: 'orders', icon: 'printer', label: 'Orders', sub: 'Production & dispatch' },
      { key: 'delivery', icon: 'truck', label: 'Delivery', sub: 'Receipt confirmation' },
      { key: 'reprints', icon: 'refresh', label: 'Reprints', sub: 'Final approval' },
      { key: 'complaints', icon: 'octagonAlert', label: 'Complaints', sub: 'SLA-aware register' },
    ],
  },
  {
    title: 'Academics',
    items: [
      { key: 'attendance', icon: 'calendar', label: 'Attendance', sub: 'School-wide monitor' },
      { key: 'proofs', icon: 'clipboardCheck', label: 'Correction requests', sub: 'C36 · final approver' },
    ],
  },
];

function initials(name?: string): string {
  if (!name) return 'P';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? 'P') + (parts[1]?.[0] ?? '')).toUpperCase() || 'P';
}

function Shell({ children }: { children: React.ReactNode }) {
  const { section, setSection, dark, toggleTheme } = usePrincipal();
  const data = usePrincipalData();

  const pendingProofs = data?.proofs?.length ?? 0;
  const school = data?.overview?.schoolName;
  const schoolCode = data?.overview?.schoolCode;
  const principalName = data?.overview?.principalName;
  const meta = TITLES[section];

  const railBtn = (r: { key: SectionKey; icon: string; label: string; badge?: boolean }) => (
    <button
      key={r.key}
      className={`rail-item${section === r.key ? ' active' : ''}`}
      onClick={() => setSection(r.key)}
      aria-current={section === r.key ? 'page' : undefined}
      aria-label={r.label}
    >
      <Icon name={r.icon} className="ic" />
      <span>{r.label}</span>
      {r.badge && pendingProofs > 0 ? (
        <span className="pr-rail-badge">{pendingProofs}</span>
      ) : null}
    </button>
  );

  return (
    <div className="pr-app">
      <div id="stage">
        <div className="device-frame">
          <div id="app">
            {/* ---------------- desktop LEFT RAIL ---------------- */}
            <nav className="rail" aria-label="Principal sections">
              {RAIL.map(railBtn)}
              <div className="rail-spacer" />
              <details className="rail-more-wrap">
                <summary className="rail-more" aria-label="More options">
                  <Icon name="more" className="ic" />
                  <span>More</span>
                </summary>
                <div className="more-sheet" role="menu">
                  {MORE_GROUPS.map((g) => (
                    <div className="more-group" key={g.title}>
                      <div className="more-title">{g.title}</div>
                      {g.items.map((it) => (
                        <button
                          key={it.key}
                          className="more-item"
                          role="menuitem"
                          onClick={() => setSection(it.key)}
                        >
                          <Icon name={it.icon} className="ic" />
                          <span>
                            <strong>{it.label}</strong>
                            {it.sub ? <em>{it.sub}</em> : null}
                          </span>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </details>
              <button className="rail-item" onClick={toggleTheme} aria-label="Toggle theme">
                <Icon name={dark ? 'sun' : 'moon'} className="ic" />
              </button>
            </nav>

            <div className="app-column">
              {/* ---------------- topbar ---------------- */}
              <header className="appbar">
                <div className="bar-title">
                  <span className="scr-num">PR1</span>
                  <span className="title-large">{meta.title}</span>
                  <span className="bar-sub">
                    {section === 'principal'
                      ? [school, schoolCode].filter(Boolean).join(' · ') || 'School'
                      : meta.sub}
                  </span>
                </div>
                <div className="bar-actions">
                  <button className="icon-btn" aria-label="Notifications">
                    <Icon name="bell" className="ic" />
                    {pendingProofs > 0 ? (
                      <span className="badge">{pendingProofs}</span>
                    ) : null}
                  </button>
                  <div className="pr-avatar" title={principalName || 'Principal'}>
                    {initials(principalName)}
                  </div>
                </div>
              </header>

              <main className="main">{children}</main>

              {/* ---------------- mobile bottom NAVBAR ---------------- */}
              <nav className="navbar" aria-label="Principal sections">
                {NAV.map((n) => (
                  <button
                    key={n.key}
                    className={`nav-item${section === n.key ? ' active' : ''}`}
                    onClick={() => setSection(n.key)}
                    aria-current={section === n.key ? 'page' : undefined}
                  >
                    <span className="nav-ic">
                      <Icon name={n.icon} className="ic" />
                    </span>
                    <span>{n.label}</span>
                  </button>
                ))}
                <details className="nav-item nav-more">
                  <summary className="nav-summary" aria-label="More">
                    <span className="nav-ic">
                      <Icon name="more" className="ic" />
                    </span>
                    <span>More</span>
                  </summary>
                  <div className="more-sheet more-sheet-up" role="menu">
                    {MORE_GROUPS.map((g) => (
                      <div className="more-group" key={g.title}>
                        <div className="more-title">{g.title}</div>
                        {g.items.map((it) => (
                          <button
                            key={it.key}
                            className="more-item"
                            role="menuitem"
                            onClick={() => setSection(it.key)}
                          >
                            <Icon name={it.icon} className="ic" />
                            <span>
                              <strong>{it.label}</strong>
                              {it.sub ? <em>{it.sub}</em> : null}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}
                    <button className="more-item" role="menuitem" onClick={toggleTheme}>
                      <Icon name={dark ? 'sun' : 'moon'} className="ic" />
                      <span>
                        <strong>{dark ? 'Light theme' : 'Dark theme'}</strong>
                      </span>
                    </button>
                  </div>
                </details>
              </nav>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PrincipalLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrincipalDataProvider>
      <Shell>{children}</Shell>
    </PrincipalDataProvider>
  );
}
