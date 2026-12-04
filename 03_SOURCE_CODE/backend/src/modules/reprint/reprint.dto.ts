import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Min } from 'class-validator';

/**
 * Reprint workflow DTOs (PRS §3.7 C31/C38/C57).
 *
 * The ONLY approved reasons / responsibilities / rate sources / statuses are the
 * ones below — nothing beyond these is accepted (no invented reasons or states).
 * The C38 COST TABLE and the C57 rate limits (unit_price <= platform max_price)
 * are NOT trusted from the body: they are derived and enforced SERVER-SIDE in
 * ReprintService. `charge_responsibility` may only be supplied to break a genuine
 * C38 tie (courier damage/loss → EdumID vs the logistics party); every other
 * responsibility is computed from `reason` verbatim.
 */

/** C38 reprint reasons (also the C31 disposition → reprint trigger). */
export const REPRINT_REASONS = [
  'production_defect',
  'edumid_mistake',
  'vendor_mistake',
  'subvendor_mistake',
  'school_data_error',
  'lost_damaged',
  'changed_photo',
  'duplicate_request',
  'courier_damage',
  'courier_loss',
  'delivery_discrepancy',
  'other',
] as const;
export type ReprintReason = (typeof REPRINT_REASONS)[number];

export const CHARGE_RESPONSIBILITIES = [
  'school',
  'edumid',
  'vendor',
  'subvendor',
  'logistics',
  'held',
] as const;
export type ChargeResponsibility = (typeof CHARGE_RESPONSIBILITIES)[number];

export const RATE_SOURCES = ['platform', 'vendor', 'mainvendor'] as const;
export type RateSource = (typeof RATE_SOURCES)[number];

export const REPRINT_STATUSES = ['pending', 'approved', 'rejected', 'hold', 'billed', 'cancelled'] as const;
export type ReprintStatus = (typeof REPRINT_STATUSES)[number];

/** School-origin request channels (C1=A two-stage: a school raises, a school approver signs, vendor resolves). */
export const REQUEST_CHANNELS = ['app', 'portal', 'vendor'] as const;
export type RequestChannel = (typeof REQUEST_CHANNELS)[number];

/** POST /reprint/rates — Super Admin (platform default) or a Main Vendor (own, within limits). */
export class SetReprintRateDto {
  @IsOptional() @IsIn(RATE_SOURCES) scope?: RateSource; // default: platform for SA, own vendor rate for a Main Vendor
  @IsOptional() @IsUUID() vendor_id?: string; // SA may target a vendor; a vendor is always its OWN org
  @IsNumber() @Min(0) unit_price!: number;
  @IsOptional() @IsNumber() @Min(0) max_price?: number | null; // platform cap (Super Admin sets the limit)
  @IsOptional() @IsBoolean() active?: boolean;
}

/** GET /reprint/rates — optional vendor filter (Super Admin only). */
export class ReprintRatesQuery {
  @IsOptional() @IsUUID() vendor_id?: string;
}

/**
 * POST /reprint — create a reprint request referencing an ALREADY-RECORDED QC
 * failure (C31). reason + quantity + the original order/student are required (C38
 * records reason + quantity + requester). The requester is the VERIFIED token
 * identity, never a body field.
 */
export class CreateReprintDto {
  @IsUUID() order_id!: string;
  @IsOptional() @IsUUID() project_id?: string; // resolved from the order when omitted
  @IsUUID() original_student_id!: string;
  @IsIn(REPRINT_REASONS) reason!: ReprintReason;
  @IsInt() @IsPositive() quantity!: number;
  @IsOptional() @IsString() note?: string; // free-text reference to the QC disposition / evidence
  // C1=A: school-origin channel ('app' | 'portal'); forced to 'vendor' for a vendor caller.
  @IsOptional() @IsIn(REQUEST_CHANNELS) request_channel?: RequestChannel;
  // C2=A: UI sub-reason, read-only catalog, mapped to one C38 key — never a new backend reason.
  @IsOptional() @IsString() sub_reason?: string;
  // C9=B: dedicated reprint evidence reference (upload endpoint), not QC/photo reuse.
  @IsOptional() @IsString() evidence_ref?: string;
}

/** POST /reprint/:id/school-approve — C1=A two-stage school-side approval (reprint.school_approve). */
export class SchoolApproveReprintDto {
  @IsOptional() @IsString() note?: string; // optional school-side note, audited
}

/** POST /reprint/:id/cancel — C6=A requester-only cancel, while pending|hold, pre-production-release. */
export class CancelReprintDto {
  @IsString() @IsNotEmpty() cancel_reason!: string;
}

/** POST /reprint/evidence — C9=B upload a reprint/correction evidence file (multipart 'file'). */
export class UploadEvidenceDto {
  @IsOptional() @IsIn(['reprint', 'correction']) kind?: 'reprint' | 'correction';
}

/**
 * POST /reprint/:id/resolve — the APPROVER assigns the C38 charge responsibility,
 * the C57 unit price (from the applicable rate source) and the billable flag.
 *
 * `decision`: approve (default) | reject | hold.
 * `charge_responsibility`: OPTIONAL override — only honoured for the genuine C38
 *   courier tie (courier_damage/courier_loss → 'edumid' | 'logistics'); any other
 *   responsibility is computed from `reason` and an inconsistent override is
 *   rejected. Never accepted where C38 fixes the party.
 * `quantity`: OPTIONAL quantity adjustment (C31) — audited when it changes.
 * `charge_communicated`: MUST be true to set billable=true — the attestation that
 *   the school has been told the charge + reason (C57). Without it a school-
 *   responsible reprint stays billable=false (the school has not been told yet).
 */
export class ResolveReprintDto {
  @IsOptional() @IsIn(['approved', 'rejected', 'hold']) decision?: 'approved' | 'rejected' | 'hold';
  @IsOptional() @IsIn(CHARGE_RESPONSIBILITIES) charge_responsibility?: ChargeResponsibility;
  @IsOptional() @IsInt() @IsPositive() quantity?: number;
  @IsOptional() @IsBoolean() charge_communicated?: boolean;
  @IsOptional() @IsString() reject_reason?: string;
}

/** POST /reprint/:id/bill — mark billed AFTER the school confirmed the charge + reason (C57). */
export class BillReprintDto {
  // Attestation that the school confirmed the charge + reason (C57). Required.
  @IsBoolean() school_confirmed!: boolean;
}

/** GET /reprint — list, scoped to the caller. */
export class ListReprintsQuery {
  @IsOptional() @IsIn(REPRINT_STATUSES) status?: ReprintStatus;
  @IsOptional() @IsUUID() order_id?: string;
  @IsOptional() @IsUUID() project_id?: string;
  /** C38 responsibility filter — e.g. `vendor`/`subvendor` → the "vendor reprint" payment list. */
  @IsOptional() @IsIn(['vendor', 'subvendor', 'school', 'logistics', 'edumid', 'held'])
  responsibility?: string;
}

/** GET /reprint/report — C38 report, scoped to the caller. */
export class ReprintReportQuery {
  @IsOptional() @IsString() date_from?: string; // YYYY-MM-DD (inclusive)
  @IsOptional() @IsString() date_to?: string;   // YYYY-MM-DD (inclusive)
}