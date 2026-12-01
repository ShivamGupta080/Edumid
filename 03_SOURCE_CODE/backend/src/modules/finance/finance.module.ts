import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { GatewayModule } from '../gateway/gateway.module';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';

@Module({
  imports: [DbModule, GatewayModule],
  controllers: [FinanceController],
  providers: [FinanceService],
})
export class FinanceModule {}
