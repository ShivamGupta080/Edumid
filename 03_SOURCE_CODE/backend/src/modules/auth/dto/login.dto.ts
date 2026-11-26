import { IsEmail, IsOptional, IsString, MinLength, MaxLength, IsBoolean } from 'class-validator';

export class LoginDto {
  @IsEmail()
  email!: string;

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
