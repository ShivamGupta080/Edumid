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
