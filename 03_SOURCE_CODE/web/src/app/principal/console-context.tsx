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
 *
 * PHASE B adds three sub-view slots to the same VIEW context — they pick which
 * screen a rail section renders and carry no authority of their own:
 *   studioStep  — which Design & Proof Studio stage is open (studio + projects)
 *   storeView   — which e-commerce screen is open inside the Orders section
 *   importMode  — single vs bulk(CSV) entry for the Data → new-student wizard
 */

import { createContext, useContext } from 'react';

/**
 * The rail sections of the approved prototype (`RAIL`, line 2863). Order,
 * labels and icons are verbatim. `projects` + `studio` (Phase B) open the
 * Design & Proof Studio; the rest are the operational core wired to real
 * endpoints. `newstudent` is a Data sub-screen (bulk-import / single entry)
 * reached by action, not by a rail item.
 */
export type SectionKey =
  | 'principal' // Home
  | 'projects' // Phase B — project list → opens the Studio
  | 'studio' // Phase B — Design & Proof Studio
  | 'datahome' // Data
  | 'newstudent' // Phase B — add student / bulk roster import wizard
  | 'attendance'
  | 'proofs' // Correction requests
  | 'orders' // Phase B hosts the e-commerce gallery + checkout here
  | 'delivery'
  | 'reprints'
  | 'complaints';

/** The Design & Proof Studio step-machine stages (PR_studio.step, line 1925). */
export type StudioStep =
  | 'projects'
  | 'designs'
  | 'instances'
  | 'rules'
  | 'allocation'
  | 'validation'
  | 'proofs'
  | 'approval'
  | 'changes'
  | 'history';

/** e-commerce sub-views inside the Orders section (PR_ec / PR_screenProducts). */
export type StoreView = 'orders' | 'gallery' | 'product' | 'checkout';

/** New-student wizard entry mode (PR_newMode, line 2844). */
export type ImportMode = 'single' | 'multi';

export type PrincipalCtxValue = {
  section: SectionKey;
  setSection: (s: SectionKey) => void;
  search: string;
  setSearch: (q: string) => void;
  dark: boolean;
  toggleTheme: () => void;
  /** Studio stage — shared so the Projects screen can jump straight to designs. */
  studioStep: StudioStep;
  setStudioStep: (s: StudioStep) => void;
  /** e-commerce sub-view inside the Orders section. */
  storeView: StoreView;
  setStoreView: (v: StoreView) => void;
  /** Which product detail is open (PR_prod id). */
  storeProduct: number | null;
  setStoreProduct: (id: number | null) => void;
  /** New-student wizard mode. */
  importMode: ImportMode;
  setImportMode: (m: ImportMode) => void;
};

export const PrincipalCtx = createContext<PrincipalCtxValue>({
  section: 'principal',
  setSection: () => {},
  search: '',
  setSearch: () => {},
  dark: false,
  toggleTheme: () => {},
  studioStep: 'projects',
  setStudioStep: () => {},
  storeView: 'orders',
  setStoreView: () => {},
  storeProduct: null,
  setStoreProduct: () => {},
  importMode: 'single',
  setImportMode: () => {},
});

export function usePrincipal() {
  return useContext(PrincipalCtx);
}
