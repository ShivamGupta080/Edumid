'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getRole } from '@/lib/session';

/**
 * School / client portal shell (Wave 4). Sidebar over the screens backed by
 * real school-scoped endpoints. Role + campus scope are enforced server-side
 * (PRS C22 — a caller never sees another campus); this nav is presentation.
 */

const NAV: { href: string; label: string }[] = [
  { href: '/school', label: 'Overview' },
  { href: '/school/students', label: 'Students' },
  { href: '/school/proofs', label: 'Proof Approval' },
  { href: '/school/payments', label: 'Payments' },
  { href: '/school/complaints', label: 'Complaints' },
  { href: '/school/team', label: 'Team' },
];

const PLANNED = ['Tracking', 'Quote acceptance', 'Reprint approvals'];

export default function SchoolLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/school';
  const role = getRole();

  return (
    <div className="min-h-screen bg-surface">
      <div className="flex">
        <aside className="hidden w-60 shrink-0 border-r border-outline-variant bg-surface md:block">
          <div className="p-4">
            <Link href="/" className="text-lg font-bold text-primary">
              Edum<span className="text-on-surface">ID</span>
            </Link>
            <p className="mt-0.5 text-xs font-medium text-on-surface-variant">School Portal</p>
          </div>
          <nav className="mt-2 space-y-1 px-2">
            {NAV.map((item) => {
              const active =
                item.href === '/school'
                  ? pathname === '/school'
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`block rounded-md px-3 py-2 text-sm font-medium ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-6 border-t border-outline-variant px-4 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-outline">
              Planned
            </p>
            <ul className="mt-2 space-y-1">
              {PLANNED.map((p) => (
                <li key={p} className="text-xs text-outline" title="Backend not built yet">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="flex items-center justify-between border-b border-outline-variant bg-surface px-6 py-3">
            <p className="text-sm text-on-surface-variant">
              Signed in as{' '}
              <span className="font-medium text-on-surface">
                {role ? role.replace(/_/g, ' ') : 'school'}
              </span>
            </p>
            <nav className="flex gap-4 md:hidden">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="text-xs text-on-surface-variant">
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