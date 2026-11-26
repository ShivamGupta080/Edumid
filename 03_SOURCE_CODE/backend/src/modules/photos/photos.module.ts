import { Module } from '@nestjs/common';
import { DbModule } from '../db/db.module';
import { PhotosController } from './photos.controller';
import { PhotosService } from './photos.service';

@Module({
  imports: [DbModule],
  controllers: [PhotosController],
  providers: [PhotosService],
})
export class PhotosModule {}
