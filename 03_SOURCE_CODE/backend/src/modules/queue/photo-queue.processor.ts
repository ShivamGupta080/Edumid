import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { Worker, Job, ConnectionOptions } from 'bullmq';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { REDIS_CONNECTION, PROCESS_PHOTO_JOB } from './redis.provider';
import { PhotoJobRepo } from './photo-job.repo';
import { PhotoAiClient } from './photo-ai.client';
import { SchoolHoursGate } from './school-hours.gate';
import { PhotoJobPayload } from './photo-queue.service';

/**
 * BullMQ worker (M4, C20). Pops a photo job, calls the warm Python AI service,
 * and writes the result back:
 *   quality 'ok'     → photo_assets.ai_status='success' + processed_url (C3)
 *   quality 'review' → ai_status='needs_review' (never auto-applied, C29)
 *   error            → markFailed + rethrow so BullMQ retries with backoff.
 * One failed photo never stops the batch (BR-063).
 */
@Injectable()
export class PhotoQueueProcessor implements OnModuleInit {
  private worker!: Worker;

  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly jobRepo: PhotoJobRepo,
    private readonly aiClient: PhotoAiClient,
    @Inject(REDIS_CONNECTION) private readonly connection: unknown,
    private readonly gate: SchoolHoursGate,
  ) {}

  onModuleInit(): void {
    // concurrency re-read per job via the gate inside handle() — no restart.
    this.worker = new Worker(PROCESS_PHOTO_JOB, (job) => this.handle(job), {
      connection: this.connection as ConnectionOptions,
      concurrency: this.gate.maxConcurrent(),
    });
  }

  /** Directly callable handler (tested without a live Redis). */
  async handle(job: Job<PhotoJobPayload>): Promise<void> {
    const { photoId, originalPath } = job.data;
    const t0 = Date.now();

    // job record: one row per photo attempt (C29)
    const jr = await this.jobRepo.insert({ photoId, queue: job.data.queue ?? 'single', batchId: job.data.batchId });
    await this.jobRepo.markProcessing(jr.id);
    await this.setAiStatus(photoId, 'processing');

    try {
      const result = await this.aiClient.process(photoId, originalPath);
      if (result.quality === 'ok') {
        await this.setAiStatus(photoId, 'success', result.processedUrl);
      } else {
        // C29: uncertain → needs_review, never auto-applied. Processed file kept.
        await this.setAiStatus(photoId, 'needs_review', result.processedUrl);
      }
      await this.jobRepo.markSuccess(jr.id, result.processedUrl, Date.now() - t0);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await this.jobRepo.markFailed(jr.id, msg, job.attemptsMade + 1);
      await this.setAiStatus(photoId, 'failed', undefined, msg);
      throw err; // BullMQ retry with backoff
    }
  }

  private async setAiStatus(photoId: string, status: string, processedUrl?: string, aiError?: string): Promise<void> {
    await this.pool.query(
      `UPDATE photo_assets SET ai_status = $2, processed_url = COALESCE($3, processed_url),
              ai_error = $4, updated_at = now() WHERE id = $1`,
      [photoId, status, processedUrl ?? null, aiError ?? null],
    );
  }
}
