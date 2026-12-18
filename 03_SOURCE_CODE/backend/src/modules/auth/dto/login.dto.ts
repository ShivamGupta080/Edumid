import { IsEmail, IsOptional, IsString, MinLength, MaxLength, IsBoolean } from 'class-validator';

export class LoginDto {
  /**
   * §4.2: email is now an OPTIONAL identifier — the account can also be looked up by
   * mobile or User ID via the `identifier` field (see FlowsService.loginWithIdentifier).
   * At least one of email/identifier must be supplied; the backend resolves the role.
   */
  @IsOptional() @IsEmail()
  email?: string;

  @IsOptional() @IsString() @MinLength(1) @MaxLength(120)
  identifier?: string;

  @IsString() @MinLength(1) @MaxLength(128)
  password!: string;

  /** C61 persistent login — school-side roles only (Principal/Teacher/Staff). */
  @IsOptional() @IsBoolean()
  persistentLogin?: boolean;

  /**
   * §D-021: School Code — the campus authenticator for school-scoped roles.
   * When supplied and the resolved account is school-scoped (has client_id), the
   * code MUST match the account's campus `clients.school_code`; a mismatch is a
   * generic invalid-credential (no school-code oracle, D-021-A §8.2).
   */
  @IsOptional() @IsString() @MinLength(2) @MaxLength(24)
  schoolCode?: string;

  /**
   * §D-021: Student admission number — accepted as an additional student
   * authenticator. Validated only when the resolved role is a student; a
   * non-student supplying it is ignored (it is not a credential for them).
   */
  @IsOptional() @IsString() @MaxLength(40)
  admissionNo?: string;

  /**
   * §D-021 vendor authenticator: Vendor Code — the vendor-scope authenticator
   * for vendor-admin / vendor-staff accounts. OPTIONAL. When supplied, the
   * resolved account MUST be vendor-scoped (owner_vendor_id) — otherwise 403
   * NOT_A_VENDOR — and the code MUST match `vendors.vendor_code`
   * (case-insensitive) — otherwise 403 VENDOR_CODE_MISMATCH. Checked only after
   * the password + status checks pass; omitting it keeps the previous behaviour.
   */
  @IsOptional() @IsString() @MaxLength(40)
  vendorCode?: string;

  // NOTE: no `role` field — the backend resolves the role (security invariant).
}

export class RefreshDto {
  @IsString() @MinLength(10)
  refreshToken!: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email!: string;
}

export class ResetPasswordDto {
  @IsString() @MinLength(32) @MaxLength(128)
  token!: string;

  @IsString() @MinLength(10) @MaxLength(128)
  newPassword!: string;
}
