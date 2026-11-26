import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { StudentsController } from './students.controller';
import { StudentsService } from './students.service';
import { ImportsController } from './imports.controller';
import { ImportsService } from './imports.service';

@Module({
  imports: [DbModule],
  controllers: [StudentsController, ImportsController],
  providers: [StudentsService, ImportsService],
})
export class DataModule {}
