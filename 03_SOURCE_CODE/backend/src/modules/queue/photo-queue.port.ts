import { Provider } from '@nestjs/common';
import { PhotoQueueService } from './photo-queue.service';
import { PhotoJobPayload } from './photo-queue.service';

/**
 * The enqueue half of the photo AI queue (C20). Consumed by PhotosService.
 *
 * Bound to `PhotoQueueService` (real BullMQ) when REDIS_URL is configured, and
 * to `NoopPhotoQueue` when it is not (hermetic e2e / dev without Redis) so the
 * HTTP path boots and is testable without a live Redis. The BullMQ add is the
 * only thing NoopPhotoQueue no-ops — the DB state (photo_assets queued + a
 * photo_jobs row per attempt) is written by PhotosService regardless.
 */
export interface PhotoQueuePort {
  enqueueSingle(photoId: string, payload: PhotoJobPayload): Promise<{ jobId: string }>;
  enqueueBulk(photoIds: string[], batchId: string): Promise<{ batchId: string; enqueued: number }>;
}

/** No-op enqueue used when no Redis is configured (dev/e2e without Redis). */
export class NoopPhotoQueue implements PhotoQueuePort {
  async enqueueSingle(photoId: string): Promise<{ jobId: string }> {
    return { jobId: `noop-photo-${photoId}` };
  }
  async enqueueBulk(photoIds: string[], batchId: string): Promise<{ batchId: string; enqueued: number }> {
    return { batchId, enqueued: photoIds.length };
  }
}

export const PHOTO_QUEUE_PORT = Symbol('PHOTO_QUEUE_PORT');

/** Binds the real BullMQ producer only when Redis is configured. */
export function queuePortProvider(redisConfigured: boolean): Provider {
  return redisConfigured
    ? { provide: PHOTO_QUEUE_PORT, useExisting: PhotoQueueService }
    : { provide: PHOTO_QUEUE_PORT, useClass: NoopPhotoQueue };
}
