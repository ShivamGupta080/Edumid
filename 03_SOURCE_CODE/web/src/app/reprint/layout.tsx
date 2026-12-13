'use client';

/**
 * Reprint & Correction Management console — M3 shell ported faithfully from the
 * approved prototype 02_DESIGN/Web_Console/reprint_management_console.html
 * (.mdl flex shell → .sb sidebar + .mn main; nav Requests/Corrections/Reports/
 * Raise; topbar role selector school/vendor/admin/sa).
 *
 * The prototype is a CROSS-ACTOR console: Super Admin (platform), Main/Sub
 * Vendor, Admin Print Manager AND school-side callers all work their own
 * reprints here. The role selector is the prototype's actor-switch design
 * control; the SESSION role seeds the initial actor (mapped below). Backend
 * authority is always re-checked server-side (reprint.school_approve permission
 * / approver checks in ReprintService) — a client actor switch never grants
 * anything.
 */

import { useEffect, useState } from 'react';
import { getRole } from '@/lib/session';
import { ReprintCtx, type ReprintActor, type ReprintNavKey } from './console-context';
import '@/styles/m3_reprint.css';

const ACTOR_FROM_ROLE: Record<string, ReprintActor> = {
  school_admin: 'school',
  teacher: 'school',
  staff: 'school',
  principal: 'school',
  vice_principal: 'school',
  coordinator: 'school',
  main_vendor: 'vendor',
  sub_vendor: 'vendor',
  vendor_admin: 'vendor',
  production_manager: 'vendor',
  admin: 'admin',
  super_admin: 'sa',
};

const CRUMB: Record<ReprintActor, string> = {
  school: 'School view',
  vendor: 'Vendor view',
  admin: 'Admin Print Manager view',
  sa: 'Super Admin view',
};

const NAV_ICONS: Record<ReprintNavKey, string> = {
  requests:
    'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2zm-7 14h-2v-2h2v2zm0-4h-2V7h2v6z',
  corrections:
    'M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z',
  reports:
    'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  raise: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
};

const NAV_ITEMS: { key: ReprintNavKey; label: string }[] = [
  { key: 'requests', label: 'Requests' },
  { key: 'corrections', label: 'Corrections' },
  { key: 'reports', label: 'Reports' },
  { key: 'raise', label: 'Raise' },
];

export default function ReprintLayout({ children }: { children: React.ReactNode }) {
  const [nav, setNav] = useState<ReprintNavKey>('requests');
  const [role, setRole] = useState<ReprintActor>('school');

  // Seed the actor from the verified session role (client never decides scope).
  useEffect(() => {
    const r = getRole();
    if (r) setRole(ACTOR_FROM_ROLE[r] ?? 'school');
  }, []);

  return (
    <ReprintCtx.Provider value={{ nav, role, setNav, setRole }}>
      <div className="mdl">
        <aside className="sb">
          <div className="brand">
            <div className="lg">E</div>
            <span>
              EdumID
              <small>Reprint &amp; Corrections</small>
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
          <div className="foot">PHASE-1 · C1/C2/C6/C8/C9 · D6=A · 2026-12-04</div>
        </aside>
        <div className="mn">
          <div className="top">
            <h1>Reprint Request &amp; Management</h1>
            <span className="crumb">{CRUMB[role]}</span>
            <div className="sp" />
            <label className="role">
              Role
              <select value={role} onChange={(e) => setRole(e.target.value as ReprintActor)}>
                <option value="school">School (Principal/Teacher/Staff)</option>
                <option value="vendor">Vendor (Main / Sub)</option>
                <option value="admin">Admin Print Manager</option>
                <option value="sa">Super Admin (Owner)</option>
              </select>
            </label>
          </div>
          <main className="cn" id="app">
            {children}
          </main>
        </div>
      </div>
    </ReprintCtx.Provider>
  );
}
