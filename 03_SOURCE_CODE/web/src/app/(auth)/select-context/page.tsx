'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthShell from '@/components/auth/AuthShell';
import type { Membership } from '@/lib/api';

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  main_vendor: 'Main Vendor',
  sub_vendor: 'Sub Vendor',
  vendor_admin: 'Vendor Admin',
  production_manager: 'Production Manager',
  school_admin: 'Principal',
  teacher: 'Teacher',
  staff: 'School Staff',
  student: 'Student',
  parent: 'Parent',
  accountant: 'Accountant',
  billing_clerk: 'Billing Clerk',
};

const CONTEXT_LABEL: Record<string, string> = {
  platform: 'Platform',
  vendor: 'Vendor workspace',
  school: 'School workspace',
  project: 'Project',
  student_link: 'Student link',
};

/**
 * Role / context selection (spec §13). Shown after login when the server
 * returns MULTIPLE Active Memberships (e.g. Main Vendor + Principal, or one
 * role across several schools). Each switch re-checks the Membership is still
 * Active server-side; the client never authorizes.
 *
 * Backend: no /auth/contexts or /auth/context/select route yet, so the list is
 * read from sessionStorage (set by login) and selecting is DEMO (routes to the
 * role dashboard). Wire to GET /auth/contexts + POST /auth/context/select once
 * the endpoints exist (marked TODO).
 */
export default function SelectContextPage() {
  const router = useRouter();
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    const raw = window.sessionStorage.getItem('edumid.memberships');
    if (raw) {
      try {
        setMemberships(JSON.parse(raw));
      } catch {
        setError('Could not read your workspaces. Please log in again.');
      }
      return;
    }
    // Demo multi-membership case (§13): a real login returns the Membership
    // list from the server; the backend does not expose /auth/contexts yet, so
    // when none are stored we show a clearly-marked demo set so the screen is
    // presentable. Remove once GET /auth/contexts is wired.
    setDemo(true);
    setMemberships([
      { id: 'demo-mv', role: 'main_vendor', contextType: 'vendor', contextLabel: 'ABC Cards', status: 'active' },
      { id: 'demo-pr', role: 'school_admin', contextType: 'school', contextLabel: 'XYZ Public School', status: 'active' },
      { id: 'demo-tc', role: 'teacher', contextType: 'school', contextLabel: 'XYZ Public School', status: 'pending' },
    ]);
  }, []);

  function select(m: Membership) {
    // TODO(m1-web): POST /auth/context/select { membershipId } → new access
    // token scoped to that Membership (§18). Demo: store the choice locally.
    window.sessionStorage.setItem('edumid.membershipId', m.id);
    window.sessionStorage.setItem('edumid.role', m.role);
    router.push('/dashboard');
  }

  const active = memberships.filter((m) => (m.status ?? 'active') !== 'pending');
  const pending = memberships.filter((m) => m.status === 'pending');

  return (
    <AuthShell title="Select Your Workspace" subtitle="Choose an authorized workspace to continue">
      <div className="flex flex-col gap-3">
        {demo && (
          <div className="auth-alert auth-alert-info">
            Demo: showing sample workspaces. A real login lists your server-assigned
            Memberships once GET /auth/contexts is wired.
          </div>
        )}
        {error && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error}
          </div>
        )}
        {active.length === 0 && !error && (
          <div className="auth-alert auth-alert-warn">
            No Active Membership was found for this account. Contact support.
          </div>
        )}
        {active.map((m) => (
          <button key={m.id} className="pick-row" onClick={() => select(m)}>
            <div className="flex-1">
              <p className="font-semibold">{ROLE_LABEL[m.role] ?? m.role}</p>
              <p className="text-xs text-[var(--on-surface-variant)]">
                {m.contextLabel ?? CONTEXT_LABEL[m.contextType] ?? m.contextType}
                {m.contextId ? ` · ${m.contextId}` : ''}
              </p>
            </div>
            <span className="text-[var(--primary)]">Open →</span>
          </button>
        ))}
        {pending.length > 0 && (
          <div className="auth-alert auth-alert-info">
            Pending memberships (cannot enter yet):{' '}
            {pending.map((m) => ROLE_LABEL[m.role] ?? m.role).join(', ')}
          </div>
        )}
      </div>
    </AuthShell>
  );
}
