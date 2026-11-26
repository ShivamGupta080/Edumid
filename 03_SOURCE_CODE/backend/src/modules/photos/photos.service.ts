import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * M4 — photo assets + async AI queue (PRS §17, C20/C29/C33/C3).
 * States: ai_status = queued → processing → success | failed | needs_review.
 * The AI itself runs in a background worker (Redis+BullMQ in prod); here the
 * service owns the STATE MACHINE and never alters/deletes originals (C33/C29).
 * Uncertain AI results go to needs_review and are never auto-applied (C29).
 */
@Injectable()
export class PhotosService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Register an uploaded/captured photo (original URL stored, never modified). */
  async register(user: AuthedUser, clientId: string, dto: RegisterPhotoDto) {
    if (!user?.vendor) throw new ForbiddenException();
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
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

  /** Advance the AI state machine (called by the background worker in prod). */
  async setAiStatus(user: AuthedUser, photoId: string, status: string, processedUrl?: string, aiError?: string) {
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
    return { data: res.rows[0] };
  }

  /** Set review status (human approves/rejects; never auto-applied, C29). */
  async setReview(user: AuthedUser, photoId: string, decision: string) {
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
    return { data: res.rows[0] };
  }

  private async getScoped(user: AuthedUser, photoId: string) {
    const res = await this.pool.query(
      `SELECT pa.id FROM photo_assets pa
       WHERE pa.id = $2 AND pa.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $1 OR servicing_vendor_id = $1)`,
      [user.vendor, photoId],
    );
    return res.rows[0] ?? null;
  }

  private async assertClient(user: AuthedUser, clientId: string) {
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }
}

export interface RegisterPhotoDto {
  original_url?: string;
  source?: string;
  match_key?: string;
}
