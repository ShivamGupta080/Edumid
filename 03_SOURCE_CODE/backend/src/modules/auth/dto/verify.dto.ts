import { IsEmail, IsOptional, IsString, Matches, MinLength, MaxLength } from 'class-validator';

export class VerifyOtpDto {
  @IsString() @Matches(/^[0-9]{6}$/)
  code!: string;
}

export class VerifyEmailDto {
  @IsOptional() @IsEmail()
  email?: string;

  @IsString() @MinLength(32) @MaxLength(128)
  token!: string; // email verification token (opaque, single-use)
}
