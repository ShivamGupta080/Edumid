import { Body, Controller, Get, HttpCode, HttpStatus, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { CorrectPhotoDto, PhotosService, RegisterPhotoDto } from './photos.service';
import { RequireScope } from '../../common/guards/permissions.decorator';

/** M4 — photo assets + AI queue + review. Tenant-scoped server-side. */
@Controller('clients/:clientId/photos')
export class PhotosController {
  constructor(private readonly photos: PhotosService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async register(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: RegisterPhotoDto) {
    return this.photos.register(req.user, clientId, dto);
  }

  @Get()
  @RequireScope('vendor')
  async list(@Req() req: any, @Param('clientId') clientId: string, @Query('ai_status') aiStatus?: string) {
    return this.photos.list(req.user, clientId, aiStatus);
  }

  @Patch(':photoId/ai-status')
  @RequireScope('vendor')
  async setAi(@Req() req: any, @Param('photoId') photoId: string, @Body() body: { status: string; processed_url?: string; ai_error?: string }) {
    return this.photos.setAiStatus(req.user, photoId, body.status, body.processed_url, body.ai_error);
  }

  @Patch(':photoId/review')
  @RequireScope('vendor')
  async review(@Req() req: any, @Param('photoId') photoId: string, @Body() body: { decision: string }) {
    return this.photos.setReview(req.user, photoId, body.decision);
  }

  @Patch(':photoId/restore')
  @RequireScope('vendor')
  async restore(@Req() req: any, @Param('photoId') photoId: string) {
    return this.photos.restore(req.user, photoId);
  }

  @Post(':photoId/retry')
  @HttpCode(HttpStatus.ACCEPTED)
  @RequireScope('vendor')
  async retry(@Req() req: any, @Param('clientId') clientId: string, @Param('photoId') photoId: string) {
    return this.photos.retry(req.user, clientId, photoId);
  }

  @Patch(':photoId/correct')
  @RequireScope('vendor')
  async correct(@Req() req: any, @Param('photoId') photoId: string, @Body() dto: CorrectPhotoDto) {
    return this.photos.correct(req.user, photoId, dto);
  }

  @Post(':photoId/assign/:studentId')
  @RequireScope('vendor')
  async assign(@Req() req: any, @Param('clientId') clientId: string, @Param('photoId') photoId: string, @Param('studentId') studentId: string) {
    return this.photos.assignToStudent(req.user, clientId, photoId, studentId);
  }

  @Post('bulk')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('vendor')
  async bulk(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: { items: RegisterPhotoDto[]; batchId?: string }) {
    return this.photos.registerBulk(req.user, clientId, dto);
  }

  @Get('bulk/:batchId/status')
  @RequireScope('vendor')
  async bulkStatus(@Req() req: any, @Param('clientId') clientId: string, @Param('batchId') batchId: string) {
    return this.photos.bulkStatus(req.user, clientId, batchId);
  }

  @Post('bulk-match')
  @RequireScope('vendor')
  async bulkMatch(@Req() req: any, @Param('clientId') clientId: string) {
    return this.photos.bulkMatch(req.user, clientId);
  }
}
