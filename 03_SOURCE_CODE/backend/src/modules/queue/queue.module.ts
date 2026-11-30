import { Global, Module } from '@nestjs/common';
import { redisProvider } from './redis.provider';

/**
 * Global Redis + BullMQ queue infrastructure (M4, C20).
 * Exposes the shared Redis connection; queue/worker services are added in
 * later tasks and registered as providers here.
 */
@Global()
@Module({
  providers: [redisProvider],
  exports: [redisProvider],
})
export class QueueModule {}
