'use client';

/**
 * Internal Admin console shell context — the M3 layout (layout.tsx) owns the
 * nav + search + theme state and provides it here; the page (page.tsx)
 * consumes it to render the active view. Kept in its own module because a
 * Next.js App Router route segment (layout.tsx / page.tsx) may export only
 * `default` + a reserved set (metadata, config, …) — an extra named export
 * breaks the build's type check.
 */

import { createContext, useContext } from 'react';

export type AdminNavKey =
  | 'dashboard'
  | 'tickets'
  | 'vendors'
  | 'verifications'
  | 'staff'
  | 'pms'
  | 'clients'
  | 'onlinevendors'
  | 'sell'
  | 'catalog'
  | 'users'
  | 'dataops'
  | 'catalogue'
  | 'projects'
  | 'students'
  | 'delivery'
  | 'finance'
  | 'audit'
  | 'designstudio'
  | 'settings';

export type AdminCtxValue = {
  route: AdminNavKey;
  setRoute: (r: AdminNavKey) => void;
  search: string;
  setSearch: (q: string) => void;
  dark: boolean;
  toggleTheme: () => void;
};

export const AdminCtx = createContext<AdminCtxValue>({
  route: 'dashboard',
  setRoute: () => {},
  search: '',
  setSearch: () => {},
  dark: false,
  toggleTheme: () => {},
});

export function useAdmin() {
  return useContext(AdminCtx);
}
