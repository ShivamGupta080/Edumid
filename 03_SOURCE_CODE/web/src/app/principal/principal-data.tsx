'use client';

/**
 * Principal console — data + navigation provider.
 *
 * A single client provider owns (a) every backend fetch the console needs and
 * (b) the Material You shell state (active rail section, search, theme). The
 * layout reads the school identity for the topbar; the page reads the active
 * section. One provider = one fetch, no duplication.
 *
 * All data is REAL, fetched through the single `principalApi` surface in
 * src/lib/api.ts against the live backend. There is NO mock: any section the
 * backend has no endpoint for is left `null` and the screen renders an
 * honest-empty state ("—"/"No data"), never a fabricated number.
 *
 * The rail/section is a VIEW control only. It never grants authority — every
 * request below carries the session token and the backend re-checks role +
 * school scope server-side.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getToken } from '@/lib/session';
import { principalApi } from '@/lib/api';
import { PrincipalCtx, type SectionKey } from './console-context';

export { usePrincipal } from './console-context';
export type { SectionKey } from './console-context';

/* ---------- real data shapes (live-probed against the demo principal) ------- */
export type SchoolOverview = {
  schoolName?: string;
  schoolCode?: string;
  principalName?: string;
  academicYear?: string;
  counts?: { students?: number; staff?: number; classes?: number };
  attendanceToday?: { present?: number; total?: number; pct?: number } | null;
  pendingProofs?: number;
};

export type Student = {
  id: string;
  admissionNo?: string;
  fullName?: string;
  rollNo?: number | string | null;
  gender?: string;
  guardian?: string;
  bloodGroup?: string;
  status?: string;
  classId?: string | null;
  className?: string | null;
};

export type ClassRow = { id: string; name: string; classScope?: string; studentCount?: number };
export type Person = { id: string; fullName?: string; email?: string; phone?: string; status?: string };
export type Notice = { id: string; title?: string; body?: string; createdAt?: string; readAt?: string | null };

export type PrincipalData = {
  overview: SchoolOverview | null;
  students: Student[];
  classes: ClassRow[];
  teachers: Person[];
  staff: Person[];
  proofs: Record<string, unknown>[];
  complaints: Record<string, unknown>[];
  notices: Notice[];
  reprints: Record<string, unknown>[];
  corrections: Record<string, unknown>[];
};

/* ---------- data context ---------- */
const DataCtx = createContext<PrincipalData | null>(null);

/** Real school data for the signed-in principal (null while loading / absent). */
export function usePrincipalData(): PrincipalData | null {
  return useContext(DataCtx);
}

const EMPTY: PrincipalData = {
  overview: null,
  students: [],
  classes: [],
  teachers: [],
  staff: [],
  proofs: [],
  complaints: [],
  notices: [],
  reprints: [],
  corrections: [],
};

export function PrincipalDataProvider({ children }: { children: React.ReactNode }) {
  const [section, setSectionState] = useState<SectionKey>('principal');
  const [search, setSearch] = useState('');
  const [dark, setDark] = useState(false);
  const [data, setData] = useState<PrincipalData>(EMPTY);

  const setSection = useCallback((s: SectionKey) => {
    setSectionState(s);
    setSearch(''); // fresh section = fresh search, matches the prototype
  }, []);

  const toggleTheme = useCallback(() => setDark((d) => !d), []);

  /* The prototype applies its light/dark scheme via a `[data-theme]` attribute
     on <html>; the baked MCU tokens in m3_principal.css respond to it. */
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  }, [dark]);

  /* Fetch the whole console's data once. Order matters only for display, so we
     fetch independently and settle each — a failing endpoint leaves that slice
     empty (honest-empty) instead of blanking the whole console. */
  useEffect(() => {
    const token = getToken();
    if (!token) return; // not authenticated — screens render honest-empty
    let alive = true;

    // overview: needs a 403-safe catch (role re-checked server-side)
    principalApi
      .overview(token)
      .then((r) => alive && setData((d) => ({ ...d, overview: (r as any).data ?? null })))
      .catch(() => {});
    principalApi
      .students(token)
      .then((r) => alive && setData((d) => ({ ...d, students: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .classes(token)
      .then((r) => alive && setData((d) => ({ ...d, classes: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .teachers(token)
      .then((r) => alive && setData((d) => ({ ...d, teachers: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .staff(token)
      .then((r) => alive && setData((d) => ({ ...d, staff: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .proofs(token)
      .then((r) => alive && setData((d) => ({ ...d, proofs: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .complaints(token)
      .then((r) => alive && setData((d) => ({ ...d, complaints: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .notices(token)
      .then((r) => alive && setData((d) => ({ ...d, notices: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .reprints(token)
      .then((r) => alive && setData((d) => ({ ...d, reprints: (r as any).data ?? [] })))
      .catch(() => {});
    principalApi
      .corrections(token)
      .then((r) => alive && setData((d) => ({ ...d, corrections: (r as any).data ?? [] })))
      .catch(() => {});

    return () => {
      alive = false;
    };
    // Run once on mount; the token is read from sessionStorage via getToken().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <DataCtx.Provider value={data}>
      <PrincipalCtx.Provider
        value={{ section, setSection, search, setSearch, dark, toggleTheme }}
      >
        {children}
      </PrincipalCtx.Provider>
    </DataCtx.Provider>
  );
}
