import * as fs from 'fs';
import * as path from 'path';

/**
 * Single source of truth for the public catalogue: the SHARED EDUM_CATALOG file
 * (D:\EDUMID\02_DESIGN\Web_Console\_shared\catalog.js), read at module load.
 *
 * Every surface (storefront, consoles, mobile) reads THIS ONE file; the backend
 * serves it verbatim rather than holding a second copy — a duplicate product
 * list would drift. Channel rates come from the Super Admin master
 * (SA_productCatalog): portal / b2c / b2b / vendor / subvendor; the public web
 * storefront sells at the B2C rate. Draft/Archived items are never purchasable
 * (catalogue status line in the shared file).
 *
 * The path is configurable via EDUMID_CATALOG_PATH and otherwise resolved by
 * walking up from this file to the workspace root (00_MASTER_KNOWLEDGE marker),
 * so it works from both src/ (ts-jest) and dist/ (runtime).
 */

export interface CatalogVariant {
  name: string;
  opts: string[];
}

export interface CatalogItem {
  id: string;
  sku: string;
  name: string;
  category: string;
  slug?: string;
  line?: string; // 'print' | 'digital'
  status: 'Active' | 'Draft' | 'Archived';
  desc?: string;
  unit?: string;
  moq?: number;
  rate: Record<string, number>;
  variants: CatalogVariant[];
}

export interface CatalogData {
  ALL: CatalogItem[];
  PRINT: CatalogItem[];
  DIGITAL: CatalogItem[];
  byId(id: string): CatalogItem | null;
  rateFor(item: CatalogItem, channel: string): number;
}

/** Injection token for the loaded catalogue data (provided by PublicModule). */
export const CATALOG_DATA = Symbol('CATALOG_DATA');

const WORKSPACE_MARKER = '00_MASTER_KNOWLEDGE';

/** Resolve the absolute path of the shared catalog.js. */
export function resolveCatalogPath(): string {
  if (process.env.EDUMID_CATALOG_PATH) return process.env.EDUMID_CATALOG_PATH;
  let dir = __dirname;
  for (let i = 0; i < 12; i++) {
    if (fs.existsSync(path.join(dir, WORKSPACE_MARKER))) {
      return path.join(dir, '02_DESIGN', 'Web_Console', '_shared', 'catalog.js');
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error(
    'EDUMID shared catalog.js not found — set EDUMID_CATALOG_PATH to the single source of truth file.',
  );
}

/** Load the shared catalogue (the real single source of truth). */
export function loadCatalog(): CatalogData {
  const p = resolveCatalogPath();
  // The shared file is a CommonJS UMD (sets module.exports = EDUM_CATALOG).
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const api: CatalogData = require(p);
  if (!api || !Array.isArray(api.ALL)) {
    throw new Error(`EDUMID catalogue at ${p} did not expose EDUM_CATALOG.ALL`);
  }
  return api;
}

/** Public web (B2C) purchasable rate for an item — the storefront price. */
export function publicRate(item: CatalogItem): number {
  const r = item?.rate ?? {};
  const v = r.b2c ?? r.portal ?? r.mobile ?? 0;
  return Number(v) || 0;
}

/** Purchasable = Active status AND a positive public price. */
export function isPurchasable(item: CatalogItem): boolean {
  return !!item && item.status === 'Active' && publicRate(item) > 0;
}

/** Public projection of a catalogue item (status + public rate + channel rates). */
export function projectCatalogItem(item: CatalogItem) {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    category: item.category,
    slug: item.slug ?? null,
    line: item.line ?? 'print',
    status: item.status,
    desc: item.desc ?? null,
    unit: item.unit ?? 'per unit',
    moq: item.moq ?? 1,
    rate: publicRate(item),
    channel_rates: item.rate ?? {},
    purchasable: isPurchasable(item),
    variants: item.variants ?? [],
  };
}
