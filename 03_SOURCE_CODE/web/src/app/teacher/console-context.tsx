'use client';

/**
 * Teacher console shell context — the M3 layout (layout.tsx) owns the nav state
 * and provides it here; the page (page.tsx) consumes it to render the active
 * view. Kept in its own module because a Next.js App Router route segment
 * (layout.tsx / page.tsx) may export only `default` + a reserved set.
 */

import { createContext, useContext } from 'react';

export type TeacherNavKey = 'class' | 'corrections' | 'raise';

export type TeacherCtxValue = {
  nav: TeacherNavKey;
  setNav: (n: TeacherNavKey) => void;
};

export const TeacherCtx = createContext<TeacherCtxValue>({
  nav: 'class',
  setNav: () => {},
});

export function useTeacher() {
  return useContext(TeacherCtx);
}
