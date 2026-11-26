import { Body, Controller, Post, HttpCode, HttpStatus, Req, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { MfaVerifyDto } from './dto/mfa.dto';

/**
 * MFA + session-revocation routes (C60/C61). These REQUIRE an authenticated
 * (non-restricted) token, so they live OUTSIDE the @Public AuthController —
 * the global AuthGuard runs and populates req.user for these.
 */
@Controller('auth')
export class AuthMfaController {
  constructor(private readonly auth: AuthService) {}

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

  /** Verify a TOTP code (e.g. at sign-in challenge). */
  @Post('mfa/verify')
  @HttpCode(HttpStatus.OK)
  async mfaVerify(@Req() req: any, @Body() dto: MfaVerifyDto) {
    const userId = this.requiredUserId(req);
    const ok = await this.auth.verifyTotpCode(userId, dto.code);
    if (!ok) throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid TOTP code' });
    return { verified: true };
  }

  /** Revoke all sessions (security incident / password change elsewhere). */
  @Post('sessions/revoke-all')
  @HttpCode(HttpStatus.OK)
  async revokeAll(@Req() req: any) {
    const userId = this.requiredUserId(req);
    const revoked = await this.auth.revokeAllSessions(userId);
    return { revoked };
  }

  /** Resolve an authenticated (data) user id from the verified token. */
  private requiredUserId(req: any): string {
    const user = req.user;
    if (!user?.sub) throw new UnauthorizedException({ code: 'NO_USER', message: 'Not authenticated' });
    return user.sub as string;
  }
}
