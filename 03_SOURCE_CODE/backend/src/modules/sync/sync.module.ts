import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { SyncController } from './sync.controller';

@Module({
  imports: [DbModule],
  controllers: [SyncController],
})
export class SyncModule {}
