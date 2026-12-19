import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDefined,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * DTOs for the Principal app BW1 surface (school / principal scope).
 *
 * Every property carries a class-validator decorator on purpose: main.ts runs
 * `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })`, so an
 * undecorated property is STRIPPED/REJECTED — and, critically, an incoming
 * `total`/`amount` field is therefore impossible to accept. The server always
 * computes the money (no client-supplied total is trusted).
 */

/** One catalogue line, the shape the New-request builder sends. */
export class RequestItemDto {
  @IsString()
  @MaxLength(80)
  product_id!: string;

  @IsInt()
  @Min(1)
  @Max(100000)
  qty!: number;
}

/**
 * POST /client/requests — the prototype's Order builder (`PR_screenNewRequest`).
 * `items` is the canonical line payload; `product`/`qty` keep the older
 * single-item callers (free text, no catalogue rate) working.
 */
export class CreateClientRequestDto {
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RequestItemDto)
  items?: RequestItemDto[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  product?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  qty?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  /** Owner / Super Principal multi-campus target (validated server-side). */
  @IsOptional()
  @IsString()
  campusId?: string;
}

/**
 * Delivery address — exactly the fields the prototype's checkout `address`
 * step collects (`PR_ecAddr`: name · school/org · street · city · state ·
 * PIN · phone), so the dispatch note can be printed from it.
 */
export class DeliveryAddressDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  @IsString()
  @Length(2, 200)
  line1!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  line2?: string;

  @IsString()
  @Length(1, 80)
  city!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  state?: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'pin must be a 6-digit PIN code' })
  pin!: string;

  @IsString()
  @Length(6, 20)
  phone!: string;
}

/** POST /client/orders — the checkout's final step (cart → address → bill → pay → done). */
export class CreateClientOrderDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => RequestItemDto)
  items!: RequestItemDto[];

  // @ValidateNested alone does NOT fail on a missing object — @IsDefined is what
  // makes an absent delivery address a 400 instead of an undefined deref.
  @IsDefined()
  @ValidateNested()
  @Type(() => DeliveryAddressDto)
  address!: DeliveryAddressDto;

  /** Prototype payment methods; recorded only — C87 keeps the money unmarked. */
  @IsOptional()
  @IsIn(['upi', 'card', 'netbank', 'cod'])
  paymentMethod?: 'upi' | 'card' | 'netbank' | 'cod';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsString()
  campusId?: string;
}

/**
 * PUT /school/attendance-alerts — the prototype's toggle map. The payload is a
 * JSON object (`settings`) because the toggle set is nested (master · on.{Present,
 * Absent,Leave} · channels · times · branding); `PrincipalService` validates every
 * known key/type and rejects an unknown key with 400 INVALID_SETTINGS.
 */
export class AttendanceAlertsDto {
  @IsObject()
  settings!: Record<string, unknown>;

  @IsOptional()
  @IsString()
  campusId?: string;
}

/** PUT /school/forms/:id — the Form Settings document (PRS 14.3).
 *  `settings` is the stored document (object) for the legacy uuid route, or the
 *  entity write body (`{fields:[...],custom:[...]}`, or the bare fields array)
 *  for the entity-slug route (students | teachers | staff). */
export class FormSettingsDto {
  @IsDefined()
  @IsObject()
  settings!: Record<string, unknown> | unknown[];
}

/** GET /school/activity query. */
export class ActivityQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  /** Action prefix filter, e.g. `attendance_alerts` or `student.` */
  @IsOptional()
  @IsString()
  @MaxLength(80)
  action?: string;

  /** Actor user id (uuid) — narrowed server-side, never a tenant selector. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  actor?: string;

  /** Optional single-campus narrowing (must be inside the caller's campus set). */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  campus?: string;
}

/** GET /client/requests query. */
export class RequestsQueryDto {
  @IsOptional()
  @IsIn(['all', 'pending', 'approved', 'rejected', 'cancelled'])
  status?: 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled';

  /** Optional single-campus narrowing (must be inside the caller's campus set). */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  campus?: string;
}
