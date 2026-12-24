import { Body, Controller, Delete, Get, Param, Patch, Post, Req, UnauthorizedException } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsOptional, IsString, Matches, MaxLength, ValidateNested } from 'class-validator';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { FORM_FIELD_TYPES, VendorFormSettingsService } from './vendor-form-settings.service';

/**
 * ONE field of the form-settings document. `locked`, `custom` and `sensitive`
 * are deliberately ABSENT: they are server-owned (a locked prototype row cannot
 * be unlocked from the console, and a key is custom by virtue of not being a
 * prototype row). With the global ValidationPipe
 * (`whitelist:true, forbidNonWhitelisted:true`) posting them is a 400, not a
 * silent no-op.
 */
class FormFieldDto {
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9_]{0,59}$/, { message: 'key must be letters/digits/underscore, starting with a letter' })
  key!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  label?: string;

  @IsOptional()
  @IsIn(FORM_FIELD_TYPES as unknown as string[])
  type?: string;

  @IsOptional()
  @IsBoolean()
  show?: boolean;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsBoolean()
  teacherEditable?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  options?: string[];

  @IsOptional()
  order?: number;
}

class SaveFormSettingsDto {
  @IsArray()
  @ArrayMaxSize(80)
  @ValidateNested({ each: true })
  @Type(() => FormFieldDto)
  fields!: FormFieldDto[];
}

/**
 * Vendor-side Form settings (sub-vendor console screen 10, prototype
 * `02_DESIGN/Web_Console/sub_vendor_console_v2.html` · SV_PROTO
 * "Vendor-FormSettings"). Four routes, one school:
 *
 *   GET    /clients/:clientId/form-settings                    — field doc
 *   PATCH  /clients/:clientId/form-settings                    — "Save changes"
 *   DELETE /clients/:clientId/form-settings/custom/:fieldId     — remove a custom field
 *   POST   /clients/:clientId/form-settings/reset               — "Reset to defaults"
 *
 * Guards mirror the vendor console's existing routes: AuthGuard (global) →
 * PermissionsGuard (global, no key = auth-only) → ScopeGuard
 * (@RequireScope('vendor')) → AbacGuard (global). A vendor-app token carries
 * `client: null`, so 'vendor' is the correct scope (NOT 'client'). The tenant
 * gate on the verified `vendor` claim (owner OR servicing, BR-004/C53) plus the
 * D-93 school-side refusal live in VendorFormSettingsService.authorise, which
 * runs before any query.
 *
 * PORTED (additive) from `D:/EDUMID/.../modules/clients/form-settings.controller.ts`
 * so it cannot collide with this repo's own FormSettingsService/FormsModule
 * design. Every write is a REAL upsert into `form_settings` — no fake "saved".
 */
@Controller('clients')
export class VendorFormSettingsController {
  constructor(private readonly formSettings: VendorFormSettingsService) {}

  @Get(':clientId/form-settings')
  @RequireScope('vendor')
  async get(@Req() req: any, @Param('clientId') clientId: string) {
    return this.formSettings.get(this.userOf(req), clientId);
  }

  @Patch(':clientId/form-settings')
  @RequireScope('vendor')
  async save(@Req() req: any, @Param('clientId') clientId: string, @Body() dto: SaveFormSettingsDto) {
    return this.formSettings.save(this.userOf(req), clientId, dto.fields ?? []);
  }

  @Delete(':clientId/form-settings/custom/:fieldId')
  @RequireScope('vendor')
  async removeCustom(@Req() req: any, @Param('clientId') clientId: string, @Param('fieldId') fieldId: string) {
    return this.formSettings.removeCustom(this.userOf(req), clientId, fieldId);
  }

  @Post(':clientId/form-settings/reset')
  @RequireScope('vendor')
  async reset(@Req() req: any, @Param('clientId') clientId: string) {
    return this.formSettings.reset(this.userOf(req), clientId);
  }

  /** No token → 401 (the guard chain normally answers first; this is the same contract when called directly). */
  private userOf(req: any): AuthedUser {
    const user = req?.user as AuthedUser | undefined;
    if (!user) throw new UnauthorizedException();
    return user;
  }
}
