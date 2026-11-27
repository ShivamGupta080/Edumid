import { Body, Controller, Get, Param, Put, Query, Req, UnauthorizedException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { SettingsService, SettingsScope } from './settings.service';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Custom settings API (C23 role builder / per-tenant config).
 *   GET  /settings/:scope            list settings for a scope (+ optional ?role=)
 *   PUT  /settings/:scope            upsert one { key, value, role? }
 *
 * Scope resolution is server-side from the VERIFIED token (never client body):
 *   platform → Super Admin / Admin only (scope_id null)
 *   vendor   → the caller's own vendor (Main Vendor / vendor staff)
 *   client   → the caller's own campus (school-side roles)
 * A caller never names another tenant's scope; cross-scope writes are rejected
 * before the DB (empty-not-leak). RBAC (`settings.view`/`settings.manage`) +
 * ScopeGuard + RLS are the additional layers.
 */
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  private static readonly SCOPES: SettingsScope[] = ['platform', 'vendor', 'client', 'role'];

  private resolveScope(scopeParam: string, user: AuthedUser): { scope: SettingsScope; scopeId: string | null } {
    if (!SettingsController.SCOPES.includes(scopeParam as SettingsScope)) {
      throw new BadRequestException({ code: 'BAD_SCOPE', message: 'Unknown settings scope' });
    }
    switch (scopeParam) {
      case 'platform':
        // Platform-global settings are writable only by platform-level admins
        // (Super Admin / Admin). A campus/vendor admin holding settings.manage
        // may NOT reach the platform namespace with it.
        if (!['super_admin', 'admin'].includes(user.role)) {
          throw new ForbiddenException({ code: 'SCOPE', message: 'Platform settings require platform admin' });
        }
        return { scope: 'platform', scopeId: null };
      case 'vendor':
        if (!user.vendor) throw new UnauthorizedException({ code: 'NO_VENDOR', message: 'No vendor scope' });
        return { scope: 'vendor', scopeId: user.vendor };
      case 'client':
        if (!user.client) throw new UnauthorizedException({ code: 'NO_CLIENT', message: 'No campus scope' });
        return { scope: 'client', scopeId: user.client };
      case 'role':
        // role scope uses scope_id = owning tenant (vendor/client) if any, else platform.
        return { scope: 'role', scopeId: user.vendor ?? user.client ?? null };
      default:
        throw new BadRequestException({ code: 'BAD_SCOPE', message: 'Unknown settings scope' });
    }
  }

  @Get(':scope')
  @RequirePermission('settings.view')
  async list(
    @Param('scope') scope: string,
    @Query('role') role: string | undefined,
    @Req() req: any,
  ) {
    const user = req.user as AuthedUser;
    const { scope: s, scopeId } = this.resolveScope(scope, user);
    const rows = await this.settings.list(s, scopeId, role ?? null);
    return { data: rows };
  }

  @Put(':scope')
  @RequirePermission('settings.manage')
  async put(
    @Param('scope') scope: string,
    @Body() body: { key?: string; value?: unknown; role?: string },
    @Req() req: any,
  ) {
    const user = req.user as AuthedUser;
    if (!body?.key) throw new BadRequestException({ code: 'BAD_KEY', message: 'key is required' });
    const { scope: s, scopeId } = this.resolveScope(scope, user);
    const result = await this.settings.put({
      scope: s,
      scopeId,
      roleKey: body.role ?? null,
      key: body.key,
      value: body.value ?? null,
      updatedBy: user.sub,
    });
    return { data: result };
  }
}
