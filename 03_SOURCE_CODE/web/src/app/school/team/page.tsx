'use client';

import { useCallback, useEffect, useState } from 'react';
import { schoolApi } from '@/lib/api';
import { getRole, getToken } from '@/lib/session';

/**
 * School portal — Team (Wave 4). READ-ONLY.
 * GET /school/teachers + GET /school/staff list the caller's OWN school users
 * holding the teacher / staff role (roleUsers() projection: id, fullName,
 * email, phone, status).
 *
 * NOTE: the backend also exposes POST /school/teachers|staff (CreateUserDto:
 * fullName, email, phone, password), but the shared schoolApi client
 * (src/lib/api.ts) does not export create helpers for those routes. Per the
 * task contract we do NOT edit api.ts and we never hand-write an Authorization
 * header, so this screen stays read-only until createTeacher/createStaff are
 * added to schoolApi.
 *
 * No invented fields, no fake rows (AGENTS.md). Authorization is enforced
 * server-side (schoolApi sends the in-memory token; the backend re-checks
 * `client` scope + role) — this UI is presentation only.
 */

// roleUsers() projection — identical for teacher and staff.
interface TeamMember {
  id: string;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  status: string | null;
}

/** The schoolApi returns loosely-typed rows; narrow them to the shape the
 *  backend actually projects (school-data.service.ts). */
function asRows<T>(rows: unknown): T[] {
  return (rows as unknown as T[]) ?? [];
}

const SCHOOL_ROLES = ['school_admin', 'principal', 'teacher', 'staff'];

export default function SchoolTeamPage() {
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [teachers, setTeachers] = useState<TeamMember[]>([]);
  const [staff, setStaff] = useState<TeamMember[]>([]);

  const load = useCallback(() => {
    const token = getToken();
    if (!token) {
      setError('Not signed in.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    Promise.all([
      schoolApi.teachers(token).then((res) => setTeachers(asRows<TeamMember>(res.data))),
      schoolApi.staff(token).then((res) => setStaff(asRows<TeamMember>(res.data))),
    ])
      .catch((e: unknown) =>
        setError(e instanceof Error ? e.message : 'Could not load team'),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setRole(getRole());
    load();
  }, [load]);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Team</h1>
      <p className="mt-1 text-sm text-on-surface-variant">
        Teachers and staff of your campus.
      </p>

      {role !== null && !SCHOOL_ROLES.includes(role) && (
        <p className="mt-4 rounded border border-amber-200 bg-amber-50 p-3 text-sm text-warning">
          You are signed in as “{role}”. This screen is for school roles
          (principal / teacher / staff); the backend still decides what you may read.
        </p>
      )}

      {error && (
        <p className="mt-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <TeamList title="Teachers" members={teachers} loading={loading} />
        <TeamList title="Staff" members={staff} loading={loading} />
      </div>
    </div>
  );
}

function TeamList({
  title,
  members,
  loading,
}: {
  title: string;
  members: TeamMember[];
  loading: boolean;
}) {
  return (
    <section className="rounded-lg border border-outline-variant bg-surface p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="text-sm text-on-surface-variant">{members.length}</span>
      </div>

      {loading ? (
        <p className="mt-4 text-sm text-on-surface-variant">Loading…</p>
      ) : members.length === 0 ? (
        <div className="mt-4 rounded border border-outline-variant p-4 text-center text-sm text-on-surface-variant">
          No {title.toLowerCase()} yet.
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-outline-variant">
          {members.map((m) => (
            <li key={m.id} className="py-3">
              <p className="font-medium text-on-surface">{m.fullName ?? '—'}</p>
              <p className="mt-0.5 text-sm text-on-surface-variant">{m.email ?? '—'}</p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                {m.phone && <span>{m.phone}</span>}
                {m.status && (
                  <span className="rounded bg-surface-container px-2 py-0.5 text-on-surface-variant">
                    {m.status}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
