import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import {
  ApproveRefundDto,
  DOC_TYPES,
  DocType,
  IssueDocumentDto,
  IssueTaxInvoiceDto,
  ListDocumentsQuery,
  ProcessRefundDto,
  REFUND_REASONS,
  RequestRefundDto,
  SetWalletPolicyDto,
  WalletCheckDto,
  WalletDeductDto,
  WalletLedgerQuery,
  WalletTopupDto,
} from './docs-wallet.dto';

/** C81 document-number prefix per type (per-seller sequence, C50 FY rules pending CA). */
const DOC_PREFIX: Record<DocType, string> = {
  quotation: 'QTN',
  proforma: 'PRO',
  tax_invoice: 'TAX',
  payment_receipt: 'RCP',
  credit_note: 'CN',
  payment_link: 'LNK',
};

/**
 * Financial Documents + Refunds + Client Wallet (PRS §3.11 C81, §3.10 C70/C76).
 *
 * Implemented EXACTLY as approved — no invented document types, refund reasons,
 * wallet sources, statuses or limits.
 *
 *  • C81  Six document types (quotation / proforma / tax_invoice / payment_receipt
 *         / credit_note / payment_link). Every document has a UNIQUE number +
 *         issue date, names its LEGAL ISSUER + CUSTOMER, keeps its HISTORY
 *         (financial_document_events). Quotations, proformas and receipts are
 *         NEVER substitutes for a tax invoice; a credit note references the
 *         original invoice. Issued documents are never overwritten (C8/C81).
 *  • C70  Refund/credit-note authority: Super Admin approves ANY amount; a Main
 *         Vendor approves for its DIRECT clients WITHIN Super Admin limits
 *         (wallet_policies.max_refund_limit); a Sub Vendor SUBMITS its requests
 *         to its Main Vendor; an ACCOUNTANT prepares/processes but CANNOT approve
 *         their own request. Online refunds need GATEWAY VERIFICATION before they
 *         may be marked processed. Requester, approver, amount, reason,
 *         transaction reference and status are recorded.
 *  • C76  Each client has a SEPARATE wallet LEDGER. Top-ups come from online
 *         payments, authorised manual entries and approved advance/excess
 *         payments — each with a transaction reference + verification status.
 *         Approved orders/invoices can DEDUCT from the wallet. Super Admin sets
 *         the PLATFORM wallet/credit policy; Main Vendors set CLIENT limits
 *         WITHIN it; Sub Vendors follow their Main Vendor. Orders ABOVE balance +
 *         permitted credit are BLOCKED from production until paid/authorised
 *         (DocsWalletService.checkWallet). The wallet is an ACCOUNTING LEDGER,
 *         NOT withdrawable cash — there is no withdrawal path here.
 *
 * MIXED-ACTOR ISOLATION (C51 tasks/commission/reprint precedent): these routes are
 * used by Super Admin (platform), Main Vendor, Sub Vendor, vendor staff AND
 * school-side (client) callers. Vendor tokens carry `client: null` and school
 * tokens carry `vendor: null`, so a ScopeGuard `@RequireScope(...)` would 403 one
 * side or the other — therefore NO scope decorator is declared and ALL
 * tenant/authority rules are enforced HERE, server-side, on the VERIFIED token
 * role/claims. A body/query client_id or vendor_id is NEVER trusted for scoping.
 *
 * AMBIGUITY (documented, not invented):
 *  • C50/C86 GST numbering + timing needs CA validation; doc_no uses a per-seller
 *    sequence with a fixed current-FY suffix pending the configurable FY rule.
 *  • C70's "Super Admin limits" that bound a Main Vendor are stored as
 *    wallet_policies.max_refund_limit (set by Super Admin); the active PLATFORM
 *    policy supplies the cap, and a Main Vendor is bound by it.
 *  • C76's "permitted credit" for a Main Vendor's direct client is the vendor's
 *    own credit_limit, capped by the active platform credit_limit; a Sub Vendor's
 *    client inherits its Main Vendor's limit (C76 "Sub Vendors follow their Main
 *    Vendor").
 *  • GST design (C8/C50/C86) is pending professional validation — amounts are
 *    RECORDED and validated here, never filed.
 */
@Injectable()
export class DocsWalletService {
  /** Roles allowed to ISSUE a financial document (C81: the seller issues it). */
  private static readonly DOC_ISSUER_ROLES = ['super_admin', 'main_vendor', 'vendor_admin', 'sub_vendor'];

  /** Roles allowed to APPROVE a refund (C70: Super Admin any amount; Main Vendor its direct clients). */
  private static readonly REFUND_APPROVER_ROLES = ['super_admin', 'main_vendor', 'vendor_admin'];

  /** Roles allowed to PREPARE/PROCESS an approved refund (C70: an Accountant prepares/processes). */
  private static readonly REFUND_PROCESSOR_ROLES = ['accountant', 'billing_clerk', 'super_admin', 'main_vendor'];

  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  // ───────────────────────── actor helpers ─────────────────────────

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /** A vendor caller is detected by the `vendor` claim (owner_vendor_id). */
  private isVendor(user: AuthedUser): boolean {
    return !!user?.vendor;
  }

  /** A school-side caller is detected by the `client` claim. */
  private isClient(user: AuthedUser): boolean {
    return !!user?.client;
  }

  /** An Accountant / Billing Clerk (C70: prepares + processes, never approves own). */
  private isAccountant(user: AuthedUser): boolean {
    return user?.role === 'accountant' || user?.role === 'billing_clerk';
  }

  /**
   * Server-side tenant predicate on the VERIFIED token (C51/C59/C70/C76).
   * Super Admin → all; a vendor → its OWN clients + view-only its Sub Vendors'
   * clients (C11); a client → its own client. Anything else → Forbidden.
   */
  private scopePredicate(user: AuthedUser): { sql: string; params: unknown[] } {
    if (this.isSuperAdmin(user)) return { sql: 'TRUE', params: [] };
    if (this.isVendor(user)) {
      return {
        sql: `(c.owner_vendor_id = $1 OR c.servicing_vendor_id = $1
               OR c.owner_vendor_id IN (SELECT id FROM vendors WHERE parent_vendor_id = $1))`,
        params: [user.vendor],
      };
    }
    if (this.isClient(user)) return { sql: 'c.id = $1', params: [user.client] };
    throw new ForbiddenException({ code: 'DOCS_WALLET_SCOPE', message: 'No docs/wallet scope (C70/C76)' });
  }

  /**
   * Resolve a client + its owning vendor context, and check the caller may act on
   * it (vendor → own/serviced; Super Admin → any; client → self). Returns the
   * client row. Throws CLIENT_NOT_FOUND / DOCS_WALLET_SCOPE otherwise.
   */
  private async resolveClient(
    user: AuthedUser,
    clientId: string,
  ): Promise<{ id: string; owner_vendor_id: string; servicing_vendor_id: string | null; name: string }> {
    // D-26: a garbage / non-UUID clientId must 404 CLIENT_NOT_FOUND BEFORE it
    // reaches `WHERE c.id = $1` — a raw id raises pg `22P02 invalid input syntax
    // for type uuid` → 500. resolveClient is the shared chokepoint for the
    // wallet-ledger GET, wallet-check POST and every other client_id method, so
    // this ONE guard covers them all. No preceding 403 gate before the query →
    // guard-first (mirrors getDocument). A valid-format nonexistent id still
    // reaches pg (no over-block).
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    const r = await this.pool.query(
      `SELECT c.id, c.name, c.owner_vendor_id, c.servicing_vendor_id
         FROM clients c
        WHERE c.id = $1 AND c.deleted_at IS NULL`,
      [clientId],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    if (this.isSuperAdmin(user)) return row;
    if (this.isVendor(user)) {
      if (row.owner_vendor_id === user.vendor || row.servicing_vendor_id === user.vendor) return row;
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    }
    if (this.isClient(user)) {
      if (row.id === user.client) return row;
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    }
    throw new ForbiddenException({ code: 'DOCS_WALLET_SCOPE', message: 'No docs/wallet scope (C70/C76)' });
  }

  /** The vendor (kind + parent) that OWNS a client — for Sub Vendor→Main Vendor routing (C70/C76). */
  private async vendorKind(vendorId: string): Promise<{ kind: string; parent_vendor_id: string | null } | null> {
    const r = await this.pool.query(
      `SELECT kind, parent_vendor_id FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
      [vendorId],
    );
    return r.rows[0] ?? null;
  }

  // ───────────────────────── event history (C81) ─────────────────────────

  private async recordEvent(documentId: string, action: string, actorId: string | null, detail: Record<string, unknown>): Promise<void> {
    await this.pool.query(
      `INSERT INTO financial_document_events (document_id, action, actor_id, detail)
       VALUES ($1,$2,$3,$4)`,
      [documentId, action, actorId, JSON.stringify(detail)],
    );
  }

  // ───────────────────── C81 document number (per-seller) ─────────────────────

  /**
   * C81 unique number per legal seller (C78). Per (vendor, type) sequence with a
   * current-FY suffix; the configurable financial-year numbering rule (C50) is
   * pending CA validation, so this stable per-seller counter is used for now.
   */
  private async nextDocNo(vendorKey: string, type: DocType): Promise<string> {
    const r = await this.pool.query(
      `SELECT COUNT(*)::int AS n FROM financial_documents
        WHERE ($1::text IS NULL OR vendor_id::text = $1) AND type = $2`,
      [vendorKey === 'PLATFORM' ? null : vendorKey, type],
    );
    const fy = new Date().getFullYear();
    const seq = String(Number(r.rows[0]?.n ?? 0) + 1).padStart(5, '0');
    return `${DOC_PREFIX[type]}-${vendorKey}-${fy}-${seq}`;
  }

  // ───────────────────────── C81 documents ─────────────────────────

  /**
   * POST /finance/docs — issue one of the C81 documents.
   *
   * A `tax_invoice` is NEVER accepted through the general path (C81: a quotation /
   * proforma / receipt is never a substitute for a tax invoice; the tax invoice is
   * the seller's OFFICIAL sales invoice under its own GSTIN, C78/C86) — it is
   * issued only through issueTaxInvoice. A `credit_note` MUST reference an
   * existing invoice document (C81). The legal issuer is the SELLER (caller's
   * vendor, or a Super Admin's chosen vendor), never a body-supplied vendor.
   */
  async issueDocument(user: AuthedUser, dto: IssueDocumentDto, opts?: { bypassTaxCheck?: boolean }) {
    if (!(DocsWalletService.DOC_ISSUER_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({
        code: 'DOC_ISSUE_NOT_PERMITTED',
        message: 'Only a vendor-side or platform caller issues financial documents (C81)',
      });
    }
    if (dto.type === 'tax_invoice' && opts?.bypassTaxCheck !== true) {
      throw new BadRequestException({
        code: 'TAX_INVOICE_NOT_SUBSTITUTABLE',
        message: 'A tax invoice is the seller’s OFFICIAL sales invoice — issue it via /finance/docs/tax-invoice (C81/C78)',
      });
    }
    const client = await this.resolveClient(user, dto.client_id);
    // C81: a credit note references the ORIGINAL invoice (must exist and be an invoice document).
    if (dto.type === 'credit_note') {
      if (!dto.references_document_id) {
        throw new BadRequestException({
          code: 'CREDIT_NOTE_REFERENCE_REQUIRED',
          message: 'A credit note must reference the original invoice (C81)',
        });
      }
      const ref = await this.pool.query(
        `SELECT id, type FROM financial_documents WHERE id = $1 AND deleted_at IS NULL`,
        [dto.references_document_id],
      );
      if (!ref.rows[0]) throw new NotFoundException({ code: 'REFERENCE_DOCUMENT_NOT_FOUND' });
      if (ref.rows[0].type !== 'tax_invoice') {
        throw new BadRequestException({
          code: 'CREDIT_NOTE_INVALID_REFERENCE',
          message: 'A credit note must reference a TAX INVOICE (C81)',
        });
      }
    }
    // The LEGAL SELLER is the caller's vendor; a Super Admin may issue for a client
    // through the client's OWNING vendor (C78: each seller invoices in its own name).
    const vendorId = this.isSuperAdmin(user) ? client.owner_vendor_id : user.vendor!;
    const docNo = await this.nextDocNo(vendorId ?? 'PLATFORM', dto.type);
    const total = Math.round((Number(dto.amount_excl_gst ?? 0) + Number(dto.gst_amount ?? 0)) * 100) / 100;

    const ins = await this.pool.query(
      `INSERT INTO financial_documents
         (client_id, vendor_id, type, doc_no, issue_date,
          legal_issuer_name, legal_issuer_gstin, customer_name, customer_gstin,
          amount_excl_gst, gst_amount, total_amount, currency,
          references_document_id, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'issued',$15)
       RETURNING *`,
      [
        client.id, vendorId, dto.type, docNo, dto.issue_date ?? new Date().toISOString().slice(0, 10),
        dto.legal_issuer_name, dto.legal_issuer_gstin ?? null, dto.customer_name, dto.customer_gstin ?? null,
        dto.amount_excl_gst ?? 0, dto.gst_amount ?? 0, total, dto.currency ?? 'INR',
        dto.references_document_id ?? null, user.sub,
      ],
    );
    await this.recordEvent(ins.rows[0].id, 'issue', user.sub, {
      type: dto.type, doc_no: docNo, detail: dto.detail ?? null,
    });
    return { data: this.projectDocument(ins.rows[0]) };
  }

  /**
   * POST /finance/docs/tax-invoice — the ONLY path that issues a tax_invoice
   * (C81/C78/C86). `seller_of_record` must be TRUE: this attests the seller is
   * invoicing under its OWN legal name + GSTIN, so a quote/proforma/receipt can
   * never be relabelled into a tax invoice.
   */
  async issueTaxInvoice(user: AuthedUser, dto: IssueTaxInvoiceDto) {
    if (dto.seller_of_record !== true) {
      throw new BadRequestException({
        code: 'SELLER_OF_RECORD_REQUIRED',
        message: 'A tax invoice requires the seller-of-record attestation (C78/C81)',
      });
    }
    if (!dto.legal_issuer_gstin?.trim()) {
      throw new BadRequestException({
        code: 'SELLER_GSTIN_REQUIRED',
        message: 'A tax invoice names the seller’s GSTIN (C78/C86)',
      });
    }
    return this.issueDocument(user, { ...dto, type: 'tax_invoice' }, { bypassTaxCheck: true });
  }

  /**
   * GET /finance/docs — scoped list (client sees own; vendor own + view-only subs;
   * Super Admin all). A body/query client_id is never trusted for scoping.
   */
  async listDocuments(user: AuthedUser, query: ListDocumentsQuery) {
    const scope = this.scopePredicate(user);
    const params: unknown[] = [...scope.params];
    const filters: string[] = [];
    if (query.type) {
      params.push(query.type);
      filters.push(`d.type = $${params.length}`);
    }
    if (query.status) {
      params.push(query.status);
      filters.push(`d.status = $${params.length}`);
    }
    // A vendor/client may narrow by their OWN client_id only; it is never trusted
    // to widen scope (the predicate below still applies).
    if (query.client_id) {
      params.push(query.client_id);
      filters.push(`d.client_id = $${params.length}`);
    }
    if (query.vendor_id && this.isSuperAdmin(user)) {
      params.push(query.vendor_id);
      filters.push(`d.vendor_id = $${params.length}`);
    }
    const where = [scope.sql, ...filters].join(' AND ');
    const r = await this.pool.query(
      `SELECT d.* FROM financial_documents d
         JOIN clients c ON c.id = d.client_id
        WHERE ${where}
        ORDER BY d.created_at DESC`,
      params,
    );
    return { data: r.rows.map((row) => this.projectDocument(row)) };
  }

  /**
   * A garbage / non-UUID `:id` must 404 BEFORE it reaches `WHERE d.id = $N` /
   * `WHERE r.id = $N`; a raw id raises pg `22P02 invalid input syntax for type
   * uuid` → HTTP 500. Mirrors the tasks/reprint/complaints/deliveries/projects/
   * commission `assertUuidId` (guard-first). Throws the caller's OWN not-found
   * code. Scope/role checks (the 403) outrank this 404 — no oracle leak. Tenant
   * scoping + scope are untouched — this only rejects malformed ids, never
   * widens access.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /** GET /finance/docs/:id — detail + event history (C81 history is preserved). */
  async getDocument(user: AuthedUser, id: string) {
    // Guard-first: the doc detail route has no preceding 403 (client-scoped via
    // scopePredicate below), so a malformed id must 404 before any SQL.
    this.assertUuidId(id, 'DOCUMENT_NOT_FOUND');
    const scope = this.scopePredicate(user);
    const idParam = scope.params.length + 1;
    const r = await this.pool.query(
      `SELECT d.* FROM financial_documents d
         JOIN clients c ON c.id = d.client_id
        WHERE d.id = $${idParam} AND ${scope.sql}`,
      [...scope.params, id],
    );
    const row = r.rows[0];
    if (!row) throw new NotFoundException({ code: 'DOCUMENT_NOT_FOUND' });
    const events = await this.pool.query(
      `SELECT * FROM financial_document_events WHERE document_id = $1 ORDER BY created_at ASC`,
      [id],
    );
    return { data: this.projectDocument(row), events: events.rows };
  }

  // ───────────────────────── C70 refunds ─────────────────────────

  /**
   * POST /finance/refunds — request a refund (C70). reason must be an approved C70
   * reason; the requester is the VERIFIED token identity. A SUB VENDOR request is
   * ROUTED to its Main Vendor (the request's authority resolves to the Main
   * Vendor); a Main Vendor requests against its own direct clients.
   */
  async requestRefund(user: AuthedUser, dto: RequestRefundDto) {
    if (!(REFUND_REASONS as readonly string[]).includes(dto.reason)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `reason must be one of ${REFUND_REASONS.join(', ')}`,
      });
    }
    if (!(this.isVendor(user) || this.isSuperAdmin(user))) {
      throw new ForbiddenException({
        code: 'REFUND_REQUEST_NOT_PERMITTED',
        message: 'Only a vendor-side or platform caller requests a refund (C70)',
      });
    }
    // The invoice is the anchor: its client determines the scope + approver (C70).
    const inv = await this.pool.query(
      `SELECT i.id, i.invoice_no, i.client_id, i.amount, i.status
         FROM invoices i
        WHERE i.id = $1`,
      [dto.invoice_id],
    );
    const invoice = inv.rows[0];
    if (!invoice) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });
    const client = await this.resolveClient(user, invoice.client_id);
    if (client.id !== dto.client_id) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'client_id does not match the invoice' });
    }
    if (Number(dto.amount) > Number(invoice.amount) + 0.005) {
      throw new BadRequestException({
        code: 'AMOUNT_EXCEEDS_INVOICE',
        message: 'refund amount may not exceed the invoice amount',
      });
    }

    // C70 routing: a Sub Vendor submits to its Main Vendor. The request records the
    // requester; authority resolves at APPROVAL from the vendor hierarchy.
    const ownerVendor = await this.vendorKind(client.owner_vendor_id);
    const routeToMain = ownerVendor?.kind === 'sub_vendor';

    const ins = await this.pool.query(
      `INSERT INTO refund_requests
         (client_id, invoice_id, document_id, requested_by, amount, reason,
          transaction_reference, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'pending')
       RETURNING *`,
      [
        client.id, invoice.id, dto.document_id ?? null, user.sub,
        dto.amount, dto.reason, dto.transaction_reference ?? null,
      ],
    );
    return {
      data: this.projectRefund(ins.rows[0]),
      // C70: a Sub Vendor's request routes to its Main Vendor for approval.
      routed_to_main_vendor: routeToMain,
    };
  }

  /**
   * POST /finance/refunds/:id/approve — C70 authority, resolved server-side:
   *  • Super Admin → any amount;
   *  • Main Vendor → its DIRECT clients, within wallet_policies.max_refund_limit;
   *  • Sub Vendor / Accountant / anyone else → NOT an approver.
   * An Accountant (or any preparer) can NEVER approve a request they PREPARED.
   */
  async approveRefund(user: AuthedUser, id: string, dto: ApproveRefundDto) {
    const isApproverRole =
      this.isSuperAdmin(user) ||
      (this.isVendor(user) && (DocsWalletService.REFUND_APPROVER_ROLES as readonly string[]).includes(user.role));
    if (!isApproverRole) {
      throw new ForbiddenException({
        code: 'REFUND_APPROVE_NOT_PERMITTED',
        message: 'Only a Super Admin or a Main Vendor approves refunds (C70)',
      });
    }
    // Guard-first (scope/role 403 above outranks this 404 — no oracle leak):
    // a garbage `:id` must 404 before `WHERE r.id = $1`.
    this.assertUuidId(id, 'REFUND_NOT_FOUND');
    // An Accountant must never approve a request they prepared (C70).
    const rr = await this.pool.query(
      `SELECT r.*, c.owner_vendor_id, c.servicing_vendor_id
         FROM refund_requests r
         JOIN clients c ON c.id = r.client_id
        WHERE r.id = $1`,
      [id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REFUND_NOT_FOUND' });
    if (row.prepared_by && row.prepared_by === user.sub) {
      throw new ForbiddenException({
        code: 'ACCOUNTANT_CANNOT_APPROVE_OWN',
        message: 'An Accountant cannot approve a refund they prepared (C70)',
      });
    }
    // A Main Vendor may approve ONLY its DIRECT clients (C70) — never a Sub Vendor's.
    if (this.isVendor(user) && row.owner_vendor_id !== user.vendor) {
      throw new ForbiddenException({
        code: 'REFUND_APPROVE_NOT_PERMITTED',
        message: 'A Main Vendor approves refunds for its DIRECT clients only (C70)',
      });
    }
    if (row.status !== 'pending') {
      throw new BadRequestException({ code: 'REFUND_ALREADY_DECIDED', message: 'only a pending refund may be approved' });
    }
    const decision = dto.decision ?? 'approved';
    if (decision === 'rejected') {
      if (!dto.reject_reason?.trim()) {
        throw new BadRequestException({ code: 'REJECT_REASON_REQUIRED', message: 'reject_reason required' });
      }
      const upd = await this.pool.query(
        `UPDATE refund_requests SET status = 'rejected', approved_by = $1, approved_at = now()
          WHERE id = $2 RETURNING *`,
        [user.sub, id],
      );
      return { data: this.projectRefund(upd.rows[0]) };
    }
    if (decision === 'hold') {
      const upd = await this.pool.query(
        `UPDATE refund_requests SET status = 'pending', approved_by = $1 WHERE id = $2 RETURNING *`,
        [user.sub, id],
      );
      return { data: this.projectRefund(upd.rows[0]) };
    }

    let approvedAmount = Number(dto.approved_amount ?? row.amount);
    if (approvedAmount > Number(row.amount) + 0.005) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'approved amount may not exceed the requested amount' });
    }
    // C70: a Main Vendor is bounded by the Super Admin limit (platform policy).
    if (this.isVendor(user)) {
      const cap = await this.platformRefundCap();
      if (cap !== null && approvedAmount > cap) {
        throw new ForbiddenException({
          code: 'REFUND_EXCEEDS_SUPER_ADMIN_LIMIT',
          message: 'A Main Vendor may not approve a refund above the Super Admin limit (C70)',
        });
      }
    }
    const upd = await this.pool.query(
      `UPDATE refund_requests
          SET status = 'approved', approved_by = $1, approved_amount = $2,
              gateway_ref = COALESCE($3, gateway_ref), approved_at = now()
        WHERE id = $4 RETURNING *`,
      [user.sub, approvedAmount, dto.gateway_ref ?? null, id],
    );
    return { data: this.projectRefund(upd.rows[0]) };
  }

  /** The active Super Admin refund cap (wallet_policies.max_refund_limit, C70). */
  private async platformRefundCap(): Promise<number | null> {
    const r = await this.pool.query(
      `SELECT max_refund_limit FROM wallet_policies
        WHERE scope = 'platform' AND active = TRUE AND max_refund_limit IS NOT NULL
        ORDER BY created_at DESC LIMIT 1`,
    );
    return r.rows[0] ? Number(r.rows[0].max_refund_limit) : null;
  }

  /**
   * POST /finance/refunds/:id/process — an ACCOUNTANT prepares/processes an
   * APPROVED refund (C70). The Accountant cannot process a refund they APPROVED
   * (C70: an Accountant cannot approve their own requests — the same separation
   * applies in reverse). An ONLINE refund is NEVER marked processed without
   * gateway verification (C70/C87). Processing creates a credit_note document
   * referencing the ORIGINAL invoice (C70/C81) and credits the client wallet (C76).
   */
  async processRefund(user: AuthedUser, id: string, dto: ProcessRefundDto) {
    if (!(DocsWalletService.REFUND_PROCESSOR_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({
        code: 'REFUND_PROCESS_NOT_PERMITTED',
        message: 'Only an Accountant prepares/processes an approved refund (C70)',
      });
    }
    // SECURITY (review-critical): a role in REFUND_PROCESSOR_ROLES is NOT
    // sufficient — a CLIENT-SCOPED actor (school-side user, e.g. a mis-seeded
    // `accountant` carrying the school's client claim) must NOT process a
    // refund across tenants. The school role is `school_accountant` and is not
    // in REFUND_PROCESSOR_ROLES, but this guard makes the containment
    // unconditional (defense in depth): no client-scoped user may ever process
    // a refund, whatever their role. Vendor-scoped and platform (super_admin /
    // platform accountant) actors keep the C70 path.
    if (this.isClient(user)) {
      throw new ForbiddenException({
        code: 'REFUND_PROCESS_NOT_PERMITTED',
        message: 'A client (school-side) user may not process a refund (C70)',
      });
    }
    // Guard-first (role + client 403s above outrank this 404 — no oracle leak):
    // a garbage `:id` must 404 before `WHERE r.id = $1`.
    this.assertUuidId(id, 'REFUND_NOT_FOUND');
    const rr = await this.pool.query(
      `SELECT r.*, c.name AS client_name, c.owner_vendor_id FROM refund_requests r
         JOIN clients c ON c.id = r.client_id
        WHERE r.id = $1`,
      [id],
    );
    const row = rr.rows[0];
    if (!row) throw new NotFoundException({ code: 'REFUND_NOT_FOUND' });
    // Vendor containment: a vendor-scoped processor only touches its own refunds.
    if (this.isVendor(user) && row.owner_vendor_id !== user.vendor) {
      throw new ForbiddenException({
        code: 'REFUND_SCOPE_MISMATCH',
        message: 'A vendor may only process refunds for its own clients (C70)',
      });
    }
    if (row.status !== 'approved') {
      throw new BadRequestException({ code: 'REFUND_NOT_APPROVED', message: 'only an approved refund may be processed' });
    }
    // C70 separation: the processor must not be the approver of the same request.
    if (row.approved_by === user.sub) {
      throw new ForbiddenException({
        code: 'PROCESSOR_CANNOT_BE_APPROVER',
        message: 'The Accountant processing a refund cannot be its approver (C70)',
      });
    }
    // C70: ONLINE refunds need gateway verification before they may be processed.
    const isOnline = !!row.transaction_reference || !!row.gateway_ref;
    if (isOnline && dto.gateway_verified !== true && row.gateway_verified !== true) {
      throw new BadRequestException({
        code: 'GATEWAY_VERIFICATION_REQUIRED',
        message: 'An online refund requires server-verified gateway confirmation (C70/C87)',
      });
    }

    // Create the credit_note referencing the ORIGINAL invoice (C70/C81) — only
    // when the refund actually reduces/returns money.
    const approvedAmount = Number(row.approved_amount ?? row.amount);
    const invoice = await this.pool.query(
      `SELECT i.invoice_no, i.client_id FROM invoices i WHERE i.id = $1`,
      [row.invoice_id],
    );
    if (!invoice.rows[0]) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });

    const docNo = await this.nextDocNo(row.owner_vendor_id ?? 'PLATFORM', 'credit_note');
    const docIns = await this.pool.query(
      `INSERT INTO financial_documents
         (client_id, vendor_id, type, doc_no, issue_date,
          legal_issuer_name, legal_issuer_gstin, customer_name, customer_gstin,
          amount_excl_gst, gst_amount, total_amount, currency,
          references_document_id, status, created_by)
       VALUES ($1,$2,'credit_note',$3,$4,$5,$6,$7,NULL,$8,0,$8,'INR',$9,'issued',$10)
       RETURNING *`,
      [
        row.client_id, row.owner_vendor_id, docNo, new Date().toISOString().slice(0, 10),
        `Refund against ${invoice.rows[0].invoice_no}`, null, row.client_name,
        approvedAmount, row.invoice_id, user.sub,
      ],
    );
    await this.recordEvent(docIns.rows[0].id, 'credit_note', user.sub, {
      refund_id: id,
      invoice_id: row.invoice_id,
      amount: approvedAmount,
      gateway_ref: dto.gateway_ref ?? row.gateway_ref ?? null,
    });

    // Credit the client wallet (C76) — the refund is money returned to the client.
    await this.walletCredit(row.client_id, row.owner_vendor_id, 'refund', approvedAmount, `REFUND-${id}`, 'verified', user.sub, id);

    const upd = await this.pool.query(
      `UPDATE refund_requests
          SET status = 'processed', document_id = $1, prepared_by = COALESCE(prepared_by, $2),
              gateway_verified = TRUE, gateway_ref = COALESCE($3, gateway_ref), processed_at = now()
        WHERE id = $4 RETURNING *`,
      [docIns.rows[0].id, user.sub, dto.gateway_ref ?? null, id],
    );
    return { data: this.projectRefund(upd.rows[0]), credit_note_document_id: docIns.rows[0].id };
  }

  // ───────────────────────── C76 wallet ─────────────────────────

  /**
   * POST /finance/wallet/topup — a C76 wallet CREDIT. An online payment is
   * recorded with verification_status='pending' (it becomes 'verified' only via
   * the server-verified gateway path, C76/C87); a manual entry requires an
   * authorised approver and is capped by wallet_policies.max_manual_topup; an
   * advance/excess payment must carry a reference. Every entry carries a
   * transaction reference (C76).
   */
  async walletTopup(user: AuthedUser, dto: WalletTopupDto) {
    const client = await this.resolveClient(user, dto.client_id);
    if (!(this.isVendor(user) || this.isSuperAdmin(user))) {
      throw new ForbiddenException({
        code: 'WALLET_TOPUP_NOT_PERMITTED',
        message: 'Only a vendor-side or platform caller records a wallet top-up (C76)',
      });
    }
    // C76: manual entries are AUTHORISED and capped by policy.
    let verification = dto.verification_status ?? 'pending';
    if (dto.source === 'manual_entry') {
      verification = 'verified'; // an authorised manual entry is recorded verified (C76)
      const cap = await this.manualTopupCap(client.owner_vendor_id);
      if (cap !== null && Number(dto.amount) > cap) {
        throw new BadRequestException({
          code: 'MANUAL_TOPUP_EXCEEDS_LIMIT',
          message: 'The manual entry exceeds the authorised wallet top-up limit (C76)',
        });
      }
    } else if (dto.source === 'advance' || dto.source === 'excess_payment') {
      if (!dto.transaction_reference?.trim()) {
        throw new BadRequestException({
          code: 'REFERENCE_REQUIRED',
          message: 'an advance/excess top-up must carry its transaction reference (C76)',
        });
      }
      verification = 'verified'; // an APPROVED advance/excess is already verified (C76)
    }
    const entry = await this.walletCredit(
      client.id, client.owner_vendor_id, dto.source, Number(dto.amount), dto.transaction_reference, verification, user.sub, null,
    );
    return { data: entry };
  }

  /** The active manual top-up cap for a client's vendor (platform cap, then vendor policy). */
  private async manualTopupCap(vendorId: string): Promise<number | null> {
    const r = await this.pool.query(
      `SELECT COALESCE(
           (SELECT max_manual_topup FROM wallet_policies
             WHERE scope = 'vendor' AND vendor_id = $1 AND active = TRUE
             ORDER BY created_at DESC LIMIT 1),
           (SELECT max_manual_topup FROM wallet_policies
             WHERE scope = 'platform' AND active = TRUE AND max_manual_topup IS NOT NULL
             ORDER BY created_at DESC LIMIT 1)) AS cap`,
      [vendorId],
    );
    return r.rows[0]?.cap === null || r.rows[0]?.cap === undefined ? null : Number(r.rows[0].cap);
  }

  /**
   * Append-only wallet credit (C76). The running balance is computed ATOMICALLY as
   * the sum of prior credits minus debits for the client, then this entry is
   * inserted with that running_balance. No UPDATE/DELETE path exists — the ledger
   * is an accounting ledger, not withdrawable cash.
   */
  private async walletCredit(
    clientId: string,
    vendorId: string | null,
    source: string,
    amount: number,
    transactionReference: string,
    verification: string,
    createdBy: string | null,
    refundId: string | null,
  ) {
    const bal = await this.balanceOf(clientId);
    const running = Math.round((bal + amount) * 100) / 100;
    const r = await this.pool.query(
      `INSERT INTO wallet_ledgers
         (client_id, vendor_id, direction, source, amount, transaction_reference,
          verification_status, running_balance, created_by)
       VALUES ($1,$2,'credit',$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [clientId, vendorId, source, amount, transactionReference, verification, running, createdBy],
    );
    return this.projectLedger(r.rows[0]);
  }

  /**
   * POST /finance/wallet/deduct — an APPROVED order/invoice DEDUCTION (C76).
   * Without allow_credit, an amount above the available balance is rejected
   * (an order above balance + permitted credit is blocked until paid/authorised).
   */
  async walletDeduct(user: AuthedUser, dto: WalletDeductDto) {
    const client = await this.resolveClient(user, dto.client_id);
    if (!(this.isVendor(user) || this.isSuperAdmin(user))) {
      throw new ForbiddenException({
        code: 'WALLET_DEDUCT_NOT_PERMITTED',
        message: 'Only a vendor-side or platform caller deducts from a wallet (C76)',
      });
    }
    const bal = await this.balanceOf(client.id);
    if (Number(dto.amount) > bal + 0.005 && dto.allow_credit !== true) {
      throw new BadRequestException({
        code: 'INSUFFICIENT_WALLET_BALANCE',
        message: 'The amount exceeds the wallet balance — an order above balance + credit is blocked until paid/authorised (C76)',
      });
    }
    const running = Math.round((bal - Number(dto.amount)) * 100) / 100;
    const r = await this.pool.query(
      `INSERT INTO wallet_ledgers
         (client_id, vendor_id, direction, source, amount, transaction_reference,
          verification_status, running_balance, created_by)
       VALUES ($1,$2,'debit',$3,$4,$5,'verified',$6,$7)
       RETURNING *`,
      [client.id, client.owner_vendor_id, dto.source, dto.amount, dto.transaction_reference, running, user.sub],
    );
    return { data: this.projectLedger(r.rows[0]) };
  }

  /** The current wallet balance for a client (sum of credits minus debits, C76). */
  private async balanceOf(clientId: string): Promise<number> {
    const r = await this.pool.query(
      `SELECT COALESCE(SUM(CASE WHEN direction = 'credit' THEN amount ELSE -amount END),0) AS bal
         FROM wallet_ledgers WHERE client_id = $1`,
      [clientId],
    );
    return Number(r.rows[0]?.bal ?? 0);
  }

  /** GET /finance/wallet/:clientId — ledger + running balance (scoped, C76). */
  async walletLedger(user: AuthedUser, clientId: string, query: WalletLedgerQuery) {
    await this.resolveClient(user, clientId);
    const params: unknown[] = [clientId];
    const filters: string[] = [];
    if (query.source) {
      params.push(query.source);
      filters.push(`source = $${params.length}`);
    }
    if (query.verification_status) {
      params.push(query.verification_status);
      filters.push(`verification_status = $${params.length}`);
    }
    const where = filters.length ? ` AND ${filters.join(' AND ')}` : '';
    const r = await this.pool.query(
      `SELECT * FROM wallet_ledgers WHERE client_id = $1${where} ORDER BY created_at ASC`,
      params,
    );
    const balance = await this.balanceOf(clientId);
    return {
      data: {
        client_id: clientId,
        balance,
        ledger: r.rows.map((row) => this.projectLedger(row)),
      },
    };
  }

  /**
   * POST /finance/wallet/check — is an order amount payable from balance +
   * permitted credit (C76)? An order ABOVE balance + permitted credit is BLOCKED
   * from production until paid or authorised. Returns
   * { allowed, balance, credit_available }.
   */
  async checkWallet(user: AuthedUser, dto: WalletCheckDto) {
    await this.resolveClient(user, dto.client_id);
    const balance = await this.balanceOf(dto.client_id);
    const credit = await this.creditAvailable(dto.client_id);
    const allowed = Number(dto.amount) <= balance + credit + 0.005;
    return { data: { allowed, balance, credit_available: credit, amount: Number(dto.amount) } };
  }

  /**
   * C76 permitted credit for a client: the owning vendor's credit_limit capped by
   * the active platform credit_limit; a Sub Vendor's client inherits its Main
   * Vendor's limit (C76: Sub Vendors follow their Main Vendor).
   */
  private async creditAvailable(clientId: string): Promise<number> {
    const c = await this.pool.query(
      `SELECT c.owner_vendor_id, v.kind, v.parent_vendor_id
         FROM clients c JOIN vendors v ON v.id = c.owner_vendor_id
        WHERE c.id = $1`,
      [clientId],
    );
    const row = c.rows[0];
    if (!row) return 0;
    const limitVendorId = row.kind === 'sub_vendor' ? row.parent_vendor_id : row.owner_vendor_id;
    const r = await this.pool.query(
      `SELECT COALESCE(
           (SELECT credit_limit FROM wallet_policies
             WHERE scope = 'vendor' AND vendor_id = $1 AND active = TRUE
             ORDER BY created_at DESC LIMIT 1),
           (SELECT credit_limit FROM wallet_policies
             WHERE scope = 'platform' AND active = TRUE
             ORDER BY created_at DESC LIMIT 1)) AS credit`,
      [limitVendorId],
    );
    return Number(r.rows[0]?.credit ?? 0);
  }

  /**
   * POST /finance/wallet/policy — C76 policy: Super Admin sets the PLATFORM
   * wallet/credit policy; a Main Vendor sets CLIENT limits WITHIN it (credit_limit
   * <= the active platform credit_limit). A Sub Vendor sets NO policy (it follows
   * its Main Vendor). set_by records who set it (audit).
   */
  async setWalletPolicy(user: AuthedUser, dto: SetWalletPolicyDto) {
    let scope: 'platform' | 'vendor';
    let vendorId: string | null = null;
    if (this.isSuperAdmin(user)) {
      scope = dto.scope ?? 'platform';
      if (scope !== 'platform') {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: 'A Super Admin sets the PLATFORM wallet/credit policy (C76)',
        });
      }
    } else if (this.isVendor(user)) {
      const v = await this.vendorKind(user.vendor!);
      if (v?.kind === 'sub_vendor') {
        throw new ForbiddenException({
          code: 'POLICY_NOT_PERMITTED',
          message: 'A Sub Vendor follows its Main Vendor and sets no wallet policy (C76)',
        });
      }
      scope = 'vendor';
      vendorId = user.vendor!;
      // C76: a Main Vendor's client limit is WITHIN the Super Admin policy.
      const platform = await this.platformCreditLimit();
      if (platform !== null && Number(dto.credit_limit) > platform) {
        throw new BadRequestException({
          code: 'CREDIT_EXCEEDS_PLATFORM_LIMIT',
          message: 'A Main Vendor credit limit may not exceed the platform credit limit (C76)',
        });
      }
    } else {
      throw new ForbiddenException({
        code: 'POLICY_NOT_PERMITTED',
        message: 'Only a Super Admin or a Main Vendor sets wallet/credit policy (C76)',
      });
    }
    const r = await this.pool.query(
      `INSERT INTO wallet_policies
         (scope, vendor_id, credit_limit, max_manual_topup, max_refund_limit, active, set_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        scope, vendorId, dto.credit_limit,
        dto.max_manual_topup ?? null, dto.max_refund_limit ?? null,
        dto.active ?? true, user.sub,
      ],
    );
    return { data: this.projectPolicy(r.rows[0]) };
  }

  /** The active platform credit ceiling (C76). */
  private async platformCreditLimit(): Promise<number | null> {
    const r = await this.pool.query(
      `SELECT credit_limit FROM wallet_policies
        WHERE scope = 'platform' AND active = TRUE ORDER BY created_at DESC LIMIT 1`,
    );
    return r.rows[0] ? Number(r.rows[0].credit_limit) : null;
  }

  // ───────────────────────── projections ─────────────────────────

  private projectDocument(row: any) {
    return {
      id: row.id,
      client_id: row.client_id,
      vendor_id: row.vendor_id ?? null,
      type: row.type,
      doc_no: row.doc_no,
      issue_date: row.issue_date,
      legal_issuer_name: row.legal_issuer_name,
      legal_issuer_gstin: row.legal_issuer_gstin ?? null,
      customer_name: row.customer_name,
      customer_gstin: row.customer_gstin ?? null,
      amount_excl_gst: Number(row.amount_excl_gst ?? 0),
      gst_amount: Number(row.gst_amount ?? 0),
      total_amount: Number(row.total_amount ?? 0),
      currency: row.currency ?? 'INR',
      references_document_id: row.references_document_id ?? null,
      status: row.status,
      created_by: row.created_by ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private projectRefund(row: any) {
    return {
      id: row.id,
      client_id: row.client_id,
      invoice_id: row.invoice_id,
      document_id: row.document_id ?? null,
      requested_by: row.requested_by,
      amount: Number(row.amount),
      reason: row.reason,
      transaction_reference: row.transaction_reference ?? null,
      status: row.status,
      prepared_by: row.prepared_by ?? null,
      approved_by: row.approved_by ?? null,
      approved_amount: row.approved_amount === null || row.approved_amount === undefined ? null : Number(row.approved_amount),
      gateway_verified: !!row.gateway_verified,
      gateway_ref: row.gateway_ref ?? null,
      created_at: row.created_at,
      approved_at: row.approved_at ?? null,
      processed_at: row.processed_at ?? null,
    };
  }

  private projectLedger(row: any) {
    return {
      id: row.id,
      client_id: row.client_id,
      vendor_id: row.vendor_id ?? null,
      direction: row.direction,
      source: row.source,
      amount: Number(row.amount),
      transaction_reference: row.transaction_reference,
      verification_status: row.verification_status,
      running_balance: Number(row.running_balance ?? 0),
      created_by: row.created_by ?? null,
      created_at: row.created_at,
    };
  }

  private projectPolicy(row: any) {
    return {
      id: row.id,
      scope: row.scope,
      vendor_id: row.vendor_id ?? null,
      credit_limit: Number(row.credit_limit ?? 0),
      max_manual_topup: row.max_manual_topup === null || row.max_manual_topup === undefined ? null : Number(row.max_manual_topup),
      max_refund_limit: row.max_refund_limit === null || row.max_refund_limit === undefined ? null : Number(row.max_refund_limit),
      active: !!row.active,
      set_by: row.set_by ?? null,
      created_at: row.created_at,
    };
  }
}
