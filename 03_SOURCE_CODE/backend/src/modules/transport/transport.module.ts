import { Module } from '@nestjs/common';
import { TransportController } from './transport.controller';
import { TransportService } from './transport.service';

/**
 * Transport + LIVE GPS tracking (real driver registry + live location store).
 * Depends on the global DbModule for DB_POOL. Register this module in
 * app.module.ts.
 */
@Module({
  controllers: [TransportController],
  providers: [TransportService],
})
export class TransportModule {}
