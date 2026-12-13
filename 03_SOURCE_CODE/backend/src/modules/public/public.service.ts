import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { Pool, PoolClient } from 'pg';
import { DB_POOL } from '../db/db.module';
import { nextOrderNoValue } from '../orders/order_no.util';
import {
  CATALOG_DATA,
  CatalogData,
  CatalogItem,
  isPurchasable,
  projectCatalogItem,
  publicRate,
} from './catalog';
import { CheckoutDto } from './public.dto';
import { PaymentsConfig } from '../../config/payments.config';
import { RazorpayGateway } from '../gateway/razorpay.gateway';

/**
 * Public commerce API — C67 / C79 / PRS §7 (catalogue, checkout, track).
 *
 * Every rule is implemented EXACTLY as approved — no invented behaviour:
 *  • C67  ALL public eCommerce orders route AUTOMATICALLY to EdumID's own
 *         Default Main Vendor (the retail subsidiary), which fulfils 100% of
 *         them. NO other vendor, NO pending-assignment queue (C30 was replaced
 *         by C67). If the subsidiary is missing/inactive the checkout REFUSES
 *         (503) rather than falling back to a random vendor.
 *  • C79  The subsidiary is seller of record — every public order's client is
 *         owned AND serviced by it; the advance invoice is issued under it.
 *  • C82  Default payment terms 50/50: the advance link is 50% of the total.
 *         The order is created 'confirmed' but NOT released — production stays
 *         BLOCKED until the advance is server-verified (existing
 *         orders.service.assertVerifiedAdvance + releaseProduction are the gate;
 *         a release against an unpaid order is refused).
 *  • C87  A payment is NEVER marked Successful here. The checkout records an
 *         'initiated' intent + a Payment Link. Only a server-verified gateway
 *         webhook (FinanceService.handleRazorpayWebhook) sets Successful —
 *         that is a SEPARATE integration, not part of this public checkout.
 *
 * Data: reuses the existing order/project tables. A small `public_orders` table
 * (migration 0022) holds the tracking token + payment state + idempotency key.
 *
 * RLS: `clients` has RLS enabled (0001). A public request has no authenticated
 * principal, so the checkout transaction sets the RLS GUCs on a dedicated
 * client (app.vendor_id = subsidiary, app.is_platform = true) exactly the way
 * ScopeGuard does for scoped routes — app-layer scoping stays primary.
 */
@Injectable()
export class PublicService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    @Inject(CATALOG_DATA) private readonly catalogData: CatalogData,
    private readonly payments: PaymentsConfig,
    private readonly razorpay: RazorpayGateway,
  ) {}

  // ─────────────────────────── GET /public/catalog ───────────────────────────

  /** Serve the single source of truth: all items + status + public rate. */
  catalog() {
    const all = this.catalogData.ALL.map((i) => projectCatalogItem(i));
    return { data: all, total: all.length };
  }

  /** GET /public/product/:id — one catalogue item. */
  product(id: string) {
    const item = this.catalogData.byId(id);
    if (!item) throw new NotFoundException({ code: 'PRODUCT_NOT_FOUND' });
    return { data: projectCatalogItem(item) };
  }

  // ─────────────────────────── POST /public/checkout ─────────────────────────

  /**
   * Public website checkout. Returns a tracking token + order + advance Payment
   * Link. The payment is 'initiated' only — NEVER 'successful' (C87).
   */
  async checkout(dto: CheckoutDto) {
    // §20.1 idempotency — a replay returns the FIRST order, never a duplicate.
    if (dto.idempotency_key) {
      const dup = await this.pool.query(
        `SELECT * FROM public_orders WHERE idempotency_key = $1`,
        [dto.idempotency_key],
      );
      if (dup.rows.length) {
        return { data: { ...(await this.describe(dup.rows[0])), duplicate: true } };
      }
    }

    // Validate every line against the catalogue (purchasable only).
    const lines = this.resolveLines(dto);

    const total = Number(lines.reduce((s, l) => s + l.rate * l.qty, 0).toFixed(2));
    const advance = Number((total * 0.5).toFixed(2)); // C82 default 50% advance
    if (advance <= 0) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'Order total must be positive' });
    }

    // C67: resolve the Default Main Vendor retail subsidiary — and ONLY it.
    const subsidiary = await this.resolveSubsidiary();
    const vendorId = subsidiary.id;

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // RLS GUCs (second line; app-layer is primary). The new client is owned
      // and serviced by the subsidiary (C79).
      await client.query("SELECT set_config('app.vendor_id', $1, true)", [vendorId]);
      await client.query("SELECT set_config('app.is_platform', 'true', true)");

      const systemUser = await this.systemUserId(client);

      // C79: the subsidiary is seller of record → owner AND servicing vendor.
      const cl = await client.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status)
         VALUES ($1,$2,$3,$4,'active') RETURNING id`,
        [this.genSchoolCode(dto.customer.school), dto.customer.school || dto.customer.name, vendorId, vendorId],
      );
      const clientId = cl.rows[0].id;

      // Public-to-internal handoff: a production-ready project under the
      // subsidiary (C67). The design/variable-data payload is carried in the
      // order's config when the designer submits — here it is the cart snapshot.
      const proj = await client.query(
        `INSERT INTO projects (client_id, name, product_kind, status, created_by)
         VALUES ($1,$2,'id_card','draft',$3) RETURNING id`,
        [clientId, this.projectName(dto), systemUser],
      );
      const projectId = proj.rows[0].id;

      const orderNo = await this.nextOrderNo(client);
      // 'confirmed' but NOT 'released' → production blocked until the verified
      // advance (C67 mandatory). Release is a separate audited action.
      const po = await client.query(
        `INSERT INTO print_orders (project_id, order_no, version, status, confirmed_at)
         VALUES ($1,$2,1,'confirmed',now()) RETURNING id, order_no, status`,
        [projectId, orderNo],
      );
      const orderId = po.rows[0].id;

      // Advance invoice (C8 trigger: advance when the Print Order is confirmed;
      // GST pending CA validation → gst_amount 0, recorded but not filed).
      const invoiceNo = await this.nextInvoiceNo(client);
      const inv = await client.query(
        `INSERT INTO invoices (project_id, client_id, invoice_no, kind, status, amount, issued_at)
         VALUES ($1,$2,$3,'advance','issued',$4,now()) RETURNING id, invoice_no`,
        [projectId, clientId, invoiceNo, advance],
      );

      const publicRef = crypto.randomBytes(16).toString('hex'); // opaque tracking token

      // C81 Payment Link + C87 intent. When Razorpay OUTBOUND is enabled we
      // create a REAL Razorpay payment link (C82 50% advance in paise) and use
      // its id as gateway_ref (the field the verified webhook correlates on)
      // and its short_url as the payment link. When disabled we keep the exact
      // existing placeholder — NO gateway call, nothing breaks without
      // credentials (Shiprocket env-gating pattern). CORRELATION AMBIGUITY: the
      // current webhook matches payload.payment.entity.id (pay_...) against
      // gateway_ref; a Payment Link id (plink_...) differs, so the capture is
      // flagged NO_PAYMENT_INTENT (C87 safe side — never a fabricated
      // Successful). Completing the loop needs a webhook follow-up to also
      // match the link id / notes.order_ref — recorded, not silently invented.
      let gatewayRef: string | null = null;
      let paymentLink: string;
      if (this.payments.hasRazorpayOutbound()) {
        const link = await this.razorpay.createPaymentLink({
          amountPaise: Math.round(advance * 100),
          currency: 'INR',
          customer: {
            name: dto.customer.name,
            email: dto.customer.email,
            contact: dto.customer.phone,
          },
          description: `EdumID order ${orderNo} advance payment`,
          orderRef: orderId,
          callbackUrl: this.confirmationUrl(publicRef),
        });
        gatewayRef = link.id;          // plink_... — webhook correlation key
        paymentLink = link.short_url;  // the URL the customer pays at
      } else {
        paymentLink = this.buildPaymentLink(orderNo, advance);
      }

      // Payment INTENT (C87): 'initiated' — never 'successful'. gateway_ref is
      // the Razorpay link id when outbound is enabled, else null (the real
      // gateway session/webhook is a SEPARATE integration).
      const pay = await client.query(
        gatewayRef
          ? `INSERT INTO payments (invoice_id, amount, status, gateway, currency, gateway_ref)
             VALUES ($1,$2,'initiated','razorpay','INR',$3) RETURNING id, status`
          : `INSERT INTO payments (invoice_id, amount, status, gateway, currency)
             VALUES ($1,$2,'initiated','razorpay','INR') RETURNING id, status`,
        gatewayRef ? [inv.rows[0].id, advance, gatewayRef] : [inv.rows[0].id, advance],
      );

      const pr = await client.query(
        `INSERT INTO public_orders
           (public_ref, order_id, project_id, client_id, vendor_id,
            amount_total, advance_amount, payment_status, payment_link, idempotency_key)
         VALUES ($1,$2,$3,$4,$5,$6,$7,'initiated',$8,$9)
         RETURNING *`,
        [publicRef, orderId, projectId, clientId, vendorId,
         total, advance, paymentLink, dto.idempotency_key ?? null],
      );

      // C67: assignment/processing/fulfilment are audited (append-only).
      await client.query(
        `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
         VALUES ($1,'public_order.created',$2,$3,$4)`,
        [
          systemUser,
          `public_order:${publicRef}`,
          `vendor:${vendorId}`,
          JSON.stringify({
            order_id: orderId,
            order_no: orderNo,
            project_id: projectId,
            client_id: clientId,
            invoice_id: inv.rows[0].id,
            payment_id: pay.rows[0].id,
            amount_total: total,
            advance_amount: advance,
            payment_status: 'initiated',
            routed_to_vendor: vendorId,
            items: lines.map((l) => ({ product_id: l.item.id, sku: l.item.sku, qty: l.qty, rate: l.rate })),
          }),
        ],
      );

      await client.query('COMMIT');

      const row = pr.rows[0];
      return {
        data: {
          public_ref: row.public_ref,
          order_id: orderId,
          order_no: orderNo,
          amount: total,
          advance,
          payment_link: paymentLink,
          payment_status: row.payment_status, // 'initiated' — NOT successful
          status: 'awaiting_payment', // production blocked until verified advance
          routed_to: { vendor_id: vendorId, seller_of_record: true }, // C79
        },
      };
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  // ─────────────────────────── GET /public/track/:ref ────────────────────────

  /** Public tracking by opaque token — order, payment, production, dispatch. */
  async track(publicRef: string) {
    const row = await this.pool.query(`SELECT * FROM public_orders WHERE public_ref = $1`, [publicRef]);
    if (!row.rows.length) throw new NotFoundException({ code: 'ORDER_NOT_FOUND' });
    return { data: await this.describe(row.rows[0]) };
  }

  // ────────────────────────────── internals ──────────────────────────────

  /** Resolve + validate cart lines against the catalogue (purchasable only). */
  private resolveLines(dto: CheckoutDto) {
    const lines: { item: CatalogItem; qty: number; rate: number }[] = [];
    for (const it of dto.items) {
      const item = this.catalogData.byId(it.product_id);
      if (!item) throw new BadRequestException({ code: 'INVALID_ITEM', message: `Unknown product ${it.product_id}` });
      if (!isPurchasable(item)) {
        // Draft/Archived (or unpriced) items are NEVER purchasable.
        throw new BadRequestException({
          code: 'NOT_PURCHASABLE',
          message: `${item.id} (${item.status}) is not available for purchase`,
        });
      }
      const rate = publicRate(item);
      const moq = item.moq ?? 1;
      if (it.qty < moq) {
        throw new BadRequestException({
          code: 'BELOW_MOQ',
          message: `${item.id} requires a minimum quantity of ${moq}`,
        });
      }
      lines.push({ item, qty: it.qty, rate });
    }
    return lines;
  }

  /**
   * C67: the ONLY vendor a public order may route to. A public order must NEVER
   * go to a random vendor or an assignment queue; if the retail subsidiary is
   * missing/inactive the checkout refuses rather than silently misrouting.
   */
  private async resolveSubsidiary(): Promise<{ id: string }> {
    const res = await this.pool.query(
      `SELECT id, vendor_code, name FROM vendors
        WHERE is_default = TRUE AND kind = 'main_vendor'
          AND status = 'active' AND deleted_at IS NULL
        LIMIT 1`,
    );
    if (!res.rows.length) {
      throw new ServiceUnavailableException({
        code: 'RETAIL_SUBSIDIARY_NOT_CONFIGURED',
        message: 'The Default Main Vendor (retail subsidiary) is not configured or inactive (C67/C79)',
      });
    }
    return res.rows[0];
  }

  /**
   * `projects.created_by` is NOT NULL. A public order has no authenticated
   * principal, so a dedicated system account is the creator (idempotent).
   */
  private async systemUserId(client: PoolClient): Promise<string> {
    const res = await client.query(
      `INSERT INTO users (email, full_name, status, is_super_admin)
       VALUES ('system@edumid.internal', 'System', 'active', FALSE)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
       RETURNING id`,
    );
    return res.rows[0].id;
  }

  private async nextOrderNo(client: PoolClient): Promise<string> {
    // D-09 collision-proof: the old `count(*)+1` raced — two concurrent public
    // checkouts read the same count and computed the SAME `PO1000XX`, so the
    // second INSERT violated print_orders_order_no_key -> 500 on the money path
    // (surfaced by m8-bench). nextOrderNoValue appends a random hex suffix so
    // same-count generations are distinct. Long-term atomic `order_no_seq` is
    // owner-gated (see order_no.util.ts).
    const res = await client.query(`SELECT count(*)::int AS n FROM print_orders`);
    return nextOrderNoValue(res.rows[0].n);
  }

  private async nextInvoiceNo(client: PoolClient): Promise<string> {
    // Atomic sequence (matches finance.service) — race-safe under concurrency.
    const res = await client.query(`SELECT nextval('invoice_no_seq') AS n`);
    return `INV${res.rows[0].n}`;
  }

  /**
   * C81 Payment Link. Base is env-configurable (PUBLIC_PAYMENT_LINK_BASE).
   * This GENERATES the link URL only — creating the gateway session and the
   * server-verified webhook that confirms it are a SEPARATE integration. The
   * payment remains 'initiated'; this is never a success marker (C87).
   */
  private buildPaymentLink(orderNo: string, advance: number): string {
    const base = (process.env.PUBLIC_PAYMENT_LINK_BASE ?? 'https://pay.edumid.com/checkout/').replace(/\/$/, '');
    return `${base}/${orderNo}?amount=${advance.toFixed(2)}`;
  }

  /**
   * C81: the page the customer is redirected to after paying (Razorpay
   * callback_url). Base is env-configurable (PUBLIC_PAYMENT_CALLBACK_BASE);
   * the opaque public_ref makes the confirmation page non-guessable.
   */
  private confirmationUrl(publicRef: string): string {
    const base = (process.env.PUBLIC_PAYMENT_CALLBACK_BASE ?? 'https://www.edumid.com/order/').replace(/\/$/, '');
    return `${base}/${publicRef}`;
  }

  /** C22: every campus an independent school → a unique, normalised code. */
  private genSchoolCode(school?: string): string {
    const base = (school || 'PUB').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'PUB';
    return `${base}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  private projectName(dto: CheckoutDto): string {
    const first = dto.items[0];
    const item = this.catalogData.byId(first.product_id);
    const label = item?.name ?? first.product_id;
    const totalQty = dto.items.reduce((s, i) => s + i.qty, 0);
    return `${label} × ${totalQty} (public order)`;
  }

  /** Assemble the tracking payload (order/payment/production/dispatch). */
  private async describe(row: any) {
    const order = await this.pool.query(
      `SELECT id, order_no, status, confirmed_at, released_at FROM print_orders WHERE id = $1`,
      [row.order_id],
    );
    const project = await this.pool.query(
      `SELECT status FROM projects WHERE id = $1`,
      [row.project_id],
    );
    const payment = await this.pool.query(
      `SELECT p.status, p.amount, p.verified_at, p.gateway_ref
         FROM payments p JOIN invoices i ON i.id = p.invoice_id
        WHERE i.project_id = $1 AND i.kind = 'advance'
        ORDER BY p.created_at DESC LIMIT 1`,
      [row.project_id],
    );
    const shipment = await this.pool.query(
      `SELECT channel_code, carrier_name, tracking_no, awb_no, status, dispatched_qty, received_qty
         FROM shipments WHERE print_order_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [row.order_id],
    );
    const po = order.rows[0] ?? { status: null, order_no: null };
    const pay = payment.rows[0] ?? null;
    const ship = shipment.rows[0] ?? null;

    // C82: production is BLOCKED until the advance is server-verified. The order
    // only leaves 'confirmed' through the audited release action (C13/C67).
    const productionBlocked = po.status !== 'released' && po.status !== 'printing' &&
      po.status !== 'in_production' && po.status !== 'qc' && po.status !== 'completed';

    return {
      public_ref: row.public_ref,
      order_id: row.order_id,
      order_no: po.order_no,
      order_status: po.status,
      project_status: project.rows[0]?.status ?? null,
      amount_total: Number(row.amount_total),
      advance_amount: Number(row.advance_amount),
      payment: {
        status: pay?.status ?? 'initiated',
        amount: pay ? Number(pay.amount) : null,
        verified: !!pay?.verified_at, // C87: only a server-verified webhook sets this
        gateway_ref: pay?.gateway_ref ?? null,
      },
      production: {
        stage: po.status, // 'confirmed' → awaiting verified advance → blocked
        blocked: productionBlocked,
      },
      dispatch: ship
        ? {
            channel: ship.channel_code,
            carrier: ship.carrier_name,
            tracking_no: ship.tracking_no,
            awb_no: ship.awb_no,
            status: ship.status,
            dispatched_qty: Number(ship.dispatched_qty ?? 0),
            received_qty: Number(ship.received_qty ?? 0),
          }
        : null,
      routed_to_vendor: row.vendor_id,
    };
  }
}
