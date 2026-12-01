import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
} from 'class-validator';

/**
 * Settlement + Vendor Expenses + Period Closing DTOs (PRS §3.10/§3.11 C77/C83/C85).
 *
 * The ONLY approved expense categories are the C83 list below and the ONLY
 * approved ledger/withdrawal/period states are the constants below — nothing
 * beyond these is accepted (no invented categories, thresholds or statuses).
 * The minimum payout threshold and settlement rules are Super Admin
 * configuration read SERVER-SIDE from the `settings` store (key
 * `finance.settlement.min_payout_threshold`), never trusted from the body (C77).
 */

export const EXPENSE_CATEGORIES = [
  'material',      // materials (C83)
  'labour',        // labour
  'electricity',   // electricity
  'machinery',     // machinery maintenance
  'courier',       // courier
  'packaging',     // packaging
  'other',         // other
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const SETTLEMENT_LEDGER_STATUSES = ['open', 'pending', 'approved', 'paid', 'held'] as const;
export const WITHDRAWAL_STATUSES = ['pending', 'approved', 'paid', 'rejected', 'held'] as const;
export const WITHDRAWAL_DECISIONS = ['approve', 'reject', 'hold'] as const;
export type WithdrawalDecision = (typeof WITHDRAWAL_DECISIONS)[number];

const PERIOD_REGEX = /^[0-9]{4}-[0-9]{2}$/;

/**
 * POST /finance/settlement/withdrawal — a Vendor requests a withdrawal (C77).
 * `amount` must be >= the platform min payout threshold AND <= the verified
 * eligible funds (the vendor's settlement ledger net_payable). The request stays
 * `pending` until a Super Admin decides.
 */
export class RequestWithdrawalDto {
  @IsString() @Matches(PERIOD_REGEX, { message: 'period must be YYYY-MM' })
  period!: string;
  @IsNumber() @IsPositive() amount!: number;
}

/** POST /finance/settlement/:id/decide — Super Admin approves / rejects / holds (C77). */
export class DecideWithdrawalDto {
  @IsIn(WITHDRAWAL_DECISIONS) decision!: WithdrawalDecision;
  /** Required when decision='hold' — the disputed amount held pending investigation. */
  @IsOptional() @IsNumber() @IsPositive() disputed_amount?: number;
  /** Required when decision='reject'. */
  @IsOptional() @IsString() reason?: string;
}

/**
 * POST /finance/expenses — a Main/Sub Vendor records a business expense (C83).
 * Category MUST be one of the approved C83 categories; amount > 0. Expenses never
 * auto-change invoices / commissions / settlements (C83).
 */
export class CreateExpenseDto {
  @IsIn(EXPENSE_CATEGORIES) category!: ExpenseCategory;
  @IsNumber() @IsPositive() amount!: number;
  @IsString() @Matches(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/, { message: 'exp_date must be YYYY-MM-DD' })
  exp_date!: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() document_url?: string;
}

/**
 * POST /finance/periods/:period/close — close a period (C85). Scope is resolved
 * server-side: Super Admin → platform; Main Vendor → own; Sub Vendor → own ONLY
 * if its Main Vendor enabled it. A Main Vendor may set `allow_sub_vendor_close`
 * so its Sub Vendors can close their own periods for that month.
 */
export class ClosePeriodDto {
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsString() allow_sub_vendor_close?: string; // 'true'|'false' — Main Vendor enabling Sub Vendor close
}

/**
 * POST /finance/periods/:period/adjust — an ADJUSTMENT ENTRY correcting a closed
 * period (C85). Append-only: this is the ONLY sanctioned way to change a closed
 * period — NEVER deletion or silent editing. Records the original transaction,
 * reason, signed amount, requester (caller) and optional approver.
 */
export class AdjustmentDto {
  @IsString() @IsNotEmpty() original_transaction!: string;
  @IsString() @IsNotEmpty() reason!: string;
  @IsNumber() amount!: number; // signed; 0 rejected in service (amount <> 0 CHECK)
  @IsOptional() @IsString() approver_id?: string;
}

/** GET /finance/settlement/withdrawals + GET /finance/expenses — optional filters. */
export class SettlementQuery {
  @IsOptional() @IsString() status?: string;
  @IsOptional() @IsString() period?: string;
  @IsOptional() @IsString() vendor_id?: string; // honoured ONLY for a Super Admin (scoped in-service)
}

/** GET /finance/profit — C83 profit report, scoped to the caller. */
export class ProfitQuery {
  @IsOptional() @IsString() period?: string; // 'YYYY-MM'
  @IsOptional() @IsString() vendor_id?: string; // honoured ONLY for a Super Admin
}
