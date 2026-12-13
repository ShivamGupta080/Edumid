import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { ParentController } from './parent.controller';
import { ParentService } from './parent.service';

/**
 * Parent console (parent role app) — read-only endpoints. Wards resolve by
 * phone match (same rule as GET /parent/wards in student-identity). Real-or-
 * honest-empty: profile/proofs/attendance/notices/id-card-status/corrections
 * are real; transport/calendar/fees/social-cards have no backing table yet.
 */
@Module({
  imports: [DbModule],
  controllers: [ParentController],
  providers: [ParentService],
})
export class ParentModule {}
