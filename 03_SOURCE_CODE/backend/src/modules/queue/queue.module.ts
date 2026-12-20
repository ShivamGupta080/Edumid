import { Global, Module } from '@nestjs/common';
import { Queue } from 'bullmq';
import IORedis from 'ioredis';
import { redisProvider, REDIS_CONNECTION } from './redis.provider';
import { PHOTO_QUEUE_PORT, queuePortProvider } from './photo-queue.port';
import { PhotoJobRepo } from './photo-job.repo';
import { SchoolHoursGate } from './school-hours.gate';
import { PhotoAiClient, PHOTO_AI_CLIENT_OPTIONS } from './photo-ai.client';
import {
  PhotoQueueService,
  PHOTO_SINGLE_QUEUE,
  PHOTO_BULK_QUEUE,
  PHOTO_QUEUE_SERVICE_OPTIONS,
} from './photo-queue.service';
import { PhotoQueueProcessor } from './photo-queue.processor';
import { PhotoProcessingWorker } from './photo-processing.worker';

/**
 * Global Redis + BullMQ queue infrastructure (M4, C20).
 * Exposes the shared Redis connection and the enqueue port:
 *   - PhotoQueueService (real BullMQ) when REDIS_URL is configured
 *   - NoopPhotoQueue otherwise (hermetic e2e / dev without Redis)
 * The HTTP path boots and is testable without a live Redis.
 *
 * The two BullMQ lanes + producer are wired via factories gated on REDIS_URL,
 * matching NoopPhotoQueue (the producer is only bound when Redis is present).
 */
const redisConfigured = Boolean(process.env.REDIS_URL);

/** School-hours gate (C3) - 1 core during school, 2 cores after (C20/C3). */
const schoolHoursProvider = {
  provide: SchoolHoursGate,
  useFactory: () =>
    new SchoolHoursGate(
      process.env.SCHOOL_HOURS_START ?? '08:30',
      process.env.SCHOOL_HOURS_END ?? '15:30',
      Number(process.env.SCHOOL_CORES ?? 1),
      Number(process.env.AFTER_CORES ?? 2),
    ),
};

@Global()
@Module({
  providers: [
    redisProvider,
    PhotoJobRepo,
    schoolHoursProvider,
    {
      provide: PHOTO_SINGLE_QUEUE,
      useFactory: (connection: unknown) =>
        new Queue('photo-single', { connection: connection as never }),
      inject: [REDIS_CONNECTION],
    },
    {
      provide: PHOTO_BULK_QUEUE,
      useFactory: (connection: unknown) =>
        new Queue('photo-bulk', { connection: connection as never }),
      inject: [REDIS_CONNECTION],
    },
    {
      provide: PHOTO_QUEUE_SERVICE_OPTIONS,
      useValue: {
        attempts: Number(process.env.PHOTO_JOB_ATTEMPTS ?? 3),
        backoffMs: Number(process.env.PHOTO_JOB_BACKOFF_MS ?? 5000),
      },
    },
    PhotoQueueService,
    PhotoQueueProcessor,
    /**
     * OWNER RULING 2026-12-20 — the DEFAULT processing lane: an in-process
     * worker that needs no Redis and no external AI service (sharp + local
     * ONNX). The BullMQ lane above still runs when REDIS_URL is configured.
     */
    PhotoProcessingWorker,
    {
      provide: PHOTO_AI_CLIENT_OPTIONS,
      useValue: {
        baseUrl: process.env.PHOTO_AI_SERVICE_URL ?? 'http://127.0.0.1:8000',
        timeoutMs: Number(process.env.PHOTO_AI_SERVICE_TIMEOUT_MS ?? 120000),
      },
    },
    PhotoAiClient,
    queuePortProvider(redisConfigured),
  ],
  exports: [redisProvider, PHOTO_QUEUE_PORT, PhotoQueueService, PhotoAiClient],
})
export class QueueModule {}
