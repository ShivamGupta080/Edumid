import { Module } from '@nestjs/common';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

/** Project tasks + C51 client visibility (PRS §3.8 C51, §14.12). */
@Module({
  controllers: [TasksController],
  providers: [TasksService],
})
export class TasksModule {}
