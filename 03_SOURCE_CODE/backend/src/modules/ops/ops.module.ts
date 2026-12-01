import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { OpsController } from './ops.controller';
import { OpsService } from './ops.service';

/**
 * Ops — C44 complaint SLA timers/escalation + C45 finishing stages + C46
 * dispatch authority (gap-fill module). Depends on DbModule for DB_POOL.
 * Isolation and role authorisation live in OpsService (C51 precedent), so no
 * route here carries @RequireScope. Register this module in app.module.ts.
 */
@Module({
  imports: [DbModule],
  controllers: [OpsController],
  providers: [OpsService],
})
export class OpsModule {}
