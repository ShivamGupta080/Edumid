import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { CardsController } from './cards.controller';
import { CardsService } from './cards.service';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsService } from './approvals.service';

/** M2/M4 — ID-card generation + template provisioning + vendor approvals. */
@Module({
  imports: [DbModule],
  controllers: [CardsController, ApprovalsController],
  providers: [CardsService, ApprovalsService],
  exports: [CardsService], // reused by the student-identity endpoints
})
export class CardsModule {}
