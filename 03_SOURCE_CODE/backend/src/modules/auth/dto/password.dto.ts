import { IsString, MinLength, MaxLength } from 'class-validator';

/**
 * POST /auth/change-password body. The current password is verified (argon2)
 * and the new password is checked against the §10.1 policy (10..128 +
 * blocklist + personal fields) in the service before it is hashed.
 */
export class ChangePasswordDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  currentPassword!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(128)
  newPassword!: string;
}
