import { Provider } from '@nestjs/common';
import IORedis from 'ioredis';

/** DI token for the shared Redis connection used by BullMQ queues/workers. */
export const REDIS_CONNECTION = Symbol('REDIS_CONNECTION');

/** BullMQ queue names — single (slow lane) vs bulk (instant lane), C20. */
export const QUEUE_NAMES = {
  SINGLE: 'photo-single',
  BULK: 'photo-bulk',
} as const;

/** Job name used by both lanes. */
export const PROCESS_PHOTO_JOB = 'process-photo';

/**
 * Shared IORedis instance. `maxRetriesPerRequest: null` is required by BullMQ
 * (it manages its own retries); the connection URL comes from REDIS_URL.
 */
export const redisProvider: Provider = {
  provide: REDIS_CONNECTION,
  useFactory: () =>
    new IORedis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', {
      maxRetriesPerRequest: null,
    }),
};
