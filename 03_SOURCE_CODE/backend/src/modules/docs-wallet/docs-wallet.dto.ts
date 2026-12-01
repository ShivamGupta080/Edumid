import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

/**
 * Financial Documents + Refunds + Client Wallet DTOs (PRS §3.11 C81, §3.10
 * C70/C76).
 *
 * The ONLY approved document types / refund reasons / wallet sources / statuses
 * are enumerated below — nothing beyond these is accepted (no invented types or
 * states). Every money LIMIT (credit, refund cap, manual top-up cap) is NOT
 * trusted from the body: it is resolved server-side from wallet_policies
 * (Super Admin platform policy; a Main Vendor's client limit WITHIN it, C76).
 * `verification_status` of a wallet credit is derived (an online payment is
 * 'pending' until the server-verified gateway confirmation, C76/C87).
 */

/** C81 — the six approved financial document types. */
export const DOC_TYPES = [
  'quotation',
  'proforma',
  'tax_invoice',
  'payment_receipt',
  'credit_note',
  'payment_link',
] as const;
export type DocType = (typeof DOC_TYPES)[number];

/** C81 — document lifecycle statuses (issued is the default; corrections are new documents). */
export const DOC_STATUSES = [
  'draft',
  'issued',
  'accepted',
  'paid',
  'partially_paid',
  'cancelled',
  'adjusted',
  'expired',
] as const;
export type DocStatus = (typeof DOC_STATUSES)[number];

/** C70 — the ONLY approved refund reasons. */
export const REFUND_REASONS = [
  'cancellation',
  'duplicate_payment',
  'overpayment',
  'defective_service',
  'undelivered_order',
] as const;
export type RefundReason = (typeof REFUND_REASONS)[number];

/** C70 — refund lifecycle. */
export const REFUND_STATUSES = ['pending', 'approved', 'rejected', 'processed', 'reversed'] as const;
export type RefundStatus = (typeof REFUND_STATUSES)[number];

/** C76 — the ONLY approved wallet ledger sources. */
export const WALLET_SOURCES = [
  'online_payment',
  'manual_entry',
  'advance',
  'excess_payment',
  'order_deduction',
  'invoice_deduction',
  'refund',
] as const;
export type WalletSource = (typeof WALLET_SOURCES)[number];

/** C76 — wallet entry verification (an online top-up stays pending until gateway-verified). */
export const VERIFICATION_STATUSES = ['pending', 'verified'] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

/**
 * POST /finance/docs — issue one of the C81 documents.
 *
 * `type` must be a C81 type. A `tax_invoice` is NEVER accepted here (C81: a
 * quotation/proforma/receipt is never a tax invoice, and the tax invoice is the
 * seller's OFFICIAL sales invoice) — it is issued only through the dedicated
 * tax-invoice path. A `credit_note` MUST carry `references_document_id` pointing
 * at an existing INVOICE document (C81: credit notes reference the original
 * invoice). The legal issuer + customer are recorded verbatim (C81 names both);
 * the LEGAL SELLER (vendor) is resolved from the caller, never from the body.
 */
export class IssueDocumentDto {
  @IsIn(DOC_TYPES) type!: DocType;
  @IsUUID() client_id!: string;
  @IsString() @IsNotEmpty() legal_issuer_name!: string; // C81: names its legal issuer
  @IsOptional() @IsString() legal_issuer_gstin?: string | null; // seller GSTIN (pending CA, C50)
  @IsString() @IsNotEmpty() customer_name!: string; // C81: names its customer
  @IsOptional() @IsString() customer_gstin?: string | null;
  @IsNumber() @Min(0) amount_excl_gst!: number;
  @IsOptional() @IsNumber() @Min(0) gst_amount?: number; // default 0 — GST design pending CA (C8/C50)
  @IsOptional() @IsIn(['INR']) currency?: string;
  @IsOptional() @IsUUID() references_document_id?: string; // REQUIRED for credit_note (C81)
  @IsOptional() @IsString() issue_date?: string; // YYYY-MM-DD; defaults to today (C81 issue date)
  @IsOptional() @IsString() detail?: string; // free-text recorded in the event history
}

/**
 * POST /finance/docs/tax-invoice — the ONLY path that issues a tax_invoice
 * (C81/C78/C86). `seller_of_record` attests this is the seller's OWN official
 * sales invoice under its own GSTIN — never a relabelled quote/proforma/receipt.
 */
export class IssueTaxInvoiceDto extends IssueDocumentDto {
  @IsBoolean() seller_of_record!: boolean; // must be true to issue a tax invoice
}

/** GET /finance/docs — scoped list. */
export class ListDocumentsQuery {
  @IsOptional() @IsUUID() client_id?: string;
  @IsOptional() @IsUUID() vendor_id?: string; // Super Admin only
  @IsOptional() @IsIn(DOC_TYPES) type?: DocType;
  @IsOptional() @IsIn(DOC_STATUSES) status?: DocStatus;
}

/**
 * POST /finance/refunds — request a refund (C70). reason must be an approved C70
 * reason; amount > 0; the requester is the VERIFIED token identity. A Sub Vendor
 * request is ROUTED to its Main Vendor (C70); a Main Vendor requests against its
 * own direct clients.
 */
export class RequestRefundDto {
  @IsUUID() client_id!: string;
  @IsUUID() invoice_id!: string;
  @IsOptional() @IsUUID() document_id?: string; // the tax invoice document, when issued in this module
  @IsNumber() @IsPositive() amount!: number;
  @IsIn(REFUND_REASONS) reason!: RefundReason;
  @IsOptional() @IsString() transaction_reference?: string; // C70: payment / gateway reference
  @IsOptional() @IsString() detail?: string;
}

/**
 * POST /finance/refunds/:id/approve — C70 authority.
 *
 * `decision`: approved (default) | rejected | hold.
 * Authority is resolved SERVER-SIDE from the token (never the body):
 *   • super_admin            → any amount (C70);
 *   • main_vendor            → its DIRECT clients, within wallet_policies.max_refund_limit (C70);
 *   • sub_vendor / accountant / any other → NOT an approver (C70: a Sub Vendor
 *     submits; an Accountant prepares/processes but CANNOT approve their own).
 * An Accountant (or anyone) can never approve a request they PREPARED (C70).
 * `gateway_ref` is recorded for ONLINE refunds and is required before processing.
 */
export class ApproveRefundDto {
  @IsOptional() @IsIn(['approved', 'rejected', 'hold']) decision?: 'approved' | 'rejected' | 'hold';
  @IsOptional() @IsNumber() @IsPositive() approved_amount?: number; // may reduce within the approver's limit
  @IsOptional() @IsString() reject_reason?: string; // required when decision='rejected'
  @IsOptional() @IsString() gateway_ref?: string; // online refund reference (C70), verified at process
}

/**
 * POST /finance/refunds/:id/process — an Accountant PREPARES/PROCESSES an
 * APPROVED refund (C70). An ONLINE refund requires `gateway_verified` (the
 * server-verified gateway confirmation, C70/C87) — it is NEVER marked processed
 * without it. Processing a refund that reduced/returned money creates a
 * credit_note document referencing the ORIGINAL invoice (C70/C81).
 */
export class ProcessRefundDto {
  @IsOptional() @IsString() gateway_ref?: string; // verified gateway refund reference
  @IsOptional() @IsBoolean() gateway_verified?: boolean; // attestation from the verified gateway path
}

/**
 * POST /finance/wallet/topup — a C76 wallet CREDIT. source must be an approved
 * source; online_payment stays verification_status='pending' until the
 * server-verified gateway confirms (C76/C87). manual_entry requires an
 * authorised approver and is capped by wallet_policies.max_manual_topup (C76).
 * advance / excess_payment must reference an APPROVED advance/excess (C76).
 */
export class WalletTopupDto {
  @IsUUID() client_id!: string;
  @IsIn(WALLET_SOURCES) source!: WalletSource;
  @IsNumber() @IsPositive() amount!: number;
  @IsString() @IsNotEmpty() transaction_reference!: string; // C76: reference per entry
  @IsOptional() @IsIn(VERIFICATION_STATUSES) verification_status?: VerificationStatus; // derived for online
}

/**
 * POST /finance/wallet/check — is an order amount payable from the client's
 * balance + permitted credit (C76)? Orders ABOVE balance + permitted credit are
 * BLOCKED from production until paid or authorised. Returns
 * { allowed, balance, credit_available }.
 */
export class WalletCheckDto {
  @IsUUID() client_id!: string;
  @IsNumber() @IsPositive() amount!: number; // the order amount to gate
}

/** POST /finance/wallet/deduct — an APPROVED order/invoice deduction (C76). */
export class WalletDeductDto {
  @IsUUID() client_id!: string;
  @IsIn(['order_deduction', 'invoice_deduction']) source!: 'order_deduction' | 'invoice_deduction';
  @IsNumber() @IsPositive() amount!: number;
  @IsString() @IsNotEmpty() transaction_reference!: string;
  @IsOptional() @IsBoolean() allow_credit?: boolean; // when false, an amount above the balance is rejected
}

/** GET /finance/wallet/:clientId — ledger + running balance (scoped, C76). */
export class WalletLedgerQuery {
  @IsOptional() @IsIn(WALLET_SOURCES) source?: WalletSource;
  @IsOptional() @IsIn(VERIFICATION_STATUSES) verification_status?: VerificationStatus;
}

/**
 * POST /finance/wallet/policy — C76 policy: Super Admin sets the PLATFORM
 * wallet/credit policy; a Main Vendor sets CLIENT limits WITHIN it (credit_limit
 * <= the active platform credit_limit). A Sub Vendor sets NO policy (it follows
 * its Main Vendor, C76). Rate/limit changes are recorded (audited by set_by).
 */
export class SetWalletPolicyDto {
  @IsOptional() @IsIn(['platform', 'vendor']) scope?: 'platform' | 'vendor';
  @IsNumber() @Min(0) credit_limit!: number;
  @IsOptional() @IsNumber() @Min(0) max_manual_topup?: number | null;
  @IsOptional() @IsNumber() @Min(0) max_refund_limit?: number | null; // C70 Main Vendor refund cap
  @IsOptional() @IsBoolean() active?: boolean;
  // guard against absurd limits; the real ceiling is the platform policy (C76)
  @IsOptional() @IsNumber() @Max(1_000_000_000) _?: number;
}
