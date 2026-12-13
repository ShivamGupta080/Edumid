import { redirect } from 'next/navigation';

/**
 * EdumID public storefront — clean URL alias.
 *
 * The storefront is served as a STATIC page from /public/storefront/index.html,
 * which is the approved M3 prototype `02_DESIGN/Web_Console/ecommerce_storefront.html`
 * copied VERBATIM (Blueprint v2.1 §22, 44 functions) with the canonical product
 * catalog (single source of truth, EDUM_CATALOG) alongside. Serving the prototype
 * as-is (outside the React tree) is the only way to keep 100% fidelity — a React
 * client re-render reconciles <main id="view"> empty and wipes the prototype's own
 * script-populated DOM (vanilla-JS-vs-hydration conflict). So the React route only
 * redirects; the static page owns the actual storefront.
 *
 * Public, unauthenticated. Uses the canonical catalog (b2c rate) + labeled demo
 * orders (ORD-1002/1003/1004). No real payments — checkout is explicitly demo.
 */
export default function StorefrontPage() {
  redirect('/storefront/index.html');
}
