'use client';

/**
 * Principal console shell context — the Material You layout (layout.tsx) owns
 * the active rail section, the search box and the light/dark theme and provides
 * them here; the page (page.tsx) consumes it to render the active screen.
 *
 * Kept in its own module because a Next.js App Router route segment (layout.tsx
 * / page.tsx) may export only `default` + a reserved set — an extra named
 * export breaks the build's type check.
 *
 * The rail is a VIEW control only. It never grants authority: the backend
 * re-checks permission + scope on every call, so switching section simply
 * re-renders the console (no client-side authorization is decided here).
 */

import { createContext, useContext } from 'react';

/**
 * The 10 rail sections of the approved prototype (`RAIL`, line 2863). Order,
 * labels and icons are verbatim. `projects` + `studio` are Phase B (deferred);
 * the remaining eight are the Phase A operational core wired to real endpoints.
 */
export type SectionKey =
  | 'principal' // Home
  | 'projects' // Phase B
  | 'studio' // Phase B
  | 'datahome' // Data
  | 'attendance'
  | 'proofs' // Correction requests
  | 'orders'
  | 'delivery'
  | 'reprints'
  | 'complaints';

export type PrincipalCtxValue = {
  section: SectionKey;
  setSection: (s: SectionKey) => void;
  search: string;
  setSearch: (q: string) => void;
  dark: boolean;
  toggleTheme: () => void;
};

export const PrincipalCtx = createContext<PrincipalCtxValue>({
  section: 'principal',
  setSection: () => {},
  search: '',
  setSearch: () => {},
  dark: false,
  toggleTheme: () => {},
});

export function usePrincipal() {
  return useContext(PrincipalCtx);
}
