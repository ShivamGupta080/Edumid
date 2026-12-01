'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getRole } from '@/lib/session';

/**
 * Super Admin portal shell (Wave 3). Sidebar over the screens whose backend is
 * real today. Role is enforced server-side on every API call; this nav and the
 * role notice are presentation only. Screens with no backend yet are listed
 * as "planned" — we never render fake data (AGENTS.md).
 */

const NAV: { href: string; label: string }[] = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/applications', label: 'Applications' },
  { href: '/admin/audit', label: 'Audit' },
  { href: '/admin/settings', label: 'Settings' },
];

const PLANNED = [
  'Vendors',
  'Production Managers',
  'Schools & ownership',
  'Finance & settlements',
  'Complaints & SLA',
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/admin';
  const role = getRole();
  const isSuperAdmin = role === 'super_admin';

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex">
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
          <div className="p-4">
            <Link href="/" className="text-lg font-bold text-[#4F46E5]">
              Edum<span className="text-slate-900">ID</span>
            </Link>
            <p className="mt-0.5 text-xs font-medium text-slate-500">Super Admin</p>
          </div>
          <nav className="mt-2 space-y-1 px-2">
            {NAV.map((item) => {
              const active =
                item.href === '/admin'
                  ? pathname === '/admin'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block rounded-md px-3 py-2 text-sm font-medium ${
                    active
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-6 border-t border-slate-100 px-4 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Planned
            </p>
            <ul className="mt-2 space-y-1">
              {PLANNED.map((p) => (
                <li key={p} className="text-xs text-slate-400" title="Backend not built yet">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
            <p className="text-sm text-slate-600">
              Signed in as{' '}
              <span className="font-medium text-slate-900">
                {role ? role.replace(/_/g, ' ') : 'super admin'}
              </span>
            </p>
            {!isSuperAdmin && role !== null && (
              <span className="rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                Super admin only
              </span>
            )}
            <nav className="flex gap-4 md:hidden">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="text-xs text-slate-600">
                  {item.label}
                </Link>
              ))}
            </nav>
          </header>
          <div className="p-6">{children}</div>
        </main>
      </div>
    </div>
  );
}