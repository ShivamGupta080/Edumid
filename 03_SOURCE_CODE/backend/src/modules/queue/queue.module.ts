import { Global, Module } from '@nestjs/common';
import { redisProvider } from './redis.provider';
import { PHOTO_QUEUE_PORT, queuePortProvider } from './photo-queue.port';

/**
 * Global Redis + BullMQ queue infrastructure (M4, C20).
 * Exposes the shared Redis connection and the enqueue port:
 *   - PhotoQueueService (real BullMQ) when REDIS_URL is configured
 *   - NoopPhotoQueue otherwise (hermetic e2e / dev without Redis)
 * The HTTP path boots and is testable without a live Redis.
 */
@Global()
@Module({
  providers: [
    redisProvider,
    queuePortProvider(Boolean(process.env.REDIS_URL)),
  ],
  exports: [redisProvider, PHOTO_QUEUE_PORT],
})
export class QueueModule {}
