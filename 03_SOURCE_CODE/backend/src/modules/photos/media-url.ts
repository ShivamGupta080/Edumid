/**
 * Photo/media URL helper (owner ruling 2026-12-20 — "upload ke baad … profile
 * me self update ho jayegi **with new link**").
 *
 * Stored values in `photo_assets.original_url` / `.processed_url` are RELATIVE
 * paths under the backend's `uploads/` directory (`uploads/<uuid>.png`). The
 * apps render them with `Image.network`, which needs an ABSOLUTE http(s) URL —
 * a bare `uploads/x.png` renders as "PHOTO MISSING" on every surface. This
 * helper turns the stored path into the public URL of the media route
 * (`GET /media/photos/:file`) and appends `?v=<version|photoId>` so a NEW
 * processing result is never served from an old cache entry.
 *
 * Base resolution order:
 *   1. MEDIA_BASE_URL  (explicit, wins — set it when the API sits behind a proxy)
 *   2. RAILWAY_PUBLIC_DOMAIN (prod: https://<domain>/<api prefix>)
 *   3. http://localhost:<PORT>/<api prefix>  (dev default)
 */
export function mediaBaseUrl(): string {
  const explicit = (process.env.MEDIA_BASE_URL ?? '').replace(/\/+$/, '');
  if (explicit) return explicit;
  const prefix = (process.env.API_PREFIX || 'api/v1').replace(/^\/+|\/+$/g, '');
  const railway = (process.env.RAILWAY_PUBLIC_DOMAIN ?? '').replace(/\/+$/, '');
  if (railway) return `https://${railway}/${prefix}`;
  return `http://localhost:${process.env.PORT ?? 3000}/${prefix}`;
}

/**
 * A stored upload path → the public URL the apps can load.
 * `version` (a photo id or a version counter) is appended as `?v=` for
 * cache-busting; pass null/undefined to leave the URL plain.
 */
export function mediaPhotoUrl(
  storedPath: string | null | undefined,
  version?: string | number | null,
): string | null {
  if (!storedPath) return null;
  if (/^(https?:|data:)/i.test(storedPath)) return storedPath;
  // Demo/seed rows store a synthetic scheme (`local://demo/<student>.jpg`); the
  // file name is what the media route serves, so drop the scheme. Any other
  // non-servable scheme (`s3://…`) falls through and the route answers 404 —
  // never a fabricated image.
  const clean = String(storedPath)
    .replace(/^local:\/\/demo\//i, '')
    .replace(/^uploads\//, '')
    .replace(/^\/+/, '');
  const url = `${mediaBaseUrl()}/media/photos/${clean}`;
  return version === null || version === undefined || version === ''
    ? url
    : `${url}?v=${encodeURIComponent(String(version))}`;
}
