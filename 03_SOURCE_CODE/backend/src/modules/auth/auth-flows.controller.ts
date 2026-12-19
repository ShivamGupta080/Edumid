import {
  Body, Controller, Post, Get, HttpCode, HttpStatus, Req, Query, Param,
  UseInterceptors, UploadedFile, BadRequestException, UnauthorizedException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { FlowsService } from './flows.service';
import { AuthService } from './auth.service';
import { GeoService } from './geo.service';
import {
  IdentifierLoginDto, OtpLoginRequestDto, OtpLoginVerifyDto,
  ForgotPasswordDto, ResetPasswordRequestDto, ResetPasswordCompleteDto,
  MfaChallengeVerifyDto, VendorCodeValidateDto, KycUploadDto,
  TrackRequestDto, TrackVerifyDto,
} from './dto/flows.dto';
import { Public } from '../../common/guards/permissions.decorator';
import { KYC_RULES } from './spec.constants';

/**
 * PRS login/signup remediation flows (§4.2, §6.5, §10.2, §11/C60, §5.4, §5.3, §7, §5.2).
 * All routes here are PUBLIC (pre-authentication). Identity/role/tenant are resolved
 * server-side; nothing is trusted from the client. A few routes additionally accept an
 * authenticated bearer token (KYC attach, MFA verify without a challenge).
 */
@Controller()
@Public()
export class AuthFlowsController {
  constructor(
    private readonly flows: FlowsService,
    private readonly auth: AuthService,
    private readonly geo: GeoService,
  ) {}

  // ─── §4.2 mobile / User-ID login ──────────────────────────────────────────

  /** Login by mobile / User ID / email + password (§4.2 lookup). */
  @Post('auth/login/identifier')
  @HttpCode(HttpStatus.OK)
  async loginIdentifier(@Req() req: any, @Body() dto: IdentifierLoginDto) {
    return this.flows.loginWithIdentifier(dto.identifier, dto.password, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    }, dto.schoolCode, dto.admissionNo, dto.vendorCode, dto.persistentLogin === true);
  }

  // ─── §6.5 OTP login ───────────────────────────────────────────────────────

  /** Request a login OTP (§6.5). Neutral on unknown identifier; cooldown + send limits apply. */
  @Post('auth/otp/login/request')
  @HttpCode(HttpStatus.OK)
  async otpLoginRequest(@Req() req: any, @Body() dto: OtpLoginRequestDto) {
    return this.flows.requestLoginOtp(dto.identifier, req.ip, dto.schoolCode, dto.admissionNo, dto.vendorCode);
  }

  /** Verify a login OTP (§6.5) — same backend checks as password login. */
  @Post('auth/otp/login/verify')
  @HttpCode(HttpStatus.OK)
  async otpLoginVerify(@Req() req: any, @Body() dto: OtpLoginVerifyDto) {
    return this.flows.verifyLoginOtp(dto.identifier, dto.otp, {
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    }, dto.schoolCode, dto.admissionNo, dto.vendorCode);
  }

  // ─── §10.2 forgot password ────────────────────────────────────────────────

  /** Request a recovery OTP. ALWAYS returns the neutral message (never reveals existence). */
  @Post('auth/password/forgot')
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Req() req: any, @Body() dto: ForgotPasswordDto) {
    return this.flows.forgotPassword(dto.identifier, req.ip);
  }

  /** Verify the recovery OTP + validate the new password (§10.1) → single-use reset token. */
  @Post('auth/password/reset/request')
  @HttpCode(HttpStatus.OK)
  async resetPasswordRequest(@Req() req: any, @Body() dto: ResetPasswordRequestDto) {
    return this.flows.resetPasswordRequest(dto.identifier, dto.otp, dto.newPassword, dto.confirmPassword);
  }

  /** Complete the reset: consume the token, set the password, revoke all sessions (§10.2). */
  @Post('auth/password/reset')
  @HttpCode(HttpStatus.OK)
  async resetPasswordComplete(@Req() req: any, @Body() dto: ResetPasswordCompleteDto) {
    return this.flows.resetPasswordComplete(dto.resetToken, { ip: req.ip });
  }

  // ─── §11 / C60 MFA verify-at-signin ───────────────────────────────────────

  /**
   * Verify the MFA second factor (C60). Two supported paths:
   *  1. Sign-in challenge (§11): body carries a signed `challenge` from the password
   *     step — single-use, 5-minute, rate-limited, lockout on too many attempts.
   *  2. Already-authenticated bearer token: re-verifies TOTP for a sensitive action.
   * At least one valid path must be present.
   */
  @Post('auth/mfa/verify')
  @HttpCode(HttpStatus.OK)
  async mfaVerify(@Req() req: any, @Body() dto: MfaChallengeVerifyDto) {
    if (dto.challenge) {
      return this.flows.verifyMfaChallenge(dto.challenge, dto.code ?? '', {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
      });
    }
    // Bearer-token path: re-verify TOTP for an already-authenticated user.
    const userId = this.subjectFromBearer(req);
    if (!userId) {
      throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Missing bearer token or challenge' });
    }
    const ok = await this.auth.verifyTotpCode(userId, dto.code ?? '');
    if (!ok) throw new UnauthorizedException({ code: 'BAD_CODE', message: 'Invalid TOTP code' });
    return { verified: true };
  }

  // ─── §5.4 vendor-code validation (moved server-side) ──────────────────────

  /** Validate a vendor code: valid/active, suspended/inactive, invalid, or no-code→Pending. */
  @Post('vendor-code/validate')
  @HttpCode(HttpStatus.OK)
  async validateVendorCode(@Req() req: any, @Body() dto: VendorCodeValidateDto) {
    return this.flows.validateVendorCode(dto.code, req.ip);
  }

  // ─── §5.3 KYC document upload ─────────────────────────────────────────────

  /**
   * Upload a KYC business document (§5.3). Stored server-side under a random name in a
   * private store; the bytes/path are NEVER returned to the client. Requires either a
   * restricted (pending-applicant) token or an authenticated token to attach the doc
   * to the caller's vendor application.
   */
  @Post('vendor-application/kyc')
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(FileInterceptor('file'))
  async uploadKyc(@Req() req: any, @UploadedFile() file: any, @Body() dto: KycUploadDto) {
    if (!file || !file.buffer) {
      throw new BadRequestException({ code: 'KYC_FILE_REQUIRED', message: 'Attach a file to upload.' });
    }
    if (!KYC_RULES.TYPES.includes(dto.type)) {
      throw new BadRequestException({ code: 'KYC_INVALID_TYPE', message: 'Unknown document type.' });
    }
    const userId = this.resolveSubject(req);
    const applicationId = await this.resolveApplicationId(userId);
    const receipt = await this.flows.storeKycDocument(applicationId, dto.type, {
      buffer: file.buffer,
      mimetype: file.mimetype,
      size: file.size,
      originalname: file.originalname,
    });
    return { uploaded: true, document: receipt };
  }

  // ─── §7 application tracking ──────────────────────────────────────────────

  /** Request a tracking OTP. Same neutral screen whether or not the pair matches (T-18). */
  @Post('applications/track/request')
  @HttpCode(HttpStatus.OK)
  async trackRequest(@Req() req: any, @Body() dto: TrackRequestDto) {
    return this.flows.trackRequest(dto.applicationCode, dto.mobile, req.ip);
  }

  /** Verify the tracking OTP → only the allowed safe fields (never internal data). */
  @Post('applications/track/verify')
  @HttpCode(HttpStatus.OK)
  async trackVerify(@Body() dto: TrackVerifyDto) {
    return this.flows.trackVerify(dto.applicationCode, dto.mobile, dto.otp);
  }

  // ─── §5.2 state → district lookup ─────────────────────────────────────────

  /** List states (server-side source of truth for the district dropdown). */
  @Get('geo/states')
  async states() {
    return { states: await this.geo.states() };
  }

  /** Districts filtered by State (§5.2: District is "Filtered by State"). */
  @Get('geo/districts')
  async districts(@Query('state') state?: string) {
    if (!state) throw new BadRequestException({ code: 'STATE_REQUIRED', message: 'Select a state first.' });
    return { state, districts: await this.geo.districts(state) };
  }

  /** Back-compat alias: /geo/:state/districts. */
  @Get('geo/:state/districts')
  async districtsParam(@Param('state') state: string) {
    return { state, districts: await this.geo.districts(state) };
  }

  // ─── helpers ──────────────────────────────────────────────────────────────

  private bearer(req: any): string {
    const header = req.headers['authorization'] as string | undefined;
    return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : '';
  }

  /** Resolve the caller's user id from a restricted OR authenticated token. */
  private resolveSubject(req: any): string {
    const user = req.user;
    if (user?.sub) return user.sub;
    const payload = this.auth.decodeRestricted(this.bearer(req));
    if (payload?.sub) return payload.sub;
    throw new UnauthorizedException({ code: 'NO_TOKEN', message: 'Missing bearer token' });
  }

  /**
   * Verify the bearer JWT (signature + expiry) and return its subject for the
   * bearer-token MFA re-verify path. Returns null when absent/invalid.
   */
  private subjectFromBearer(req: any): string | null {
    const token = this.bearer(req);
    if (!token) return null;
    try {
      const payload = this.auth.decodeRestricted(token);
      return payload?.sub ?? null;
    } catch {
      return null;
    }
  }

  /** Find the caller's pending vendor application; create nothing implicitly. */
  private async resolveApplicationId(userId: string): Promise<string> {
    return this.flows.resolveApplicationIdForUser(userId);
  }
}
