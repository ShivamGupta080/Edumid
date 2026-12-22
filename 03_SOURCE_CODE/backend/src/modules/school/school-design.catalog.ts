/**
 * ID-Card DESIGN CATALOG (Design & Proof Studio) — the 5 designs the Principal
 * prototype offers (PR_studioInit().designs, principal_app_prototype.html:1932).
 *
 * Source of truth for BOTH the 0073 migration (per-tenant seed) and the
 * service's idempotent `ensureCatalog` (a tenant created after 0073 gets the
 * same catalog on its first GET /school/designs). Names/colours are 1:1 with
 * the prototype — do not rename without updating the mobile + web clients.
 *
 * `cat` is the prototype's grouping (Cartoon / Standard / Premium) and is
 * stored inside template_versions.design_json.category.
 */
export interface StudioCatalogDesign {
  key: string;          // stable slug — also the template_versions note
  name: string;
  cat: 'Cartoon' | 'Standard' | 'Premium';
  desc: string;
  color: string;        // design_json.background (card colour)
  accent: string;       // design_json.accent (band / text accent)
}

export const STUDIO_CATALOG: StudioCatalogDesign[] = [
  { key: 'doraemon-fun',   name: 'Doraemon Fun',   cat: 'Cartoon',  desc: 'Playful illustrated identity for early years', color: '#4389ed', accent: '#ffffff' },
  { key: 'classic-blue',   name: 'Classic Blue',   cat: 'Standard', desc: 'Clean geometric school identity',              color: '#315efb', accent: '#ffffff' },
  { key: 'pink-elegance',  name: 'Pink Elegance',  cat: 'Premium',  desc: 'Soft pink contemporary layout',                color: '#df7ca5', accent: '#ffffff' },
  { key: 'eco-green',      name: 'Eco Green',      cat: 'Standard', desc: 'Fresh green identity design',                  color: '#219b79', accent: '#ffffff' },
  { key: 'royal-gold',     name: 'Royal Gold',     cat: 'Premium',  desc: 'Premium gold accent card',                     color: '#bd8b32', accent: '#ffffff' },
];

/** The catalog row as the clients consume it (GET /school/designs). */
export function catalogDesignJson(d: StudioCatalogDesign): Record<string, unknown> {
  return {
    category: d.cat,
    description: d.desc,
    background: d.color,
    accent: d.accent,
    catalog_key: d.key,
  };
}
