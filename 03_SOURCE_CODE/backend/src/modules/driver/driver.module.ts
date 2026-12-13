import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { DriverController } from './driver.controller';
import { DriverService } from './driver.service';

/**
 * Driver console (driver role app) — read-only endpoints. Profile/route/GPS are
 * served by the transport module (/transport/driver/me); this module completes
 * incidents + recognition cards (honest-empty until backing tables exist).
 */
@Module({
  imports: [DbModule],
  controllers: [DriverController],
  providers: [DriverService],
})
export class DriverModule {}
