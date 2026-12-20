import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, Query, Req } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import {
  DispatchDto,
  ListNotificationsQuery,
  MarkReadDto,
  SendNotificationDto,
  SetPreferenceDto,
} from './notifications.dto';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Notifications (C55).
 *
 * MIXED-ACTOR ROUTES — NO scope decorator (C51 tasks.module precedent, C55 role
 * permissions): school-role, vendor-role and Super Admin tokens all carry
 * different `client`/`vendor` claims, so a single `@RequireScope('client')`
 * would 403 legitimate callers. ALL tenant + role isolation is therefore
 * enforced SERVER-SIDE in NotificationsService on the VERIFIED token — a
 * body/query client_id / user_id / vendor_id is never trusted (§2.3):
 *   • in-app list / read / preferences are keyed on `user.sub` (own only) and
 *     are open to EVERY authenticated role — the recipient side is not gated;
 *   • send requires an ORIGINATOR role (`NOTIFICATION_SEND_ROLES`, D-81) and
 *     resolves recipients from the caller's OWN tenant scope. An end-recipient
 *     role (student / parent / teacher / driver) gets 403 NOT_AUTHORISED even
 *     though it may read its own in-app rows;
 *   • dispatch + delivery-logs require an admin role, checked in-service.
 *
 * Guard chain (AuthGuard → PermissionsGuard → ScopeGuard → AbacGuard) is
 * composed globally in GuardsModule; every route still requires a bearer token.
 *
 * Route → actor contract (C55):
 *  • POST /notifications/send             originator roles only (NOTIFICATION_SEND_ROLES); NOT teacher/student/parent/driver.
 *  • GET  /notifications                  any authenticated user → OWN in-app.
 *  • POST /notifications/:id/read         owner of the notification.
 *  • GET  /notifications/preferences      any authenticated user → OWN prefs.
 *  • POST /notifications/preferences      any authenticated user (own prefs).
 *  • POST /notifications/dispatch         admin (delivery worker stub).
 *  • GET  /notifications/delivery-logs    admin (audit).
 */
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  /** POST /notifications/send — enqueue a notification (in_app always + gated channels). */
  @Post('send')
  async send(@Req() req: any, @Body() dto: SendNotificationDto) {
    return this.notifications.send(req.user as AuthedUser, dto);
  }

  /** GET /notifications — the caller's own in-app notifications (read/unread + filters). */
  @Get()
  async list(@Req() req: any, @Query() query: ListNotificationsQuery) {
    return this.notifications.list(req.user as AuthedUser, query);
  }

  /**
   * POST /notifications/mark-all-read — mark ALL of the caller's own unread
   * in-app notifications read. Response `{data:{updated:N}}`. User-scoped on
   * the VERIFIED token (own rows only — never another user's). Foreign rows
   * are simply untouched (no id oracle). Declared BEFORE `:id/read` so the
   * literal segment always wins over the parameter route.
   */
  @Post('mark-all-read')
  @HttpCode(HttpStatus.OK)
  async markAllRead(@Req() req: any) {
    return this.notifications.markAllRead(req.user as AuthedUser);
  }

  /** POST /notifications/:id/read — mark one of the caller's in-app notifications read. */
  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  async markRead(@Req() req: any, @Param('id') id: string, @Body() _dto: MarkReadDto) {
    return this.notifications.markRead(req.user as AuthedUser, id);
  }

  /** GET /notifications/preferences — the caller's per-event per-channel preferences. */
  @Get('preferences')
  async getPreferences(@Req() req: any) {
    return this.notifications.getPreferences(req.user as AuthedUser);
  }

  /** POST /notifications/preferences — set a preference (whatsapp needs consent; sms gated). */
  @Post('preferences')
  @HttpCode(HttpStatus.OK)
  async setPreference(@Req() req: any, @Body() dto: SetPreferenceDto) {
    return this.notifications.setPreference(req.user as AuthedUser, dto);
  }

  /** POST /notifications/dispatch — process pending (delivery worker stub, admin). */
  @Post('dispatch')
  @HttpCode(HttpStatus.OK)
  async dispatch(@Req() req: any, @Body() dto: DispatchDto) {
    return this.notifications.dispatch(req.user as AuthedUser, dto);
  }

  /** GET /notifications/delivery-logs — delivery logs (admin/audit). */
  @Get('delivery-logs')
  async deliveryLogs(
    @Req() req: any,
    @Query() query: { notification_id?: string; channel?: string; limit?: number },
  ) {
    return this.notifications.deliveryLogs(req.user as AuthedUser, query);
  }
}
