'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { sv2Groups, sv2Lab, sv2Num, sv2Resolve, sv2Visible, SV2_RELATED, SV2_ROUTES } from './sv2Routes';
import SvV2Dashboard from './SvV2Dashboard';
import SvV2Screen02 from './SvV2Screen02';
import SvV2Screen03 from './SvV2Screen03';
import SvV2Screen04 from './SvV2Screen04';
import SvV2Screen05 from './SvV2Screen05';
import SvV2Screen06 from './SvV2Screen06';
import SvV2Screen07 from './SvV2Screen07';
import SvV2Screen08 from './SvV2Screen08';
import SvV2Screen09 from './SvV2Screen09';
import SvV2Screen10 from './SvV2Screen10';
import SvV2Screen11 from './SvV2Screen11';
import SvV2Screen12 from './SvV2Screen12';
import SvV2Screen13 from './SvV2Screen13';
import SvV2Screen14 from './SvV2Screen14';
import SvV2Screen15 from './SvV2Screen15';
import SvV2Screen16 from './SvV2Screen16';
import SvV2Screen17 from './SvV2Screen17';
import SvV2Screen18 from './SvV2Screen18';
import SvV2Screen19 from './SvV2Screen19';
import SvV2Screen20 from './SvV2Screen20';
import SvV2Screen21 from './SvV2Screen21';
import SvV2Screen22 from './SvV2Screen22';
import SvV2Screen23 from './SvV2Screen23';
import SvV2Screen24 from './SvV2Screen24';
import SvV2Screen26 from './SvV2Screen26';
import SvV2Screen27 from './SvV2Screen27';
import SvV2Screen28 from './SvV2Screen28';
import SvV2Screen29 from './SvV2Screen29';
import SvV2Screen31 from './SvV2Screen31';
import SvV2Screen32 from './SvV2Screen32';
import SvV2Screen30 from './SvV2Screen30';
import SvV2Screen33 from './SvV2Screen33';
import SvV2Screen34 from './SvV2Screen34';
import SvV2Screen35 from './SvV2Screen35';
import SvV2Screen36 from './SvV2Screen36';
import SvV2Screen37 from './SvV2Screen37';
import SvV2Screen38 from './SvV2Screen38';
import SvV2Screen39 from './SvV2Screen39';
import SvV2Screen40 from './SvV2Screen40';
import SvV2Screen41 from './SvV2Screen41';

/**
 * Sub Vendor Console v2 — Phase A SHELL.
 *
 * Ported 1:1 from 02_DESIGN/Web_Console/sub_vendor_console_v2.html:
 *   · left menu with 41 numbered screens in 7 collapsible groups + filter box
 *     (SV_renderNav :2557-2569, ADD-ON 9 :7705-7726, ADD-ON 12 numbering :7244-7270)
 *   · "Go to screen #" box bottom-left + G shortcut (ADD-ON 3 :7286-7289)
 *   · top bar: badge, title, scope chip, search, ? help, credit pill, theme,
 *     scope button, task + notification dots, avatar, sign out
 *     (body shell :1110-1154 + ADD-ON 7 :7550-7557 + ADD-ON 9 :7749-7751)
 *   · Ctrl/Cmd+K command palette + quick actions (ADD-ON 7 :7499-7538)
 *   · 5-step tour, skippable with ?notour (ADD-ON 9 :7728-7763)
 *   · dark/light toggle (SV_FRAME_CSS :7498 / [data-theme="dark"])
 *   · scope chip + Clear + context flyout (:2167, :1193-1209)
 *   · floating + quick actions (:7540-7549)
 *   · 'Classic look' skin switch (:7568-7586, .sv-fx)
 *   · detail drawer window.SV_openDrill(x) (:5402, CSS :965-985)
 *   · memory in localStorage sv_mem_* (:5244-5247)
 *   · action engine window.SV_act(label, ctx, done, csv) (ADD-ON 10 :7768-7875)
 *
 * ZERO backend calls: this phase is client-side only (see the parity map's M1/M2/M4
 * rows — credits, staff, notifications, scope data have no read yet). Everything
 * data-backed renders an honest "—", never a sample value.
 */

type Drill = {
  title: string;
  route?: string;
  entity?: string;
  id?: string;
  heads?: string[];
  cells?: string[];
  chips?: string[];
};

type ActivityRow = { t: string; label: string; ctx: string; note: string; route: string };

type Sheet = {
  mode: 'confirm' | 'activity';
  label: string;
  ctx: string;
  danger: boolean;
  input: boolean;
  inputLabel: string;
  lock: boolean;
  /** Extra explanation printed inside the sheet (request-only flows). */
  body?: string;
  /** Toast to use instead of "<label> done" — for flows that only log a request. */
  msg?: string;
  done?: (txt: string) => void;
};

type SheetOpts = { lock?: boolean; body?: string; msg?: string };

type Scope = { school: string | null; project: string | null };

const DANGER = /remove|delete|decline|reject|bypass|scrap|close|withdraw|cancel|suspend|refund/i;
const INPUT = /add|create|new|edit|change|reassign|update|generate|attach|request/i;

/* ---- memory (:5244-5247) ---- */
function memGet<T>(key: string): T | null {
  try {
    const v = localStorage.getItem('sv_mem_' + key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}
function memSet(key: string, val: unknown): void {
  try {
    localStorage.setItem('sv_mem_' + key, JSON.stringify(val));
  } catch {
    /* private mode / quota — memory is a nicety, never a failure */
  }
}

/* ---- tour copy, verbatim from ADD-ON 9 :7728-7734 ---- */
const TOUR: { sel: string; title: string; body: string }[] = [
  { sel: '.sv2 .sidebar', title: 'Your menu', body: 'Every screen is here, grouped by job. Click a group name to fold it, or filter the menu by typing.' },
  { sel: '.sv2 .topbar-search', title: 'Search', body: 'Find schools, projects and orders. Press Ctrl K any time for the command palette: jump to a screen or run an action.' },
  { sel: '.sv2 .fx-pill', title: 'Your credits', body: 'Shows your print credits. 1 credit = ₹500 = 500 cards. Click it to earn, buy or compare plans.' },
  { sel: '.sv2 .fx-fab-btn', title: 'Quick actions', body: 'Add staff, assign a job, send an order to EdumID or open the Supplies Shop from anywhere.' },
  { sel: '.sv2 #sv2-view', title: 'Click anything', body: 'Cards, rows and tiles open a detail panel on the right. Use Back inside it, or press Esc to close.' },
];

export default function SvV2Shell() {
  const [route, setRoute] = useState('dashboard');
  const [navClosed, setNavClosed] = useState<Record<string, boolean>>({});
  const [navQ, setNavQ] = useState('');
  const [rail, setRail] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fx, setFx] = useState(true);
  const [scope, setScope] = useState<Scope>({ school: null, project: null });
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [drill, setDrill] = useState<Drill | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [sheetValue, setSheetValue] = useState('');
  const [sheetNote, setSheetNote] = useState('');
  const [palette, setPalette] = useState(false);
  const [palQ, setPalQ] = useState('');
  const [palSel, setPalSel] = useState(0);
  const [help, setHelp] = useState(false);
  const [notifs, setNotifs] = useState(false);
  const [tasks, setTasks] = useState(false);
  const [ctxOpen, setCtxOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [tour, setTour] = useState<number | null>(null);
  const [tourBox, setTourBox] = useState<{ ring: string; card: string }>({ ring: '', card: '' });
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [goTo, setGoTo] = useState('');
  const [barKey, setBarKey] = useState(0);

  const routeRef = useRef(route);
  routeRef.current = route;

  const searchRef = useRef<HTMLInputElement | null>(null);
  const palInRef = useRef<HTMLInputElement | null>(null);
  const goRef = useRef<HTMLInputElement | null>(null);
  const live = useRef({ route, drill, sheet, palette, toast });
  live.current = { route, drill, sheet, palette, toast };

  const groups = useMemo(() => sv2Groups(), []);
  const visible = useMemo(() => sv2Visible(), []);
  const routeObj = SV2_ROUTES.find((r) => r.id === route) ?? SV2_ROUTES[0];
  const num = sv2Num(route);

  /* ------------------------------ toast ------------------------------ */
  const say = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  /* ------------------------------ memory + theme ------------------------------ */
  useEffect(() => {
    const r = memGet<string>('route');
    if (r) setRoute(sv2Resolve(r));
    const nc = memGet<Record<string, boolean>>('navClosed');
    if (nc) setNavClosed(nc);
    const act = memGet<ActivityRow[]>('activity');
    if (act) setActivity(act);
    const sc = memGet<Scope>('scope');
    if (sc) setScope(sc);
    let stored: string | null = null;
    try {
      stored = localStorage.getItem('sv-fx');
    } catch {
      stored = null;
    }
    setFx(stored !== '0');
    const th = memGet<string>('theme');
    const start = th === 'dark' || th === 'light' ? th : 'light';
    setTheme(start);
    document.documentElement.setAttribute('data-theme', start);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    memSet('theme', theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem('sv-fx', fx ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [fx]);

  /* ------------------------------ navigation ------------------------------ */
  const navTo = useCallback((id: string) => {
    const real = sv2Resolve(id);
    setRoute(real);
    memSet('route', real);
    setDrill(null);
    setPalette(false);
    setNotifs(false);
    setTasks(false);
    setCtxOpen(false);
    setFabOpen(false);
    setNavOpen(false);
    setBarKey((k) => k + 1);
    window.scrollTo(0, 0);
  }, []);

  /**
   * "Students (N to fix)" on My School (screen 41) → Students & Photos
   * (screen 08) focused on ONE school. Screen 08 owns the school select; this
   * hands it the id so the click really filters instead of landing on
   * whichever school happened to be first.
   */
  const [studentsFocus, setStudentsFocus] = useState<string | null>(null);
  const openStudents = useCallback(
    (clientId: string) => {
      setStudentsFocus(clientId);
      navTo('students');
    },
    [navTo],
  );

  /* ------------------------------ activity log (:7779-7781) ------------------------------ */
  const logAction = useCallback((label: string, ctx: string, note: string) => {
    const row: ActivityRow = {
      t: new Date().toISOString(),
      label,
      ctx,
      note,
      route: routeRef.current,
    };
    setActivity((prev) => {
      const next = [row, ...prev].slice(0, 100);
      memSet('activity', next);
      return next;
    });
  }, []);

  /* ------------------------------ detail drawer (:5402) ------------------------------ */
  const openDrill = useCallback((x: Drill) => {
    setDrill(x);
  }, []);

  /* ------------------------------ CSV (ADD-ON 10 :7786-7791) ------------------------------ */
  const viewCsv = useCallback(() => {
    const host = document.getElementById('sv2-view');
    if (!host) return '';
    const table = host.querySelector('table');
    if (table) {
      return Array.from(table.querySelectorAll('tr'))
        .map((tr) =>
          Array.from(tr.children)
            .map((c) => '"' + (c.textContent || '').trim().replace(/\s+/g, ' ').replace(/"/g, '""') + '"')
            .join(','),
        )
        .join('\n');
    }
    return (host.innerText || '')
      .split('\n')
      .filter(Boolean)
      .map((x) => '"' + x.replace(/"/g, '""') + '"')
      .join('\n');
  }, []);

  const download = useCallback((name: string, text: string) => {
    const blob = new Blob([text], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 500);
  }, []);

  /* ------------------------------ confirm sheet (:7797-7806) ------------------------------ */
  const openSheet = useCallback((label: string, ctx: string, done?: (txt: string) => void, opts: SheetOpts = {}) => {
    setSheet({
      mode: 'confirm',
      label,
      ctx,
      danger: !opts.lock && DANGER.test(label),
      input: INPUT.test(label),
      inputLabel: /edit|change|reassign|update/i.test(label) ? 'New value' : 'Name or reference',
      lock: !!opts.lock,
      body: opts.body,
      msg: opts.msg,
      done,
    });
    setSheetValue('');
    setSheetNote('');
  }, []);

  /* ------------------------------ action engine (:7819-7828) ------------------------------ */
  const runAct = useCallback(
    (labelRaw: string, ctx: string, done?: (txt: string) => void, csv?: string) => {
      const l = labelRaw.trim();
      if (!l) return;
      if (/^(add|create) school$/i.test(l)) {
        navTo('schools');
        say('The Add school form is on screen 04 — POST /clients is not wired yet, so it logs a request');
        return;
      }
      if (/new project|create project/i.test(l)) {
        navTo('p-projects');
        say('Pick a school, then add the project');
        return;
      }
      if (/(create|confirm|new) print order/i.test(l)) {
        navTo('printorder');
        return;
      }
      if (/^(review|photos?)$/i.test(l)) {
        navTo('photostudio');
        return;
      }
      if (/export|csv|download/i.test(l)) {
        const t = csv || viewCsv();
        if (t) {
          download((ctx || l).replace(/[^\w]+/g, '-').toLowerCase() + '.csv', t);
          logAction(l, ctx, 'file downloaded');
          say('File downloaded');
          done?.(l + ' ✓');
          return;
        }
      }
      if (/^(view|open|details?)$/i.test(l) && ctx) {
        openDrill({ route: routeRef.current, title: ctx, cells: [ctx] });
        return;
      }
      openSheet(l, ctx, done);
    },
    [download, logAction, navTo, openDrill, openSheet, say, viewCsv],
  );

  const runActRef = useRef(runAct);
  runActRef.current = runAct;
  const drillRef = useRef(openDrill);
  drillRef.current = openDrill;

  const confirmSheet = useCallback(() => {
    const cur = sheet;
    if (!cur || cur.mode !== 'confirm') {
      setSheet(null);
      return;
    }
    const value = sheetValue;
    const note = sheetNote;
    setSheet(null);
    logAction(cur.label, cur.ctx, (value ? value + ' ' : '') + note);
    say(
      cur.msg
        ? cur.msg
        : cur.label + ' done' + (cur.ctx ? ' for ' + cur.ctx : '') + (value ? ': ' + value : ''),
    );
    cur.done?.(cur.label + ' ✓');
  }, [sheet, sheetValue, sheetNote, logAction, say]);

  /* ------------------------------ global hooks + keys ------------------------------ */
  useEffect(() => {
    window.SV_act = (label: string, ctx?: string, done?: (txt: string) => void, csv?: string) =>
      runActRef.current(label, ctx || '', done, csv);
    window.SV_openDrill = (x: Drill) => drillRef.current(x);
    return () => {
      delete window.SV_act;
      delete window.SV_openDrill;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase() || '';
      const inField = tag === 'input' || tag === 'textarea' || tag === 'select';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPalette((p) => !p);
        setPalQ('');
        setPalSel(0);
        return;
      }
      if (e.key === 'Escape') {
        setPalette(false);
        setHelp(false);
        setSheet(null);
        setDrill(null);
        setNotifs(false);
        setTasks(false);
        setCtxOpen(false);
        setFabOpen(false);
        setTour(null);
        return;
      }
      if (inField) return;
      if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        goRef.current?.focus();
        return;
      }
      if (e.key === '?') {
        setHelp(true);
        return;
      }
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  /* palette keyboard nav */
  useEffect(() => {
    if (!palette) return;
    const t = window.setTimeout(() => palInRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [palette]);

  /* ------------------------------ palette items (:7500-7515) ------------------------------ */
  const palItems = useMemo(() => {
    const actions: { label: string; group: string; kind: 'Action' | 'Go to'; run: () => void }[] = [
      { label: 'Add staff member', group: 'Staff and jobs', kind: 'Action', run: () => navTo('ao-staff') },
      { label: 'Assign a job to staff', group: 'Staff and jobs', kind: 'Action', run: () => navTo('ao-staff') },
      { label: 'Buy credits', group: 'Credits and plans', kind: 'Action', run: () => navTo('ao-credits') },
      { label: 'Compare plans', group: 'Credits and plans', kind: 'Action', run: () => navTo('ao-credits') },
      { label: 'Send an order to EdumID', group: 'Earn commission', kind: 'Action', run: () => navTo('ao-credits') },
      { label: 'Open Supplies Shop', group: 'Earn credits', kind: 'Action', run: () => navTo('ao-shop') },
      { label: 'Open Data hub', group: 'Records', kind: 'Action', run: () => navTo('ao-data') },
      {
        label: 'Add 50,000 sample students',
        group: 'Data hub',
        kind: 'Action',
        run: () => {
          navTo('ao-data');
          say('Sample generator needs the Data hub module (Phase B) — nothing was created');
        },
      },
      {
        label: 'Activity log',
        group: 'History',
        kind: 'Action',
        run: () => setSheet({ mode: 'activity', label: 'Activity log', ctx: '', danger: false, input: false, inputLabel: '', lock: false }),
      },
      { label: 'Toggle dark mode', group: 'Theme', kind: 'Action', run: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) },
    ];
    const routes = visible.map((r) => ({
      label: r.label,
      group: r.group,
      kind: 'Go to' as const,
      run: () => navTo(r.id),
    }));
    return [...actions, ...routes];
  }, [navTo, say, visible]);

  const palCur = useMemo(() => {
    const q = palQ.toLowerCase().trim();
    /* A bare number jumps to that screen, exactly like the "Go to screen" box and
       the All Screens search (`sv2Num(it.id) + it.label`). */
    const n = /^\d{1,2}$/.test(q) ? Number(q) : 0;
    const byNum = n ? visible[n - 1] : null;
    const list = palItems.filter((i) => !q || (i.label + ' ' + i.group).toLowerCase().includes(q));
    const hit = byNum
      ? [{ label: byNum.label, group: byNum.group, kind: 'Go to' as const, run: () => navTo(byNum.id) }]
      : [];
    return [...hit, ...list.filter((i) => !hit.some((h) => h.label === i.label))].slice(0, 30);
  }, [palItems, palQ, visible, navTo]);

  /* ------------------------------ "button did nothing" detector (:7849-7862) ------------------------------ */
  const snap = useCallback(
    () =>
      [
        live.current.route,
        document.getElementById('sv2-view')?.innerText.length ?? 0,
        document.querySelector('.sv2 .sv-drawer.on') ? 1 : 0,
        document.querySelector('.sv2 .sv-act-back') ? 1 : 0,
        document.querySelector('.sv2 .fx-pal-back.on') ? 1 : 0,
        document.querySelector('.sv2-toast')?.textContent ?? '',
      ].join('|'),
    [],
  );

  useEffect(() => {
    const ctxOf = (el: HTMLElement): string => {
      const label = (el.innerText || '').trim().replace(/\s+/g, ' ');
      const row = el.closest('tr,.ao-tile,.card');
      if (row) {
        const lines = (row as HTMLElement).innerText
          .split('\n')
          .map((x) => x.trim())
          .filter((x) => x.length > 3 && x !== label);
        if (lines[0]) return lines[0].slice(0, 80);
      }
      const card = el.closest('.card');
      const h = card?.querySelector('h2,h3');
      if (h?.textContent) return h.textContent.trim().slice(0, 80);
      return '';
    };

    /* locked buttons become Main Vendor requests (:7831-7837) */
    const onClickLocked = (e: MouseEvent) => {
      const b = (e.target as HTMLElement)?.closest?.('[data-fxlock]') as HTMLElement | null;
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const label = (b.innerText || '').trim().replace(/\s+/g, ' ');
      const row = b.closest('.card,tr');
      const l = row
        ? (row as HTMLElement).innerText
            .split('\n')
            .map((x) => x.trim())
            .filter((x) => x.length > 3 && x !== label)
        : [];
      openSheet(
        'Request: ' + label,
        ((l[0] || '') + ' (needs Main Vendor)').slice(0, 96),
        (txt: string) => {
          b.setAttribute('data-svdone', '1');
          b.textContent = txt;
        },
        { lock: true },
      );
    };

    /* native buttons that did nothing */
    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement)?.closest?.(
        '#sv2-view button,#sv2-view a[href="#"],#sv2-view [role=button]',
      ) as HTMLElement | null;
      if (!el) return;
      if (el.closest('.a11-modal,.fx-fab')) return;
      if (el.hasAttribute('data-a11') || el.hasAttribute('data-a11sh')) return;
      if (el.hasAttribute('data-svdone') || (el as HTMLButtonElement).disabled) return;
      const label = (el.innerText || '').trim().replace(/\s+/g, ' ');
      if (!label || label.length > 50 || /^[+−×x-]$/.test(label)) return;
      if (el.getAttribute('aria-pressed') === 'true' || /(^|\s)active(\s|$)/.test(el.className)) return;
      const before = snap();
      window.setTimeout(() => {
        if (snap() !== before) return;
        runActRef.current(label, ctxOf(el), (txt: string) => {
          el.setAttribute('data-svdone', '1');
          el.textContent = txt;
          el.style.opacity = '.7';
          el.style.pointerEvents = 'none';
        });
      }, 220);
    };

    document.addEventListener('click', onClickLocked, true);
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClickLocked, true);
      document.removeEventListener('click', onClick, true);
    };
  }, [openSheet, snap]);

  /* unlock disabled buttons + progress bar on screen change (:7831, :7871-7874) */
  useEffect(() => {
    document.querySelectorAll('#sv2-view button[disabled]').forEach((b) => {
      b.removeAttribute('disabled');
      b.setAttribute('aria-disabled', 'true');
      b.setAttribute('data-fxlock', '1');
      if (!b.getAttribute('title')) {
        b.setAttribute('title', 'Locked for Sub Vendors. Click to send a request to your Main Vendor.');
      }
    });
  }, [route]);

  /* ------------------------------ tour ------------------------------ */
  const tourStep = tour;
  useEffect(() => {
    if (tourStep == null) return;
    const place = () => {
      const step = TOUR[tourStep];
      const el = document.querySelector(step.sel) as HTMLElement | null;
      if (!el) {
        setTour(null);
        return;
      }
      const r = el.getBoundingClientRect();
      let box = { left: r.left, top: r.top, width: r.width, height: r.height };
      if (r.width > window.innerWidth * 0.8 || r.height > window.innerHeight * 0.8) {
        box = { left: r.left + 8, top: r.top + 8, width: Math.min(r.width, 600) - 16, height: 120 };
      }
      const ring = `left:${box.left - 6}px;top:${box.top - 6}px;width:${box.width + 12}px;height:${box.height + 12}px`;
      let cl = Math.min(window.innerWidth - 360, Math.max(12, box.left + box.width + 20));
      let ct = Math.min(window.innerHeight - 230, Math.max(12, box.top));
      if (box.left + box.width + 360 > window.innerWidth) {
        cl = Math.max(12, box.left);
        ct = Math.min(window.innerHeight - 230, box.top + box.height + 20);
      }
      setTourBox({ ring, card: `left:${cl}px;top:${ct}px` });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [tourStep]);

  useEffect(() => {
    if (tour != null || memGet('tourDone')) return;
    if (/[?&]notour/.test(window.location.search)) return;
    const t = window.setTimeout(() => setTour(0), 1200);
    return () => window.clearTimeout(t);
  }, [tour]);

  const endTour = () => {
    setTour(null);
    memSet('tourDone', 1);
  };

  /* ------------------------------ render ------------------------------ */
  const scopeLabel = scope.school || scope.project;

  return (
    <div className={`sv2${fx ? ' sv-fx' : ''}`}>
      <div className={`app${rail ? ' rail' : ''}${navOpen ? ' nav-open' : ''}`} id="sv2-app">
        {/* ---------------------------- sidebar ---------------------------- */}
        <aside className="sidebar">
          <div className="brand">
            <div className="brand-mark">E</div>
            <div className="brand-text">
              <div className="brand-name">EdumID</div>
              <div className="brand-sub">Sub Vendor Console</div>
            </div>
          </div>

          <div className="fx-navq">
            <input
              type="search"
              placeholder="Filter menu…"
              aria-label="Filter menu"
              value={navQ}
              onChange={(e) => setNavQ(e.target.value)}
            />
          </div>

          <nav className="nav-scroll" id="sv2-nav">
            {groups.map((g) => {
              const q = navQ.toLowerCase().trim();
              const matches = g.items.filter((it) => !q || (sv2Num(it.id) + it.label).toLowerCase().includes(q));
              if (q && matches.length === 0) return null;
              const closed = !!navClosed[g.group] && !q;
              const items = q ? matches : g.items;
              return (
                <div key={g.group}>
                  <button
                    type="button"
                    className={`nav-group-title${closed ? ' fx-closed' : ''}`}
                    onClick={() => {
                      const next = { ...navClosed, [g.group]: !navClosed[g.group] };
                      setNavClosed(next);
                      memSet('navClosed', next);
                    }}
                  >
                    {g.group}
                  </button>
                  {items.map((it) => {
                    const hide = closed && route !== it.id;
                    return (
                      <button
                        type="button"
                        key={it.id}
                        className={`nav-item${route === it.id ? ' active' : ''}${hide ? ' fx-hide' : ''}`}
                        data-nav={it.id}
                        onClick={() => navTo(it.id)}
                        aria-current={route === it.id ? 'page' : undefined}
                      >
                        <span className="ao-num">{sv2Num(it.id)}</span>
                        <Icon name={it.icon} size={18} />
                        <span className="nav-label">{it.label}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="sidebar-foot">
            <div className="avatar">—</div>
            <div className="sidebar-foot-text">
              <div className="sidebar-foot-name">—</div>
              <div className="sidebar-foot-role">Sub Vendor · identity loads in Phase B</div>
            </div>
          </div>
        </aside>

        {/* ---------------------------- top bar ---------------------------- */}
        <header className="topbar">
          <button
            className="icon-btn"
            data-act="toggle-nav"
            aria-label="Toggle navigation"
            onClick={() => {
              if (window.matchMedia('(max-width:820px)').matches) setNavOpen((v) => !v);
              else setRail((v) => !v);
            }}
          >
            <Icon name="menu" size={22} />
          </button>

          <span className="chip primary" id="sv2-badge">
            Screen {num}
          </span>
          <span className="page-title">{routeObj.label}</span>

          <span className={`chip primary sv-scope-chip${scopeLabel ? '' : ' sv-hidden'}`} hidden={!scopeLabel}>
            <Icon name="search" size={13} />
            {scopeLabel}
            <button
              type="button"
              className="sv-chip-x"
              aria-label="Clear scope"
              onClick={() => {
                const next = { school: null, project: null };
                setScope(next);
                memSet('scope', next);
                say('Scope cleared');
              }}
            >
              ✕
            </button>
          </span>

          <div className="topbar-search">
            <Icon name="search" size={20} />
            <input
              ref={searchRef}
              type="search"
              id="sv2-search"
              placeholder="Search clients, projects, orders… (Ctrl K for commands)"
              aria-label="Search my clients, projects, orders"
              autoComplete="off"
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                  e.preventDefault();
                  return;
                }
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPalQ(e.currentTarget.value);
                  setPalSel(0);
                  setPalette(true);
                }
              }}
            />
          </div>

          <div className="topbar-actions">
            <button className="fx-help" title="Tour and shortcuts" aria-label="Help" onClick={() => setHelp(true)}>
              ?
            </button>

            <button
              className="fx-pill"
              title="Credits and plans — balance needs the credits module (no backend read yet)"
              onClick={() => navTo('ao-credits')}
            >
              <span aria-hidden="true">◈</span> — <span className="l">credits</span>
            </button>

            <button
              className="icon-btn"
              data-act="toggle-theme"
              aria-label="Toggle theme"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={20} />
            </button>

            <button
              className="btn btn-sm btn-tonal sv-ctx-btn"
              aria-haspopup="true"
              aria-expanded={ctxOpen}
              aria-label="Change scope: school, project, academic year"
              title="Change scope (my own schools only)"
              onClick={() => {
                setCtxOpen((v) => !v);
                setNotifs(false);
                setTasks(false);
              }}
            >
              <Icon name="layers" size={16} />
              <span className="sv-ctx-label">Scope</span>
            </button>

            <button
              className="icon-btn"
              aria-haspopup="true"
              aria-expanded={tasks}
              aria-label="Task center"
              title="Task center"
              style={{ position: 'relative' }}
              onClick={() => {
                setTasks((v) => !v);
                setNotifs(false);
                setCtxOpen(false);
              }}
            >
              <Icon name="checkCircle" size={20} />
              <span className={`sv-badge-dot${activity.length ? ' on' : ''}`} id="sv2-task-dot" />
            </button>

            <button
              className="icon-btn"
              aria-haspopup="true"
              aria-expanded={notifs}
              aria-label="Notifications"
              title="Notifications"
              style={{ position: 'relative' }}
              onClick={() => {
                setNotifs((v) => !v);
                setTasks(false);
                setCtxOpen(false);
              }}
            >
              <Icon name="bell" size={20} />
              <span className={`sv-badge-dot${activity.length ? ' on' : ''}`} id="sv2-notif-dot" />
            </button>

            <div className="avatar">—</div>
            <button
              className="icon-btn"
              data-act="logout"
              title="Sign out"
              aria-label="Sign out"
              style={{ marginLeft: 4 }}
              onClick={() => {
                try {
                  sessionStorage.removeItem('edumid.token');
                  sessionStorage.removeItem('edumid.role');
                } catch {
                  /* ignore */
                }
                window.location.href = '/login';
              }}
            >
              <Icon name="logout" size={20} />
            </button>
          </div>
        </header>

        {/* ---------------------------- content ---------------------------- */}
        <main className="content" id="sv2-view">
          <ContextStrip
            route={route}
            num={num}
            label={routeObj.label}
            drill={drill}
            onNav={navTo}
          />
          <ScreenBody
            route={route}
            num={num}
            label={routeObj.label}
            activity={activity}
            onNav={navTo}
            onSheet={(label, ctx, done, body, msg) => openSheet(label, ctx, done, { body, msg })}
            onStudents={openStudents}
            studentsFocus={studentsFocus}
          />
        </main>
      </div>

      {/* ---------------------------- go-to box ---------------------------- */}
      <div className="ao-goto">
        <label htmlFor="sv2-g">Go to screen</label>
        <input
          id="sv2-g"
          ref={goRef}
          type="number"
          min={1}
          max={visible.length}
          placeholder="#"
          value={goTo}
          onChange={(e) => setGoTo(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return;
            /* 41 = My School. The prototype keeps this route HIDDEN
               (`{ id: 'clients', label: 'My School', hidden: true }`, :2536) so it
               has no live number — the prototype's own visible #41 is
               "Notifications & activity". The screen-41 contract (task + gap map
               row 41) names this screen, so 41 opens it here; every other number
               keeps the prototype's numbering. */
            if (goTo.trim() === '41') {
              navTo('myschool');
              setGoTo('');
              say('My School — the prototype hides this route, so it has no number of its own');
              (e.currentTarget as HTMLInputElement).blur();
              return;
            }
            const r = visible[Number(goTo) - 1];
            if (r) {
              navTo(r.id);
              setGoTo('');
              (e.currentTarget as HTMLInputElement).blur();
            } else {
              say('No screen with that number. Valid: 1 to ' + visible.length);
            }
          }}
        />
        <button id="sv2-fxbtn" title="Switch look" onClick={() => setFx((v) => !v)}>
          {fx ? 'Classic look' : 'Futuristic look'}
        </button>
        <button id="sv2-help" title="Shortcuts" aria-label="Shortcuts" onClick={() => setHelp(true)}>
          ?
        </button>
      </div>

      {/* ---------------------------- floating + ---------------------------- */}
      <div className={`fx-fab${fabOpen ? ' open' : ''}`}>
        <div className="fx-fab-menu">
          {[
            { label: 'Add staff member', run: () => navTo('ao-staff') },
            { label: 'Assign a job to staff', run: () => navTo('ao-staff') },
            { label: 'Send an order to EdumID', run: () => navTo('ao-credits') },
            { label: 'Open Supplies Shop', run: () => navTo('ao-shop') },
            {
              label: 'Search everything (Ctrl K)',
              run: () => {
                setPalQ('');
                setPalSel(0);
                setPalette(true);
              },
            },
          ].map((a) => (
            <button
              type="button"
              key={a.label}
              onClick={() => {
                setFabOpen(false);
                a.run();
              }}
            >
              {a.label}
            </button>
          ))}
        </div>
        <button className="fx-fab-btn" aria-label="Quick actions" title="Quick actions" onClick={() => setFabOpen((v) => !v)}>
          +
        </button>
      </div>

      {/* ---------------------------- command palette ---------------------------- */}
      <div
        className={`fx-pal-back${palette ? ' on' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setPalette(false);
        }}
      >
        <div className="fx-pal" role="dialog" aria-label="Command palette">
          <input
            ref={palInRef}
            value={palQ}
            placeholder="Jump to a screen or run an action…"
            autoComplete="off"
            onChange={(e) => {
              setPalQ(e.target.value);
              setPalSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setPalette(false);
              else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setPalSel((s) => Math.min(palCur.length - 1, s + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setPalSel((s) => Math.max(0, s - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const item = palCur[palSel];
                if (item) {
                  setPalette(false);
                  item.run();
                }
              }
            }}
          />
          <ul>
            {palCur.length === 0 && <li>No match</li>}
            {palCur.map((i, n) => (
              <li
                key={i.kind + i.label}
                className={n === palSel ? 'sel' : ''}
                onMouseEnter={() => setPalSel(n)}
                onClick={() => {
                  setPalette(false);
                  i.run();
                }}
              >
                <b>{i.label}</b>
                <small>{i.kind === 'Action' ? 'Action · ' + i.group : i.group}</small>
              </li>
            ))}
          </ul>
          <div className="fx-pal-foot">
            <span>
              <span className="fx-kbd">↑</span> <span className="fx-kbd">↓</span> move
            </span>
            <span>
              <span className="fx-kbd">Enter</span> open
            </span>
            <span>
              <span className="fx-kbd">Esc</span> close
            </span>
          </div>
        </div>
      </div>

      {/* ---------------------------- help sheet ---------------------------- */}
      {help && (
        <div
          className="fx-pal-back on"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHelp(false);
          }}
        >
          <div className="fx-keys" role="dialog" aria-label="Help">
            <h3>Help and shortcuts</h3>
            {[
              ['Jump to a screen by number', 'G'],
              ['Command palette', 'Ctrl / Cmd + K'],
              ['Undo', 'Ctrl + Z'],
              ['Close panel or dialog', 'Esc'],
              ['Go to screen number', 'Type it in the box at the bottom left'],
              ['Shortcuts help', '?'],
            ].map((r) => (
              <div key={r[0]}>
                <span>{r[0]}</span>
                <b>{r[1]}</b>
              </div>
            ))}
            <p>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => {
                  setHelp(false);
                  setTour(0);
                }}
              >
                Take the tour
              </button>
              <button className="btn btn-outline btn-sm" onClick={() => setHelp(false)}>
                Close
              </button>
            </p>
          </div>
        </div>
      )}

      {/* ---------------------------- tour ---------------------------- */}
      <div className={`fx-tour-back${tour != null ? ' on' : ''}`} />
      <div className={`fx-tour-ring${tour != null ? ' on' : ''}`} style={parseStyle(tourBox.ring)} />
      {tour != null && (
        <div className="fx-tour-card on" style={parseStyle(tourBox.card)}>
          <h3>{TOUR[tour].title}</h3>
          <p>{TOUR[tour].body}</p>
          <div className="r">
            <span>
              {tour + 1} of {TOUR.length}
            </span>
            <button className="btn btn-outline btn-sm" onClick={endTour}>
              Skip
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (tour + 1 >= TOUR.length) endTour();
                else setTour(tour + 1);
              }}
            >
              {tour === TOUR.length - 1 ? 'Done' : 'Next'}
            </button>
          </div>
        </div>
      )}

      {/* ---------------------------- notifications flyout ---------------------------- */}
      {notifs && (
        <div className="sv-flyout" role="dialog" aria-label="Notification center">
          <div className="sv-fly-head">
            <div>
              <div className="sv-fly-title">Notifications</div>
              <div className="sv-fly-sub">Collection, proofs, orders, payments — my own scope only (§W)</div>
            </div>
            <div className="sv-fly-actions">
              <button
                className="btn btn-sm btn-text"
                onClick={() => {
                  setNotifs(false);
                  setSheet({ mode: 'activity', label: 'Notifications & activity', ctx: '', danger: false, input: false, inputLabel: '', lock: false });
                }}
              >
                Activity log
              </button>
              <button className="icon-btn" aria-label="Close notifications" onClick={() => setNotifs(false)}>
                ✕
              </button>
            </div>
          </div>
          <div className="sv-fly-body">
            <div className="sv-fly-empty">
              No notifications to show. The feed needs <b>GET /notifications</b> for a vendor token — not built yet
              (parity map M-rows), so nothing is faked here.
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------- task flyout ---------------------------- */}
      {tasks && (
        <div className="sv-flyout" role="dialog" aria-label="Task center">
          <div className="sv-fly-head">
            <div>
              <div className="sv-fly-title">Tasks</div>
              <div className="sv-fly-sub">Universal task center · my assigned work and approvals (owner and staff)</div>
            </div>
            <div className="sv-fly-actions">
              <button className="icon-btn" aria-label="Close task center" onClick={() => setTasks(false)}>
                ✕
              </button>
            </div>
          </div>
          <div className="sv-fly-body">
            <div className="sv-fly-empty">
              No tasks to show. <b>/tasks</b> is client-scope only today, so a vendor token gets 403 — no sample rows.
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------- scope flyout ---------------------------- */}
      {ctxOpen && (
        <div className="sv-flyout sv-flyout-ctx" role="dialog" aria-label="Context switcher">
          <div className="sv-fly-head">
            <div>
              <div className="sv-fly-title">Context</div>
              <div className="sv-fly-sub">Narrow the console to my own My School &amp; projects (§W)</div>
            </div>
            <div className="sv-fly-actions">
              <button className="icon-btn" aria-label="Close context" onClick={() => setCtxOpen(false)}>
                ✕
              </button>
            </div>
          </div>
          <div className="sv-fly-body">
            <div style={{ padding: '0 16px 12px' }}>
              <div className="field">
                <label htmlFor="sv2-ctx-school">School-Client</label>
                <select id="sv2-ctx-school" value="" disabled onChange={() => undefined}>
                  <option value="">— no schools loaded (needs GET /clients)</option>
                </select>
              </div>
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="sv2-ctx-project">Project</label>
                <select id="sv2-ctx-project" value="" disabled onChange={() => undefined}>
                  <option value="">— no projects loaded (needs GET /vendor/projects)</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() => {
                    const next = { school: null, project: null };
                    setScope(next);
                    memSet('scope', next);
                    setCtxOpen(false);
                    say('Scope cleared');
                  }}
                >
                  Clear
                </button>
              </div>
              <p className="sv2-note" style={{ marginTop: 12 }}>
                The chip and Clear work; the pickers stay empty until the school/project reads exist.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------- detail drawer ---------------------------- */}
      <div className={`sv-drawer-back${drill ? ' on' : ''}`} onClick={() => setDrill(null)} />
      <aside className={`sv-drawer${drill ? ' on' : ''}`} role="dialog" aria-label="Detail">
        {drill && (
          <>
            <div className="sv-dr-head">
              <div>
                <div className="sv-crumb">
                  Screen {sv2Num(drill.route ?? route)} · {sv2Lab(drill.route ?? route)}
                </div>
                <h3>{drill.title}</h3>
                <div className="sv-dr-sub">
                  {drill.entity ? drill.entity + ' ' : ''}
                  {drill.id ?? ''}
                </div>
              </div>
              <button className="sv-dr-x" aria-label="Close detail" onClick={() => setDrill(null)}>
                ✕
              </button>
            </div>
            <div className="sv-dr-body">
              {drill.chips && drill.chips.length > 0 && (
                <div className="sv-dr-sec">
                  <h4>Status</h4>
                  {drill.chips.map((c) => (
                    <span className="sv-dr-chip" key={c}>
                      {c}
                    </span>
                  ))}
                </div>
              )}
              <div className="sv-dr-sec">
                <h4>Details</h4>
                {drill.heads && drill.heads.length > 0 ? (
                  <table className="sv-tbl">
                    <thead>
                      <tr>
                        {drill.heads.map((h) => (
                          <th key={h}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {(drill.cells ?? []).map((c, i) => (
                          <td key={i}>{c}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                ) : (
                  <div className="sv-dr-kv">
                    {(drill.cells ?? []).map((c, i) => (
                      <div key={i} style={{ display: 'contents' }}>
                        <b>{i === 0 ? 'Record' : 'Field ' + (i + 1)}</b>
                        <span>{c}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="sv-dr-sec">
                <h4>Related screens</h4>
                <div className="sv-dr-links">
                  {(SV2_RELATED[drill.route ?? route] ?? ['dashboard', 'today']).map((id) => (
                    <button key={id} onClick={() => navTo(id)}>
                      <span className="ao-num">{sv2Num(id)}</span>
                      {sv2Lab(id)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sv-dr-sec">
                <h4>Note</h4>
                <textarea className="sv-dr-note" placeholder="Add a note for your team…" id="sv2-dr-note" />
                <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                  <button
                    className="btn btn-primary btn-sm"
                    data-a11="1"
                    onClick={() => {
                      const el = document.getElementById('sv2-dr-note') as HTMLTextAreaElement | null;
                      const v = el?.value?.trim() ?? '';
                      if (!v) {
                        say('Type a note first');
                        return;
                      }
                      logAction('Note on ' + drill.title, drill.title, v);
                      if (el) el.value = '';
                      say('Note saved to Activity log');
                    }}
                  >
                    Save note
                  </button>
                  <button className="btn btn-outline btn-sm" data-a11="1" onClick={() => setDrill(null)}>
                    Back
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </aside>

      {/* ---------------------------- action sheet ---------------------------- */}
      {sheet && (
        <div className="sv-act-back" onClick={(e) => e.target === e.currentTarget && setSheet(null)}>
          <div className="sv-act" role="dialog" aria-modal="true" aria-labelledby="sv2-act-t">
            <h3 id="sv2-act-t">{sheet.label}</h3>
            <p className="sv-act-sub">
              {sheet.mode === 'activity'
                ? activity.length
                  ? 'Actions you confirmed in this browser.'
                  : 'Nothing yet. Actions you confirm will show here.'
                : sheet.ctx
                  ? 'For: ' + sheet.ctx
                  : 'Confirm to continue.'}
            </p>

            {sheet.mode === 'confirm' && sheet.body && <p className="sv-act-body">{sheet.body}</p>}

            {sheet.mode === 'activity' ? (
              <div className="sv-act-rows">
                {activity.slice(0, 30).map((a, i) => (
                  <div key={i}>
                    <span>
                      <b>{a.label}</b>
                      {a.ctx ? ' · ' + a.ctx : ''}
                      {a.note ? (
                        <>
                          <br />
                          <small>{a.note}</small>
                        </>
                      ) : null}
                    </span>
                    <small>
                      {new Date(a.t).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </small>
                  </div>
                ))}
              </div>
            ) : (
              <>
                {sheet.input && (
                  <div className="field">
                    <label htmlFor="sv2-act-v">{sheet.inputLabel}</label>
                    <input
                      id="sv2-act-v"
                      autoComplete="off"
                      value={sheetValue}
                      onChange={(e) => setSheetValue(e.target.value)}
                    />
                  </div>
                )}
                {sheet.danger && (
                  <p className="sv-act-warn">
                    <b>This cannot be undone from here.</b> You can reverse it later from the record.
                  </p>
                )}
                <div className="field">
                  <label htmlFor="sv2-act-n">Note (optional)</label>
                  <input
                    id="sv2-act-n"
                    autoComplete="off"
                    value={sheetNote}
                    onChange={(e) => setSheetNote(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') confirmSheet();
                    }}
                  />
                </div>
              </>
            )}

            <div className="sv-act-foot">
              {sheet.mode === 'activity' ? (
                <button className="btn btn-primary btn-sm" onClick={() => setSheet(null)}>
                  Close
                </button>
              ) : (
                <>
                  <button className="btn btn-outline btn-sm" onClick={() => setSheet(null)}>
                    Cancel
                  </button>
                  <button
                    className="btn btn-primary btn-sm"
                    style={sheet.danger ? { background: 'linear-gradient(135deg,#b3261e,#e5484d)' } : undefined}
                    onClick={confirmSheet}
                  >
                    {sheet.label.length > 24 ? 'Confirm' : sheet.label}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ---------------------------- toast + progress ---------------------------- */}
      {toast && (
        <div className="sv2-toast" key={toast.id}>
          {toast.text}
        </div>
      )}
      <div className={`fx-bar${barKey ? ' go' : ''}`} key={barKey} />
    </div>
  );
}

/* ------------------------------------------------------------------ */

function parseStyle(css: string): React.CSSProperties {
  const out: Record<string, string> = {};
  css.split(';').forEach((part) => {
    const [k, v] = part.split(':');
    if (!k || !v) return;
    const key = k.trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    out[key] = v.trim();
  });
  return out as React.CSSProperties;
}

function ContextStrip({
  route,
  num,
  label,
  drill,
  onNav,
}: {
  route: string;
  num: string;
  label: string;
  drill: Drill | null;
  onNav: (id: string) => void;
}) {
  const related = (SV2_RELATED[route] ?? ['dashboard', 'today']).filter((id) => sv2Num(id));
  return (
    <div className="ao-ctx">
      <span className="ao-num">{num}</span>
      <b>{label}</b>
      {drill?.entity ? (
        <>
          <span>› {drill.entity}</span>
          <button onClick={() => onNav(route)}>Close detail</button>
        </>
      ) : null}
      <span style={{ marginLeft: 8 }}>Related:</span>
      {related.map((id) => (
        <button key={id} onClick={() => onNav(id)}>
          <span className="ao-num">{sv2Num(id)}</span>
          {sv2Lab(id)}
        </button>
      ))}
    </div>
  );
}

/**
 * Screen body. Phase A built the shell; Phase B adds the real bodies one screen
 * at a time. Screen 01 Dashboard is live (SvV2Dashboard.tsx, wired to
 * GET /vendor/overview + print-jobs + proofs + projects + profile). The three
 * pure client-side screens (All Screens index, Notifications & activity,
 * Credits balance) work from the shell's own state; every other screen still
 * states honestly what read it needs.
 */
function ScreenBody({
  route,
  num,
  label,
  activity,
  onNav,
  onSheet,
  onStudents,
  studentsFocus,
}: {
  route: string;
  num: string;
  label: string;
  activity: ActivityRow[];
  onNav: (id: string) => void;
  onSheet: (label: string, ctx: string, done?: (txt: string) => void, body?: string, msg?: string) => void;
  onStudents: (clientId: string) => void;
  /** School handed to Students & Photos by My School's "Students (N to fix)". */
  studentsFocus: string | null;
}) {
  /* Screen 01 — Dashboard, real bodies (Phase B). */
  if (route === 'dashboard') return <SvV2Dashboard onNav={onNav} />;

  /* Screen 02 — All Screens: pure client-side index of the prototype route table. */
  if (route === 'ao-index') return <SvV2Screen02 onNav={onNav} />;

  /* Screen 03 — Today Board: GET /vendor/overview + GET /vendor/print-jobs. */
  if (route === 'today') return <SvV2Screen03 onNav={onNav} onSheet={onSheet} />;

  /* Screen 04 — Schools: GET /clients + roster-counts (POST /clients not wired). */
  if (route === 'schools') return <SvV2Screen04 onNav={onNav} onSheet={onSheet} />;

  /* Screen 41 — My School: the prototype's `clients` route (label "My School",
     hidden at :2536, unhidden as "School hub" by ADD-ON 8 :7571-7573).
     GET /clients + GET /clients/:id/data-hub/summary (+ roster-counts fallback)
     + GET /vendor/projects. `myschool` / `my-school` resolve here (sv2Routes). */
  if (route === 'clients') return <SvV2Screen41 onNav={onNav} onSheet={onSheet} onStudents={onStudents} />;

  /* Screen 05 — Project workspace: projects + proofs + quotes + print-jobs + clients +
     roster-counts + students + photos + templates (navTo('projects') resolves here via
     SV2_REDIRECTS: projects → p-projects). */
  if (route === 'p-projects' || route === 'projects') return <SvV2Screen05 onNav={onNav} onSheet={onSheet} />;

  /* Screen 07 — Data hub: records/photos/batches/orders/import/daily, wired to the
     vendor data-hub endpoints (GET /clients/:id/records, /data-hub/summary,
     /batches, /orders; POST photos/:id/approve|reject, /batches,
     /batches/:batchId/send-to-print; PATCH + DELETE /clients/:id/students/:id).
     Route id is the prototype's own `ao-data`; `datahub` / `data-hub` resolve here. */
  if (route === 'ao-data') return <SvV2Screen06 onNav={onNav} onSheet={onSheet} />;

  /* Screen 08 — Students & Photos: GET /clients + /clients/:id/students +
     /students/roster-counts + /photos, inline PATCH name/class/roll, soft DELETE.
     Route id is the prototype's own `students`; `students-photos` resolves here. */
  if (route === 'students')
    return <SvV2Screen07 onNav={onNav} onSheet={onSheet} focusClientId={studentsFocus} />;

  /* Screen 09 — Student data import: GET /clients + /clients/:id/students/roster-counts
     (the school's real class list) + /students + /imports, then
     POST /clients/:id/imports/students (api.ts:274 · imports.controller.ts:16).
     Route id is the prototype's own `import`; `student-import` /
     `students-import` / `import-students` resolve here. */
  if (route === 'import') return <SvV2Screen08 onNav={onNav} onSheet={onSheet} onStudents={onStudents} />;

  /* Screen 10 — Form settings: GET/PATCH /clients/:id/form-settings,
     DELETE /clients/:id/form-settings/custom/:fieldId, POST …/reset
     (clients/form-settings.controller.ts:88-110). Prototype body is the
     embedded SV_PROTO["Vendor-FormSettings"] (:5501); route id is the
     prototype's own `formsettings`. */
  if (route === 'formsettings') return <SvV2Screen09 onNav={onNav} onSheet={onSheet} />;

  /* Screen 10 (task) / 11 (prototype nav) — AI Photo Studio: the prototype's
     `photostudio` route (:2510) rendered through SV_PROTO['Vendor-PhotoStudio']
     (:5502). GET /clients + /clients/:id/photos; POST …/photos/:studentId/
     approve|reject, PATCH …/photos/:photoId/correct, POST …/photos (upload),
     POST …/photos/bulk-match (apply approved). */
  if (route === 'photostudio') return <SvV2Screen10 onNav={onNav} onSheet={onSheet} />;

  /* Screen 11 (gap map) — Templates: the prototype's `templates` route (:2511),
     rendered through SV_PROTO['Vendor-Templates'] (:5503). GET /clients/:id/templates,
     POST …/templates (assign a library layout or a new v1 draft), PATCH …/templates/:id
     (rename / product kind), DELETE …/templates/:id (409 TEMPLATE_IN_USE while in use);
     school picker = GET /clients, class groups = GET …/students/roster-counts,
     the assign library = GET /api/designs (double prefix /api/v1/api/designs). */
  if (route === 'templates') return <SvV2Screen11 onNav={onNav} onSheet={onSheet} />;

  /* Screen 12 (gap map) — Proofs: the prototype's `proofs` route (:2512), rendered
     through SV_PROTO['Vendor-Proofs'] (:5504). GET /vendor/proofs (list) +
     POST /projects/:projectId/proofs (draft, 404 PROJECT_NOT_FOUND) +
     POST /proofs/:proofId/review (404 PROOF_NOT_FOUND / 400 BAD_DECISION);
     project picker = GET /vendor/projects. */
  if (route === 'proofs') return <SvV2Screen12 onSheet={onSheet} />;

  /* Screen 13 (gap map) — Tasks: GET /tasks (vendor scope, internal tasks) +
     GET /tasks/overdue, PATCH /tasks/:id (status change). Route id is the
     prototype's own `tasks` (:2513). */
  if (route === 'tasks') return <SvV2Screen13 onNav={onNav} onSheet={onSheet} />;

  /* Screen 14 (gap map) — Quote builder: the prototype's `p-quotes` route
     (:2514, alias `quotes` → `p-quotes` at :2539), rendered through
     SV_PROTO['Vendor-Quote']. GET /vendor/quotes (list) + GET /vendor/quotes/:id
     (single quote — contract agreed, route not on the server yet) +
     GET /vendor/projects + POST /projects/:projectId/quotes (draft create). */
  if (route === 'p-quotes' || route === 'quotes') return <SvV2Screen14 onNav={onNav} onSheet={onSheet} />;

  /* Screen 15 (gap map) — Print order wizard: the prototype's own `printorder`
     route (sv2Routes.ts:52, alias `p-order-wizard` → `printorder`), rendered
     through SV_PROTO['Vendor-PrintOrder'] (the wizard's Review step).
     GET /vendor/quotes + /vendor/quotes/:id + /vendor/print-jobs +
     /vendor/proofs + /clients/:id/students/roster-counts + /clients/:id/templates,
     writes = POST /projects/:projectId/print-orders + POST /print-orders/:orderId/release. */
  if (route === 'printorder' || route === 'p-order-wizard')
    return <SvV2Screen15 onNav={onNav} onSheet={onSheet} />;

  /* Screen 16 (gap map) — Print orders: the prototype's `p-orders` route
     (sv2Routes.ts:53, alias `orders` → `p-orders` :93), rendered through
     SV_PROTO['Vendor-Orders']. One real read: GET /vendor/print-jobs
     (api.ts:610). Tab counts come from the returned rows; no write fires here. */
  if (route === 'p-orders' || route === 'orders') return <SvV2Screen16 onNav={onNav} />;

  /* Screen 17 (gap map) — Production floor: the prototype's `p-production` route
     (sv2Routes.ts:54, alias `production` → `p-production` :94), rendered through
     SV_PROTO['Vendor-Production']. One real read: GET /vendor/production-jobs
     (api.ts productionJobs · vendor.controller.ts:127 · vendor.service.ts:381).
     Columns = the backend's production_jobs.status vocabulary; GETs only. */
  if (route === 'p-production' || route === 'production') return <SvV2Screen17 onNav={onNav} />;

  /* Screen 18 (gap map) — Operator stage: the prototype's `operator` route
   * (sv2Routes.ts:55, Commercial group). GET /ops/jobs (assigned operator,
   * vendor-scoped) shows the current finishing stage + next jobs;
   * POST /ops/stages/:assignmentId/progress records qty/wastage/remarks and
   * completion — wired behind a confirm, success path NOT executed
   * (data-safety rule). Route id is the prototype's own `operator`. */
  if (route === 'operator') return <SvV2Screen18 onNav={onNav} />;

  /* Screen 19 — Dispatch and delivery: the prototype's `dispatch` route
   * (sv2Routes.ts:56, Commercial group). GET /vendor/dispatches (real read);
   * POST /orders/:orderId/ready-for-dispatch + POST /orders/:orderId/dispatch
   * are wired by reference only — their success paths are NOT executed
   * (data-safety rule). No dispatch-detail route exists yet, so row click
   * opens the shell drawer. */
  if (route === 'dispatch') return <SvV2Screen19 onNav={onNav} />;

  /* Screen 21 (live number via sv2Num) — Reprint requests: the prototype's
   * `reprints` route (sv2Routes.ts:57, Commercial group). One real read:
   * GET /reprint (reprintApi.listReprints, api.ts:1500 · reprint.controller.ts:122 ·
   * reprint.service.ts:1102). Writes (POST /reprint, /reprint/:id/school-approve,
   * /reprint/:id/resolve, GET /reprint/rates) are declared in api.ts but NOT
   * executed from this screen (data-safety rule). */
  if (route === 'reprints') return <SvV2Screen20 onNav={onNav} />;

  /* Screen 21 (live number via sv2Num) — Public orders (Retail): the prototype's
   * `publicorders` route (sv2Routes.ts:58, Commercial group). One real read:
   * GET /vendor/my-orders (subVendorApi.myOrders, api.ts:668 ·
   * vendor.controller.ts:myOrders). GETs only — approve / refund / decline have
   * no write route, so they stay honest disabled. Row click opens the shell
   * drawer (window.SV_openDrill) with an honest note; no detail route yet. */
  if (route === 'publicorders') return <SvV2Screen21 onNav={onNav} />;

  /* Screen 22 (live number via sv2Num) — My Orders: the prototype's `my-orders`








   * route (sv2Routes.ts:59, Commercial group). One real read:
   * GET /vendor/my-orders (subVendorApi.myOrders, api.ts:668 · vendor.controller.ts:myOrders).
   * Table: Order / Customer / Order date / Payment status / Status; the Status
   * column is a 3-step stepper (Placed → Payment → Fulfilled) lit from
   * payment_status because the endpoint returns no order-status column.
   * "Create order" has no route → honest disabled. Row click → shell drill with
   * an honest note; no order-detail route exists yet. */
  if (route === 'my-orders') return <SvV2Screen22 onNav={onNav} />;

  /* Screen 23 — Product Rates: GET /public/catalog (no vendor rate write). */
  if (route === 'ao-rates') return <SvV2Screen23 onSheet={onSheet} />;

  /* Screen 24/25 — Supplies Shop: route id `ao-shop` (sv2Routes.ts:61,
     Commercial group). Products from GET /public/catalog; My supply orders from
     GET /clients/:clientId/invoices (subVendorApi.listInvoices, api.ts:305),
     gated on a client id in scope. Adds and wallet payment are honest-disabled
     — no cart route and no executed write. Task names the file SvV2Screen24.tsx;
     the route id, not the number, is the contract. */
  if (route === 'ao-shop') return <SvV2Screen24 onNav={onNav} />;

  if (route === 'ao-notif') {
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Notifications &amp; activity</h1>
            <p>
              Every action you confirm in this console is written here (localStorage <code>sv_mem_activity</code>).
            </p>
          </div>
        </div>
        <section className="card sv2-body">
          <h2>Activity log</h2>
          {activity.length === 0 ? (
            <p>Nothing yet. Actions you confirm will show here.</p>
          ) : (
            <table className="data" style={{ width: '100%' }}>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Action</th>
                  <th>For</th>
                  <th>Note</th>
                  <th>Screen</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((a, i) => (
                  <tr key={i}>
                    <td className="cell-sub">
                      {new Date(a.t).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="cell-main">{a.label}</td>
                    <td className="cell-sub">{a.ctx || '—'}</td>
                    <td className="cell-sub">{a.note || '—'}</td>
                    <td className="cell-sub">
                      {sv2Num(a.route) ? sv2Num(a.route) + ' · ' + sv2Lab(a.route) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="sv2-note">
            The server-side notification feed (GET /notifications for a vendor token) is not built yet, so this screen
            shows only what happened in this browser — no sample rows.
          </p>
        </section>
      </>
    );
  }

  if (route === 'ao-credits') return <SvV2Screen27 onNav={onNav} />;

  /* Screen 28 (gap map) — Finance: the prototype's `finance` route
   * (sv2Routes.ts:67, Finance group), rendered through SV_PROTO['Vendor-Finance'].
   * GET /finance/wallet/:clientId (client picked via GET /clients),
   * GET /finance/settlement/ledger and GET /finance/settlement/withdrawals —
   * real reads, caller-scoped. POST /finance/settlement/withdrawal
   * (svFinanceApi.requestWithdrawal) is declared but its success path is NOT
   * executed — “Request withdrawal” stays honest-disabled. GETs only. */
  if (route === 'finance') return <SvV2Screen28 onNav={onNav} />;

  /* Screen 33 (live number via sv2Num) — Settlements: route `settlements`
   * (sv2Routes.ts:72, Finance group). GET /finance/settlement/ledger and
   * GET /finance/settlement/withdrawals — real reads, caller-scoped (C77).
   * POST /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal,
   * api.ts:2142) is declared but its success path is NOT executed —
   * “Request withdrawal” stays honest-disabled. GETs only. */
  if (route === 'settlements') return <SvV2Screen33 onNav={onNav} />;

  /* Screen 34 (live number via sv2Num) — Earnings and commission: route `commission`
   * (sv2Routes.ts:73, Finance group). Real reads: GET /commission/rules
   * (api.ts:2174), GET /commission/report (api.ts:2178),
   * GET /commission/sales-persons (api.ts:2182) — caller-scoped, this vendor only.
   * Writes POST /commission/rules, POST /commission/sales-persons,
   * POST /commission/orders/:orderId/attribution and
   * POST /commission/orders/:orderId/compute exist in api.ts but are NOT executed
   * here — the write buttons stay disabled and explain the gap on click. GETs only. */
  if (route === 'commission') return <SvV2Screen34 onNav={onNav} />;

  /* Screen 35 (live number via sv2Num) — Financial documents: route `fin-docs`
   * (sv2Routes.ts:74, Finance group). GET /finance/docs
   * (svFinanceApi.docs, api.ts:2186-2187) — C81 documents in scope, caller
   * scoped; GET /finance/docs/:id (svFinanceApi.doc, api.ts:2190-2193) feeds
   * the row-click detail drawer with the document's C81 event history. GETs
   * only — no write is fired from this screen. Row click → shell drawer
   * (SvV2Shell.tsx :1208-1306); no document-detail route exists in sv2Routes,
   * so nothing is invented. */
  if (route === 'fin-docs') return <SvV2Screen35 onNav={onNav} />;

  /* Screen 36 (live number via sv2Num) — Reports and commission: route `p-reports`
   * (sv2Routes.ts:75, Finance group). Real reads: GET /vendor/overview (scope
   * counts), GET /reprint/report (C38 reprint liability), GET /finance/profit
   * (revenue / direct / operating / commission / net) — caller-scoped, this
   * vendor only; GETs only, no write exists for this screen. Collections and
   * settlement render — with the reason named; Export stays disabled because no
   * export route exists; row click names the missing report-detail route.
   */
  if (route === 'p-reports') return <SvV2Screen36 onNav={onNav} />;

  /* Screen 37 (live number via sv2Num) — Complaints: the prototype's `complaints`
   * route (sv2Routes.ts:78, Support group), rendered through SV_PROTO["Vendor-Complaints"]
   * (SV_PROTO_ROUTE :2538). Real reads: GET /school/complaints (schoolApi.complaints,
   * api.ts:1176) and GET /vendor/tickets (svFinanceApi.tickets, api.ts:2196). GETs only —
   * no write route exists for this screen. There is no client method for
   * GET /school/complaints/:id, so row click opens the shell drawer from the list row
   * only and names the gap honestly. */
  if (route === 'complaints') return <SvV2Screen37 onNav={onNav} onSheet={onSheet} />;

  /* Screen 38 (live number via sv2Num) — Design Studio: route `designstudio`
   * (sv2Routes.ts:81, Tools group). Real reads: GET /api/designs +
   * GET /api/change-requests + GET /api/batches (svFinanceApi, api.ts:2202-2211).
   * All three answer 403 for vendor_admin (no design.* permission seed), so the
   * screen renders the server's own 403 note per table — honest-disabled/gap,
   * never sample data. "Create design" / "Create batch" are writes whose success
   * path is not executed here. Row click names the missing design-detail route. */
  if (route === 'designstudio') return <SvV2Screen38 onNav={onNav} onSheet={onSheet} />;

  /* Screen 39 (live number via sv2Num) — My Profile: route `profile`
   * (sv2Routes.ts:84, Account group). Rendered from the nearest account/identity
   * doc the prototype has (`Vendor-Settings` — there is no `Vendor-Profile`
   * key in SV_PROTO). GET /vendor/profile (vendorApi.profile, api.ts:727) ·
   * identity card + documents table · honest-disabled "Request update" (no
   * write route for this screen). GETs only.
   */
  if (route === 'profile') return <SvV2Screen39 onNav={onNav} />;

  /* Screen 40 (live number via sv2Num) — Vendor settings: route `p-settings`
   * (sv2Routes.ts:85, Account group), rendered through SV_PROTO['Vendor-Settings']
   * (:5519, SV_PROTO_ROUTE "Vendor-Settings" → "p-settings" :2538). One real read:
   * GET /clients/:clientId/form-settings (formSettingsApi.get, api.ts:1046 ·
   * vendor.controller.ts:88-110). Writes PATCH/DELETE/POST exist in api.ts but
   * their success paths are NOT executed here — "Save settings" stays
   * honest-disabled (data-safety rule). No settings detail route exists, so row
   * click names the gap inline. */
  if (route === 'p-settings') return <SvV2Screen40 onNav={onNav} onSheet={onSheet} />;

  /* Screen 29 (live number via sv2Num) — Wallet & Payments: route `wallet`*
   * (sv2Routes.ts:68, Finance group). GET /clients resolves :clientId; the
   * picked client's wallet + per-client ledger come from GET
   * /finance/wallet/:clientId (svFinanceApi.wallet, api.ts:2123) — C76.
   * GETs only: “Request withdrawal” stays honest-disabled because POST
   * /finance/settlement/withdrawal (svFinanceApi.requestWithdrawal, api.ts:2143)
   * is declared but NOT executed here. Row click → no ledger-detail route,
   * honest inline note.
   */
  if (route === 'wallet') return <SvV2Screen29 onNav={onNav} />;

  /* Screen 31 (live number via sv2Num) — Reprint Rates: route `rates`
   * (sv2Routes.ts:70, Finance group). GET /reprint/rates
   * (svFinanceApi.reprintRates, api.ts:2115) — the Sub Vendor inherits the
   * parent Main Vendor's active rates, read-only (C57): platform rates plus
   * the Main Vendor's approved rates. POST /reprint/rates exists but a Sub
   * Vendor is blocked from it, and this screen never calls it — GETs only.
   * Edit buttons stay disabled → the shell turns them into a "Request: Edit"
   * sheet to the Main Vendor (SvV2Shell.tsx:578-587). Row click → no
   * rate-detail route, honest inline note.
   */
  if (route === 'rates') return <SvV2Screen31 onNav={onNav} />;

  /* Screen 32 (live number via sv2Num) — Expenses: the prototype's `p-expenses`
   * route (sv2Routes.ts:71, Finance group), rendered through the embedded
   * SV_PROTO['Vendor-Expenses'] document. GET /finance/expenses
   * (svFinanceApi.expenses, api.ts:2150) — caller-scoped, only this vendor +
   * Super Admin (C83); real read, rows render category / amount / date / receipt.
   * POST /finance/expenses (svFinanceApi.createExpense, api.ts:2157) is declared
   * but its success path is NOT executed here — “Add expense” → Save states the
   * gap and sends nothing (data-safety rule). Receipt attach has no endpoint →
   * Missing chip, never a fake file. Row click → shell drawer.
   */
  if (route === 'p-expenses') return <SvV2Screen32 onNav={onNav} onSheet={onSheet} />;

  /* Screen 30 (gap map) — V-card Fee / Payment: the prototype's `vcard-fee`
   * route (sv2Routes.ts:69, Finance group). Client-scoped school routes
   * GET/PUT /school/vcard-profile + GET /school/vcard-designs; a Sub Vendor
   * token answers 403 SCOPE, so the screen renders an honest locked gap
   * instead of sample data. api.ts is NOT touched — it has no vcard methods
   * and this task must not add any (client-scoped, not vendor-scoped). */
  if (route === 'vcard-fee') return <SvV2Screen30 onNav={onNav} onSheet={onSheet} />;

  /* Screen 26 (live number via sv2Num) — Staff and jobs: the prototype's `ao-staff`*
   * route (sv2Routes.ts:63; `ao-jobs` redirects to it at :130). One real read:
   * GET /school/staff (schoolApi.staff, api.ts:1155 · staff.controller.ts) —
   * client-scoped, the caller's own account only. Role / school / a staff-detail
   * page have no column or route yet, so they render — with the reason in title;
   * staff toggle/remove, jobs, send-out and POST /api/staff/gate-scan are writes
   * with no executed path here (data-safety rule, gap map row 26).
   */
  if (route === 'ao-staff') return <SvV2Screen26 onNav={onNav} />;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{label}</h1>
          <p>
            Screen {num} of 41 · {sv2Lab(route)}
          </p>
        </div>
      </div>
      <section className="card sv2-body">
        <h2>Shell ready, body in Phase B</h2>
        <p>
          This screen is registered and numbered exactly as in prototype v2. The shell around it (menu, search, palette,
          drawer, action engine, memory) is live and working.
        </p>
        <p>
          The screen body needs a real read that does not exist for a Sub Vendor token yet — see
          <code> PROJECT_TRACKER/SUB_VENDOR_V2_PARITY_MAP.md</code> §3. Nothing here is filled with sample data.
        </p>
        <div className="ao-facts" style={{ marginTop: 14 }}>
          <div className="ao-fact">
            <small>Records</small>
            <b>—</b>
          </div>
          <div className="ao-fact">
            <small>Last updated</small>
            <b>—</b>
          </div>
          <div className="ao-fact">
            <small>Owner</small>
            <b>—</b>
          </div>
        </div>
      </section>
    </>
  );
}

declare global {
  interface Window {
    SV_act?: (label: string, ctx?: string, done?: (txt: string) => void, csv?: string) => void;
    SV_openDrill?: (x: {
      title: string;
      route?: string;
      entity?: string;
      id?: string;
      heads?: string[];
      cells?: string[];
      chips?: string[];
    }) => void;
  }
}
