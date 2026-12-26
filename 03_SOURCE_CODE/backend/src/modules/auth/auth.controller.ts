import { Body, Controller, Post, HttpCode, HttpStatus, Req, UseGuards, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { FlowsService } from './flows.service';
import { VendorSignUpDto, SchoolSignUpDto } from './dto/signup.dto';
import { VerifyOtpDto, VerifyEmailDto } from './dto/verify.dto';
import { LoginDto, RefreshDto } from './dto/login.dto';
import { MfaVerifyDto } from './dto/mfa.dto';
import { ActivateLinkDto, VerifyQrDto } from './dto/activation.dto';
import { Public } from '../../common/guards/permissions.decorator';

@Controller('auth')
@Public()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly flows: FlowsService,
  ) {}

  /**
   * Vendor applicant sign-up (PRS §13.1–13.2). Returns 201 with a pending
   * status + restricted token (MR-3). Role is resolved server-side; any `role`
   * in the body is rejected by ValidationPipe (forbidNonWhitelisted).
   */
  @Post('signup/vendor')
  @HttpCode(HttpStatus.CREATED)
  async signUpVendor(@Body() dto: VendorSignUpDto) {
    const result = await this.auth.signUpVendor(dto);
    // BR-021: issue OTP (sms) + email verification, both required before activation.
    const otpCode = await this.auth.issuePhoneOtp(result.userId);
    const emailToken = await this.auth.issueEmailVerification(result.userId);
    const accessToken = await this.auth.issueRestrictedToken(result.userId);
    return {
      userId: result.userId,
      status: result.status,
      accessToken, // restricted: no data access until approved (MR-3)
      nextStep: 'verify_otp_and_email',
      // Dev-only: deliver via Sms/Mailer in production. Never expose in prod responses.
      _dev: { otpCode, emailToken },
    };
  }

  /**
   * School admin sign-up (PRS §13.2, owner ruling 2026-12-05) — Principal /
   * Super Principal / Vice Principal in-app signup. ROUTING: vendor code → that
   * vendor's queue; no code → default Main Vendor. Returns 201 with a pending
   * request id. NO account exists until the vendor approves it.
   */
  @Post('signup/school')
  @HttpCode(HttpStatus.CREATED)
  async signUpSchool(@Body() dto: SchoolSignUpDto) {
    const result = await this.auth.signUpSchool(dto);
    return {
      requestId: result.requestId,
      status: result.status,
      nextStep: 'await_vendor_approval',
    };
  }

  /** Verify mobile OTP (BR-021/030). Authenticated via the restricted token. */
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Req() req: any, @Body() dto: VerifyOtpDto) {
    const userId = this.userIdFromRestricted(req);
    await this.auth.verifyPhoneOtp(userId, dto.code);
    return { verified: 'phone' };
  }

  /** Verify email (BR-021). Authenticated via the restricted token. */
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Req() req: any, @Body() dto: VerifyEmailDto) {
    const userId = this.userIdFromRestricted(req);
    await this.auth.verifyEmail(userId, dto.token);
    return { verified: 'email' };
  }

  /**
   * Login (PRS §13.5, C61). Accepts EITHER a legacy `{ email, password }` body OR a
   * §4.2 `{ identifier, password }` body (mobile / User ID / email). The identifier
   * path runs the §4.2 lookup (mobile → phone, else user_id, else email) and, when the
   * account has MFA enabled, returns a signed challenge instead of tokens (C60).
   */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Req() req: any, @Body() dto: LoginDto) {
    const meta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    // §4.2: an `identifier` (mobile / User ID / email) — OR a student login by
    // admissionNo+schoolCode with no identifier — runs the identifier lookup path;
    // otherwise fall back to the legacy email-only path. Type stays `LoginDto` so the
    // global ValidationPipe metatype is preserved (client-supplied `role` is rejected).
    if (dto.identifier || (dto.admissionNo && dto.schoolCode)) {
      return this.flows.loginWithIdentifier(
        dto.identifier ?? '',
        dto.password,
        meta,
        dto.schoolCode,
        dto.admissionNo,
        dto.vendorCode,
        dto.persistentLogin === true,
      );
    }
    return this.auth.login(dto, meta);
  }

  /** Refresh: rotates the refresh token (old one revoked). */
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refresh(@Req() req: any, @Body() dto: RefreshDto) {
    return this.auth.refresh(dto.refreshToken, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  }

  /** Logout: revokes the refresh token immediately (C61). */
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(@Body() dto: RefreshDto) {
    await this.auth.logout(dto.refreshToken);
  }

  /**
   * Activate teacher account via secure activation link (Principal-shared).
   * Body: { activationLink } — signed token carrying user_id + expiry.
   * Activates the account (status='active', email_verified, phone_verified)
   * and returns access token + role. Public route — no bearer token needed.
   */
  @Post('activate-link')
  @HttpCode(HttpStatus.OK)
  async activateLink(@Body() dto: ActivateLinkDto) {
    return this.auth.activateViaLink(dto.activationLink);
  }

  /**
   * Activate teacher account via QR code scanned from Principal's QR.
   * Body: { qrToken } — signed token carrying user_id + expiry.
   * Same effect as activate-link but from QR payload.
   */
  @Post('verify-qr')
  @HttpCode(HttpStatus.OK)
  async verifyQr(@Body() dto: VerifyQrDto) {
    return this.auth.activateViaQr(dto.qrToken);
  }

  /**
   * Extract the subject from a restricted (pending) token. MR-3: a pending
   * account can reach ONLY these verification routes — no data access.
   */
  private userIdFromRestricted(req: any): string {
    const header = req.headers['authorization'] as string | undefined;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Missing bearer token' });
    }
    // Verification routes trust the restricted token's subject only.
    const decoded = this.auth.decodeRestricted(header.slice('Bearer '.length));
    if (!decoded?.sub || decoded.scope !== 'restricted') {
      throw new UnauthorizedException({ code: 'BAD_TOKEN', message: 'Invalid token for verification' });
    }
    return decoded.sub as string;
  }
}
