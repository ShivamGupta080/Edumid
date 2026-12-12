import { BadRequestException, Body, Controller, Get, Put, Req, UnauthorizedException } from '@nestjs/common';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { SchoolVcardService } from './school-vcard.service';

/**
 * School digital V-Card config (School Profile & V-Card builder).
 *
 * Client-scoped: every route resolves the caller's OWN campus from the
 * verified token (`client` claim) — never a body/query-supplied id
 * (empty-not-leak). `settings.manage` gates the write (the same permission
 * the school uses for `PUT /settings/client` today).
 *
 *   GET /school/vcard-profile   → current config (default skeleton if none)
 *   PUT /school/vcard-profile   → validate + save (mirrors fee fields)
 *   GET /school/vcard-designs   → the selectable template catalog
 */
@Controller('school')
export class SchoolVcardController {
  constructor(private readonly vcard: SchoolVcardService) {}

  @Get('vcard-profile')
  @RequireScope('client')
  async getProfile(@Req() req: any) {
    const user = req.user as AuthedUser;
    if (!user.client) throw new UnauthorizedException({ code: 'NO_CLIENT', message: 'No campus scope' });
    return { data: await this.vcard.getProfile(user.client) };
  }

  @Put('vcard-profile')
  @RequireScope('client')
  @RequirePermission('settings.manage')
  async saveProfile(@Req() req: any, @Body() body: Record<string, unknown>) {
    const user = req.user as AuthedUser;
    if (!user.client) throw new UnauthorizedException({ code: 'NO_CLIENT', message: 'No campus scope' });
    if (!body || typeof body !== 'object') {
      throw new BadRequestException({ code: 'BAD_PROFILE', message: 'Profile object required' });
    }
    try {
      const saved = await this.vcard.saveProfile(user.client, body, user.sub);
      return { data: saved };
    } catch (err) {
      const code = (err as Error)?.message;
      const known: Record<string, string> = {
        VCARD_NAME_REQUIRED: 'School name is required',
        VCARD_DESIGN_INVALID: 'Unknown V-Card design id',
      };
      const message = known[code];
      if (message) throw new BadRequestException({ code, message });
      throw err;
    }
  }

  @Get('vcard-designs')
  @RequireScope('client')
  async designs() {
    return { data: this.vcard.getDesigns() };
  }

  @Get('share-link')
  @RequireScope('client')
  async getShareLink(@Req() req: any) {
    const user = req.user as AuthedUser;
    if (!user.client) throw new UnauthorizedException({ code: 'NO_CLIENT', message: 'No campus scope' });
    return { data: await this.vcard.getShareLink(user.client) };
  }

  @Put('share-link')
  @RequireScope('client')
  @RequirePermission('settings.manage')
  async saveShareLink(@Req() req: any, @Body() body: Record<string, unknown>) {
    const user = req.user as AuthedUser;
    if (!user.client) throw new UnauthorizedException({ code: 'NO_CLIENT', message: 'No campus scope' });
    try {
      return { data: await this.vcard.saveShareLink(user.client, body ?? {}, user.sub) };
    } catch (err) {
      const code = (err as Error)?.message;
      if (code === 'SHARE_EXPIRY_INVALID') {
        throw new BadRequestException({ code, message: 'Expiry must be 1–365 days' });
      }
      throw err;
    }
  }
}
