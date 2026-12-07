import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

/** Platform-scope admin aggregates (D-04). */
@Module({
  imports: [DbModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
