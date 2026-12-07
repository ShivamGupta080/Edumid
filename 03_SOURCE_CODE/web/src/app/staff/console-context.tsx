'use client';

/**
 * Staff role-switcher console context — the M3 layout (layout.tsx) owns the
 * active persona, the active nav route within that persona, search + theme
 * state and provides it here; the page (page.tsx) consumes it to render the
 * active persona's dashboard. Kept in its own module because a Next.js App
 * Router route segment (layout.tsx / page.tsx) may export only `default` + a
 * reserved set — an extra named export breaks the build's type check.
 *
 * The persona switcher is a VIEW control only. It never grants authority: the
 * backend re-checks scope on every call (C73 — each staff member sees only
 * their own screens), so switching persona simply re-renders the console.
 */

import { createContext, useContext } from 'react';

/** The four functional vendor-staff personas (prototype `STF_order`). */
export type PersonaKey = 'designer' | 'accountant' | 'dataclerk' | 'operator';

/** Every nav route id across all four personas (prototype `STF_routesBy`). */
export type StaffNavKey =
  | 'dashboard'
  | 'queue'
  | 'templates'
  | 'binding'
  | 'proofs'
  | 'corrections'
  | 'export'
  | 'students'
  | 'support'
  | 'invoices'
  | 'wallet'
  | 'refunds'
  | 'periods'
  | 'reports'
  | 'import'
  | 'batches'
  | 'photos'
  | 'profiles'
  | 'stages'
  | 'execution'
  | 'issues'
  | 'output'
  | 'print'
  | 'floorhelp';

export type StaffCtxValue = {
  persona: PersonaKey;
  setPersona: (p: PersonaKey) => void;
  route: StaffNavKey;
  setRoute: (r: StaffNavKey) => void;
  search: string;
  setSearch: (q: string) => void;
  dark: boolean;
  toggleTheme: () => void;
};

export const StaffCtx = createContext<StaffCtxValue>({
  persona: 'designer',
  setPersona: () => {},
  route: 'dashboard',
  setRoute: () => {},
  search: '',
  setSearch: () => {},
  dark: false,
  toggleTheme: () => {},
});

export function useStaff() {
  return useContext(StaffCtx);
}
