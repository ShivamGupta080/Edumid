import { Inject, Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { PROCESS_PHOTO_JOB } from './redis.provider';

/** Payload carried by every photo-processing BullMQ job (C20). */
export interface PhotoJobPayload {
  photoId: string;
  batchId?: string;
  queue: 'single' | 'bulk';
  originalPath: string;
  clientId: string;
}

/** DI tokens carrying the two BullMQ queues + producer options (C20). */
export const PHOTO_SINGLE_QUEUE = Symbol('PHOTO_SINGLE_QUEUE');
export const PHOTO_BULK_QUEUE = Symbol('PHOTO_BULK_QUEUE');
export const PHOTO_QUEUE_SERVICE_OPTIONS = Symbol('PHOTO_QUEUE_SERVICE_OPTIONS');

/**
 * BullMQ producer (M4, C20). Two separate lanes:
 *  - photo-single: single uploads by teacher/end-user -> SLOW (LOW priority)
 *  - photo-bulk:   bulk uploads by vendor/sub-vendor -> INSTANT (HIGH priority)
 * Uploads never wait for AI (BR-064) - enqueue is fire-and-forget.
 */
@Injectable()
export class PhotoQueueService {
  private readonly defaultOpts: { attempts: number; backoff: { type: 'exponential'; delay: number } };

  constructor(
    @Inject(PHOTO_SINGLE_QUEUE) private readonly singleQueue: Queue,
    @Inject(PHOTO_BULK_QUEUE) private readonly bulkQueue: Queue,
    @Inject(PHOTO_QUEUE_SERVICE_OPTIONS) options: { attempts: number; backoffMs: number },
  ) {
    this.defaultOpts = {
      attempts: options.attempts,
      backoff: { type: 'exponential', delay: options.backoffMs },
    };
  }

  /** Single upload -> slow lane (priority 1 = LOW). */
  async enqueueSingle(photoId: string, payload: PhotoJobPayload): Promise<{ jobId: string }> {
    const job = await this.singleQueue.add(PROCESS_PHOTO_JOB, payload, {
      ...this.defaultOpts,
      priority: 1,
      jobId: `photo-${photoId}`,
    });
    return { jobId: String(job.id) };
  }

  /** Bulk upload -> instant lane (priority 10 = HIGH), one job per photo. */
  async enqueueBulk(photoIds: string[], batchId: string): Promise<{ batchId: string; enqueued: number }> {
    for (const photoId of photoIds) {
      await this.addBulkJob(photoId, batchId);
    }
    return { batchId, enqueued: photoIds.length };
  }

  /** Enqueue one photo into the bulk lane. */
  async addBulkJob(photoId: string, batchId: string): Promise<void> {
    await this.bulkQueue.add(
      PROCESS_PHOTO_JOB,
      { photoId, batchId, queue: 'bulk' } as PhotoJobPayload,
      { ...this.defaultOpts, priority: 10, jobId: `bulk-${batchId}-${photoId}` },
    );
  }
}
