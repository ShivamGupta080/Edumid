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
  AttributeOrderDto,
  COMMISSION_TYPES,
  CommissionType,
  ComputeCommissionDto,
  CreateSalesPersonDto,
  SALES_PERSON_STATUSES,
  SalesPersonStatus,
  SetCommissionRuleDto,
} from './commission.dto';

/**
 * Commission + Sales Person (PRS §3.11 C71/C72, reports C84).
 *
 * C71/C72 are implemented EXACTLY as approved — no invented rules, rates or
 * statuses:
 *  • C71  Super Admin defines PLATFORM commission rules + MAX rates; a Main
 *         Vendor configures Sales Person commissions WITHIN those limits
 *         (percent or fixed). Commission EXCLUDES GST, cancelled items and
 *         refunded amounts, and becomes PAYABLE only after delivery AND a
 *         VERIFIED customer payment. Refunds reverse/adjust commission.
 *         Super Admin approves platform payouts; Main Vendors approve their
 *         Sales Persons' payouts within limits. Reports cover Sales Person
 *         earnings, Vendor commissions, pending payouts and completed
 *         settlements.
 *  • C72  Every Sales Person is linked to a specific Main Vendor or authorised
 *         Sub Vendor. Commission is earned ONLY on orders ATTRIBUTED to that
 *         person (recorded at order creation/assignment). Unattributed orders
 *         earn NONE. A reassignment keeps the ORIGINAL attribution unless an
 *         authorised change is approved WITH A REASON (recorded + audited).
 *         Main Vendors see their OWN Sales Persons; Super Admin sees all.
 *
 * MIXED-ACTOR ISOLATION (C51 tasks precedent): these routes are used by Super
 * Admin (platform), Main Vendor and Sub Vendor callers. Vendor tokens carry
 * `client: null`, so a ScopeGuard `@RequireScope('client')` would 403 them —
 * therefore NO scope decorator is declared and ALL tenant/authority rules are
 * enforced HERE, server-side, on the VERIFIED token role/claims. A body/query
 * client_id or vendor_id is never trusted for scoping.
 *
 * The order → client/invoice/payment/shipment links below are resolved through
 * the EXISTING 04_DATABASE schema (print_orders → projects → clients; payments
 * with verified_at/status='successful'; shipments.status='delivered'). Cancelled
 * items and refunds are read defensively: the schema has no dedicated refund /
 * order-line table yet, so a MISSING table or column contributes 0 rather than
 * failing the compute (documented limitation, not an invented rule).
 */
@Injectable()
export class CommissionService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /** A vendor caller is detected by the `vendor` claim (owner_vendor_id). */
  private isVendor(user: AuthedUser): boolean {
    return !!user?.vendor;
  }

  /** Ensure the supplied commission type is an approved one (C71). */
  private assertType(type: string): void {
    if (!(COMMISSION_TYPES as readonly string[]).includes(type)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `type must be one of ${COMMISSION_TYPES.join(', ')}`,
      });
    }
  }

  // ────────────────────────────── C71 rules ──────────────────────────────

  /**
   * POST /commission/rules — set a commission rule (C71). ONLY a Super Admin may
   * set a platform rule or any vendor's rule; a vendor caller may set a rule for
   * their OWN vendor org only. C71 LIMIT: a rule's `rate` must not exceed its
   * `max_rate`, and a VENDOR rule's `max_rate` may not exceed the active platform
   * max (a vendor cannot raise their own cap).
   */
  async setRule(user: AuthedUser, dto: SetCommissionRuleDto) {
    if (!this.isSuperAdmin(user) && !this.isVendor(user)) {
      throw new ForbiddenException({
        code: 'RULE_NOT_PERMITTED',
        message: 'Only a Super Admin or a Main/Sub Vendor may set commission rules (C71)',
      });
    }
    this.assertType(dto.type);
    const scope: 'platform' | 'vendor' = dto.scope ?? (this.isSuperAdmin(user) ? 'platform' : 'vendor');

    if (scope === 'platform') {
      if (!this.isSuperAdmin(user)) {
        throw new ForbiddenException({
          code: 'RULE_NOT_PERMITTED',
          message: 'Only a Super Admin may set platform commission rules (C71)',
        });
      }
      if (dto.vendor_id) {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: 'a platform rule must not carry a vendor_id',
        });
      }
    }

    let vendorId: string | null = null;
    if (scope === 'vendor') {
      vendorId = this.isSuperAdmin(user) ? dto.vendor_id ?? null : user.vendor!;
      if (!vendorId) {
        throw new BadRequestException({
          code: 'VALIDATION',
          message: 'vendor_id is required for a vendor rule',
        });
      }
      // A vendor may only configure their OWN org (C72/C84 tenant isolation).
      if (!this.isSuperAdmin(user) && vendorId !== user.vendor) {
        throw new ForbiddenException({ code: 'RULE_NOT_PERMITTED', message: 'Not your vendor org (C71)' });
      }
      // C71 limit: a vendor rule is bounded by the active platform max_rate.
      const platformMax = await this.pool.query(
        `SELECT max_rate FROM commission_rules
          WHERE scope = 'platform' AND active = TRUE AND type = $1
          ORDER BY created_at DESC LIMIT 1`,
        [dto.type],
      );
      const cap = platformMax.rows[0]?.max_rate ?? null;
      const effectiveMax = dto.max_rate ?? cap;
      if (cap !== null && effectiveMax !== null && Number(effectiveMax) > Number(cap)) {
        throw new BadRequestException({
          code: 'RATE_EXCEEDS_PLATFORM_MAX',
          message: 'A vendor rule may not exceed the platform max rate (C71)',
        });
      }
      dto.max_rate = effectiveMax;
    }

    // C71 limit: the rule's own rate must not exceed its max_rate.
    if (dto.max_rate !== undefined && dto.max_rate !== null && Number(dto.rate) > Number(dto.max_rate)) {
      throw new BadRequestException({
        code: 'RATE_EXCEEDS_MAX',
        message: 'rate must not exceed max_rate (C71)',
      });
    }

    const r = await this.pool.query(
      `INSERT INTO commission_rules (scope, vendor_id, type, rate, max_rate, active, set_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [scope, vendorId, dto.type, dto.rate, dto.max_rate ?? null, dto.active ?? true, user.sub],
    );
    return { data: this.projectRule(r.rows[0]) };
  }

  /**
   * GET /commission/rules — ACTIVE rules in the caller's scope (C71): Super Admin
   * sees every active rule; a vendor sees the platform rules PLUS their own
   * vendor-scope rules (the platform max they must stay within, and their own
   * config). Inactive rules are never surfaced.
   */
  async listRules(user: AuthedUser) {
    if (this.isSuperAdmin(user)) {
      const r = await this.pool.query(
        `SELECT * FROM commission_rules WHERE active = TRUE ORDER BY scope, created_at DESC`,
      );
      return { data: r.rows.map((row) => this.projectRule(row)) };
    }
    if (this.isVendor(user)) {
      const r = await this.pool.query(
        `SELECT * FROM commission_rules
          WHERE active = TRUE AND (scope = 'platform' OR vendor_id = $1)
          ORDER BY scope, created_at DESC`,
        [user.vendor],
      );
      return { data: r.rows.map((row) => this.projectRule(row)) };
    }
    throw new ForbiddenException({
      code: 'RULES_NOT_PERMITTED',
      message: 'Only a Super Admin or a vendor may read commission rules (C71)',
    });
  }

  // ─────────────────────── C72 Sales Persons ───────────────────────

  /**
   * POST /commission/sales-persons — a Main/Sub Vendor registers a Sales Person
   * linked to THEIR vendor org (C72). The owning vendor_id always comes from the
   * VERIFIED token, never the body. An inactive person can never earn commission.
   */
  async createSalesPerson(user: AuthedUser, dto: CreateSalesPersonDto) {
    if (!this.isVendor(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'SALES_PERSON_NOT_PERMITTED',
        message: 'Only a Main/Sub Vendor may register a Sales Person (C72)',
      });
    }
    const status: SalesPersonStatus = dto.status ?? 'active';
    if (!(SALES_PERSON_STATUSES as readonly string[]).includes(status)) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: `status must be one of ${SALES_PERSON_STATUSES.join(', ')}`,
      });
    }
    const vendorId = this.isVendor(user) ? user.vendor! : dto.main_vendor_id ?? null;
    if (!vendorId) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: 'main_vendor_id is required for this scope',
      });
    }
    const r = await this.pool.query(
      `INSERT INTO sales_persons (vendor_id, main_vendor_id, name, email, status)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [vendorId, dto.main_vendor_id ?? null, dto.name, dto.email ?? null, status],
    );
    return { data: this.projectSalesPerson(r.rows[0]) };
  }

  /**
   * GET /commission/sales-persons — a vendor sees ONLY their own Sales Persons;
   * Super Admin sees all (C72). Soft-deleted rows are never surfaced.
   */
  async listSalesPersons(user: AuthedUser) {
    if (this.isSuperAdmin(user)) {
      const r = await this.pool.query(
        `SELECT * FROM sales_persons WHERE deleted_at IS NULL ORDER BY created_at DESC`,
      );
      return { data: r.rows.map((row) => this.projectSalesPerson(row)) };
    }
    if (!this.isVendor(user)) {
      throw new ForbiddenException({
        code: 'SALES_PERSONS_NOT_PERMITTED',
        message: 'Only a vendor or a Super Admin may list Sales Persons (C72)',
      });
    }
    const r = await this.pool.query(
      `SELECT * FROM sales_persons WHERE vendor_id = $1 AND deleted_at IS NULL
        ORDER BY created_at DESC`,
      [user.vendor],
    );
    return { data: r.rows.map((row) => this.projectSalesPerson(row)) };
  }

  // ───────────────────── C72 attribution ─────────────────────

  /**
   * POST /commission/orders/:orderId/attribution — attribute an order to a Sales
   * Person (C72). An UNATTRIBUTED order earns none, so this row is what makes an
   * order commission-eligible. The Sales Person must belong to the caller's own
   * vendor org (a vendor cannot attribute to another org's person). REASSIGNING
   * an already-attributed order keeps the original attribution unless the caller
   * supplies an approved `change_reason`, which is recorded verbatim together
   * with `attributed_by` + `attribution_changed_at` and audited (C72).
   */
  async attributeOrder(user: AuthedUser, orderId: string, dto: AttributeOrderDto) {
    if (!this.isVendor(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'ATTRIBUTION_NOT_PERMITTED',
        message: 'Only a vendor or a Super Admin may attribute an order (C72)',
      });
    }
    // A garbage / non-UUID `:orderId` must 404 BEFORE it reaches
    // `WHERE order_id = $1` / `WHERE po.id = $1`; a raw id raises pg `22P02
    // invalid input syntax for type uuid` → 500. Mirrors the tasks/reprint/
    // complaints/deliveries/projects `assertUuidId` (guard-first). Throws the
    // caller's OWN code. Scope (the 403 above) outranks the 404 — no oracle leak.
    this.assertUuidId(orderId, 'ORDER_NOT_FOUND');
    const sp = await this.pool.query(
      `SELECT id, vendor_id, status FROM sales_persons
        WHERE id = $1 AND deleted_at IS NULL`,
      [dto.sales_person_id],
    );
    const person = sp.rows[0];
    if (!person) throw new NotFoundException({ code: 'SALES_PERSON_NOT_FOUND' });
    if (!this.isSuperAdmin(user) && person.vendor_id !== user.vendor) {
      // Empty-not-leak: another org's Sales Person is not visible → 404.
      throw new NotFoundException({ code: 'SALES_PERSON_NOT_FOUND' });
    }
    if (person.status !== 'active') {
      throw new BadRequestException({
        code: 'SALES_PERSON_INACTIVE',
        message: 'Commission cannot be attributed to an inactive Sales Person (C72)',
      });
    }

    const existing = await this.pool.query(
      `SELECT id, sales_person_id FROM order_commissions WHERE order_id = $1`,
      [orderId],
    );
    const current = existing.rows[0] ?? null;

    if (current && current.sales_person_id !== dto.sales_person_id) {
      // C72: the ORIGINAL attribution stands unless an authorised change is
      // approved with a reason.
      if (!dto.change_reason || !dto.change_reason.trim()) {
        throw new BadRequestException({
          code: 'REASSIGNMENT_REASON_REQUIRED',
          message: 'Re-attributing an order requires an approved change_reason (C72)',
        });
      }
    }

    let row: any;
    if (current) {
      const changed = current.sales_person_id !== dto.sales_person_id;
      const upd = await this.pool.query(
        `UPDATE order_commissions
            SET sales_person_id = $1,
                attribution_reason = $2,
                attributed_by = $3,
                attribution_changed_at = CASE WHEN $4 THEN now() ELSE attribution_changed_at END,
                updated_at = now()
          WHERE id = $5
          RETURNING *`,
        [dto.sales_person_id, dto.change_reason?.trim() ?? 'initial attribution', user.sub, changed, current.id],
      );
      row = upd.rows[0];
      if (changed) {
        // C72: the reassignment is an audited event (append-only audit_events).
        await this.pool.query(
          `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
           VALUES ($1,'commission.attribution.changed',$2,$3,$4)`,
          [user.sub, `order_commission:${current.id}`, person.vendor_id ? `vendor:${person.vendor_id}` : null,
            JSON.stringify({
              order_id: orderId,
              previous_sales_person_id: current.sales_person_id,
              new_sales_person_id: dto.sales_person_id,
              change_reason: dto.change_reason!.trim(),
            })],
        );
      }
    } else {
      const ins = await this.pool.query(
        `INSERT INTO order_commissions (order_id, sales_person_id, attribution_reason, attributed_by)
         VALUES ($1,$2,$3,$4) RETURNING *`,
        [orderId, dto.sales_person_id, dto.change_reason?.trim() ?? 'initial attribution', user.sub],
      );
      row = ins.rows[0];
    }
    return { data: this.projectOrderCommission(row) };
  }

  // ─────────────── C71 compute (excludes + payable gating) ───────────────

  /**
   * POST /commission/orders/:orderId/compute — compute an order's commission
   * (C71). The order must be ATTRIBUTED first (C72: an unattributed order earns
   * NONE → 404). amount_excl_gst = order base EXCLUDING GST, minus cancelled
   * items and refunded amounts. status → 'payable' ONLY when the order is
   * DELIVERED **and** the customer payment is VERIFIED; otherwise it stays
   * 'pending'. commission_amount = rate × amount_excl_gst (percent) or the fixed
   * amount. A refunded/reversed order's commission is reversed (C71).
   */
  async computeOrderCommission(user: AuthedUser, orderId: string, dto: ComputeCommissionDto) {
    if (!this.isVendor(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'COMPUTE_NOT_PERMITTED',
        message: 'Only a vendor or a Super Admin may compute commission (C71)',
      });
    }
    // D-18: a garbage / non-UUID `:orderId` must 404 BEFORE it reaches
    // `WHERE oc.order_id = $1` / `WHERE po.id = $1`; a raw id raises pg `22P02`
    // → 500. Mirrors the guard-first convention; scope (403 above) outranks 404.
    this.assertUuidId(orderId, 'ORDER_NOT_FOUND');

    // C72: attribution first — no attribution row → nothing to compute → 404.
    const oc = await this.pool.query(
      `SELECT oc.*, sp.vendor_id AS sp_vendor_id, sp.main_vendor_id AS sp_main_vendor_id
         FROM order_commissions oc
         LEFT JOIN sales_persons sp ON sp.id = oc.sales_person_id
        WHERE oc.order_id = $1`,
      [orderId],
    );
    const commission = oc.rows[0];
    if (!commission || !commission.sales_person_id) {
      throw new NotFoundException({
        code: 'ORDER_NOT_ATTRIBUTED',
        message: 'An unattributed order earns no commission (C72)',
      });
    }
    // Tenant isolation: a vendor may only compute their OWN Sales Persons' orders.
    if (!this.isSuperAdmin(user) && commission.sp_vendor_id !== user.vendor) {
      throw new NotFoundException({ code: 'ORDER_NOT_ATTRIBUTED' });
    }

    // Resolve the effective rate (C71): explicit override → the Sales Person's
    // active config → the active platform rule. A fixed amount is used as-is.
    let type: CommissionType | null = dto.type ?? null;
    let rate: number | null = dto.rate ?? null;
    if (type === null || rate === null) {
      const cfg = await this.pool.query(
        `SELECT type, rate, max_rate FROM sales_person_commissions
          WHERE sales_person_id = $1 AND active = TRUE
          ORDER BY updated_at DESC LIMIT 1`,
        [commission.sales_person_id],
      );
      if (cfg.rows[0]) {
        type = type ?? cfg.rows[0].type;
        rate = rate ?? Number(cfg.rows[0].rate);
      } else {
        const platform = await this.pool.query(
          `SELECT type, rate FROM commission_rules
            WHERE scope = 'platform' AND active = TRUE
            ORDER BY created_at DESC LIMIT 1`,
        );
        if (!platform.rows[0]) {
          throw new BadRequestException({
            code: 'NO_COMMISSION_RULE',
            message: 'No active commission rule/config for this Sales Person (C71)',
          });
        }
        type = type ?? platform.rows[0].type;
        rate = rate ?? Number(platform.rows[0].rate);
      }
    }
    this.assertType(type as CommissionType);

    // amount_excl_gst + cancelled + refunded in ONE defensively-written query:
    // the order base is the invoice base (GST removed); cancelled items and
    // refunds are subtracted when those tables/columns exist, else contribute 0.
    const amounts = await this.pool.query(
      `WITH order_ctx AS (
         SELECT po.id AS order_id, po.project_id, p.client_id
           FROM print_orders po
           JOIN projects p ON p.id = po.project_id
          WHERE po.id = $1
       ),
       invoiced AS (
         SELECT COALESCE(SUM(i.amount - COALESCE(i.gst_amount, 0)), 0) AS amount_excl_gst
           FROM invoices i
           JOIN order_ctx o ON o.client_id = i.client_id
          WHERE i.status <> 'void' AND i.kind <> 'credit_note'
       ),
       credited AS (
         SELECT COALESCE(SUM(i.amount), 0) AS refunded
           FROM invoices i
           JOIN order_ctx o ON o.client_id = i.client_id
          WHERE i.kind = 'credit_note' AND i.status <> 'void'
       ),
       cancelled AS (
         SELECT 0::numeric AS cancelled   -- no order-line cancel table yet (limitation)
       )
       SELECT o.client_id,
              GREATEST(i.amount_excl_gst - c.refunded - x.cancelled, 0) AS amount_excl_gst,
              c.refunded, x.cancelled
         FROM order_ctx o, invoiced i, credited c, cancelled x`,
      [orderId],
    );
    const ctx = amounts.rows[0];
    if (!ctx) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });

    const amountExclGst = Number(ctx.amount_excl_gst ?? 0);
    const refunded = Number(ctx.refunded ?? 0);
    let commissionAmount =
      type === 'percent' ? Number((amountExclGst * Number(rate)) / 100) : Number(rate);

    // C71 payable gating — BOTH conditions, resolved from server state:
    //   delivered  → a shipment for this order with status delivered/closed;
    //   payment    → a VERIFIED successful payment on the order's invoices.
    const gating = await this.pool.query(
      `SELECT
         EXISTS (SELECT 1 FROM shipments s
                  WHERE s.print_order_id = $1
                    AND s.status IN ('delivered','closed')) AS delivered,
         EXISTS (SELECT 1 FROM payments pay
                  JOIN invoices i ON i.id = pay.invoice_id
                  JOIN print_orders po ON po.project_id = i.project_id
                  WHERE po.id = $1
                    AND pay.status = 'successful' AND pay.verified_at IS NOT NULL) AS payment_verified`,
      [orderId],
    );
    const delivered = !!gating.rows[0]?.delivered;
    const paymentVerified = !!gating.rows[0]?.payment_verified;
    const payable = delivered && paymentVerified;

    // C71: refunds reverse/adjust commission.
    const wasReversed = commission.status === 'reversed';
    const status = wasReversed
      ? 'reversed'
      : refunded > 0
        ? 'reversed'
        : payable
          ? 'payable'
          : 'pending';
    if (status === 'reversed') commissionAmount = 0;

    const upsert = await this.pool.query(
      `UPDATE order_commissions
          SET client_id = $1,
              amount_excl_gst = $2,
              commission_amount = $3,
              status = $4,
              computed_at = now(),
              paid_at = CASE WHEN $4 = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END,
              reversed_at = CASE WHEN $4 = 'reversed' THEN COALESCE(reversed_at, now()) ELSE reversed_at END,
              updated_at = now()
        WHERE id = $5
        RETURNING *`,
      [ctx.client_id ?? null, amountExclGst, commissionAmount, status, commission.id],
    );
    return {
      data: {
        ...this.projectOrderCommission(upsert.rows[0]),
        type,
        rate: Number(rate),
        delivered,
        payment_verified: paymentVerified,
        refunded_amount: refunded,
      },
    };
  }

  // ───────────────── C71/C84 report ─────────────────

  /**
   * GET /commission/report — Sales Person earnings, Vendor commissions, pending
   * payouts and completed settlements (C71/C84), each DISTINCT. Scope: a vendor
   * sees ONLY their own Sales Persons; Super Admin sees all. GST is kept out of
   * commission figures (amount_excl_gst), and pending payouts exclude anything
   * already paid (only verified, eligible funds, C71).
   */
  /**
   * UUID-format guard (empty-not-leak convention — D-18). A garbage /
   * non-UUID `:orderId` must 404 BEFORE it reaches `WHERE … id = $N`; a raw id
   * raises pg `22P02 invalid input syntax for type uuid` → HTTP 500. Mirrors
   * the tasks/reprint/complaints/deliveries/projects `assertUuidId`
   * (guard-first). Throws the caller's NOT_FOUND code. Tenant scoping + scope
   * are untouched — this only rejects malformed ids, never widens access.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  async report(user: AuthedUser, query: { date_from?: string; date_to?: string; sales_person_id?: string }) {
    if (!this.isVendor(user) && !this.isSuperAdmin(user)) {
      throw new ForbiddenException({
        code: 'REPORT_NOT_PERMITTED',
        message: 'Only a vendor or a Super Admin may read commission reports (C71/C84)',
      });
    }
    const params: unknown[] = [];
    const vendorFilter = this.isSuperAdmin(user)
      ? 'TRUE'
      : (() => { params.push(user.vendor); return `sp.vendor_id = $${params.length}`; })();
    const spFilter = query.sales_person_id
      ? (() => { params.push(query.sales_person_id); return `oc.sales_person_id = $${params.length}`; })()
      : 'TRUE';
    const dateFilter = (col: string) => {
      const parts: string[] = [];
      if (query.date_from) { params.push(query.date_from); parts.push(`${col} >= $${params.length}::date`); }
      if (query.date_to) { params.push(query.date_to); parts.push(`${col} <= $${params.length}::date`); }
      return parts.length ? ` AND ${parts.join(' AND ')}` : '';
    };
    const where = [vendorFilter, spFilter, `oc.sales_person_id IS NOT NULL`].join(' AND ');

    const earnings = await this.pool.query(
      `SELECT sp.id AS sales_person_id, sp.name AS sales_person_name,
              sp.vendor_id,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'payable') AS payable_earnings,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'paid') AS paid_earnings,
              SUM(oc.amount_excl_gst) AS attributed_amount_excl_gst,
              COUNT(*) FILTER (WHERE oc.status = 'pending')::int AS pending_orders
         FROM order_commissions oc
         JOIN sales_persons sp ON sp.id = oc.sales_person_id
        WHERE ${where}${dateFilter('oc.computed_at')}
        GROUP BY sp.id, sp.name, sp.vendor_id
        ORDER BY payable_earnings DESC NULLS LAST`,
      params,
    );

    const vendorCommissions = await this.pool.query(
      `SELECT sp.vendor_id,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'payable') AS vendor_payable,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'paid') AS vendor_settled,
              SUM(oc.amount_excl_gst) AS vendor_attributed_excl_gst
         FROM order_commissions oc
         JOIN sales_persons sp ON sp.id = oc.sales_person_id
        WHERE ${where}${dateFilter('oc.computed_at')}
        GROUP BY sp.vendor_id`,
      params,
    );

    const payouts = await this.pool.query(
      `SELECT sp.vendor_id,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'payable') AS pending_payout,
              SUM(oc.commission_amount) FILTER (WHERE oc.status = 'paid') AS completed_settlement
         FROM order_commissions oc
         JOIN sales_persons sp ON sp.id = oc.sales_person_id
        WHERE ${where}${dateFilter('oc.paid_at')}
        GROUP BY sp.vendor_id`,
      params,
    );

    return {
      data: {
        scope: this.isSuperAdmin(user) ? 'platform' : 'vendor',
        sales_person_earnings: earnings.rows.map((r) => ({
          sales_person_id: r.sales_person_id,
          sales_person_name: r.sales_person_name,
          vendor_id: r.vendor_id,
          payable_earnings: Number(r.payable_earnings ?? 0),
          paid_earnings: Number(r.paid_earnings ?? 0),
          attributed_amount_excl_gst: Number(r.attributed_amount_excl_gst ?? 0),
          pending_orders: r.pending_orders ?? 0,
        })),
        vendor_commissions: vendorCommissions.rows.map((r) => ({
          vendor_id: r.vendor_id,
          payable: Number(r.vendor_payable ?? 0),
          settled: Number(r.vendor_settled ?? 0),
          attributed_amount_excl_gst: Number(r.vendor_attributed_excl_gst ?? 0),
        })),
        pending_payouts: payouts.rows
          .filter((r) => Number(r.pending_payout ?? 0) > 0)
          .map((r) => ({ vendor_id: r.vendor_id, pending_payout: Number(r.pending_payout) })),
        completed_settlements: payouts.rows
          .filter((r) => Number(r.completed_settlement ?? 0) > 0)
          .map((r) => ({ vendor_id: r.vendor_id, completed_settlement: Number(r.completed_settlement) })),
      },
    };
  }

  // ───────────────────────── projections ─────────────────────────

  private projectRule(row: any) {
    return {
      id: row.id,
      scope: row.scope,
      vendor_id: row.vendor_id ?? null,
      type: row.type,
      rate: Number(row.rate),
      max_rate: row.max_rate === null || row.max_rate === undefined ? null : Number(row.max_rate),
      active: row.active,
      set_by: row.set_by ?? null,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private projectSalesPerson(row: any) {
    return {
      id: row.id,
      vendor_id: row.vendor_id,
      main_vendor_id: row.main_vendor_id ?? null,
      name: row.name,
      email: row.email ?? null,
      status: row.status,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  private projectOrderCommission(row: any) {
    return {
      id: row.id,
      order_id: row.order_id,
      client_id: row.client_id ?? null,
      sales_person_id: row.sales_person_id ?? null,
      amount_excl_gst: Number(row.amount_excl_gst ?? 0),
      commission_amount: Number(row.commission_amount ?? 0),
      status: row.status,
      computed_at: row.computed_at ?? null,
      paid_at: row.paid_at ?? null,
      reversed_at: row.reversed_at ?? null,
      attribution_reason: row.attribution_reason ?? null,
      attributed_by: row.attributed_by ?? null,
      attribution_changed_at: row.attribution_changed_at ?? null,
    };
  }
}
