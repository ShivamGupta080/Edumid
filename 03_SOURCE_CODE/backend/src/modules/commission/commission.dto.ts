import { IsBoolean, IsIn, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Min } from 'class-validator';

/**
 * Commission + Sales Person DTOs (PRS §3.11 C71/C72/C84).
 *
 * The ONLY approved commission types are percent | fixed and the ONLY approved
 * order_commissions statuses are pending | payable | paid | reversed — nothing
 * beyond these is accepted (no invented rates, types or states). Rate limits
 * (rate <= max_rate) are enforced SERVER-SIDE in CommissionService against the
 * platform rule, never trusted from the request body (C71).
 */

export const COMMISSION_TYPES = ['percent', 'fixed'] as const;
export type CommissionType = (typeof COMMISSION_TYPES)[number];

export const COMMISSION_SCOPES = ['platform', 'vendor'] as const;
export type CommissionScope = (typeof COMMISSION_SCOPES)[number];

export const SALES_PERSON_STATUSES = ['active', 'inactive'] as const;
export type SalesPersonStatus = (typeof SALES_PERSON_STATUSES)[number];

/**
 * POST /commission/rules — Super Admin sets a PLATFORM rule (no vendor_id) or a
 * vendor-scoped rule (vendor_id supplied). `max_rate` is the platform cap; a
 * vendor `rate` above it is rejected (C71).
 */
export class SetCommissionRuleDto {
  @IsOptional() @IsIn(COMMISSION_SCOPES) scope?: CommissionScope;
  @IsOptional() @IsUUID() vendor_id?: string; // required when scope='vendor'
  @IsIn(COMMISSION_TYPES) type!: CommissionType;
  @IsNumber() @Min(0) rate!: number;
  @IsOptional() @IsNumber() @Min(0) max_rate?: number | null;
  @IsOptional() @IsBoolean() active?: boolean;
}

/** POST /commission/sales-persons — a Main Vendor registers a Sales Person (C72). */
export class CreateSalesPersonDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsOptional() @IsString() email?: string;
  @IsOptional() @IsIn(SALES_PERSON_STATUSES) status?: SalesPersonStatus;
  @IsOptional() @IsUUID() main_vendor_id?: string | null; // resolved Main Vendor for a Sub-Vendor's person
}

/** POST /commission/orders/:orderId/attribution — attribute an order (C72). */
export class AttributeOrderDto {
  @IsUUID() sales_person_id!: string;
  // Required ONLY to approve a RE-assignment of an already-attributed order
  // (C72: original attribution is kept unless an authorised change is approved
  // with a reason). Recorded verbatim + audited with attributed_by.
  @IsOptional() @IsString() change_reason?: string;
}

/** POST /commission/orders/:orderId/compute — (re)compute an order's commission. */
export class ComputeCommissionDto {
  // Optional commission config override; otherwise the Sales Person's active
  // sales_person_commissions row (then the platform rule) is used (C71).
  @IsOptional() @IsIn(COMMISSION_TYPES) type?: CommissionType;
  @IsOptional() @IsNumber() @IsPositive() rate?: number;
}

/** GET /commission/report — C71/C84 reports, scoped to the caller. */
export class CommissionReportQuery {
  @IsOptional() @IsString() date_from?: string; // YYYY-MM-DD (inclusive)
  @IsOptional() @IsString() date_to?: string;   // YYYY-MM-DD (inclusive)
  @IsOptional() @IsUUID() sales_person_id?: string; // narrowed to the caller's scope only
}
