'use client';

/**
 * Staff Data Clerk console — port of staff_dataclerk_console.html
 * ("Import batches" 19.4 + "Photo matching" 19.5 + photo evidence).
 *
 * Real backend (vendor-scoped, @RequireScope('vendor')):
 *   data/students.controller.ts   GET   /clients/:clientId/students[/roster-counts]
 *   data/imports.controller.ts    GET   /clients/:clientId/imports
 *                                 POST  /clients/:clientId/imports/students
 *   photos/photos.controller.ts   GET   /clients/:clientId/photos
 *                                 POST  /clients/:clientId/photos/bulk, /bulk-match
 * The clerk works only within the vendor's own clients (C70). Photo
 * delete/corrections that rest with the Vendor / Super Admin render honest
 * 'planned' states.
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/data-clerk', label: 'Photo matching', key: 'photos' },
  { href: '/data-clerk/imports', label: 'Import batches', key: 'imports' },
];

const PLANNED = [
  'Photo delete / permanent corrections (Vendor / Super Admin)',
  'Roster verification sign-off (Principal)',
  'Cross-client data access (isolated to own clients, C70)',
];

export default function DataClerkLayout({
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
          Staff Data Clerk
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
