'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/** Top navigation shared by the console pages (rendered inside the root layout). */
const LINKS = [
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/clients', label: 'Clients' },
  { href: '/design-studio', label: 'Design Studio' },
  { href: '/approvals', label: 'Approvals' },
];

export default function TopNav() {
  const pathname = usePathname();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-6 px-6 py-3">
        <Link href="/dashboard" className="font-semibold text-[#1A237E]">
          EdumID Console
        </Link>
        <nav className="flex gap-1">
          {LINKS.map((l) => {
            const active = pathname === l.href || pathname.startsWith(l.href + '/');
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded px-3 py-1.5 text-sm ${
                  active ? 'bg-[#1A237E] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
