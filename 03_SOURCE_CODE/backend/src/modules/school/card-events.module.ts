import { Global, Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { CardEventsService } from './card-events.service';

/**
 * Global so every module that changes a student's card stage (school data,
 * delivery receipt, reprint, corrections) can append to the append-only
 * `card_events` history without an import cycle.
 */
@Global()
@Module({
  imports: [DbModule],
  providers: [CardEventsService],
  exports: [CardEventsService],
})
export class CardEventsModule {}
