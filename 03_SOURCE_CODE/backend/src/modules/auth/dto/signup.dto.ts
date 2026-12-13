import { IsEmail, IsIn, IsOptional, IsString, MinLength, MaxLength, Matches } from 'class-validator';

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
 * School Admin sign-up (PRS §13.2) — in-app signup. ROUTING (owner ruling
 * 2026-12-05): if the applicant enters a vendor code, the request maps to THAT
 * vendor (sub_vendor code → its active Main parent); no code (direct portal) →
 * the default Main Vendor (super admin's B2C subsidiary). The request lands in
 * the resolved vendor's approval queue; NO account exists until it approves.
 * `school_code` is normalized + unique per campus (C22/MR-7).
 *
 * SECURITY: `intendedRole` is allowlisted server-side to the 3 school-side
 * roles only (school_admin / vice_principal / super_principal). It is NEVER
 * used to grant super_admin or a vendor role — those are platform-provisioned
 * only. Routing is server-side (never a client-supplied vendor id).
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

  @IsOptional() @IsString() @Matches(/^[+0-9]{8,20}$/)
  phone?: string;

  /** Allowed: school_admin (Principal) | super_principal | vice_principal. */
  @IsOptional() @IsString() @IsIn(['school_admin', 'super_principal', 'vice_principal'])
  intendedRole?: string;

  /** §5.4: vendor code → request maps to that vendor; absent → default Main Vendor. */
  @IsOptional() @IsString() @MaxLength(24)
  vendorCode?: string;
}

/** Vendor reject of a pending school signup request (reason optional). */
export class RejectSchoolSignupDto {
  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}
