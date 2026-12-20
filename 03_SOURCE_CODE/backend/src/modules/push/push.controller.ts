import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { PushService } from './push.service';
import { RegisterDeviceDto, SubscribeWebDto, UnsubscribeDto } from './push.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * PUSH INFRASTRUCTURE — owner-approved "A+B" (2026-12-20).
 *
 * EVERY route requires a bearer token (AuthGuard runs globally on all routes).
 * There is no `@RequireScope`/`@RequirePermission` on purpose: push is the
 * RECIPIENT side — every authenticated user may register THEIR OWN device, and
 * every query is keyed on `user.sub`, so a caller can never touch another
 * user's subscription (foreign id → 404, never 403 — no id oracle).
 *
 * Route → actor contract:
 *  • GET    /push/public-key          any authenticated user → {key, enabled}
 *  • POST   /push/subscribe           any authenticated user → own web subscription (upsert)
 *  • POST   /push/device              any authenticated user → own android/ios token (upsert)
 *  • DELETE /push/subscriptions/:id   owner of the row (foreign → 404)
 *  • POST   /push/unsubscribe         own rows by endpoint or token
 *  • POST   /push/test                own devices only (dev convenience)
 */
@Controller('push')
export class PushController {
  constructor(private readonly push: PushService) {}

  /** GET /push/public-key — VAPID public key + whether web push is configured. */
  @Get('public-key')
  async publicKey() {
    return this.push.publicKey();
  }

  /** POST /push/subscribe — store this browser's PushSubscription (201). */
  @Post('subscribe')
  @HttpCode(HttpStatus.CREATED)
  async subscribe(@Req() req: any, @Body() dto: SubscribeWebDto) {
    return this.push.subscribe(req.user as AuthedUser, dto);
  }

  /** POST /push/device — store this phone's FCM token (201). */
  @Post('device')
  @HttpCode(HttpStatus.CREATED)
  async device(@Req() req: any, @Body() dto: RegisterDeviceDto) {
    return this.push.registerDevice(req.user as AuthedUser, dto);
  }

  /** DELETE /push/subscriptions/:id — remove one of the caller's own rows. */
  @Delete('subscriptions/:id')
  async remove(@Req() req: any, @Param('id') id: string) {
    return this.push.deleteSubscription(req.user as AuthedUser, id);
  }

  /** POST /push/unsubscribe — soft-deactivate by endpoint or token. */
  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  async unsubscribe(@Req() req: any, @Body() dto: UnsubscribeDto) {
    return this.push.unsubscribe(req.user as AuthedUser, dto);
  }

  /** POST /push/test — send a test push to the caller's own devices. */
  @Post('test')
  @HttpCode(HttpStatus.OK)
  async test(@Req() req: any) {
    return this.push.test(req.user as AuthedUser);
  }
}
