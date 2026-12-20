import { Module } from '@nestjs/common';
import { PushController } from './push.controller';
import { PushService } from './push.service';

/**
 * Push infrastructure (owner-approved "A+B", 2026-12-20).
 *
 * Raw `pg` via the global DB_POOL. Exported so SchoolModule can inject
 * PushService into SchoolDataService for the notice fan-out. Every channel is
 * env-gated and optional (VAPID keys / FCM service account) — with none set the
 * module logs honestly and nothing crashes.
 */
@Module({
  controllers: [PushController],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
