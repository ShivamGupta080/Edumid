import { Module } from '@nestjs/common';
import { VendorController } from './vendor.controller';
import { VendorService } from './vendor.service';

/**
 * Vendor-scoped READ endpoints (GET only) for the vendor mobile screens.
 * Uses DbModule's global DB_POOL (app-layer tenant scoping PRIMARY, C59).
 * Register this module in app.module.ts.
 */
@Module({
  imports: [],
  controllers: [VendorController],
  providers: [VendorService],
})
export class VendorModule {}
