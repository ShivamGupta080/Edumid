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
  AdjustmentDto,
  ClosePeriodDto,
  CreateExpenseDto,
  DecideWithdrawalDto,
  EXPENSE_CATEGORIES,
  ProfitQuery,
  RequestWithdrawalDto,
  SettlementQuery,
  WITHDRAWAL_DECISIONS,
} from './settlement.dto';

/** Platform settings key carrying the Super Admin minimum payout threshold (C77). */
const MIN_PAYOUT_KEY = 'finance.settlement.min_payout_threshold';
const PERIOD_REGEX = /^[0-9]{4}-[0-9]{2}$/;

/**
 * C83 profit split — DOCUMENTED ASSUMPTION (accountant validation per PRS §6):
 * the C83 categories are grouped into DIRECT costs (production/shipping inputs:
 * materials, machinery maintenance, courier, packaging) and OPERATING expenses
 * (labour, electricity, other). The C83/C84 report wording only requires the two
 * buckets to be shown SEPARATELY with commissions and net profit; this split is a
 * reasonable accounting categorisation and is flagged for professional
 * validation, not an invented C83 rule.
 */
const DIRECT_COST_CATEGORIES = ['material', 'machinery', 'courier', 'packaging'];
const OPERATING_EXPENSE_CATEGORIES = ['labour', 'electricity', 'other'];

/**
 * Vendor Settlement + Vendor Expenses + Period Closing (PRS §3.10/§3.11
 * C77/C83/C85, reports C80/C84).
 *
 * C77/C83/C85 are implemented EXACTLY as approved — no invented thresholds,
 * categories, statuses or settlement mechanics:
 *  • C77  Super Admin defines settlement rules AND minimum payout thresholds.
 *         Each Vendor has a SEPARATE settlement ledger. Platform fees,
 *         commissions, refunds and adjustments are deducted BEFORE settlement;
 *         only VERIFIED ELIGIBLE funds are payable. Main Vendors request
 *         withdrawals; Sub Vendors request THROUGH their Main Vendor. Super
 *         Admin approves platform-level settlements and can HOLD disputed
 *         amounts. Reports show gross collections, deductions, net payable and
 *         history.
 *  • C83  Main/Sub Vendors record business expenses (the exact C83 categories),
 *         with amount, date, category, description and supporting document.
 *         Visible ONLY to that Vendor + authorised Super Admins; a Main Vendor
 *         CANNOT see a Sub Vendor's internal expenses. Expenses do NOT
 *         auto-change invoices/commissions/settlements. Profit reports show
 *         revenue, direct costs, operating expenses, commissions and net profit
 *         SEPARATELY. Entries + edits audited (append + soft delete only).
 *  • C85  Periods = financial year + month. Super Admin closes platform periods;
 *         Main Vendors close their own; Sub Vendors close theirs ONLY IF their
 *         Main Vendor enables it. Closed periods are READ-ONLY for ordinary
 *         users. Corrections are ADJUSTMENT ENTRIES — NEVER deletion or silent
 *         editing — each recording original transaction, reason, amount,
 *         requester, approver and timestamp. Reconciliation reports flag
 *         unmatched payments, gateway transactions, invoices, refunds and
 *         settlements. Reopening needs approval + audit.
 *
 * MIXED-ACTOR ISOLATION (C51 commission precedent): these routes are used by
 * Super Admin (platform), Main Vendor and Sub Vendor callers. Vendor tokens carry
 * `client: null`, so a ScopeGuard `@RequireScope('client')` would 403 them —
 * therefore NO scope decorator is declared and ALL tenant/authority rules are
 * enforced HERE, server-side, on the VERIFIED token role/claims. A body/query
 * vendor_id is NEVER trusted for scoping: a vendor caller is always pinned to
 * `user.vendor`, and only a Super Admin may pass a vendor_id filter.
 *
 * Sub-Vendor-close modelling (C85) — DOCUMENTED ASSUMPTION: the enabling flag
 * lives on the MAIN VENDOR's own period row in `financial_periods`
 * (scope='vendor', vendor_id = the Main Vendor, `allow_sub_vendor_close`). A Sub
 * Vendor may close its own period for month M only when its Main Vendor's period
 * row for M has allow_sub_vendor_close = TRUE. This is per-period, auditable and
 * scoped to exactly the Main Vendor that owns the Sub Vendor (no global switch).
 *
 * Withdrawal "verified eligible funds" gate (C77): a withdrawal is allowed only
 * when the vendor's settlement ledger net_payable for the period is > 0 and the
 * requested amount <= net_payable; the request stays `pending` until a Super
 * Admin decides. No invented settlement mechanics: approving a withdrawal does
 * NOT silently mutate the ledger here — the actual payout reduces the ledger
 * separately (settlement history), matching C77's "history" report.
 */
@Injectable()
export class SettlementService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /**
   * D-55: reject a malformed (non-UUID) path id BEFORE it reaches a uuid column
   * (pg `22P02 invalid input syntax for type uuid` surfaces as HTTP 500).
   * Byte-identical regex to the sibling module guards (malformed-id guard class).
   */
  private assertUuidId(id: string, code: string): void {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(String(id ?? ''))) throw new NotFoundException({ code });
  }

  /** A vendor caller is detected by the `vendor` claim (owner_vendor_id). */
  private isVendor(user: AuthedUser): boolean {
    return !!user?.vendor;
  }

  private assertVendor(user: AuthedUser): string {
    if (!this.isVendor(user)) {
      throw new ForbiddenException({
        code: 'VENDOR_ONLY',
        message: 'This action requires an authenticated Main or Sub Vendor (C77/C83/C85)',
      });
    }
    return user.vendor!;
  }

  private assertPeriod(period: string): void {
    if (!PERIOD_REGEX.test(period)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'period must be YYYY-MM' });
    }
  }

  /** Resolve a vendor's kind + parent (Main Vendor) from the `vendors` table. */
  private async resolveVendor(
    vendorId: string,
  ): Promise<{ id: string; kind: 'main_vendor' | 'sub_vendor'; parent_vendor_id: string | null }> {
    const res = await this.pool.query(
      `SELECT id, kind, parent_vendor_id FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
      [vendorId],
    );
    if (!res.rows.length) {
      throw new NotFoundException({ code: 'VENDOR_NOT_FOUND', message: 'Vendor not found' });
    }
    return {
      id: res.rows[0].id,
      kind: res.rows[0].kind === 'main_vendor' ? 'main_vendor' : 'sub_vendor',
      parent_vendor_id: res.rows[0].parent_vendor_id ?? null,
    };
  }

  /** Read the Super Admin-configured minimum payout threshold (C77, no default). */
  private async getMinPayoutThreshold(): Promise<number> {
    const res = await this.pool.query(
      `SELECT value FROM settings WHERE scope = 'platform' AND scope_id IS NULL AND key = $1`,
      [MIN_PAYOUT_KEY],
    );
    if (!res.rows.length) {
      throw new BadRequestException({
        code: 'THRESHOLD_NOT_CONFIGURED',
        message: 'Minimum payout threshold is not configured by Super Admin (C77)',
      });
    }
    const v = Number(res.rows[0].value);
    if (!Number.isFinite(v) || v < 0) {
      throw new BadRequestException({
        code: 'THRESHOLD_INVALID',
        message: 'Configured minimum payout threshold is invalid',
      });
    }
    return v;
  }

  /** Load the vendor's settlement ledger row for a period (C77), if present. */
  private async getLedger(vendorId: string, period: string) {
    const res = await this.pool.query(
      `SELECT id, vendor_id, period, gross_collections, deductions, net_payable, status, disputed_amount
         FROM vendor_settlement_ledgers WHERE vendor_id = $1 AND period = $2`,
      [vendorId, period],
    );
    return res.rows[0] ?? null;
  }

  // ────────────────────────────── C77 settlement ──────────────────────────────

  /**
   * GET /finance/settlement/ledger — the caller's vendor settlement ledger
   * (all periods, history included) or, for a Super Admin, the platform view
   * (all vendors) optionally narrowed by query.vendor_id. Reports show gross
   * collections, deductions, net payable and history (C77).
   */
  async ledger(user: AuthedUser, query: SettlementQuery) {
    if (this.isSuperAdmin(user)) {
      if (query.vendor_id) {
        const res = await this.pool.query(
          `SELECT id, vendor_id, period, gross_collections, deductions, net_payable, status, disputed_amount, updated_at
             FROM vendor_settlement_ledgers WHERE vendor_id = $1 ORDER BY period DESC`,
          [query.vendor_id],
        );
        return { data: { scope: 'platform', vendor_id: query.vendor_id, ledgers: res.rows } };
      }
      const res = await this.pool.query(
        `SELECT vendor_id, period, gross_collections, deductions, net_payable, status, disputed_amount, updated_at
           FROM vendor_settlement_ledgers ORDER BY period DESC, vendor_id`,
      );
      return { data: { scope: 'platform', ledgers: res.rows } };
    }
    const vendorId = this.assertVendor(user);
    const res = await this.pool.query(
      `SELECT id, vendor_id, period, gross_collections, deductions, net_payable, status, disputed_amount, updated_at
         FROM vendor_settlement_ledgers WHERE vendor_id = $1 ORDER BY period DESC`,
      [vendorId],
    );
    return { data: { scope: 'vendor', vendor_id: vendorId, ledgers: res.rows } };
  }

  /**
   * POST /finance/settlement/withdrawal — request a withdrawal (C77). Gates:
   *  • amount > 0 and the platform min payout threshold is configured (C77).
   *  • amount >= min_payout_threshold (C77 minimum payout).
   *  • only VERIFIED ELIGIBLE funds are payable: the vendor's settlement ledger
   *    net_payable for the period must be > 0 and amount <= net_payable.
   *  • Main Vendor → main_vendor_id NULL; Sub Vendor → main_vendor_id = its
   *    Main Vendor (C77 "Sub Vendors request through their Main Vendor").
   * The request is created `pending` and only a Super Admin decides (C77).
   */
  async requestWithdrawal(user: AuthedUser, dto: RequestWithdrawalDto) {
    const vendorId = this.assertVendor(user);
    this.assertPeriod(dto.period);
    if (!(dto.amount > 0)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'amount must be > 0' });
    }

    const threshold = await this.getMinPayoutThreshold();
    if (dto.amount < threshold) {
      throw new BadRequestException({
        code: 'BELOW_MIN_PAYOUT',
        message: `amount must be >= the minimum payout threshold (${threshold}) (C77)`,
      });
    }

    const ledger = await this.getLedger(vendorId, dto.period);
    if (!ledger || Number(ledger.net_payable) <= 0) {
      throw new BadRequestException({
        code: 'NO_ELIGIBLE_FUNDS',
        message: 'No verified eligible funds are payable for this period (C77)',
      });
    }
    if (dto.amount > Number(ledger.net_payable)) {
      throw new BadRequestException({
        code: 'EXCEEDS_ELIGIBLE',
        message: `amount must not exceed the verified eligible funds (${ledger.net_payable}) (C77)`,
      });
    }

    const vendor = await this.resolveVendor(vendorId);
    const mainVendorId = vendor.kind === 'sub_vendor' ? vendor.parent_vendor_id : null;

    const res = await this.pool.query(
      `INSERT INTO withdrawal_requests
         (vendor_id, main_vendor_id, requested_by, amount, min_payout_threshold, status)
       VALUES ($1, $2, $3, $4, $5, 'pending')
       RETURNING id, vendor_id, main_vendor_id, requested_by, amount, min_payout_threshold, status, created_at`,
      [vendorId, mainVendorId, user.sub, dto.amount, threshold],
    );
    return { data: res.rows[0] };
  }

  /**
   * GET /finance/settlement/withdrawals — pending/approved/paid/history (C77).
   * Super Admin sees ALL; a vendor sees ONLY its own requests. Optional
   * query.status / query.period filters are honoured within the caller's scope.
   */
  async withdrawals(user: AuthedUser, query: SettlementQuery) {
    const params: any[] = [];
    let where = 'WHERE 1=1';
    if (!this.isSuperAdmin(user)) {
      const vendorId = this.assertVendor(user);
      params.push(vendorId);
      where += ` AND vendor_id = $${params.length}`;
    } else if (query.vendor_id) {
      params.push(query.vendor_id);
      where += ` AND vendor_id = $${params.length}`;
    }
    if (query.status) {
      params.push(query.status);
      where += ` AND status = $${params.length}`;
    }
    if (query.period) {
      params.push(query.period);
      where += ` AND created_at::date::text LIKE $${params.length} || '-%'`;
    }
    const res = await this.pool.query(
      `SELECT id, vendor_id, main_vendor_id, requested_by, amount, min_payout_threshold,
              status, disputed_amount, approved_by, rejected_reason, created_at, decided_at
         FROM withdrawal_requests ${where} ORDER BY created_at DESC`,
      params,
    );
    return { data: { requests: res.rows } };
  }

  /**
   * POST /finance/settlement/:id/decide — Super Admin approves / rejects / holds
   * disputed amounts (C77). ONLY a Super Admin decides platform-level
   * settlements. A decided request cannot be re-decided (append-only decision).
   *   approve → status 'approved', approved_by + decided_at.
   *   reject  → status 'rejected', rejected_reason, approved_by + decided_at.
   *   hold    → status 'held', disputed_amount (defaults to the full amount),
   *             approved_by + decided_at (C77 hold disputed amounts).
   */
  async decideWithdrawal(user: AuthedUser, id: string, dto: DecideWithdrawalDto) {
    if (!this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'SUPER_ADMIN_ONLY',
        message: 'Only a Super Admin approves or holds settlements (C77)',
      });
    }
    // D-55 (malformed-`:id` guard class): a non-UUID path id reaching the uuid
    // column `withdrawal_requests.id` raises pg 22P02 → HTTP 500. Reject before
    // any query; placed AFTER the Super-Admin 403 so authority outranks the id.
    this.assertUuidId(id, 'WITHDRAWAL_NOT_FOUND');
    if (!WITHDRAWAL_DECISIONS.includes(dto.decision)) {
      throw new BadRequestException({ code: 'VALIDATION', message: `decision must be one of ${WITHDRAWAL_DECISIONS.join(', ')}` });
    }
    const found = await this.pool.query(
      `SELECT id, vendor_id, amount, status FROM withdrawal_requests WHERE id = $1`,
      [id],
    );
    if (!found.rows.length) {
      throw new NotFoundException({ code: 'WITHDRAWAL_NOT_FOUND', message: 'Withdrawal request not found' });
    }
    if (found.rows[0].status !== 'pending') {
      throw new BadRequestException({
        code: 'ALREADY_DECIDED',
        message: 'Withdrawal request has already been decided',
      });
    }

    const amount = Number(found.rows[0].amount);
    if (dto.decision === 'approve') {
      const res = await this.pool.query(
        `UPDATE withdrawal_requests SET status = 'approved', approved_by = $1, decided_at = now()
          WHERE id = $2 RETURNING id, vendor_id, amount, status, approved_by, decided_at`,
        [user.sub, id],
      );
      return { data: res.rows[0] };
    }
    if (dto.decision === 'reject') {
      if (!dto.reason) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'reason is required to reject a withdrawal' });
      }
      const res = await this.pool.query(
        `UPDATE withdrawal_requests SET status = 'rejected', approved_by = $1, rejected_reason = $2, decided_at = now()
          WHERE id = $3 RETURNING id, vendor_id, amount, status, approved_by, rejected_reason, decided_at`,
        [user.sub, dto.reason, id],
      );
      return { data: res.rows[0] };
    }
    // hold
    const disputed = dto.disputed_amount && dto.disputed_amount > 0 ? dto.disputed_amount : amount;
    const res = await this.pool.query(
      `UPDATE withdrawal_requests SET status = 'held', approved_by = $1, disputed_amount = $2, decided_at = now()
        WHERE id = $3 RETURNING id, vendor_id, amount, status, disputed_amount, approved_by, decided_at`,
      [user.sub, disputed, id],
    );
    return { data: res.rows[0] };
  }

  // ────────────────────────────── C83 expenses ──────────────────────────────

  /**
   * POST /finance/expenses — a Main/Sub Vendor records a business expense (C83).
   * Category MUST be one of the approved C83 categories and amount > 0. The
   * expense is created for the caller's OWN vendor (vendor_id = user.vendor,
   * never trusted from the body) and NEVER auto-changes invoices/commissions/
   * settlements (C83). Sub Vendor expenses carry main_vendor_id = their Main
   * Vendor for reporting, but are NOT visible to that Main Vendor (C83/C84).
   */
  async createExpense(user: AuthedUser, dto: CreateExpenseDto) {
    const vendorId = this.assertVendor(user);
    if (!(EXPENSE_CATEGORIES as readonly string[]).includes(dto.category)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `category must be one of ${EXPENSE_CATEGORIES.join(', ')} (C83)`,
      });
    }
    if (!(dto.amount > 0)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'amount must be > 0' });
    }
    const vendor = await this.resolveVendor(vendorId);
    const mainVendorId = vendor.kind === 'sub_vendor' ? vendor.parent_vendor_id : null;

    // One transaction: the expense row and its audit_events row commit together
    // (or not at all). audit_events is append-only by construction (C6 trigger,
    // AuditService contract) — same columns as AuditService.write().
    const conn = await this.pool.connect();
    try {
      await conn.query('BEGIN');
      const res = await conn.query(
        `INSERT INTO vendor_expenses (vendor_id, main_vendor_id, category, amount, exp_date, description, document_url, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id, vendor_id, main_vendor_id, category, amount, exp_date, description, document_url, created_by, created_at`,
        [vendorId, mainVendorId, dto.category, dto.amount, dto.exp_date, dto.description ?? null, dto.document_url ?? null, user.sub],
      );
      const expense = res.rows[0];
      // Non-sensitive payload only: no description free text, no document URL.
      await conn.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1, $2, $3, $4, $5::jsonb)`,
        [
          user.sub,
          'finance.expense_recorded',
          `vendor_expense:${expense.id}`,
          `vendor:${vendorId}`,
          JSON.stringify({ vendor_id: vendorId, category: dto.category, amount: dto.amount, exp_date: dto.exp_date }),
        ],
      );
      await conn.query('COMMIT');
      return { data: expense };
    } catch (e) {
      try { await conn.query('ROLLBACK'); } catch (_) { /* already rolled back */ }
      throw e;
    } finally {
      conn.release();
    }
  }

  /**
   * GET /finance/expenses — ONLY that Vendor + authorised Super Admins (C83).
   * C83/C84: a Main Vendor CANNOT see a Sub Vendor's internal expenses. Enforced
   * by PINNING a vendor caller to vendor_id = user.vendor (equality, no
   * cross-vendor leak); a Main Vendor therefore sees ONLY its own rows and never
   * a Sub Vendor's. Super Admin sees all, optionally narrowed by query.vendor_id.
   */
  async listExpenses(user: AuthedUser, query: SettlementQuery) {
    if (this.isSuperAdmin(user)) {
      const params: any[] = [];
      let where = 'WHERE deleted_at IS NULL';
      if (query.vendor_id) {
        params.push(query.vendor_id);
        where += ` AND vendor_id = $${params.length}`;
      }
      const res = await this.pool.query(
        `SELECT id, vendor_id, main_vendor_id, category, amount, exp_date, description, document_url, created_by, created_at
           FROM vendor_expenses ${where} ORDER BY exp_date DESC`,
        params,
      );
      return { data: { expenses: res.rows } };
    }
    // Vendor caller: pinned to their OWN vendor_id — never a Sub Vendor's rows.
    const vendorId = this.assertVendor(user);
    const res = await this.pool.query(
      `SELECT id, vendor_id, main_vendor_id, category, amount, exp_date, description, document_url, created_by, created_at
         FROM vendor_expenses WHERE vendor_id = $1 AND deleted_at IS NULL ORDER BY exp_date DESC`,
      [vendorId],
    );
    return { data: { scope: 'vendor', vendor_id: vendorId, expenses: res.rows } };
  }

  // ────────────────────────────── C85 periods ──────────────────────────────

  /**
   * POST /finance/periods/:period/close — close a period (C85).
   *  • Super Admin  → scope='platform', vendor_id NULL (platform period).
   *  • Main Vendor  → scope='vendor', vendor_id = self; may set
   *    `allow_sub_vendor_close` so its Sub Vendors can close their own.
   *  • Sub Vendor   → scope='vendor', vendor_id = self, ONLY if its Main
   *    Vendor's period row for the month has allow_sub_vendor_close = TRUE.
   * Closed periods are READ-ONLY for ordinary users (C85); corrections are
   * adjustment entries only.
   */
  async closePeriod(user: AuthedUser, period: string, dto: ClosePeriodDto) {
    this.assertPeriod(period);

    if (this.isSuperAdmin(user)) {
      return this.upsertClosedPeriod({ scope: 'platform', vendorId: null, period, closedBy: user.sub, allowSubClose: false });
    }

    const vendorId = this.assertVendor(user);
    const vendor = await this.resolveVendor(vendorId);

    if (vendor.kind === 'main_vendor') {
      const allowSub = dto.allow_sub_vendor_close === 'true';
      return this.upsertClosedPeriod({
        scope: 'vendor',
        vendorId,
        period,
        closedBy: user.sub,
        allowSubClose: allowSub,
      });
    }

    // Sub Vendor — only if its Main Vendor enabled it (C85).
    if (!vendor.parent_vendor_id) {
      throw new ForbiddenException({
        code: 'NO_MAIN_VENDOR',
        message: 'Sub Vendor has no Main Vendor; cannot close a period (C85)',
      });
    }
    const main = await this.pool.query(
      `SELECT allow_sub_vendor_close FROM financial_periods
        WHERE scope = 'vendor' AND vendor_id = $1 AND period = $2`,
      [vendor.parent_vendor_id, period],
    );
    if (!main.rows.length || !main.rows[0].allow_sub_vendor_close) {
      throw new ForbiddenException({
        code: 'SUB_CLOSE_NOT_ENABLED',
        message: 'Your Main Vendor has not enabled Sub Vendor period closing for this period (C85)',
      });
    }
    return this.upsertClosedPeriod({ scope: 'vendor', vendorId, period, closedBy: user.sub, allowSubClose: false });
  }

  private async upsertClosedPeriod(opts: {
    scope: 'platform' | 'vendor';
    vendorId: string | null;
    period: string;
    closedBy: string;
    allowSubClose: boolean;
  }) {
    const { scope, vendorId, period, closedBy, allowSubClose } = opts;
    const existing = await this.pool.query(
      `SELECT id, is_closed FROM financial_periods WHERE scope = $1 AND vendor_id IS NOT DISTINCT FROM $2::uuid AND period = $3`,
      [scope, vendorId, period],
    );
    if (existing.rows.length && existing.rows[0].is_closed) {
      throw new BadRequestException({ code: 'ALREADY_CLOSED', message: 'This period is already closed (C85)' });
    }
    if (existing.rows.length) {
      const res = await this.pool.query(
        `UPDATE financial_periods
            SET is_closed = TRUE, closed_by = $1, closed_at = now(),
                allow_sub_vendor_close = $2
          WHERE id = $3
          RETURNING id, period, scope, vendor_id, allow_sub_vendor_close, is_closed, closed_by, closed_at`,
        [closedBy, allowSubClose, existing.rows[0].id],
      );
      return { data: res.rows[0] };
    }
    const res = await this.pool.query(
      `INSERT INTO financial_periods (period, scope, vendor_id, allow_sub_vendor_close, is_closed, closed_by, closed_at)
       VALUES ($1, $2, $3, $4, TRUE, $5, now())
       RETURNING id, period, scope, vendor_id, allow_sub_vendor_close, is_closed, closed_by, closed_at`,
      [period, scope, vendorId, allowSubClose, closedBy],
    );
    return { data: res.rows[0] };
  }

  /**
   * POST /finance/periods/:period/adjust — an ADJUSTMENT ENTRY correcting a
   * closed period (C85). APPEND-ONLY: this is the ONLY sanctioned way to change a
   * closed period — NEVER deletion or silent editing. Records the original
   * transaction, reason, signed amount, requester (caller) and optional approver.
   * A vendor adjusts its OWN period (scope='vendor', vendor_id=self); a Super
   * Admin adjusts the platform period (scope='platform', vendor_id NULL).
   */
  async adjustPeriod(user: AuthedUser, period: string, dto: AdjustmentDto) {
    this.assertPeriod(period);
    if (!dto.original_transaction?.trim() || !dto.reason?.trim()) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'original_transaction and reason are required (C85)',
      });
    }
    if (Number(dto.amount) === 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'amount must be non-zero (C85)' });
    }

    let scope: 'platform' | 'vendor';
    let vendorId: string | null = null;
    if (this.isSuperAdmin(user)) {
      scope = 'platform';
    } else {
      scope = 'vendor';
      vendorId = this.assertVendor(user);
    }
    const approverId = dto.approver_id ?? (this.isSuperAdmin(user) ? user.sub : null);

    const res = await this.pool.query(
      `INSERT INTO adjustment_entries (period, scope, vendor_id, original_transaction, reason, amount, requester_id, approver_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, period, scope, vendor_id, original_transaction, reason, amount, requester_id, approver_id, created_at`,
      [period, scope, vendorId, dto.original_transaction.trim(), dto.reason.trim(), dto.amount, user.sub, approverId],
    );
    return { data: res.rows[0] };
  }

  /**
   * GET /finance/periods/:period/reconcile — reconciliation report (C85) flagging
   * UNMATCHED payments, gateway transactions, invoices, refunds and settlements.
   * Informational: each section is read defensively (a not-yet-existing table
   * yields `unavailable` rather than failing the report) and scoped to the
   * caller (vendor → own; Super Admin → platform, optional vendor_id).
   */
  async reconcile(user: AuthedUser, period: string, query: SettlementQuery) {
    this.assertPeriod(period);
    const vendorId = this.isSuperAdmin(user) ? (query.vendor_id ?? null) : this.assertVendor(user);
    const scope = this.isSuperAdmin(user) ? 'platform' : 'vendor';

    const report: any = { period, scope, vendor_id: vendorId ?? null, sections: {} };

    // Payments: unmatched = successful payments with no verified_at / no invoice match.
    report.sections.payments = await this.safe(() => this.reconcilePayments(vendorId, period));
    // Gateway transactions: webhook events not processed / with no matched payment.
    report.sections.gateway = await this.safe(() => this.reconcileGateway(vendorId, period));
    // Invoices: issued invoices with no successful payment (unmatched).
    report.sections.invoices = await this.safe(() => this.reconcileInvoices(vendorId, period));
    // Refunds: credit notes with no matching reversal/payment.
    report.sections.refunds = await this.safe(() => this.reconcileRefunds(vendorId, period));
    // Settlements: ledger gross_collections vs verified payments (mismatch flag).
    report.sections.settlements = await this.safe(() => this.reconcileSettlements(vendorId, period));

    return { data: report };
  }

  private async safe(fn: () => Promise<any>): Promise<any> {
    try {
      return await fn();
    } catch (e: any) {
      // Table/column not yet in the schema → report unavailable, not a hard fail.
      return { unavailable: true, reason: e?.message ?? 'unknown' };
    }
  }

  private async reconcilePayments(vendorId: string | null, period: string) {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND c.owner_vendor_id = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE p.status = 'successful' AND p.verified_at IS NULL)::int AS unmatched_verified,
              count(*) FILTER (WHERE p.status = 'successful' AND p.gateway_ref IS NULL)::int AS unmatched_gateway_ref,
              count(*) FILTER (WHERE p.status IN ('initiated','pending'))::int AS pending
         FROM payments p
         JOIN invoices i ON i.id = p.invoice_id
         JOIN clients c ON c.id = i.client_id
        WHERE 1=1 ${scope}`,
      params,
    );
    return res.rows[0];
  }

  private async reconcileGateway(vendorId: string | null, period: string) {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND c.owner_vendor_id = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE pe.status <> 'processed')::int AS unmatched,
              count(*) FILTER (WHERE pe.status = 'flagged')::int AS flagged
         FROM payment_events pe
         LEFT JOIN payments p ON p.gateway_event_ref = pe.event_id
         LEFT JOIN invoices i ON i.id = p.invoice_id
         LEFT JOIN clients c ON c.id = i.client_id
        WHERE 1=1 ${scope}`,
      params,
    );
    return res.rows[0];
  }

  private async reconcileInvoices(vendorId: string | null, period: string) {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND c.owner_vendor_id = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE i.status = 'issued' AND NOT EXISTS (
                 SELECT 1 FROM payments p WHERE p.invoice_id = i.id AND p.status = 'successful'))::int AS unmatched
         FROM invoices i JOIN clients c ON c.id = i.client_id
        WHERE 1=1 ${scope}`,
      params,
    );
    return res.rows[0];
  }

  private async reconcileRefunds(vendorId: string | null, period: string) {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND c.owner_vendor_id = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT count(*)::int AS total,
              count(*) FILTER (WHERE i.status = 'issued')::int AS issued_unmatched
         FROM invoices i JOIN clients c ON c.id = i.client_id
        WHERE i.kind = 'credit_note' ${scope}`,
      params,
    );
    return res.rows[0];
  }

  private async reconcileSettlements(vendorId: string | null, period: string) {
    const params: any[] = [period];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND l.vendor_id = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT l.period, l.vendor_id, l.gross_collections, l.deductions, l.net_payable, l.status,
              (l.net_payable <> (l.gross_collections - l.deductions)) AS mismatch
         FROM vendor_settlement_ledgers l
        WHERE l.period = $1 ${scope}`,
      params,
    );
    return { rows: res.rows };
  }

  // ────────────────────────────── C83/C84 profit ──────────────────────────────

  /**
   * GET /finance/profit — C83 profit report: revenue, direct costs, operating
   * expenses, commissions and net profit SEPARATELY, scoped to the caller
   * (vendor → own; Super Admin → platform, optional query.vendor_id). Revenue is
   * the vendor's verified gross collections (C77 ledger); expenses are the
   * vendor's own C83 records split DIRECT vs OPERATING; commissions are the
   * vendor's Sales Person commissions (C71). net_profit = revenue − direct costs
   * − operating expenses − commissions.
   */
  async profit(user: AuthedUser, query: ProfitQuery) {
    const vendorId = this.isSuperAdmin(user) ? (query.vendor_id ?? null) : this.assertVendor(user);
    let periodFilter: string | null = null;
    if (query.period) {
      this.assertPeriod(query.period);
      periodFilter = query.period;
    }
    const scope = this.isSuperAdmin(user) ? 'platform' : 'vendor';

    const revenue = await this.revenue(vendorId, periodFilter);
    const expenses = await this.expenseBreakdown(vendorId, periodFilter);
    const commissions = await this.commissions(vendorId, periodFilter);

    const directCosts = expenses.direct;
    const operatingExpenses = expenses.operating;
    const netProfit = revenue - directCosts - operatingExpenses - commissions;

    return {
      data: {
        scope,
        vendor_id: vendorId ?? null,
        revenue,
        direct_costs: directCosts,
        operating_expenses: operatingExpenses,
        commissions,
        net_profit: netProfit,
      },
    };
  }

  private async revenue(vendorId: string | null, period: string | null): Promise<number> {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND l.vendor_id = $${params.length}`;
    }
    let periodClause = '';
    if (period) {
      params.push(period);
      periodClause = ` AND l.period = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(l.gross_collections), 0)::float AS revenue
         FROM vendor_settlement_ledgers l WHERE 1=1 ${scope} ${periodClause}`,
      params,
    );
    return Number(res.rows[0]?.revenue ?? 0);
  }

  private async expenseBreakdown(vendorId: string | null, period: string | null): Promise<{ direct: number; operating: number }> {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND vendor_id = $${params.length}`;
    }
    let periodClause = '';
    if (period) {
      params.push(`${period}-01`);
      params.push(`${period}-31`);
      periodClause = ` AND exp_date BETWEEN $${params.length - 1} AND $${params.length}`;
    }
    const direct = DIRECT_COST_CATEGORIES.map((_, i) => `$${params.length + i + 1}`).join(',');
    const operating = OPERATING_EXPENSE_CATEGORIES.map((_, i) => `$${params.length + DIRECT_COST_CATEGORIES.length + i + 1}`).join(',');
    params.push(...DIRECT_COST_CATEGORIES, ...OPERATING_EXPENSE_CATEGORIES);
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(amount) FILTER (WHERE category IN (${direct})), 0)::float AS direct,
              COALESCE(SUM(amount) FILTER (WHERE category IN (${operating})), 0)::float AS operating
         FROM vendor_expenses WHERE deleted_at IS NULL ${scope} ${periodClause}`,
      params,
    );
    return { direct: Number(res.rows[0]?.direct ?? 0), operating: Number(res.rows[0]?.operating ?? 0) };
  }

  private async commissions(vendorId: string | null, period: string | null): Promise<number> {
    const params: any[] = [];
    let scope = '';
    if (vendorId) {
      params.push(vendorId);
      scope = ` AND sp.vendor_id = $${params.length}`;
    }
    let periodClause = '';
    if (period) {
      params.push(period);
      periodClause = ` AND to_char(oc.computed_at, 'YYYY-MM') = $${params.length}`;
    }
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(oc.commission_amount), 0)::float AS commissions
         FROM order_commissions oc
         JOIN sales_persons sp ON sp.id = oc.sales_person_id
        WHERE oc.status <> 'reversed' ${scope} ${periodClause}`,
      params,
    );
    return Number(res.rows[0]?.commissions ?? 0);
  }
}
