'use client';

/**
 * Reprint console shell context — the M3 layout (layout.tsx) owns the nav +
 * actor state and provides it here; the page (page.tsx) consumes it to render
 * the active view. Kept in its own module because a Next.js App Router route
 * segment (layout.tsx / page.tsx) may export only `default` + a reserved set
 * (metadata, config, …) — an extra named export breaks the build's type check.
 */

import { createContext, useContext } from 'react';

export type ReprintNavKey = 'requests' | 'corrections' | 'reports' | 'raise';
export type ReprintActor = 'school' | 'vendor' | 'admin' | 'sa';

export type ReprintCtxValue = {
  nav: ReprintNavKey;
  role: ReprintActor;
  setNav: (n: ReprintNavKey) => void;
  setRole: (r: ReprintActor) => void;
};

export const ReprintCtx = createContext<ReprintCtxValue>({
  nav: 'requests',
  role: 'school',
  setNav: () => {},
  setRole: () => {},
});

export function useReprint() {
  return useContext(ReprintCtx);
}
