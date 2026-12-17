'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { subVendorApi, svFinanceApi, type SvNotification } from '@/lib/api';
import { getToken } from '@/lib/session';
import Icon from '@/components/Icon';
import SvTopBarTitle from '@/components/sub-vendor/SvTopBarTitle';
import { NAV_GROUPS } from '@/components/sub-vendor/svNav';

/**
 * Sub Vendor console shell — M3 sidebar + topbar ported from
 * 02_DESIGN/Web_Console/sub_vendor_console.html.
 *
 * Every control here is real:
 *  · identity  — GET /vendor/profile (the prototype's "Anand Kulkarni / mID1013"
 *                was mockup text; a real person's name is never invented).
 *  · badges    — computed from GET /vendor/overview (clients, awaiting confirm),
 *                GET /vendor/quotes (open quotes), GET /vendor/tickets (open
 *                tickets). 0 or an unavailable endpoint = no badge at all.
 *  · menu      — collapses the sidebar to the rail (desktop) / opens the drawer
 *                (<1024px), persisted in localStorage.
 *  · bell      — notification center flyout backed by GET /notifications.
 *  · theme     — real light/dark toggle ([data-theme]) persisted in localStorage.
 *  · search    — global search over my own clients / projects / print orders /
 *                quotes / tickets (SV_searchIndex parity), results are links.
 */

type Badge = { n: number; tone?: string };
type Ident = { name: string | null; code: string | null; email: string | null; kind: string | null };
type SearchHit = { group: string; icon: string; title: string; sub: string; q: string; href: string };

const CLOSED_QUOTE = ['accepted', 'rejected', 'expired', 'cancelled', 'lost', 'closed'];
const CLOSED_TICKET = ['closed', 'resolved', 'rejected', 'cancelled'];

const KIND_LABEL: Record<string, string> = {
  sub_vendor: 'Sub Vendor',
  main_vendor: 'Main Vendor',
};

function initialsOf(name: string | null): string {
  if (!name) return '—';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '—';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

function fmtWhen(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString();
}

export default function SvShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/sub-vendor';
  const active = pathname.split('/')[2] || 'dashboard';

  const [collapsed, setCollapsed] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [fly, setFly] = useState<'notifs' | 'search' | null>(null);
  const [q, setQ] = useState('');
  const rootRef = useRef<HTMLDivElement | null>(null);

  /* ---- identity (GET /vendor/profile) ---- */
  const [ident, setIdent] = useState<Ident | null>(null);
  const [identLoading, setIdentLoading] = useState(true);
  const [identErr, setIdentErr] = useState<string | null>(null);

  /* ---- real nav badges ---- */
  const [badges, setBadges] = useState<Record<string, Badge>>({});

  /* ---- global search index ---- */
  const [index, setIndex] = useState<SearchHit[]>([]);

  /* ---- notifications ---- */
  const [notifs, setNotifs] = useState<{ unread: number; list: SvNotification[] } | null>(null);
  const [notifErr, setNotifErr] = useState<string | null>(null);
  const [notifLoading, setNotifLoading] = useState(false);

  /* ---------- theme: real, persisted ---------- */
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem('edumid.sv.theme');
      setCollapsed(localStorage.getItem('edumid.sv.rail') === '1');
    } catch {
      /* storage blocked — defaults stay */
    }
    const on = saved === 'dark';
    setDark(on);
    document.documentElement.setAttribute('data-theme', on ? 'dark' : 'light');
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.setAttribute('data-theme', next ? 'dark' : 'light');
    try {
      localStorage.setItem('edumid.sv.theme', next ? 'dark' : 'light');
    } catch {
      /* ignore */
    }
  }

  function toggleNav() {
    const isMobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 1024px)').matches;
    if (isMobile) {
      setNavOpen((v) => !v);
      return;
    }
    setCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem('edumid.sv.rail', next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  }

  /* ---------- profile + badges + search index ---------- */
  useEffect(() => {
    const token = getToken();
    if (!token) {
      setIdentErr('Not signed in.');
      setIdentLoading(false);
      return;
    }

    subVendorApi
      .profile(token)
      .then((r) => {
        const d = r.data as
          | { user?: { full_name?: string | null; email?: string | null }; vendor?: { name?: string | null; code?: string | null; kind?: string | null } }
          | null;
        if (!d || !d.vendor) {
          setIdentErr('GET /vendor/profile returned no vendor scope');
          return;
        }
        setIdent({
          name: d.vendor.name ?? d.user?.full_name ?? null,
          code: d.vendor.code ?? null,
          email: d.user?.email ?? null,
          kind: d.vendor.kind ?? null,
        });
      })
      .catch((e) => setIdentErr(e instanceof Error ? e.message : 'GET /vendor/profile failed'))
      .finally(() => setIdentLoading(false));

    // Badge counts — real reads only; a failed read contributes no badge.
    subVendorApi
      .overview(token)
      .then((r) => {
        const d = r.data;
        if (!d) return;
        setBadges((b) => ({
          ...b,
          clients: { n: d.clients },
          orders: { n: d.awaiting_confirm, tone: 'warn' },
        }));
      })
      .catch(() => undefined);

    subVendorApi
      .quotes(token)
      .then((r) => {
        const open = (r.data ?? []).filter(
          (x) => !CLOSED_QUOTE.includes(String(x.status ?? '').toLowerCase()),
        ).length;
        setBadges((b) => ({ ...b, quotes: { n: open } }));
      })
      .catch(() => undefined);

    svFinanceApi
      .tickets(token)
      .then((r) => {
        const open = (r.data ?? []).filter(
          (x) => !CLOSED_TICKET.includes(String(x.status ?? '').toLowerCase()),
        ).length;
        setBadges((b) => ({ ...b, support: { n: open, tone: 'warn' } }));
      })
      .catch(() => undefined);

    // Search index — built ONLY from my own records (SV_searchIndex parity, §W).
    const hits: SearchHit[] = [];
    subVendorApi
      .listClients(token)
      .then((r) => {
        (r.data ?? []).forEach((c) =>
          hits.push({
            group: 'My School',
            icon: 'school',
            title: c.name,
            sub: c.school_code,
            q: `${c.name} ${c.school_code}`.toLowerCase(),
            href: '/sub-vendor/clients',
          }),
        );
      })
      .catch(() => undefined)
      .finally(() => setIndex([...hits]));

    subVendorApi
      .projects(token)
      .then((r) => {
        (r.data ?? []).forEach((p) =>
          hits.push({
            group: 'Projects',
            icon: 'layers',
            title: `${p.name ?? p.id} · ${p.client_name ?? '—'}`,
            sub: p.status ?? '—',
            q: `${p.name ?? ''} ${p.id} ${p.client_name ?? ''} ${p.status ?? ''}`.toLowerCase(),
            href: '/sub-vendor/projects',
          }),
        );
      })
      .catch(() => undefined)
      .finally(() => setIndex([...hits]));

    subVendorApi
      .printJobs(token)
      .then((r) => {
        (r.data ?? []).forEach((j) =>
          hits.push({
            group: 'Print Orders',
            icon: 'printer',
            title: `${j.order_no ?? j.order_id} · ${j.client_name ?? '—'}`,
            sub: j.status ?? '—',
            q: `${j.order_no ?? ''} ${j.order_id} ${j.client_name ?? ''} ${j.project_name ?? ''} ${j.status ?? ''}`.toLowerCase(),
            href: '/sub-vendor/orders',
          }),
        );
      })
      .catch(() => undefined)
      .finally(() => setIndex([...hits]));

    subVendorApi
      .quotes(token)
      .then((r) => {
        (r.data ?? []).forEach((x) =>
          hits.push({
            group: 'Quotes',
            icon: 'receipt',
            title: `${x.id} · ${x.client_name ?? '—'}`,
            sub: x.status ?? '—',
            q: `${x.id} ${x.client_name ?? ''} ${x.project_name ?? ''} ${x.status ?? ''}`.toLowerCase(),
            href: '/sub-vendor/quotes',
          }),
        );
      })
      .catch(() => undefined)
      .finally(() => setIndex([...hits]));

    svFinanceApi
      .tickets(token)
      .then((r) => {
        (r.data ?? []).forEach((t) =>
          hits.push({
            group: 'Support',
            icon: 'messageSquare',
            title: `${t.id} · ${t.subject ?? '—'}`,
            sub: t.status ?? '—',
            q: `${t.id} ${t.subject ?? ''} ${t.status ?? ''} ${t.client_name ?? ''}`.toLowerCase(),
            href: '/sub-vendor/support',
          }),
        );
      })
      .catch(() => undefined)
      .finally(() => setIndex([...hits]));
  }, []);

  const loadNotifs = useCallback(() => {
    const token = getToken();
    if (!token) {
      setNotifErr('Not signed in.');
      return;
    }
    setNotifLoading(true);
    setNotifErr(null);
    svFinanceApi
      .notifications(token)
      .then((r) => setNotifs({ unread: r.data?.unread ?? 0, list: r.data?.notifications ?? [] }))
      .catch((e) => setNotifErr(e instanceof Error ? e.message : 'GET /notifications failed'))
      .finally(() => setNotifLoading(false));
  }, []);

  useEffect(() => {
    loadNotifs();
  }, [loadNotifs]);

  /* ---------- flyout dismissal ---------- */
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (t.closest('.sv-flyout') || t.closest('[data-shell-fly]') || t.closest('#sv-top-search')) return;
      setFly(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setFly(null);
    }
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return index.filter((h) => h.q.includes(s));
  }, [q, index]);

  const grouped = useMemo(() => {
    const order: string[] = [];
    const map: Record<string, SearchHit[]> = {};
    hits.forEach((h) => {
      if (!map[h.group]) {
        map[h.group] = [];
        order.push(h.group);
      }
      map[h.group].push(h);
    });
    return order.map((g) => ({ group: g, rows: map[g].slice(0, 6) }));
  }, [hits]);

  const name = identLoading ? '…' : ident?.name ?? '—';
  const roleLine = identLoading
    ? '…'
    : identErr
      ? `— · ${identErr}`
      : `${KIND_LABEL[ident?.kind ?? ''] ?? ident?.kind ?? 'Vendor'} · ${ident?.code ?? '—'} · ${ident?.email ?? '—'}`;
  const unread = notifs?.unread ?? 0;

  return (
    <div
      ref={rootRef}
      className={`app${collapsed ? ' rail' : ''}${navOpen ? ' nav-open' : ''}`}
      onClick={(e) => {
        // mobile drawer closes after a nav click
        const t = e.target as HTMLElement;
        if (t.closest('.nav-item')) setNavOpen(false);
      }}
    >
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">E</div>
          <div className="brand-text">
            <div className="brand-name">EdumID</div>
            <div className="brand-sub">Sub Vendor Console</div>
          </div>
        </div>
        <nav className="nav-scroll">
          {NAV_GROUPS.map((g) => (
            <div key={g.group}>
              <div className="nav-group-title">{g.group}</div>
              {g.items.map((it) => {
                const badge = badges[it.id];
                return (
                  <Link
                    key={it.id}
                    href={`/sub-vendor/${it.id}`}
                    className={`nav-item${active === it.id ? ' active' : ''}`}
                    title={badge && badge.n > 0 ? `${it.label} · ${badge.n}` : it.label}
                  >
                    <Icon name={it.icon} size={20} />
                    <span className="nav-label">{it.label}</span>
                    {badge && badge.n > 0 && (
                      <span className={`nav-badge ${badge.tone === 'warn' ? 'warn' : badge.tone === 'danger' ? 'danger' : ''}`}>
                        {badge.n}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="avatar">{identLoading ? '…' : initialsOf(ident?.name ?? null)}</div>
          <div className="sidebar-foot-text">
            <div className="sidebar-foot-name" title={name}>{name}</div>
            <div className="sidebar-foot-role" title={roleLine}>{roleLine}</div>
          </div>
        </div>
      </aside>

      <header className="topbar">
        <button
          type="button"
          className="icon-btn"
          aria-label="Toggle navigation"
          aria-expanded={!collapsed}
          onClick={toggleNav}
        >
          <Icon name="menu" size={22} />
        </button>
        <SvTopBarTitle />
        <div className="topbar-search" id="sv-top-search">
          <input
            type="search"
            value={q}
            placeholder="Search my clients, projects, orders…"
            aria-label="Search my clients, projects, orders"
            autoComplete="off"
            onChange={(e) => {
              setQ(e.target.value);
              setFly(e.target.value.trim().length >= 2 ? 'search' : null);
            }}
            onFocus={() => {
              if (q.trim().length >= 2) setFly('search');
            }}
          />
        </div>
        <div className="topbar-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Notifications${unread ? ` · ${unread} unread` : ''}`}
            aria-haspopup="dialog"
            aria-expanded={fly === 'notifs'}
            data-shell-fly="notifs"
            style={{ position: 'relative' }}
            onClick={() => {
              if (fly === 'notifs') {
                setFly(null);
                return;
              }
              setFly('notifs');
              loadNotifs();
            }}
          >
            <Icon name="bell" size={22} />
            <span className={`sv-badge-dot${unread > 0 ? ' on warn' : ''}`}>{unread > 0 ? unread : ''}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={dark}
            onClick={toggleTheme}
          >
            <Icon name={dark ? 'sun' : 'moon'} size={22} />
          </button>
          <a className="icon-btn" href="/api/logout" aria-label="Log out"><Icon name="logout" size={22} /></a>
        </div>
      </header>

      <main className="content">{children}</main>

      {/* Global search flyout — hits are links into my own screens */}
      <div
        className="sv-flyout sv-flyout-search"
        role="dialog"
        aria-label="Search my clients, projects, orders"
        hidden={fly !== 'search'}
      >
        <div className="sv-fly-head">
          <div className="sv-fly-title">Search</div>
          <div className="sv-fly-sub">My own clients, projects, print orders, quotes and tickets (§W)</div>
        </div>
        <div className="sv-fly-body">
          {q.trim().length < 2 ? (
            <div className="sv-sr-empty">
              Type at least 2 characters to search my own clients, projects, print orders, quotes and tickets.
            </div>
          ) : grouped.length === 0 ? (
            <div className="sv-sr-empty">No matches in my assigned scope.</div>
          ) : (
            grouped.map((g) => (
              <div key={g.group}>
                <div className="sv-sr-group">{g.group}</div>
                {g.rows.map((h, i) => (
                  <Link
                    key={`${g.group}-${h.title}-${i}`}
                    className="sv-sr"
                    href={h.href}
                    onClick={() => {
                      setFly(null);
                      setQ('');
                    }}
                  >
                    <span className="sv-sr-ic"><Icon name={h.icon} size={17} /></span>
                    <span className="sv-sr-t">{h.title}</span>
                    <span className="sv-sr-s">{h.sub}</span>
                  </Link>
                ))}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Notification center — GET /notifications (my own in-app notifications) */}
      <div className="sv-flyout" role="dialog" aria-label="Notification center" hidden={fly !== 'notifs'}>
        <div className="sv-fly-head">
          <div className="sv-fly-title">Notifications</div>
          <div className="sv-fly-sub">
            {unread > 0 ? `${unread} unread · my own scope only (§W)` : 'My own scope only (§W)'}
          </div>
          <div className="sv-fly-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Close notifications"
              onClick={() => setFly(null)}
            >
              ✕
            </button>
          </div>
        </div>
        <div className="sv-fly-body">
          {notifErr ? (
            <div className="sv-sr-empty">
              GET /notifications failed — {notifErr}
            </div>
          ) : notifLoading && !notifs ? (
            <div className="sv-sr-empty">Loading…</div>
          ) : !notifs || notifs.list.length === 0 ? (
            <div className="sv-sr-empty">No notifications for my account yet.</div>
          ) : (
            notifs.list.map((n) => (
              <div className="sv-sr" key={n.id} role="listitem">
                <span className="sv-sr-ic"><Icon name="bell" size={17} /></span>
                <span className="sv-sr-t">
                  {n.title ?? n.event_key}
                  {n.body ? <span className="cell-sub" style={{ display: 'block', fontWeight: 400 }}>{n.body}</span> : null}
                </span>
                <span className="sv-sr-s">
                  {n.read_at ? 'read' : 'unread'} · {fmtWhen(n.created_at)}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
