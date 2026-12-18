import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { PaymentsConfig } from '../../config/payments.config';
import { RazorpayGateway } from '../gateway/razorpay.gateway';

/**
 * M6 — invoices + payments (PRS §17/§19.13, C8/C81/C87).
 *
 * A payment becomes 'successful' ONLY on a server-verified Razorpay webhook
 * (C87, BR-090): signature verified over the RAW body with the server-held
 * secret, amount + currency matched against the invoice, duplicate callbacks
 * ignored (idempotent on gateway event id + payment id). There is NO
 * vendor-reachable endpoint that marks a payment successful from body-supplied
 * data — audit finding 6.3 removed. The browser redirect is never proof of
 * payment. GST design is pending CA validation — amounts recorded but not filed.
 */

/** D-77: the PRS §15.3 Principal set (+ platform roles). One policy, one place. */
const FINANCE_CLIENT_AUTHORITY_ROLES = new Set(['school_admin', 'super_principal', 'admin', 'super_admin']);

@Injectable()
export class FinanceService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly payments: PaymentsConfig,
    private readonly razorpay: RazorpayGateway,
  ) {}

  /**
   * D-77: the commercial (client-scope) finance routes are PRINCIPAL-facing
   * (PRS §15.3 — "GET /api/client/invoices; POST /api/client/payments/initiate |
   * Principal"). `@RequireScope('client')` alone admits EVERY client-scoped
   * role (student, parent, teacher, coordinator, driver) to the school's whole
   * invoice ledger and lets it open a payment intent. Same authority set the
   * school-access / proof modules use (NATIVE_AUTHORITIES) + the platform roles.
   * `vice_principal` is deliberately excluded: §15.3 is Principal-only, owner
   * spec 0057 revoked `receipt.confirm` from VP ("VP NO checkout"), and the VP
   * app carries no finance screens ("same set minus invoices/quotes").
   */
  private assertFinanceClientAuthority(user: AuthedUser, action: string): void {
    if (user && FINANCE_CLIENT_AUTHORITY_ROLES.has(user.role)) return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: `Only a school authority may ${action} (PRS §15.3)`,
    });
  }

  /** Create + issue an invoice (draft → issued; immutable once issued, C81). */
  async issueInvoice(user: AuthedUser, clientId: string, dto: IssueInvoiceDto) {
    if (!user?.vendor) throw new ForbiddenException();
    // D-22 UUID-format guard: a garbage/non-UUID :clientId must 404 BEFORE it
    // reaches `assertClient` (`WHERE id = $1 …`) — otherwise pg raises 22P02
    // → 500. Placed AFTER the vendor-scope 403 so an unauthorized caller is
    // denied by ROLE, not id (no id-validity oracle) — same ordering as D-21.
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (!(await this.assertClient(user, clientId))) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    if (!dto.amount || dto.amount <= 0) throw new BadRequestException({ code: 'VALIDATION', message: 'amount > 0 required' });
    const invoiceNo = await this.nextInvoiceNo();
    const res = await this.pool.query(
      `INSERT INTO invoices (project_id, client_id, invoice_no, kind, status, amount, gst_amount, issued_at)
       VALUES ($1,$2,$3,$4,'issued',$5,$6,now()) RETURNING id, invoice_no, status, amount, currency`,
      [dto.project_id ?? null, clientId, invoiceNo, dto.kind ?? 'final',
       dto.amount, dto.gst_amount ?? 0],
    );
    return { data: res.rows[0] };
  }

  /**
   * Record server-side payment INTENT (C87). Creates a 'pending' payment row
   * against the invoice, with the gateway payment reference the webhook will
   * confirm later. NEVER marks a payment successful — only the verified webhook
   * does (BR-090). Duplicate gateway_ref → returns the existing row (idempotent).
   */
  async initiatePayment(user: AuthedUser, invoiceId: string, dto: InitiatePaymentDto) {
    if (!user?.vendor) throw new ForbiddenException();
    // D-21 UUID-format guard: a garbage/non-UUID :invoiceId must 404 BEFORE it
    // reaches `getScopedInvoice` (`WHERE id = $1 …`) — otherwise pg raises
    // 22P02 `invalid input syntax for type uuid` → 500. Placed AFTER the
    // vendor-scope 403 so an unauthorized caller is denied by ROLE, not id
    // (no id-validity oracle) — same ordering as the sibling guards.
    this.assertUuidId(invoiceId, 'INVOICE_NOT_FOUND');
    const inv = await this.getScopedInvoice(user, invoiceId);
    if (!inv) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });
    return this.recordPaymentIntent(invoiceId, inv, dto);
  }

  /**
   * UUID-format guard (empty-not-leak convention, D-21). A non-UUID id throws
   * NotFound BEFORE any id-keyed query, so garbage never reaches pg (which
   * would raise 22P02 → 500). Byte-identical regex to the reprint/complaints/
   * school-data/transport sibling guards.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(id))) {
      throw new NotFoundException({ code, message: 'Not found' });
    }
  }

  /**
   * Shared payment-INTENT core (C87). Records a 'pending' payment after
   * amount/due checks and idempotency on gateway_ref. NEVER marks successful —
   * only the verified webhook does (BR-090). Used by BOTH the vendor path and
   * the principal (client) path; the caller has already resolved a scoped
   * invoice. The caller enforces role/tenant; this only enforces money rules.
   */
  private async recordPaymentIntent(invoiceId: string, inv: any, dto: InitiatePaymentDto) {
    if (!dto.amount || dto.amount <= 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'amount > 0 required' });
    }
    if (inv.status === 'paid') throw new BadRequestException({ code: 'ALREADY_PAID' });

    const paidRes = await this.pool.query(
      `SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id=$1 AND status='successful'`,
      [invoiceId],
    );
    const remaining = Number(inv.amount) - Number(paidRes.rows[0].paid);
    if (dto.amount > remaining + 0.005) {
      throw new BadRequestException({ code: 'AMOUNT_EXCEEDS_DUE', message: 'amount exceeds outstanding' });
    }

    // Razorpay OUTBOUND: when enabled, create a REAL payment link for the due
    // amount and use its id as gateway_ref (server-generated — the client does
    // NOT supply gateway_ref). When disabled, keep the current behaviour: the
    // client supplies gateway_ref (manual integration). CORRELATION NOTE: the
    // verified webhook matches payload.payment.entity.id (pay_...) against
    // gateway_ref; a Payment Link id (plink_...) differs, so a link-created
    // intent is flagged NO_PAYMENT_INTENT (C87 safe side — never a fabricated
    // Successful). Completing the loop needs a webhook follow-up to also match
    // the link id / notes.order_ref — recorded, not silently invented.
    let gatewayRef = dto.gateway_ref;
    let paymentLink: string | null = null;
    if (this.payments.hasRazorpayOutbound()) {
      const link = await this.razorpay.createPaymentLink({
        amountPaise: Math.round(dto.amount * 100),
        currency: dto.currency ?? inv.currency ?? 'INR',
        customer: { name: (await this.clientName(inv.client_id)) ?? 'EdumID Customer' },
        description: `Payment for invoice ${inv.invoice_no}`,
        orderRef: inv.invoice_no,
        callbackUrl: this.confirmationUrl(invoiceId),
      });
      gatewayRef = link.id;
      paymentLink = link.short_url;
    }
    if (!gatewayRef) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'gateway_ref and amount > 0 required' });
    }

    const dup = await this.pool.query(`SELECT id, status FROM payments WHERE gateway_ref = $1`, [gatewayRef]);
    if (dup.rows.length) return { data: { payment_id: dup.rows[0].id, status: dup.rows[0].status, duplicate: true } };

    const res = await this.pool.query(
      `INSERT INTO payments (invoice_id, amount, status, gateway, gateway_ref, currency)
       VALUES ($1,$2,'pending',$3,$4,$5) RETURNING id, status, amount, currency`,
      [invoiceId, dto.amount, dto.gateway ?? 'razorpay', gatewayRef, dto.currency ?? inv.currency ?? 'INR'],
    );
    return { data: { ...res.rows[0], payment_link: paymentLink } };
  }

  /**
   * Server-verified Razorpay webhook (C87, §19.13). The ONLY path to a
   * Successful payment. Steps:
   *   (a) HMAC-SHA256 signature over the RAW body, server-held secret (401 on
   *       missing/invalid; 503 if no secret is configured);
   *   (b) idempotent on gateway event id (payment_events.event_id UNIQUE) —
   *       a duplicate callback is a no-op, never a double credit;
   *   (c) amount + currency matched against the invoice (mismatch → flagged
   *       for review, payment NOT marked paid);
   *   (d) only then payment/invoice marked successful, recording the verified
   *       gateway reference + verified timestamp.
   */
  async handleRazorpayWebhook(rawBody: Buffer, signature: string | undefined) {
    const secret = this.payments.razorpayWebhookSecret();
    if (!secret) {
      // No server-held secret → refuse to verify anything (never trust the client).
      throw new ServiceUnavailableException({ code: 'WEBHOOK_NOT_CONFIGURED', message: 'Gateway webhook secret is not configured' });
    }
    if (!signature || !this.verifySignature(rawBody, signature, secret)) {
      throw new UnauthorizedException({ code: 'INVALID_SIGNATURE', message: 'Invalid webhook signature' });
    }

    let event: any;
    try {
      event = JSON.parse(rawBody.toString('utf8'));
    } catch {
      throw new BadRequestException({ code: 'INVALID_PAYLOAD' });
    }
    const eventId = event?.id;
    const eventType = event?.type;
    const paymentEntity = event?.payload?.payment?.entity;
    const paymentId = paymentEntity?.id;
    if (!eventId || !eventType || !paymentId) {
      throw new BadRequestException({ code: 'INVALID_EVENT', message: 'Missing event id/type/payment id' });
    }

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // (b) Idempotency: record the event FIRST; a duplicate event_id is a no-op.
      const ev = await client.query(
        `INSERT INTO payment_events (event_id, event_type, gateway, payload, status)
         VALUES ($1,$2,'razorpay',$3,'received')
         ON CONFLICT (event_id) DO NOTHING RETURNING id`,
        [eventId, eventType, rawBody.toString('utf8')],
      );
      if (ev.rowCount === 0) {
        await client.query('COMMIT');
        return { data: { event: eventId, status: 'duplicate', duplicate: true } };
      }
      const eventRowId = ev.rows[0].id;

      if (eventType === 'payment.captured') {
        const result = await this.applyCapture(client, eventRowId, paymentId, paymentEntity);
        await client.query('COMMIT');
        return result;
      }
      if (eventType === 'payment.failed') {
        await client.query(
          `UPDATE payments SET status='failed' WHERE gateway_ref=$1 AND status <> 'successful'`,
          [paymentId],
        );
        await client.query(`UPDATE payment_events SET status='processed' WHERE id=$1`, [eventRowId]);
        await client.query('COMMIT');
        return { data: { event: eventId, status: 'processed' } };
      }
      if (eventType === 'payment_link.paid') {
        // Payment Link payment (C81). The outbound gateway stores the Razorpay
        // Payment Link id (plink_...) as gateway_ref, so match by
        // payload.payment_link.entity.id — NOT payload.payment.entity.id (pay_...),
        // which DIFFERS for a link payment. Amount/currency come from the payment
        // entity, and applyCapture's checks still hold (BR-090). C87-safe: the
        // payment is marked Successful only here, after the verified webhook.
        const linkId = event?.payload?.payment_link?.entity?.id;
        if (!linkId) {
          await client.query(`UPDATE payment_events SET status='flagged' WHERE id=$1`, [eventRowId]);
          await client.query('COMMIT');
          return { data: { status: 'flagged', reason: 'NO_LINK_ID' } };
        }
        const result = await this.applyCapture(client, eventRowId, linkId, paymentEntity);
        await client.query('COMMIT');
        return result;
      }
      if (eventType === 'payment_link.cancelled' || eventType === 'payment_link.expired') {
        // A link the customer never paid — mark any intent for that link failed
        // (C87: failed/abandoned stay unpaid), never Successful.
        const linkId = event?.payload?.payment_link?.entity?.id;
        if (linkId) {
          await client.query(
            `UPDATE payments SET status='failed' WHERE gateway_ref=$1 AND status <> 'successful'`,
            [linkId],
          );
        }
        await client.query(`UPDATE payment_events SET status='processed' WHERE id=$1`, [eventRowId]);
        await client.query('COMMIT');
        return { data: { event: eventId, status: 'processed' } };
      }
      // Other event types (refund, authorized, …) acknowledged, not acted upon.
      await client.query(`UPDATE payment_events SET status='ignored' WHERE id=$1`, [eventRowId]);
      await client.query('COMMIT');
      return { data: { event: eventId, status: 'ignored' } };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  /** (c)+(d) Apply a captured payment — amount/currency check then credit once. */
  private async applyCapture(client: PoolClient, eventRowId: string, paymentId: string, entity: any) {
    // Razorpay amounts are in minor units (paise) — convert to rupees.
    const amountRupees = Number(entity.amount) / 100;
    const currency = entity.currency;

    const pay = await client.query(`SELECT * FROM payments WHERE gateway_ref = $1`, [paymentId]);
    if (pay.rowCount === 0) {
      // No server-recorded intent → flag for review, never mark paid (§19.13).
      await client.query(`UPDATE payment_events SET status='flagged' WHERE id=$1`, [eventRowId]);
      return { data: { status: 'flagged', reason: 'NO_PAYMENT_INTENT' } };
    }
    const payment = pay.rows[0];
    const inv = await client.query(`SELECT * FROM invoices WHERE id = $1`, [payment.invoice_id]);
    const invoice = inv.rows[0];
    if (!invoice) {
      await client.query(`UPDATE payment_events SET status='flagged' WHERE id=$1`, [eventRowId]);
      return { data: { status: 'flagged', reason: 'NO_INVOICE' } };
    }

    // (c) amount + currency must match the invoice (BR-090).
    const amountOk = Math.abs(amountRupees - Number(payment.amount)) < 0.005;
    const currencyOk = currency === payment.currency && payment.currency === invoice.currency;
    const withinInvoice = Number(payment.amount) <= Number(invoice.amount);
    if (!amountOk || !currencyOk || !withinInvoice) {
      await client.query(`UPDATE payment_events SET status='flagged' WHERE id=$1`, [eventRowId]);
      return { data: { status: 'flagged', reason: 'AMOUNT_CURRENCY_MISMATCH' } };
    }

    // (b) Double-credit guard: already successful → no-op.
    if (payment.status === 'successful') {
      await client.query(`UPDATE payment_events SET status='duplicate' WHERE id=$1`, [eventRowId]);
      return { data: { status: 'duplicate', duplicate: true } };
    }

    // (d) Credit once — the WHERE status<>'successful' + unique gateway_event_ref
    //     make concurrent duplicate captures impossible to double-credit.
    const upd = await client.query(
      `UPDATE payments SET status='successful', paid_at=now(), verified_at=now(), gateway_event_ref=$2
       WHERE id=$1 AND status <> 'successful' RETURNING id, status`,
      [payment.id, eventRowId],
    );
    if (upd.rowCount === 0) {
      await client.query(`UPDATE payment_events SET status='duplicate' WHERE id=$1`, [eventRowId]);
      return { data: { status: 'duplicate', duplicate: true } };
    }

    const sums = await client.query(
      `SELECT COALESCE(SUM(amount),0) AS paid FROM payments WHERE invoice_id=$1 AND status='successful'`,
      [payment.invoice_id],
    );
    const paid = Number(sums.rows[0].paid);
    const invStatus = paid >= Number(invoice.amount) - 0.005 ? 'paid' : 'partially_paid';
    await client.query(`UPDATE invoices SET status=$2, updated_at=now() WHERE id=$1`, [payment.invoice_id, invStatus]);
    await client.query(`UPDATE payment_events SET status='processed' WHERE id=$1`, [eventRowId]);

    return { data: { status: 'processed', payment_id: payment.id, invoice_status: invStatus } };
  }

  /** HMAC-SHA256 over the RAW body, constant-time compare (C87). */
  private verifySignature(rawBody: Buffer, signature: string, secret: string): boolean {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(signature, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  /** List invoices for a client. */
  async list(user: AuthedUser, clientId: string) {
    if (!user?.vendor) return { data: [] };
    // D-22 UUID-format guard (same as issueInvoice): a garbage :clientId must
    // 404 BEFORE `assertClient` — never pg 22P02 → 500. After the vendor-scope
    // check so a non-vendor gets the honest-empty (no id-validity oracle).
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const res = await this.pool.query(
      `SELECT id, invoice_no, kind, status, amount, gst_amount, currency, issued_at
       FROM invoices WHERE client_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [clientId],
    );
    return { data: res.rows };
  }

  /**
   * Principal-facing invoice list (PRS §15.3 "GET /api/client/invoices").
   * Scoped to the caller's OWN school via the verified token's client claim —
   * never a body/query-supplied id. Empty when the caller has no client scope.
   */
  async listForClient(user: AuthedUser) {
    // D-77: role gate FIRST — before the scope read and before any query, so a
    // client-scoped non-authority gets a ROLE denial (never an empty-ledger
    // answer, and never an existence oracle).
    this.assertFinanceClientAuthority(user, 'read the school invoice ledger');
    if (!user?.client) {
      // Belt-and-suspenders: the ScopeGuard already rejects a call with no
      // client claim (403 before the handler); this keeps the service honest
      // and names the exact reason (C28) — never fabricated rows.
      return { data: [], meta: { reason: 'no_client_scope' } };
    }
    const res = await this.pool.query(
      `SELECT id, invoice_no, kind, status, amount, gst_amount, currency, issued_at,
              project_id,
              COALESCE((SELECT SUM(p.amount) FROM payments p
                        WHERE p.invoice_id = invoices.id
                          AND p.status = 'successful'), 0) AS paid_amount,
              -- BW2: the linked print order (invoices → project → latest order).
              -- A campus usually has ONE active project, so the latest order on
              -- that project is the order this invoice bills. Null when the
              -- invoice has no project or no order exists yet.
              (SELECT po.order_no FROM print_orders po
                WHERE po.project_id = invoices.project_id
                ORDER BY po.created_at DESC LIMIT 1) AS order_no
         FROM invoices WHERE client_id = $1 ORDER BY created_at DESC LIMIT 100`,
      [user.client],
    );
    // Honest-empty (C28): name the reason so the screen never shows a fake
    // row. An empty ledger is a REAL server answer, not an error.
    if (res.rows.length === 0) {
      return { data: [], meta: { reason: 'no_invoices' } };
    }
    // `due_date` does not exist on `invoices` (0005) — it is returned as an
    // explicit null so the client renders `—`, never an invented date.
    return {
      data: res.rows.map((r: any) => ({
        ...r,
        dueDate: null,
        orderNo: r.order_no ?? null,
      })),
      meta: { dueDateAvailable: false },
    };
  }

  /**
   * Principal-facing payment INTENT (PRS §15.3 "POST /api/client/payments/
   * initiate"). Same server-verified rules as initiatePayment: records a
   * 'pending' payment against the caller's OWN school's invoice and NEVER
   * marks it successful (only the verified webhook does — C87/BR-090).
   */
  async initiatePaymentForClient(user: AuthedUser, dto: ClientInitiatePaymentDto) {
    // D-77: role gate FIRST, before the UUID guard and before the invoice lookup
    // — same ordering as issueInvoice ("denied by ROLE, not id"), so an
    // unauthorised caller cannot use the 404/400 split as an id-validity oracle.
    this.assertFinanceClientAuthority(user, 'start a payment on the school ledger');
    if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!dto.invoice_id) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'invoice_id required' });
    }
    // D-21 (client path): a non-UUID invoice_id must 404, never reach
    // `WHERE id = $1` → pg 22P02 → 500. The caller has no vendor scope to
    // check first (client-scoped via the token), so the guard runs directly.
    this.assertUuidId(dto.invoice_id, 'INVOICE_NOT_FOUND');
    // Server-side tenant check: the invoice MUST belong to the caller's school.
    const inv = await this.pool.query(
      `SELECT * FROM invoices WHERE id = $1 AND client_id = $2`,
      [dto.invoice_id, user.client],
    );
    if (!inv.rows.length) throw new NotFoundException({ code: 'INVOICE_NOT_FOUND' });
    return this.recordPaymentIntent(dto.invoice_id, inv.rows[0], dto);
  }

  private async nextInvoiceNo(): Promise<string> {
    // Atomic sequence — avoids the count(*)+1 duplicate race under concurrency.
    const res = await this.pool.query(`SELECT nextval('invoice_no_seq') AS n`);
    return `INV${res.rows[0].n}`;
  }

  /** Customer display name for the Razorpay link (only when outbound enabled). */
  private async clientName(clientId: string): Promise<string | null> {
    const res = await this.pool.query(`SELECT name FROM clients WHERE id = $1`, [clientId]);
    return res.rows[0]?.name ?? null;
  }

  /** C81: Razorpay callback_url after an invoice payment (env-configurable). */
  private confirmationUrl(invoiceId: string): string {
    const base = (process.env.PAYMENT_CALLBACK_BASE ?? 'https://www.edumid.com/payment/').replace(/\/$/, '');
    return `${base}/${invoiceId}`;
  }
  private async getScopedInvoice(user: AuthedUser, invoiceId: string) {
    const res = await this.pool.query(
      `SELECT * FROM invoices WHERE id = $1 AND client_id IN
         (SELECT id FROM clients WHERE owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [invoiceId, user.vendor],
    );
    return res.rows[0] ?? null;
  }
  private async assertClient(user: AuthedUser, clientId: string) {
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }
}

export interface IssueInvoiceDto {
  project_id?: string;
  kind?: string;
  amount?: number;
  gst_amount?: number;
}
export interface InitiatePaymentDto {
  amount?: number;
  currency?: string;
  gateway?: string;
  gateway_ref?: string;
}
/** Principal-facing payment intent — the invoice is supplied in the body. */
export interface ClientInitiatePaymentDto extends InitiatePaymentDto {
  invoice_id?: string;
}
