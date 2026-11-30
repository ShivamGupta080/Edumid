import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { QueueModule } from '../queue/queue.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';
import { TemplatesController } from './templates.controller';
import { TemplatesService } from './templates.service';

@Module({
  imports: [DbModule, QueueModule],
  controllers: [PhotosController, TemplatesController],
  providers: [PhotosService, TemplatesService],
})
export class PhotosModule {}
