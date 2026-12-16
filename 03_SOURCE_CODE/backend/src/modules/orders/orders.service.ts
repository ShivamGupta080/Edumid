import { BadRequestException, ForbiddenException, HttpException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { nextOrderNoValue } from './order_no.util';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * M5 — quotes + print orders (separate state machines, §2.3). Four distinct
 * audited actions (§3.7): quote-accept, print-order-confirm, production-release,
 * print-start. Each transition is recorded in audit_events (append-only, M1-T07)
 * via the caller's request context. Order numbers are system-generated.
 */
@Injectable()
export class OrdersService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * D-98: the school's own quote acceptance (PRS §15.3 "Principal"). The
   * client-scoped door is NOT open to every client-scoped role — a student /
   * parent / teacher / staff / driver token must not lock the school's pricing.
   * NOTE: derived from PRS §15.3 + C88/C89 (the VP and Coordinator may not
   * exercise Principal authority), NOT from `role_permissions` — the matrix
   * grants `quote.accept` to super_admin only, so do not add
   * `@RequirePermission('quote.accept')` to the client route without adding the
   * school-side grant first, or the Principal would be refused.
   */
  private static readonly QUOTE_ACCEPT_ROLES = ['school_admin', 'super_principal', 'admin'] as const;

  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /**
   * D-98: `@RequireScope('vendor')` is a TENANT claim, not vendor-side authority.
   * `ScopeGuard` resolves the claim from `users.owner_vendor_id`, and a D-021
   * provisioned school login MAY carry its school's owner_vendor_id as that claim
   * (measured on :5433: 619 accounts hold both claims — 507 students, 111
   * school_admins, 1 staff; the console-provisioned teacher/staff path omits it),
   * so without this gate such a caller drives the §3.7 print pipeline
   * (quote-create, quote-accept, print-order-confirm, production-release,
   * start-printing, qc) against its own school. Denied BEFORE any lookup, so 403
   * outranks 404 and there is no id/existence oracle.
   */
  private assertVendorSide(user: AuthedUser): void {
    if (this.isSuperAdmin(user)) return;
    if (!user?.vendor || user.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'The print pipeline is vendor-side only (C45/C46)',
      });
    }
  }

  /** D-98: the client door is the Principal set (PRS §15.3), not every client role. */
  private assertQuoteAuthority(user: AuthedUser): void {
    if (this.isSuperAdmin(user)) return;
    if (user && (OrdersService.QUOTE_ACCEPT_ROLES as readonly string[]).includes(user.role)) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: 'Only the Principal set accepts a quote for the school (PRS §15.3)',
    });
  }

  /** Create a draft quote with items for a project. */
  async createQuote(user: AuthedUser, projectId: string, dto: CreateQuoteDto) {
    this.assertVendorSide(user);
    if (!(await this.assertProject(user, projectId))) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    const q = await this.pool.query(
      `INSERT INTO quotes (project_id, version, status, total_amount) VALUES ($1,1,'draft',$2) RETURNING id, status`,
      [projectId, dto.total_amount ?? 0],
    );
    const quoteId = q.rows[0].id;
    for (const it of dto.items ?? []) {
      await this.pool.query(
        `INSERT INTO quote_items (quote_id, description, qty, unit_price) VALUES ($1,$2,$3,$4)`,
        [quoteId, it.description, it.qty, it.unit_price],
      );
    }
    return { data: { quote_id: quoteId, status: 'draft' } };
  }

  /** Action 1 of 4 (§3.7): quote-accept — draft/sent → accepted (audited). */
  async acceptQuote(user: AuthedUser, quoteId: string, req: any) {
    this.assertVendorSide(user);
    const quote = await this.getScopedQuote(user, quoteId);
    if (!quote) throw new NotFoundException({ code: 'QUOTE_NOT_FOUND' });
    if (!['draft', 'sent'].includes(quote.status)) {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot accept a ${quote.status} quote` });
    }
    await this.pool.query(`UPDATE quotes SET status='accepted', accepted_at=now(), updated_at=now() WHERE id=$1`, [quoteId]);
    await this.audit(req, user, 'quote.accepted', `quote:${quoteId}`, quote.project_id);
    return { data: { quote_id: quoteId, status: 'accepted' } };
  }

  /**
   * Principal-side quote acceptance (PRS §15.3 "POST /api/client/quotes/:id/
   * accept"). Scoped to the caller's OWN school via the verified token's client
   * claim. Locks pricing (draft/sent → accepted, accepted_at set) exactly like
   * the vendor action, and is audited the same way (§3.7).
   */
  async acceptQuoteForClient(user: AuthedUser, quoteId: string, req: any) {
    this.assertQuoteAuthority(user);
    if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const quote = await this.getClientQuote(user.client, quoteId);
    if (!quote) throw new NotFoundException({ code: 'QUOTE_NOT_FOUND' });
    if (!['draft', 'sent'].includes(quote.status)) {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot accept a ${quote.status} quote` });
    }
    await this.pool.query(`UPDATE quotes SET status='accepted', accepted_at=now(), updated_at=now() WHERE id=$1`, [quoteId]);
    await this.audit(req, user, 'quote.accepted', `quote:${quoteId}`, quote.project_id);
    return { data: { quote_id: quoteId, status: 'accepted' } };
  }

  /** Action 2 of 4 (§3.7): print-order-confirm — requires an ACCEPTED quote. */
  async confirmPrintOrder(user: AuthedUser, projectId: string, quoteId: string, req: any) {
    this.assertVendorSide(user);
    if (!(await this.assertProject(user, projectId))) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });
    const quote = await this.getScopedQuote(user, quoteId);
    if (!quote || quote.project_id !== projectId) throw new NotFoundException({ code: 'QUOTE_NOT_FOUND' });
    if (quote.status !== 'accepted') {
      throw new BadRequestException({ code: 'QUOTE_NOT_ACCEPTED', message: 'Print Order requires an accepted quote' });
    }
    const orderNo = await this.nextOrderNo();
    const po = await this.pool.query(
      `INSERT INTO print_orders (project_id, quote_id, order_no, version, status, confirmed_at)
       VALUES ($1,$2,$3,1,'confirmed',now()) RETURNING id, order_no, status`,
      [projectId, quoteId, orderNo],
    );
    await this.audit(req, user, 'print_order.confirmed', `print_order:${po.rows[0].id}`, projectId);
    return { data: po.rows[0] };
  }

  /** Action 3 of 4 (§3.7): production-release — confirmed → released. */
  async releaseProduction(user: AuthedUser, printOrderId: string, req: any) {
    this.assertVendorSide(user);
    const po = await this.getScopedOrder(user, printOrderId);
    if (!po) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    if (po.status !== 'confirmed') {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot release a ${po.status} order` });
    }
    // C69/C82: when the client has an issued invoice, production release
    // requires a server-verified advance (webhook-confirmed, BR-090). The
    // browser redirect is never proof of payment (C87). BR-092 default = 50%.
    await this.assertVerifiedAdvance(po.project_id);
    await this.pool.query(`UPDATE print_orders SET status='released', released_at=now(), updated_at=now() WHERE id=$1`, [printOrderId]);
    const job = await this.pool.query(
      `INSERT INTO production_jobs (print_order_id, status, released_at) VALUES ($1,'released',now()) RETURNING id`,
      [printOrderId],
    );
    await this.audit(req, user, 'production.released', `print_order:${printOrderId}`, po.project_id);
    return { data: { print_order_id: printOrderId, job_id: job.rows[0].id, status: 'released' } };
  }

  /** Action 4 of 4 (§3.7): print-start — released → printing (per job). */
  async startPrinting(user: AuthedUser, jobId: string, req: any) {
    this.assertVendorSide(user);
    const job = await this.getScopedJob(user, jobId);
    if (!job) throw new NotFoundException({ code: 'JOB_NOT_FOUND' });
    if (job.status !== 'released') {
      throw new BadRequestException({ code: 'BAD_STATE', message: `Cannot start printing a ${job.status} job` });
    }
    await this.pool.query(`UPDATE production_jobs SET status='in_progress', updated_at=now() WHERE id=$1`, [jobId]);
    await this.pool.query(
      `INSERT INTO production_stage_events (job_id, stage, status, operator_id) VALUES ($1,'printing','started',$2)`,
      [jobId, user.sub],
    );
    await this.audit(req, user, 'production.print_started', `job:${jobId}`, job.project_id);
    return { data: { job_id: jobId, status: 'in_progress' } };
  }

  /** Record a QC result for a job (C31). disposition: reprint|accept|scrap. */
  async recordQc(user: AuthedUser, jobId: string, dto: QcDto) {
    this.assertVendorSide(user);
    const job = await this.getScopedJob(user, jobId);
    if (!job) throw new NotFoundException({ code: 'JOB_NOT_FOUND' });
    if (!['reprint', 'accept', 'scrap'].includes(dto.disposition ?? '')) {
      throw new BadRequestException({ code: 'BAD_DISPOSITION' });
    }
    const res = await this.pool.query(
      `INSERT INTO qc_records (job_id, failure_code, failed_qty, evidence, disposition)
       VALUES ($1,$2,$3,$4,$5) RETURNING id, disposition`,
      [jobId, dto.failure_code ?? null, dto.failed_qty ?? null,
       JSON.stringify(dto.evidence ?? {}), dto.disposition],
    );
    return { data: res.rows[0] };
  }

  private async nextOrderNo(): Promise<string> {
    // D-09 collision-proof (shared util): the old `count(*)+1` raced — two
    // concurrent orders read the same count and computed the SAME `PO1000XX`
    // -> print_orders_order_no_key violation. nextOrderNoValue appends a random
    // hex suffix so same-count generations are distinct. Long-term atomic
    // `order_no_seq` is owner-gated (see order_no.util.ts).
    const res = await this.pool.query(`SELECT count(*)::int AS n FROM print_orders`);
    return nextOrderNoValue(res.rows[0].n);
  }

  /**
   * C69/C82: production release requires a server-verified advance. When the
   * project's client has an issued (unpaid/partially paid) invoice, release is
   * blocked unless a webhook-verified payment (status='successful' AND
   * verified_at NOT NULL, i.e. C87 server-verified) covers the advance
   * (BR-092 default 50%). Projects with no invoice are unaffected.
   */
  private async assertVerifiedAdvance(projectId: string) {
    const invs = await this.pool.query(
      `SELECT i.id, i.amount FROM invoices i
       JOIN projects p ON p.client_id = i.client_id
       WHERE p.id = $1 AND i.status IN ('issued','partially_paid')`,
      [projectId],
    );
    if (invs.rows.length === 0) return; // no issued invoice → no advance required
    const totalDue = invs.rows.reduce((s: number, r: any) => s + Number(r.amount), 0);
    const advanceRequired = totalDue * 0.5; // BR-092 default 50% advance
    const paid = await this.pool.query(
      `SELECT COALESCE(SUM(amount),0) AS paid FROM payments
       WHERE invoice_id = ANY($1::uuid[]) AND status='successful' AND verified_at IS NOT NULL`,
      [invs.rows.map((r: any) => r.id)],
    );
    if (Number(paid.rows[0].paid) < advanceRequired - 0.005) {
      throw new HttpException(
        { code: 'ADVANCE_NOT_VERIFIED', message: 'Production release requires a server-verified advance (C69/C82/BR-090)' },
        402,
      );
    }
  }

  private async audit(req: any, user: AuthedUser, action: string, target: string, projectId: string) {
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant) VALUES ($1,$2,$3,$4)`,
      [user.sub, action, target, `project:${projectId}`],
    );
    void req;
  }
  /**
   * UUID-format guard (empty-not-leak convention — D-16). A garbage / non-UUID
   * `:id` must 404 BEFORE it reaches `WHERE id = $N`; a raw id raises Postgres
   * `22P02 invalid input syntax for type uuid` → 500. Mirrors tasks/reprint/
   * complaints `assertUuidId` (guard-first). Throws the caller's NOT_FOUND code.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  private async assertProject(user: AuthedUser, projectId: string) {
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT 1 FROM projects WHERE id = $1 AND client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [projectId, user.vendor],
    );
    return res.rowCount === 1;
  }
  private async getScopedQuote(user: AuthedUser, quoteId: string) {
    this.assertUuidId(quoteId, 'QUOTE_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT q.* FROM quotes q JOIN projects p ON p.id = q.project_id
       WHERE q.id = $1 AND p.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [quoteId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
  /** Principal scope: the quote's project must belong to the caller's school. */
  private async getClientQuote(clientId: string, quoteId: string) {
    this.assertUuidId(quoteId, 'QUOTE_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT q.* FROM quotes q JOIN projects p ON p.id = q.project_id
       WHERE q.id = $1 AND p.client_id = $2`,
      [quoteId, clientId],
    );
    return res.rows[0] ?? null;
  }
  private async getScopedOrder(user: AuthedUser, orderId: string) {
    this.assertUuidId(orderId, 'ORDER_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT o.* FROM print_orders o JOIN projects p ON p.id = o.project_id
       WHERE o.id = $1 AND p.client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [orderId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
  private async getScopedJob(user: AuthedUser, jobId: string) {
    this.assertUuidId(jobId, 'JOB_NOT_FOUND');
    const res = await this.pool.query(
      `SELECT j.*, o.project_id FROM production_jobs j JOIN print_orders o ON o.id = j.print_order_id
       WHERE j.id = $1 AND o.project_id IN
         (SELECT pr.id FROM projects pr JOIN clients c ON c.id = pr.client_id
          WHERE c.owner_vendor_id = $2 OR c.servicing_vendor_id = $2)`,
      [jobId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
}

export interface CreateQuoteDto {
  total_amount?: number;
  items?: { description: string; qty: number; unit_price: number }[];
}
export interface QcDto {
  failure_code?: string;
  failed_qty?: number;
  evidence?: Record<string, unknown>;
  disposition?: string;
}
