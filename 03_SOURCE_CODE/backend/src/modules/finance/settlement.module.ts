import { Module } from '@nestjs/common';
import { SettlementController } from './settlement.controller';
import { SettlementService } from './settlement.service';

/**
 * Vendor Settlement + Vendor Expenses + Period Closing (PRS §3.10/§3.11
 * C77/C83/C85, reports C80/C84).
 *
 * Tenant isolation / authority is enforced inside SettlementService (C51
 * commission precedent — mixed Super Admin + Main/Sub Vendor actors, so no scope
 * decorator). This module is NOT registered in app.module (caller does it); it
 * imports DbModule globally for DB_POOL, which is @Global() so no imports array
 * is required here.
 */
@Module({
  controllers: [SettlementController],
  providers: [SettlementService],
})
export class SettlementModule {}
