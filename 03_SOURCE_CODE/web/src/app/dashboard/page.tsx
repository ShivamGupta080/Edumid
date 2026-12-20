'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';

/**
 * Role-aware dashboard. The role comes from the verified login response
 * (server-resolved); the UI only renders for that role. Client lists are
 * fetched per-role from the API, which re-checks scope server-side.
 */
type Client = { id: string; school_code: string; name: string };

const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Super Admin',
  main_vendor: 'Main Vendor',
  vendor_admin: 'Vendor Admin',
  production_manager: 'Production Manager',
  school_admin: 'Principal',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
  staff: 'School Staff',
  driver: 'Driver',
  accountant: 'Accountant',
  billing_clerk: 'Billing Clerk',
  pending_applicant: 'Pending Approval',
};

export default function DashboardPage() {
  const [role, setRole] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const token = window.sessionStorage.getItem('edumid.token');
    const r = window.sessionStorage.getItem('edumid.role');
    setRole(r);
    if (token) {
      api.listClients(token)
        .then((res) => setClients(res.data ?? []))
        .catch((e) => setError(e.message || 'Could not load clients'));
    }
  }, []);

  const label = role ? (ROLE_LABEL[role] ?? role) : '…';
  const isVendor = role === 'vendor_admin' || role === 'main_vendor';
  const isPending = !role || role === 'pending_applicant';

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-2xl font-semibold">EdumID Console</h1>
      <p className="mt-1 text-sm text-slate-600">
        Signed in as <span className="font-medium">{label}</span>
      </p>

      {isPending && (
        <div className="mt-6 rounded border bg-amber-50 p-4">
          <p className="font-medium">Account pending approval</p>
          <p className="mt-1 text-sm text-slate-600">
            Your account is awaiting approval. No data access until approved.
          </p>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}

      {(isVendor || role === 'school_admin') && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Clients / Schools</h2>
          {clients.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">No clients yet.</p>
          ) : (
            <ul className="mt-2 divide-y rounded border bg-white">
              {clients.map((c) => (
                <li key={c.id} className="flex items-center justify-between p-3">
                  <span className="font-medium">{c.name}</span>
                  <span className="text-sm text-slate-600">{c.school_code}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {(role === 'accountant' || role === 'billing_clerk') && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Accountant</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Link href="/accountant" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Billing overview</p>
              <p className="mt-0.5 text-sm text-slate-600">Invoice totals from the live finance module</p>
            </Link>
            <Link href="/accountant/invoices" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Invoice register</p>
              <p className="mt-0.5 text-sm text-slate-600">Issue, list and initiate payment (C70 scope)</p>
            </Link>
          </div>
        </section>
      )}

      {role === 'teacher' && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">My Classes</h2>
          <p className="mt-2 text-sm text-slate-600">Class rosters appear here once assigned.</p>
        </section>
      )}

      {(role === 'student' || role === 'parent') && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">{role === 'student' ? 'My ID Card' : 'My Child'}</h2>
          <p className="mt-2 text-sm text-slate-600">ID card details appear here once issued.</p>
        </section>
      )}

      {role === 'driver' && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">My Route</h2>
          <p className="mt-2 text-sm text-slate-600">Assigned transport route appears here.</p>
        </section>
      )}

      {role === 'staff' && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Staff consoles</h2>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <Link href="/data-clerk" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Data Clerk</p>
              <p className="mt-0.5 text-sm text-slate-600">Photo matching &amp; import batches (vendor scope)</p>
            </Link>
            <Link href="/operator" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Machine Operator</p>
              <p className="mt-0.5 text-sm text-slate-600">Record stage progress (assigned-operator, C45)</p>
            </Link>
            <Link href="/reprint" className="rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Reprint &amp; Corrections</p>
              <p className="mt-0.5 text-sm text-slate-600">Reprint requests in your scope</p>
            </Link>
          </div>
        </section>
      )}

      {(role === 'school_admin' || role === 'super_admin' || isVendor) && (
        <section className="mt-6">
          <h2 className="text-lg font-semibold">Reprint &amp; Corrections</h2>
          <div className="mt-2">
            <Link href="/reprint" className="inline-block rounded-lg border border-slate-200 bg-white p-4 hover:border-[var(--primary)]">
              <p className="font-medium text-slate-900">Reprint requests</p>
              <p className="mt-0.5 text-sm text-slate-600">Approve / resolve / bill reprint requests in your scope</p>
            </Link>
          </div>
        </section>
      )}

      <p className="mt-8 text-xs text-slate-500">
        Role resolved by the backend from the verified token. The console never
        decides authorization.
      </p>
    </main>
  );
}
