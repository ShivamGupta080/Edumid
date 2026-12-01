import { Module } from '@nestjs/common';
import { CommissionController } from './commission.controller';
import { CommissionService } from './commission.service';

/**
 * Commission + Sales Person (PRS §3.11 C71/C72, reports C84).
 * Tenant isolation / authority is enforced inside CommissionService (C51 tasks
 * precedent — mixed Super Admin + Main/Sub Vendor actors, so no scope decorator).
 */
@Module({
  controllers: [CommissionController],
  providers: [CommissionService],
})
export class CommissionModule {}
