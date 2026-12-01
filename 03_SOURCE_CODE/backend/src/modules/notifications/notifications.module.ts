import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

/**
 * Notifications (C55) — channel fan-out (in_app mandatory, email/sms/whatsapp
 * gated), user preferences, delivery logs and configurable retries.
 *
 * Raw `pg` via the shared DB_POOL (DbModule is @Global). NOT registered in
 * app.module — the caller registers it. Outbound SMTP/SMS/WhatsApp are a
 * separate integration (see NotificationsService.dispatch).
 */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
