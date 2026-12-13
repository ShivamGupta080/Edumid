'use client';

/**
 * Teacher console — M3 shell ported faithfully from the approved prototype
 * 02_DESIGN/Web_Console/teacher_console.html (.mdl flex shell → .sb sidebar +
 * .mn main; nav My Class / Corrections / Raise; topbar title + crumb + user).
 *
 * The teacher console is CLASS-SCOPED (C24): the teacher reviews reprint +
 * data-correction (D6=A) requests for their own class. All data is fetched from
 * the real backend (reprintApi), which re-checks scope server-side — a teacher
 * only ever sees their own class's rows.
 */

import { useState } from 'react';
import { TeacherCtx, type TeacherNavKey } from './console-context';
import '@/styles/m3_teacher.css';

const NAV_ICONS: Record<TeacherNavKey, string> = {
  class: 'M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82zM12 3 1 9l11 6 9-4.91V17h2V9L12 3z',
  corrections:
    'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  raise: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
};

const NAV_ITEMS: { key: TeacherNavKey; label: string; crumb: string }[] = [
  { key: 'class', label: 'My Class', crumb: 'My Class' },
  { key: 'corrections', label: 'Corrections', crumb: 'Corrections' },
  { key: 'raise', label: 'Raise', crumb: 'Raise a request' },
];

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const [nav, setNav] = useState<TeacherNavKey>('class');
  const crumb = NAV_ITEMS.find((it) => it.key === nav)?.crumb ?? 'My Class';

  return (
    <TeacherCtx.Provider value={{ nav, setNav }}>
      <div className="mdl">
        <aside className="sb">
          <div className="brand">
            <div className="lg">E</div>
            <span>
              EdumID
              <small>Teacher Console</small>
            </span>
          </div>
          <nav className="nav">
            {NAV_ITEMS.map((it) => (
              <div
                key={it.key}
                className={`item${nav === it.key ? ' on' : ''}`}
                onClick={() => setNav(it.key)}
              >
                <svg viewBox="0 0 24 24" fill="currentColor">
                  <path d={NAV_ICONS[it.key]} />
                </svg>
                <span>{it.label}</span>
              </div>
            ))}
          </nav>
          <div className="foot">Teacher · PHASE-1 · C24 class review · D6=A</div>
        </aside>
        <div className="mn">
          <div className="top">
            <h1>Teacher — Reprint &amp; Corrections</h1>
            <span className="crumb">{crumb}</span>
            <div className="sp" />
            <div className="user">
              <div className="av">T</div>
              <div>
                <strong>Teacher</strong>
                <div className="muted">Class-scoped view</div>
              </div>
            </div>
          </div>
          <main className="cn" id="app">
            {children}
          </main>
        </div>
      </div>
    </TeacherCtx.Provider>
  );
}
