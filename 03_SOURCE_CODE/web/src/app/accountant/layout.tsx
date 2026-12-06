'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { getRole } from '@/lib/session';

/**
 * Staff Accountant portal shell (port of staff_accountant_console.html).
 * Vendor-scoped finance role (C70): issues invoices to clients, records
 * payments, prepares/processes APPROVED refunds. Never approves its own
 * request, never deletes an invoice, never verifies payment (Ch30 — those
 * rest with Main Vendor / Super Admin). Authorization is enforced server-side
 * on every API call; this nav is a convenience, not a gate.
 */

const NAV: { href: string; label: string }[] = [
  { href: '/accountant', label: 'Overview' },
  { href: '/accountant/invoices', label: 'Invoice Register' },
];

// Screens the prototype shows but whose backend is not built / not this role's
// scope. We surface them honestly as "planned" rather than fabricating data.
const PLANNED: string[] = [
  'Billing & payments ledger',
  'Fees receipt book',
  'Refund processing (approved only)',
  'Audit trail (platform-scoped)',
];

export default function AccountantLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/accountant';
  const role = getRole();
  const isAccountant = role === 'accountant' || role === 'billing_clerk';

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex">
        <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-white md:block">
          <div className="p-4">
            <Link href="/" className="text-lg font-bold text-[#4F46E5]">
              Edum<span className="text-slate-900">ID</span>
            </Link>
            <p className="mt-0.5 text-xs font-medium text-slate-500">Staff Accountant</p>
          </div>
          <nav className="mt-2 space-y-1 px-2">
            {NAV.map((item) => {
              const active =
                item.href === '/accountant'
                  ? pathname === '/accountant'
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
                <li key={p} className="text-xs text-slate-400" title="Backend not built yet or not this role's scope">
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
                {role ? role.replace(/_/g, ' ') : 'accountant'}
              </span>
            </p>
            {!isAccountant && role !== null && (
              <span className="rounded bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                Accountant only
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
