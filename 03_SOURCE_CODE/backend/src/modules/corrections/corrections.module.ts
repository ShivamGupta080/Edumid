import { Module } from '@nestjs/common';
import { CorrectionsController } from './corrections.controller';
import { CorrectionsService } from './corrections.service';

/**
 * Corrections module (Type-2 reprint source; owner ruling D6=A). Tenant
 * isolation / authority is enforced inside CorrectionsService (reprint
 * precedent). Registered in AppModule alongside ReprintModule.
 */
@Module({
  controllers: [CorrectionsController],
  providers: [CorrectionsService],
})
export class CorrectionsModule {}
