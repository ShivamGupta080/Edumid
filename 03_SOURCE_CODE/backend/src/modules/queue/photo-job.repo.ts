import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';

/** A new photo-processing job to record (one per photo attempt, C29). */
export interface NewPhotoJob {
  photoId: string;
  queue: 'single' | 'bulk';
  batchId?: string | null;
}

/**
 * 24×7 job record (M4, C20/C29) — "kaun sa process hua / fail hua / nahi hua /
 * before-after / restore". Every status transition is a row in photo_jobs,
 * independent of the photo_assets state machine (which is the current state).
 */
@Injectable()
export class PhotoJobRepo {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async insert(job: NewPhotoJob): Promise<{ id: string }> {
    const res = await this.pool.query(
      `INSERT INTO photo_jobs (photo_id, batch_id, queue, status, attempts)
       VALUES ($1,$2,$3,'queued',0) RETURNING id`,
      [job.photoId, job.batchId ?? null, job.queue],
    );
    return { id: res.rows[0].id };
  }

  async markProcessing(id: string): Promise<void> {
    await this.pool.query(
      `UPDATE photo_jobs SET status = 'processing', updated_at = now() WHERE id = $1`,
      [id],
    );
  }

  async markSuccess(id: string, processedUrl: string, durationMs: number): Promise<void> {
    await this.pool.query(
      `UPDATE photo_jobs SET status = 'success', processed_url = $2, duration_ms = $3, updated_at = now()
       WHERE id = $1`,
      [id, processedUrl, durationMs],
    );
  }

  async markFailed(id: string, error: string, attempt: number): Promise<void> {
    await this.pool.query(
      `UPDATE photo_jobs SET status = 'failed', error = $2, attempts = $3, updated_at = now()
       WHERE id = $1`,
      [id, error, attempt],
    );
  }

  async restore(id: string): Promise<void> {
    await this.pool.query(
      `UPDATE photo_jobs SET status = 'restored', updated_at = now() WHERE id = $1`,
      [id],
    );
  }
}
