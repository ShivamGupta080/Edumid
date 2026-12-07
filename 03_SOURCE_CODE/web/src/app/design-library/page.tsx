import { redirect } from 'next/navigation';

/**
 * EdumID Reusable Design Library — clean URL alias.
 *
 * Served as a STATIC page from /public/design-library/index.html, which is the
 * approved prototype `02_DESIGN/Web_Console/reusable_design_library.html` copied
 * VERBATIM (a 691B shell that mounts `design_studio.js`, the 2,458-line EdumID
 * Reusable Design Studio print engine, via `EdumDS.mount(dsHost, {role, chrome})`).
 * The engine is served alongside (public/design-library/design_studio.js) and the
 * shell pulls jsPDF/html2canvas from cdnjs (as the prototype does).
 *
 * Static (outside the React tree) for the same reason as /storefront: a React
 * client re-render reconciles the mount host empty and wipes the engine's own
 * DOM. The React route only redirects; the static page owns the design library.
 *
 * Public, unauthenticated. The `?role=` query param drives the studio role
 * (designer by default, per the prototype). No real data mutation — the studio
 * is a design/preview surface with labelled demo artifacts.
 */
export default function DesignLibraryPage() {
  redirect('/design-library/index.html');
}
