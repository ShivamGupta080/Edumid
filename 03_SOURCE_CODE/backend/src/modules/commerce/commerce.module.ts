import { Module } from '@nestjs/common';
import { CommerceController } from './commerce.controller';
import { CommerceService } from './commerce.service';

/** Client-scoped commerce reads (orders/quotes/shipments/forms) for SCHOOL roles. */
@Module({
  controllers: [CommerceController],
  providers: [CommerceService],
})
export class CommerceModule {}
