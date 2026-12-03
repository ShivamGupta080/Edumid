import { Body, Controller, Post, Patch, Get, HttpCode, HttpStatus, Req, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { FlowsService } from './flows.service';
import { MfaVerifyDto } from './dto/mfa.dto';
import { ChangePasswordDto } from './dto/password.dto';
import { UpdateProfileDto } from './dto/profile.dto';
import { ContextSelectDto } from './dto/flows.dto';

/**
 * MFA + session-revocation + context-selection routes (C60/C61/§13). These REQUIRE an
 * authenticated (non-restricted) token, so they live OUTSIDE the @Public AuthController —
 * the global AuthGuard runs and populates req.user for these.
 */
@Controller('auth')
export class AuthMfaController {
  constructor(
    private readonly auth: AuthService,
    private readonly flows: FlowsService,
  ) {}

  /** Begin TOTP enrolment: returns the base32 secret for the authenticator app. */
  @Post('mfa/enroll')
  @HttpCode(HttpStatus.CREATED)
  async mfaEnroll(@Req() req: any) {
    const userId = this.requiredUserId(req);
    const secret = await this.auth.beginTotpEnrolment(userId);
    return { method: 'totp', secret }; // client encodes into authenticator app
  }

  /** Confirm TOTP enrolment with a valid code → enables MFA. */
  @Post('mfa/confirm')
  @HttpCode(HttpStatus.OK)
  async mfaConfirm(@Req() req: any, @Body() dto: MfaVerifyDto) {
    const userId = this.requiredUserId(req);
    const ok = await this.auth.confirmTotpEnrolment(userId, dto.code);
    if (!ok) throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid TOTP code' });
    return { mfaEnabled: true };
  }

  /**
   * NOTE: /auth/mfa/verify is served by the PUBLIC handler in AuthFlowsController,
   * which is registered first and therefore owns the route. It handles BOTH the
   * sign-in MFA challenge (§11/C60: signed, single-use, rate-limited, lockout) AND
   * the bearer-token TOTP re-verify path, so no duplicate handler lives here.
   */

  /** Revoke all sessions (security incident / password change elsewhere). */
  @Post('sessions/revoke-all')
  @HttpCode(HttpStatus.OK)
  async revokeAll(@Req() req: any) {
    const userId = this.requiredUserId(req);
    const revoked = await this.auth.revokeAllSessions(userId);
    return { revoked };
  }

  /**
   * Self-service password change (C61 / §13.5). Verifies the current password,
   * enforces the §10.1 policy, revokes all sessions (force re-login), audits
   * `auth.password_change`. Authenticated (non-restricted) token required.
   */
  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    const userId = this.requiredUserId(req);
    await this.auth.changePassword(userId, dto.currentPassword, dto.newPassword);
    return { changed: true };
  }

  /**
   * Self-service profile update (P-171). Updates the caller's own display
   * name; the login identifier (phone) is not editable here (needs OTP
   * verification). Authenticated (non-restricted) token required.
   */
  @Patch('profile')
  @HttpCode(HttpStatus.OK)
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    const userId = this.requiredUserId(req);
    await this.auth.updateProfile(userId, dto.fullName);
    return { updated: true };
  }

  // ─── §13 role / context selection ─────────────────────────────────────────

  /** List the signed-in account's Memberships (§13): Active ones enterable. */
  @Get('contexts')
  @HttpCode(HttpStatus.OK)
  async contexts(@Req() req: any) {
    const userId = this.requiredUserId(req);
    return this.flows.listContexts(userId);
  }

  /** Switch to a Membership (§13): re-checks Active, re-mints a scoped token, audits. */
  @Post('context/select')
  @HttpCode(HttpStatus.OK)
  async selectContext(@Req() req: any, @Body() dto: ContextSelectDto) {
    const userId = this.requiredUserId(req);
    return this.flows.selectContext(userId, dto.membershipId, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /** Resolve an authenticated (data) user id from the verified token. */
  private requiredUserId(req: any): string {
    const user = req.user;
    if (!user?.sub) throw new UnauthorizedException({ code: 'NO_USER', message: 'Not authenticated' });
    return user.sub as string;
  }
}
