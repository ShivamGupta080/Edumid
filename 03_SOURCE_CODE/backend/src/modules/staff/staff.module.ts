import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

/** Staff operations (PRS §15.3 "Staff") — gate-scan + bus-manifest. */
@Module({
  imports: [DbModule],
  controllers: [StaffController],
  providers: [StaffService],
})
export class StaffModule {}
