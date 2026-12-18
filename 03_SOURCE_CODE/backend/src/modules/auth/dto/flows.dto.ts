import {
  IsString, IsOptional, MinLength, MaxLength, Matches, IsNotEmpty,
} from 'class-validator';

/**
 * Shared DTOs for the PRS login/signup remediation flows.
 * NOTE: there is deliberately NO `role` field anywhere — the backend resolves the
 * role (security invariant, PRS §2.3). Any `role` sent by a client is rejected by
 * ValidationPipe (whitelist + forbidNonWhitelisted).
 */

/** §4.2 login with an arbitrary identifier (mobile / User ID / email) + password. */
export class IdentifierLoginDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  identifier!: string;

  @IsString() @MinLength(1) @MaxLength(128)
  password!: string;

  /** §D-021: School Code campus authenticator (optional; validated if supplied). */
  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  schoolCode?: string;

  /** §D-021: Student admission number (optional; validated if supplied). */
  @IsOptional() @IsString() @MaxLength(40)
  admissionNo?: string;

  /**
   * §D-021 vendor authenticator (OPTIONAL). When supplied the account must be
   * vendor-scoped (else 403 NOT_A_VENDOR) and the code must match its vendor
   * (else 403 VENDOR_CODE_MISMATCH); a short/odd value is a mismatch, not a 400.
   */
  @IsOptional() @IsString() @MaxLength(40)
  vendorCode?: string;
}

/** §6.5 OTP login — request a code. */
export class OtpLoginRequestDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  identifier!: string;

  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  schoolCode?: string;

  @IsOptional() @IsString() @MaxLength(40)
  admissionNo?: string;

  /** §D-021 vendor authenticator (optional; validated if supplied). */
  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  vendorCode?: string;
}

/** §6.5 OTP login — verify a code. */
export class OtpLoginVerifyDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  identifier!: string;

  @IsString() @Matches(/^[0-9]{6}$/, { message: 'Enter the 6-digit code.' })
  otp!: string;

  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  schoolCode?: string;

  @IsOptional() @IsString() @MaxLength(40)
  admissionNo?: string;

  /** §D-021 vendor authenticator (optional; validated if supplied). */
  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  vendorCode?: string;
}

/** §10.2 forgot password — request a recovery code (neutral response). */
export class ForgotPasswordDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  identifier!: string;
}

/** §10.2 forgot password — verify recovery OTP + validate the new password. */
export class ResetPasswordRequestDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  identifier!: string;

  @IsString() @Matches(/^[0-9]{6}$/, { message: 'Enter the 6-digit code.' })
  otp!: string;

  @IsString() @MinLength(10) @MaxLength(128)
  newPassword!: string;

  @IsOptional() @IsString() @MinLength(10) @MaxLength(128)
  confirmPassword?: string;
}

/** §10.2 completion — consume the single-use reset token. */
export class ResetPasswordCompleteDto {
  @IsString() @IsNotEmpty() @MinLength(32) @MaxLength(128)
  resetToken!: string;
}

/**
 * §11/C60 MFA verify-at-signin. `challenge` (from the password step) and `code` are both
 * optional at the DTO level so the ValidationPipe does not reject a valid request that
 * supplies only one of the two auth paths (challenge-based OR bearer-token). The handler
 * enforces that at least one valid path is present.
 */
export class MfaChallengeVerifyDto {
  @IsOptional() @IsString() @IsNotEmpty() @MinLength(10)
  challenge?: string;

  @IsOptional() @IsString() @MinLength(4) @MaxLength(10)
  code?: string;
}

/** §5.4 vendor-code validation. */
export class VendorCodeValidateDto {
  @IsOptional() @IsString() @MaxLength(24)
  code?: string;
}

/** §5.3 KYC document upload (multipart). `type` is validated against the spec list. */
export class KycUploadDto {
  @IsString() @IsNotEmpty()
  type!: string;
}

/** §7 application tracking — request an OTP. */
export class TrackRequestDto {
  @IsString() @IsNotEmpty() @MaxLength(24)
  applicationCode!: string;

  @IsString() @IsNotEmpty() @MaxLength(20)
  mobile!: string;
}

/** §7 application tracking — verify the OTP, reveal only safe fields. */
export class TrackVerifyDto {
  @IsString() @IsNotEmpty() @MaxLength(24)
  applicationCode!: string;

  @IsString() @IsNotEmpty() @MaxLength(20)
  mobile!: string;

  @IsString() @Matches(/^[0-9]{6}$/, { message: 'Enter the 6-digit code.' })
  otp!: string;
}

/** §13 context select. */
export class ContextSelectDto {
  @IsString() @IsNotEmpty() @MaxLength(120)
  membershipId!: string;
}
