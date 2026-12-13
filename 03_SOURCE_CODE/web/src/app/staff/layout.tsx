'use client';

/**
 * Staff role-switcher console shell — ported faithfully from the OWNER-APPROVED
 * prototype 02_DESIGN/Web_Console/staff_console.html (`.app` grid → `.sidebar`
 * + `.topbar` + `.content` + `.sidebar-foot`; brand "EdumID / Staff Console";
 * the `.stf-switcher` persona chips; per-persona nav from `STF_routesBy`;
 * `STF1.1` chip + page title + search in the topbar).
 *
 * This is NOT a single role: one staff login holds several sub-role memberships
 * and switches between them via the "View as" persona chips (designer /
 * accountant / dataclerk / operator). Switching a persona swaps the sidebar nav
 * AND the dashboard. The switcher is a VIEW control — it never grants authority;
 * the backend re-checks scope on every call (C73).
 *
 * Nav + persona state lives here and is provided to the page via StaffCtx (the
 * page renders the active persona's view), mirroring the Internal Admin
 * console's context pattern. Styling is the prototype's verbatim <style> block
 * (m3_staff.css) — no Tailwind re-expression, per the fidelity contract.
 */

import { useState } from 'react';
import Icon from '@/components/Icon';
import { StaffCtx, type PersonaKey, type StaffNavKey } from './console-context';
import '@/styles/m3_staff.css';

/** Persona metadata — prototype `STF_personas` + `STF_order` (verbatim names). */
const PERSONAS: Record<
  PersonaKey,
  { short: string; icon: string; name: string; scope: string; chipLabel: string; initials: string }
> = {
  designer: {
    short: 'Designer',
    icon: 'layers',
    name: 'Designer / Pre-Press',
    scope: 'Assigned projects · web only',
    chipLabel: 'Designer / Pre-Press',
    initials: 'DS',
  },
  accountant: {
    short: 'Accountant',
    icon: 'wallet',
    name: 'Accountant / Billing Clerk',
    scope: 'Assigned billing · web only',
    chipLabel: 'Accountant / Billing Clerk',
    initials: 'AC',
  },
  dataclerk: {
    short: 'Data Clerk',
    icon: 'database',
    name: 'Data Clerk',
    scope: 'Bulk data + photo matching · web only',
    chipLabel: 'Data Clerk',
    initials: 'DC',
  },
  operator: {
    short: 'Machine Op.',
    icon: 'printer',
    name: 'Machine Operator',
    scope: 'Assigned batches · web / tablet',
    chipLabel: 'Machine Operator',
    initials: 'OP',
  },
};
const PERSONA_ORDER: PersonaKey[] = ['designer', 'accountant', 'dataclerk', 'operator'];

type NavItem = { id: StaffNavKey; label: string; icon: string; group: string; badge?: number };

/**
 * Prototype `STF_routesBy` (staff_console.html ~2176) — exact order/labels/
 * icons/groups for each persona.
 *
 * HONESTY (F-02 verification 2026-12-08): the approved prototype carries
 * static `badge` counts (Work Queue 2, Invoices 2, Refund Requests 2,
 * Bulk Photo Match 1) but the backend exposes NO staff-scoped COUNT endpoint
 * for these seats today. `staff/me` + `staff/wallet` exist (978ad78, live on
 * :3000) but return a profile / wallet-status, not per-seat pending counts;
 * the web `staffApi` still exposes only `catalogue`. Per the no-faked-data
 * rule and the page's own "Nothing is simulated here" contract (page.tsx
 * header), those counts are OMITTED here — they were hardcoded values, not
 * derived. The `NavItem.badge?` field + `.nav-badge` render stay, so wiring a
 * real count (staffApi.counts) later is a one-line change; the badge appears
 * only when a genuine value exists.
 */
const STF_ROUTES_BY: Record<PersonaKey, NavItem[]> = {
  designer: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Pre-Press' },
    { id: 'queue', label: 'Work Queue', icon: 'clipboard', group: 'Pre-Press' },
    { id: 'templates', label: 'Template Library', icon: 'layers', group: 'Pre-Press' },
    { id: 'binding', label: 'Variable Binding', icon: 'link', group: 'Pre-Press' },
    { id: 'proofs', label: 'Proofs & Versions', icon: 'history', group: 'Pre-Press' },
    { id: 'corrections', label: 'Corrections', icon: 'undo', group: 'Pre-Press' },
    { id: 'export', label: 'Export & Handoff', icon: 'package', group: 'Pre-Press' },
    { id: 'students', label: 'Students', icon: 'users', group: 'Pre-Press' },
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', group: 'Activity & Support' },
  ],
  accountant: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Billing' },
    { id: 'invoices', label: 'Invoices', icon: 'receipt', group: 'Billing' },
    { id: 'wallet', label: 'Payments & Ledger', icon: 'wallet', group: 'Billing' },
    { id: 'refunds', label: 'Refund Requests', icon: 'undo', group: 'Billing' },
    { id: 'periods', label: 'Periods & Ledgers', icon: 'calendar', group: 'Billing' },
    { id: 'reports', label: 'Reports & GST', icon: 'barChart', group: 'Billing' },
    { id: 'students', label: 'Students', icon: 'users', group: 'Billing' },
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', group: 'Activity & Support' },
  ],
  dataclerk: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Data Cell' },
    { id: 'import', label: 'Bulk Import', icon: 'upload', group: 'Data Cell' },
    { id: 'batches', label: 'Import Batches', icon: 'database', group: 'Data Cell' },
    { id: 'photos', label: 'Bulk Photo Match', icon: 'image', group: 'Data Cell' },
    { id: 'profiles', label: 'Mapping Profiles', icon: 'sliders', group: 'Data Cell' },
    { id: 'students', label: 'Students', icon: 'users', group: 'Data Cell' },
  ],
  operator: [
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', group: 'Production Floor' },
    { id: 'stages', label: 'My Tasks', icon: 'factory', group: 'Production Floor' },
    { id: 'execution', label: 'Execution', icon: 'play', group: 'Production Floor' },
    { id: 'issues', label: 'Issues', icon: 'alert', group: 'Production Floor' },
    { id: 'output', label: 'Activity', icon: 'checkCircle', group: 'Production Floor' },
    { id: 'print', label: 'Print Control', icon: 'printer', group: 'Production Floor' },
    { id: 'floorhelp', label: 'Floor Notes', icon: 'messageSquare', group: 'Production Floor' },
    { id: 'students', label: 'Students', icon: 'users', group: 'Production Floor' },
    { id: 'support', label: 'Support Tickets', icon: 'messageSquare', group: 'Activity & Support' },
  ],
};

/** Group titles in first-appearance order for a persona (prototype STF_buildNav). */
function groupsOf(persona: PersonaKey) {
  const out: { group: string; items: NavItem[] }[] = [];
  for (const r of STF_ROUTES_BY[persona]) {
    let g = out.find((x) => x.group === r.group);
    if (!g) {
      g = { group: r.group, items: [] };
      out.push(g);
    }
    g.items.push(r);
  }
  return out;
}

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const [persona, setPersonaState] = useState<PersonaKey>('designer');
  const [route, setRouteState] = useState<StaffNavKey>('dashboard');
  const [search, setSearch] = useState('');
  const [navOpen, setNavOpen] = useState(false);
  const [dark, setDark] = useState(false);

  const p = PERSONAS[persona];
  const routes = STF_ROUTES_BY[persona];
  // STF chip = STF<personaIndex>.<routeIndex> (prototype STF_render).
  const chip = `STF${PERSONA_ORDER.indexOf(persona) + 1}.${routes.findIndex((r) => r.id === route) + 1}`;
  const title = routes.find((r) => r.id === route)?.label ?? 'Dashboard';

  function setPersona(next: PersonaKey) {
    setPersonaState(next);
    // Switching persona resets to that persona's own dashboard (C73).
    setRouteState('dashboard');
  }
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
  }

  return (
    <StaffCtx.Provider value={{ persona, setPersona, route, setRoute: setRouteState, search, setSearch, dark, toggleTheme }}>
      <div className={`app${navOpen ? ' nav-open' : ''}`}>
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">E</div>
            <div className="brand-text">
              <div className="brand-name">EdumID</div>
              <div className="brand-sub">{p.chipLabel}</div>
            </div>
          </div>

          {/* Persona switcher — the console's unique value (one login, many seats). */}
          <div className="stf-switcher">
            <div className="stf-switcher-label">View as</div>
            <div className="stf-persona-chips">
              {PERSONA_ORDER.map((k) => {
                const o = PERSONAS[k];
                const active = k === persona;
                return (
                  <button
                    key={k}
                    className={`stf-persona-btn${active ? ' active' : ''}`}
                    onClick={() => setPersona(k)}
                    aria-pressed={active}
                    title={`View as ${o.name}`}
                  >
                    <span className="p-ico">
                      <Icon name={o.icon} size={16} />
                    </span>
                    <span className="p-txt">
                      <span className="p-name">{o.name}</span>
                      <span className="p-scope">{o.scope}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <nav className="nav-scroll">
            {groupsOf(persona).map((g) => (
              <div key={g.group}>
                <div className="nav-group-title">{g.group}</div>
                {g.items.map((r) => (
                  <button
                    key={r.id}
                    className={`nav-item${route === r.id ? ' active' : ''}`}
                    data-nav={r.id}
                    title={r.label}
                    onClick={() => setRouteState(r.id)}
                  >
                    <Icon name={r.icon} size={18} />
                    <span className="nav-label">{r.label}</span>
                    {r.badge != null && <span className="nav-badge warn">{r.badge}</span>}
                  </button>
                ))}
              </div>
            ))}
          </nav>

          <div className="sidebar-foot">
            <div className="avatar">{p.initials}</div>
            <div className="sidebar-foot-text">
              {/* Generic seat label — the prototype's mock person name is intentionally
                  NOT reproduced; this is a signed-in staff seat, not "Anita Sharma". */}
              <div className="sidebar-foot-name">Staff seat</div>
              <div className="sidebar-foot-role">{p.chipLabel}</div>
            </div>
            <button
              className="icon-btn"
              title="Sign out"
              aria-label="Sign out"
              style={{ marginLeft: 'auto' }}
              onClick={() => {
                if (typeof window !== 'undefined') window.location.href = '/login';
              }}
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </aside>

        <header className="topbar">
          <button
            className="icon-btn"
            title="Menu"
            aria-label="Toggle navigation"
            onClick={() => setNavOpen(!navOpen)}
          >
            <Icon name="menu" size={22} />
          </button>
          <span className="chip">{chip}</span>
          <div className="page-title">{title}</div>
          <div className="topbar-actions stf-topbar-search">
            <a
              className="chip primary stf-dlib"
              href="/design-studio"
              title="Open Reusable Design Library (Master + Vendor, Project Instances, Compatibility Engine)"
              style={{ textDecoration: 'none', cursor: 'pointer', whiteSpace: 'nowrap' }}
            >
              Design library ↗
            </a>
            <span>
              <Icon name="search" size={20} />
            </span>
            <input
              type="search"
              placeholder={`Search ${p.short.toLowerCase()} records…`}
              aria-label="Search"
              autoComplete="off"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="topbar-actions">
            <button className="icon-btn" title="Toggle theme" aria-label="Toggle theme" onClick={toggleTheme}>
              <Icon name={dark ? 'sun' : 'moon'} size={20} />
            </button>
            <button className="stf-context-btn" title="Change work context (own scope only)" aria-haspopup="true">
              <Icon name="sliders" size={18} />
              <span className="ctx-lbl">Context</span>
              <Icon name="chevronDown" size={14} />
            </button>
            <button className="icon-btn stf-topbar-optional" title="Task center" aria-label="Task center" style={{ position: 'relative' }}>
              <Icon name="clipboard" size={20} />
            </button>
            <button className="icon-btn stf-topbar-optional" title="Notifications" aria-label="Notifications" style={{ position: 'relative' }}>
              <Icon name="bell" size={20} />
            </button>
            <div className="avatar sm">{p.initials}</div>
          </div>
        </header>

        <main className="content">{children}</main>
      </div>
    </StaffCtx.Provider>
  );
}
