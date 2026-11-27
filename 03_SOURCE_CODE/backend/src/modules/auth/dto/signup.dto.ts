import { IsEmail, IsOptional, IsString, MinLength, MaxLength, Matches } from 'class-validator';

/**
 * Vendor applicant sign-up (PRS §13.1–13.2, C2/C41).
 * NOTE: there is deliberately NO `role` field — the backend resolves the role
 * (security invariant). Any `role` sent by a client is stripped by ValidationPipe
 * (whitelist + forbidNonWhitelisted) and ignored.
 */
export class VendorSignUpDto {
  @IsString() @MinLength(2) @MaxLength(200)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString() @Matches(/^[+0-9]{8,20}$/)
  phone!: string;

  @IsString() @MinLength(10) @MaxLength(128)
  password!: string;

  /** §5.4: optional Vendor Code. When present and active, links the applicant
   *  to that Main Vendor (sub_vendor code resolves to its Active parent, C2).
   *  Absent → the Default Vendor queue (C52). */
  @IsOptional() @IsString() @MaxLength(24)
  vendor_code?: string;
}

/**
 * School Admin sign-up (PRS §13.2) — pending client under the Default Vendor.
 * `school_code` is normalized + unique per campus (C22/MR-7).
 */
export class SchoolSignUpDto {
  @IsString() @MinLength(2) @MaxLength(200)
  schoolName!: string;

  @IsString() @MinLength(2) @MaxLength(24)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'school_code must be alphanumeric/-/_ (normalized)' })
  schoolCode!: string;

  @IsEmail()
  email!: string;

  @IsString() @MinLength(10) @MaxLength(128)
  password!: string;

  @IsOptional() @IsString()
  adminName?: string;
}
