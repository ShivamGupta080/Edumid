import { Pool } from 'pg';
import { mediaPhotoUrl } from './media-url';

/**
 * The student's CURRENT approved photo, resolved the way every surface should
 * resolve it (owner ruling 2026-12-20 — no review gate, "new link"):
 *   • the asset the student POINTS AT (`students.photo_asset_id`, set by the
 *     upload in the same request), then
 *   • the legacy `photo_assets.match_key = student id` link.
 * Returns `{ url, id }` where `url` is the PUBLIC media URL (cache-busted
 * `?v=<asset id>`) or null when the student has no approved photo.
 */
export async function currentStudentPhoto(
  pool: Pool,
  clientId: string,
  studentId: string,
): Promise<{ url: string | null; id: string | null }> {
  const r = await pool.query(
    `SELECT COALESCE(pa.processed_url, pa.original_url) AS url, pa.id
       FROM students s
       JOIN photo_assets pa
         ON pa.client_id = s.client_id
        AND (pa.id = s.photo_asset_id OR pa.match_key = s.id::text)
      WHERE s.id = $2
        AND s.client_id = $1
        AND pa.review_status = 'approved'
      ORDER BY (pa.id = s.photo_asset_id) DESC, pa.created_at DESC
      LIMIT 1`,
    [clientId, studentId],
  );
  const row = r.rows[0] ?? null;
  if (!row) return { url: null, id: null };
  return { url: mediaPhotoUrl(row.url, row.id), id: row.id };
}
