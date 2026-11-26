import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';

export class MfaEnrollDto {
  @IsString() @MinLength(4) @MaxLength(20)
  method!: string; // 'totp' | 'email_otp'
}

export class MfaVerifyDto {
  @IsString() @MinLength(4) @MaxLength(10)
  code!: string;

  @IsOptional() @IsString()
  challenge?: string; // pending-login challenge id (when MFA required at sign-in)
}
