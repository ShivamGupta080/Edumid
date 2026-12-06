'use client';

/**
 * Machine Operator console — port of staff_operator_console.html (prototype
 * note: "Assigned by the Production Manager · max three actions per screen ·
 * type ≥ 18px for task data" — Ch16).
 *
 * The operator's REAL permission surface is a single endpoint
 * (ops.service.ts recordStageProgress, C45 assigned-operator only):
 *     POST /ops/stages/:assignmentId/progress
 * Everything else — listing assigned stages (NO GET exists), assigning stages,
 * mark-ready, dispatch and SLA — is the Production Manager's. Those render as
 * honest 'planned' states: never a fabricated assignment list (AGENTS.md).
 */

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  { href: '/operator', label: 'Record progress', key: 'progress' },
];

const PLANNED = [
  'My assigned stages (no GET endpoint — assigned via Production Manager)',
  'Assign stage to operator (Production Manager, C45)',
  'Mark order ready (Production Manager)',
  'Dispatch order (Production Manager)',
  'SLA config / pause / resume / escalate (Production Manager)',
];

export default function OperatorLayout({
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
          Machine Operator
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
