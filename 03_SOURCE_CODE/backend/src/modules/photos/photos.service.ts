import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { PHOTO_QUEUE_PORT, PhotoQueuePort } from '../queue/photo-queue.port';

/**
 * M4 — photo assets + async AI queue (PRS §17, C20/C29/C33/C3).
 * States: ai_status = queued → processing → success | failed | needs_review.
 * The AI itself runs in a background worker (Redis+BullMQ in prod); here the
 * service owns the STATE MACHINE and never alters/deletes originals (C33/C29).
 * Uncertain AI results go to needs_review and are never auto-applied (C29).
 */
@Injectable()
export class PhotosService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    @Inject(PHOTO_QUEUE_PORT) private readonly queue: PhotoQueuePort,
  ) {}

  /** Register an uploaded/captured photo (original URL stored, never modified). */
  async register(user: AuthedUser, clientId: string, dto: RegisterPhotoDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });

    // OPTION A (M2/M4 cards): base64-in-JSON upload. Decode to uploads/, store the
    // relative path, and mark the asset 'processed' (no real AI/face-detect here).
    if (dto.data_base64) {
      if (!dto.mime || !dto.filename) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'mime and filename required for base64 upload' });
      }
      const buffer = Buffer.from(dto.data_base64, 'base64');
      if (!buffer.length) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'data_base64 empty or not valid base64' });
      }
      const relPath = this.saveUpload(buffer, extForMime(dto.mime));
      const matchKey = dto.student_id ?? dto.match_key ?? null;
      // C20/C29 gate: a processed photo still needs human review before it is
      // applied to a student record. Register it PENDING (never auto-approved);
      // setReview(approved) is the only way it becomes matchable.
      const res = await this.pool.query(
        `INSERT INTO photo_assets (client_id, source, original_url, processed_url, match_key, version, ai_status, review_status)
         VALUES ($1,'upload',$2,$2,$3,1,'processed','pending')
         RETURNING id, original_url, match_key`,
        [clientId, relPath, matchKey],
      );
      const row = res.rows[0];
      await this.logReviewEvent(row.id, user, 'attempt', 'pending', { via: 'base64_upload', file: dto.filename });
      return { data: { id: row.id, url: row.original_url, student_id: row.match_key, review_status: 'pending' } };
    }

    if (!dto.original_url) throw new BadRequestException({ code: 'VALIDATION', message: 'original_url required' });
    const res = await this.pool.query(
      `INSERT INTO photo_assets (client_id, source, original_url, match_key, ai_status, review_status)
       VALUES ($1,$2,$3,$4,'queued','pending') RETURNING id, ai_status, review_status`,
      [clientId, dto.source ?? 'upload', dto.original_url, dto.match_key ?? null],
    );
    return { data: res.rows[0] };
  }

  /** List photos for a client, optionally by AI status (Needs Review view, C20/C29). */
  async list(user: AuthedUser, clientId: string, aiStatus?: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) return { data: [] };
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const values: unknown[] = [clientId];
    let sql = `SELECT id, source, original_url, processed_url, match_key, version,
                      ai_status, review_status, ai_error
               FROM photo_assets WHERE client_id = $1`;
    if (aiStatus) { values.push(aiStatus); sql += ` AND ai_status = $${values.length}`; }
    sql += ' ORDER BY created_at DESC LIMIT 200';
    const res = await this.pool.query(sql, values);
    return { data: res.rows };
  }

  /**
   * Advance the AI state machine (vendor console + the retry path). The queue
   * worker writes photo_assets directly — it never calls this with a synthetic
   * user, so the vendor-side gate below costs it nothing (D-95).
   */
  async setAiStatus(user: AuthedUser, photoId: string, status: string, processedUrl?: string, aiError?: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const row = await this.getScoped(user, photoId);
    if (!row) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    const allowed = ['queued', 'processing', 'success', 'failed', 'needs_review'];
    if (!allowed.includes(status)) throw new BadRequestException({ code: 'BAD_STATUS' });
    const res = await this.pool.query(
      `UPDATE photo_assets SET ai_status = $2, processed_url = COALESCE($3, processed_url),
              ai_error = $4, updated_at = now() WHERE id = $1
       RETURNING id, ai_status, processed_url`,
      [photoId, status, processedUrl ?? null, aiError ?? null],
    );
    // C29: every processing attempt is recorded.
    await this.logReviewEvent(photoId, user, 'attempt', null, { ai_status: status, ai_error: aiError ?? null });
    return { data: res.rows[0] };
  }

  /** Set review status (human approves/rejects; never auto-applied, C29). */
  async setReview(user: AuthedUser, photoId: string, decision: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const row = await this.getScoped(user, photoId);
    if (!row) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    const allowed = ['pending', 'approved', 'rejected'];
    if (!allowed.includes(decision)) throw new BadRequestException({ code: 'BAD_DECISION' });
    const res = await this.pool.query(
      `UPDATE photo_assets SET review_status = $2, updated_at = now() WHERE id = $1
       RETURNING id, review_status`,
      [photoId, decision],
    );
    // C29: approval / rejection is recorded (audit trail).
    await this.logReviewEvent(photoId, user, decision === 'approved' ? 'approve' : 'reject', decision, {});
    return { data: res.rows[0] };
  }

  /**
   * C29: an authorised user manually corrects / crops / replaces a photo.
   * Bumps the version, keeps the original untouched (C33) and forces the result
   * back through review (pending) — a corrected photo is never auto-applied.
   */
  async correct(user: AuthedUser, photoId: string, dto: CorrectPhotoDto) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const row = await this.getScoped(user, photoId);
    if (!row) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    if (!dto.data_base64) throw new BadRequestException({ code: 'VALIDATION', message: 'data_base64 required for correction' });
    const buffer = Buffer.from(dto.data_base64, 'base64');
    if (!buffer.length) throw new BadRequestException({ code: 'VALIDATION', message: 'data_base64 empty or not valid base64' });
    const relPath = this.saveUpload(buffer, extForMime(dto.mime ?? 'image/jpeg'));
    const res = await this.pool.query(
      `UPDATE photo_assets
       SET processed_url = $2, version = version + 1, review_status = 'pending',
           ai_status = 'processed', ai_error = NULL, updated_at = now()
       WHERE id = $1 RETURNING id, version, processed_url, review_status`,
      [photoId, relPath],
    );
    // C29: correction recorded.
    await this.logReviewEvent(photoId, user, 'correction', 'pending', { kind: dto.kind ?? 'replace', version: res.rows[0].version });
    return { data: res.rows[0] };
  }

  /** Assign an approved photo to a student (bulk-match by match_key/admission). */
  async assignToStudent(user: AuthedUser, clientId: string, photoId: string, studentId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    // photo must belong to this client
    const photo = await this.getScoped(user, photoId);
    if (!photo) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    // student must belong to this client
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const st = await this.pool.query(
      `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
      [studentId, clientId],
    );
    if (!st.rows.length) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    await this.pool.query(`UPDATE students SET photo_asset_id = $2, updated_at = now() WHERE id = $1`, [studentId, photoId]);
    return { data: { student_id: studentId, photo_asset_id: photoId } };
  }

  /** Bulk-match photos to students by match_key == admission_no (M4 bulk matching). */
  async bulkMatch(user: AuthedUser, clientId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    // match photos (approved) to students on match_key = admission_no
    const res = await this.pool.query(
      `UPDATE students s SET photo_asset_id = pa.id, updated_at = now()
       FROM photo_assets pa
       WHERE pa.client_id = $1 AND pa.match_key = s.admission_no
         AND pa.review_status = 'approved' AND s.deleted_at IS NULL AND s.photo_asset_id IS NULL
       RETURNING s.id`,
      [clientId],
    );
    return { data: { matched: res.rowCount } };
  }

  /**
   * Bulk register (vendor/sub-vendor mass upload, C20). Creates a batch_id,
   * registers each photo into the INSTANT lane (photo-bulk), and returns the
   * batch summary for progress polling. One photo never blocks the batch.
   */
  async registerBulk(user: AuthedUser, clientId: string, dto: { items: RegisterPhotoDto[]; batchId?: string }) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    if (!dto.items?.length) throw new BadRequestException({ code: 'VALIDATION', message: 'items required' });

    const batchId = dto.batchId ?? randomUUID();
    const photoIds: string[] = [];
    for (const item of dto.items) {
      const reg = await this.register(user, clientId, item);
      photoIds.push(reg.data.id as string);
    }
    // fan out into the INSTANT lane (bulk priority HIGH); the background worker
    // records each attempt into photo_jobs with this batch_id for progress.
    await this.queue.enqueueBulk(photoIds, batchId);
    return { data: { batchId, enqueued: photoIds.length } };
  }

  /** Per-batch progress aggregation from the 24×7 job record (C20/C29). */
  async bulkStatus(user: AuthedUser, clientId: string, batchId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    this.assertUuidId(batchId, 'BATCH_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT
         count(*)::int                                                AS total,
         count(*) FILTER (WHERE status = 'success')::int              AS success,
         count(*) FILTER (WHERE status = 'failed')::int               AS failed,
         count(*) FILTER (WHERE status = 'processing')::int           AS processing,
         count(*) FILTER (WHERE status = 'queued')::int               AS queued,
         avg(duration_ms) FILTER (WHERE status = 'success')::float    AS avg_duration_ms
       FROM photo_jobs WHERE batch_id = $1`,
      [batchId],
    );
    const row = res.rows[0] ?? { total: 0, success: 0, failed: 0, processing: 0, queued: 0, avg_duration_ms: null };
    return { data: { batchId, ...row } };
  }

  /**
   * Restore the original (C33/C29). Points the processed result back to the
   * untouched original, marks the asset 'restored', bumps the version, records
   * a photo_jobs row + review event. Idempotent — an already-restored photo is
   * not double-bumped. Cannot restore mid-processing.
   */
  async restore(user: AuthedUser, photoId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const row = await this.getScoped(user, photoId);
    if (!row) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });

    const cur = await this.pool.query(
      `SELECT ai_status, processed_url, original_url, version FROM photo_assets WHERE id = $1`, [photoId]);
    const asset = cur.rows[0];
    if (!asset) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });
    if (asset.ai_status === 'processing') throw new BadRequestException({ code: 'RESTORE_FORBIDDEN', message: 'cannot restore mid-processing' });
    if (asset.ai_status === 'restored') {
      // idempotent — already restored, no double-bump
      const again = await this.pool.query(
        `SELECT id, ai_status, processed_url, version FROM photo_assets WHERE id = $1`, [photoId]);
      return { data: again.rows[0] };
    }

    const res = await this.pool.query(
      `UPDATE photo_assets
       SET processed_url = original_url, ai_status = 'restored', ai_error = NULL, version = version + 1, updated_at = now()
       WHERE id = $1 RETURNING id, ai_status, processed_url, version`, [photoId]);
    // 24×7 record (C29): the restore is its own photo_jobs row.
    await this.pool.query(
      `INSERT INTO photo_jobs (photo_id, queue, status) VALUES ($1,'single','restored')`, [photoId]);
    await this.logReviewEvent(photoId, user, 'restore', null, { to: 'original', version: res.rows[0].version });
    return { data: res.rows[0] };
  }

  /** Retry a failed photo — re-enqueue into the slow lane, back to queued (C29). */
  async retry(user: AuthedUser, clientId: string, photoId: string) {
    this.assertVendorSide(user);
    if (!user?.vendor) throw new ForbiddenException();
    const row = await this.getScoped(user, photoId);
    if (!row) throw new NotFoundException({ code: 'PHOTO_NOT_FOUND' });

    const cur = await this.pool.query(`SELECT ai_status, original_url FROM photo_assets WHERE id = $1`, [photoId]);
    if (cur.rows[0]?.ai_status !== 'failed') throw new BadRequestException({ code: 'RETRY_FORBIDDEN', message: 'only failed photos can be retried' });

    await this.pool.query(`UPDATE photo_assets SET ai_status = 'queued', ai_error = NULL, updated_at = now() WHERE id = $1`, [photoId]);
    await this.queue.enqueueSingle(photoId, { photoId, queue: 'single', originalPath: cur.rows[0].original_url, clientId });
    return { data: { id: photoId, ai_status: 'queued' } };
  }

  /**
   * A garbage / non-UUID `:id` must 404 BEFORE it reaches `WHERE id = $1` /
   * `WHERE client_id = $1`; a raw id raises pg `22P02 invalid input syntax for
   * type uuid` → HTTP 500. Mirrors the docs-wallet/tasks/reprint/commission
   * `assertUuidId` (guard-first). Throws the caller's OWN not-found code.
   * Scope/role (the vendor 403) outranks this 404 — no id-oracle. Tenant
   * scoping + scope are untouched — this only rejects malformed ids.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /**
   * D-95: `@RequireScope('vendor')` is NOT vendor-only. `ScopeGuard` resolves
   * the `vendor` claim from `users.owner_vendor_id`, and every D-021-provisioned
   * school login carries its school's owner_vendor_id AS that claim — so a
   * student / parent / teacher token satisfied the scope, and this service then
   * scoped to `user.vendor`, which for a school token is the caller's OWN
   * school. A caller carrying a CLIENT claim is school-side (D-91/D-93's own
   * discriminator) and is refused here, BEFORE any query — `super_admin`
   * (platform) bypasses. Vendor-side callers keep the tenant scoping below.
   */
  private assertVendorSide(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (user?.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'This surface is vendor-side only (the photo studio); school accounts use their own school endpoints',
      });
    }
  }

  private async getScoped(user: AuthedUser, photoId: string) {
    this.assertUuidId(photoId, 'PHOTO_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT pa.id FROM photo_assets pa
       WHERE pa.id = $2 AND pa.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $1 OR servicing_vendor_id = $1)`,
      [user.vendor, photoId],
    );
    return res.rows[0] ?? null;
  }

  private async assertClient(user: AuthedUser, clientId: string) {
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }

  /** C29: append a review/correction/attempt record (audit trail). */
  private async logReviewEvent(photoId: string, user: AuthedUser, event: string, decision: string | null, meta: Record<string, unknown>) {
    await this.pool.query(
      `INSERT INTO photo_review_events (photo_id, event, actor_id, decision, meta)
       VALUES ($1,$2,$3,$4,$5)`,
      [photoId, event, user.sub, decision, JSON.stringify(meta ?? {})],
    );
  }

  /** Write a decoded base64 upload under uploads/ and return its relative path. */
  private saveUpload(buffer: Buffer, ext: string): string {
    const dir = path.resolve(process.cwd(), 'uploads');
    fs.mkdirSync(dir, { recursive: true });
    const name = `${randomUUID()}${ext}`;
    const abs = path.join(dir, name);
    fs.writeFileSync(abs, buffer);
    return `uploads/${name}`;
  }
}

/** Map a MIME type to a file extension for stored uploads. */
function extForMime(mime: string): string {
  const m = (mime || '').toLowerCase();
  if (m.includes('jpeg') || m.includes('jpg')) return '.jpg';
  if (m.includes('png')) return '.png';
  if (m.includes('webp')) return '.webp';
  if (m.includes('gif')) return '.gif';
  if (m.includes('pdf')) return '.pdf';
  return '.bin';
}

export interface RegisterPhotoDto {
  original_url?: string;
  source?: string;
  match_key?: string;
  // OPTION A base64 upload (M2/M4 cards)
  data_base64?: string;
  mime?: string;
  filename?: string;
  student_id?: string;
}

export interface CorrectPhotoDto {
  data_base64?: string;
  mime?: string;
  kind?: string; // replace | crop | manual
}
