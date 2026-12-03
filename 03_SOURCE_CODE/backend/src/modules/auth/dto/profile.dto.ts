import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

/**
 * Self-service profile update (P-171). Only the display name is editable via
 * this route; the login identifier (phone) requires OTP verification and is
 * intentionally excluded here.
 */
export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty({ message: 'fullName is required' })
  @MaxLength(128)
  fullName!: string;
}
