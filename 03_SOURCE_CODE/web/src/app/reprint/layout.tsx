'use client';

/**
 * Reprint & Correction Management console — port of reprint_management_console
 * .html (nav: Requests / Corrections / Reports / Raise).
 *
 * Real backend (modules/reprint/reprint.controller.ts):
 *   GET  /reprint                        school → own; vendor → own; SA → all
 *   POST /reprint/:id/school-approve     permission reprint.school_approve
 *   POST /reprint/:id/resolve            approver (C38 liability + C57 price)
 *   POST /reprint/:id/bill               mark billed after school confirms
 *   POST /reprint/:id/cancel
 *   POST /reprint/:id/release-production
 * Corrections (student-data) and Reports (C38) beyond the request list render
 * as honest 'planned' states.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/reprint', label: 'Requests', key: 'requests' },
];

const PLANNED = [
  'Corrections ledger (student-data corrections module)',
  'C38 reprint report (free replacements vs cost liability)',
  'Raise a reprint / correction request (school-side entry point)',
];

export default function ReprintLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-60 shrink-0 border-r border-slate-200 bg-white p-4">
        <div className="mb-6 text-lg font-semibold text-[#4F46E5]">EdumID</div>
        <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Reprint &amp; Corrections
        </div>
        <nav className="space-y-1">
          {NAV.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.key}
                href={item.href}
                className={`block rounded px-3 py-2 text-sm font-medium ${
                  active
                    ? 'bg-[#E2E7FF] text-[#4F46E5]'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-6 border-t border-slate-100 pt-4">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Planned
          </div>
          <ul className="space-y-1">
            {PLANNED.map((label) => (
              <li key={label} className="text-xs text-slate-400">
                {label}
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <main className="flex-1 p-8">
        <div className="mx-auto max-w-4xl">{children}</div>
      </main>
    </div>
  );
}
