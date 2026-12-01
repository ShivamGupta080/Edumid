import { Injectable, Logger } from '@nestjs/common';
import { PaymentsConfig } from '../../config/payments.config';

/**
 * Razorpay OUTBOUND gateway (C87 / PRS §19.13 — client-side of the gateway).
 *
 * INBOUND is the existing, separate server-verified webhook
 * (FinanceService.handleRazorpayWebhook) — this gateway is the OTHER half: it
 * CREATES payment links / orders on Razorpay so the customer has something to
 * pay. It is strictly outbound; it NEVER marks a payment Successful — only the
 * verified webhook does (BR-090).
 *
 * Env-gating (Shiprocket pattern): real HTTP calls happen ONLY when
 * PaymentsConfig.hasRazorpayOutbound() is true (RAZORPAY_ENABLED=true AND both
 * keys set). When disabled every method throws RazorpayGatewayError
 * ('RAZORPAY_DISABLED') and NO HTTP call is made — the flows keep their current
 * placeholder/manual behaviour. Credentials come from env, never the client.
 *
 * CORRELATION (closed): the outbound link's Razorpay `id` (plink_...) is stored
 *   as the payment intent's gateway_ref. The webhook's `payment_link.paid`
 *   event carries payload.payment_link.entity.id (the same plink_...) so
 *   FinanceService.handleRazorpayWebhook matches the intent by that id and
 *   runs the C87 capture (amount/currency check + once-only credit). The
 *   `payment.captured` path remains for order/checkout payments matched by
 *   payment id. A payment is Successful ONLY on the verified webhook (BR-090).
 */
export interface RazorpayCustomer {
  name?: string;
  email?: string;
  contact?: string;
}

export interface CreatePaymentLinkArgs {
  /** Amount in PAISE (Razorpay minor units — convert rupees ×100). */
  amountPaise: number;
  currency?: string;
  customer?: RazorpayCustomer;
  description?: string;
  /** Correlation reference carried in notes.order_ref (max 255 chars). */
  orderRef?: string;
  callbackUrl?: string;
}

export interface RazorpayPaymentLink {
  /** Razorpay Payment Link id (plink_...) — stored as gateway_ref. */
  id: string;
  /** Short public URL the customer pays at. */
  short_url: string;
}

export interface CreateOrderArgs {
  amountPaise: number;
  currency?: string;
  /** Unique merchant receipt reference (≤ 40 chars). */
  receipt?: string;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
}

/** Typed failure — never a silent success (task contract). */
export class RazorpayGatewayError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly body?: unknown;

  constructor(code: string, message: string, status?: number, body?: unknown) {
    super(message);
    this.name = 'RazorpayGatewayError';
    this.code = code;
    this.status = status;
    this.body = body;
  }
}

@Injectable()
export class RazorpayGateway {
  readonly channel = 'RAZORPAY';
  private readonly logger = new Logger(RazorpayGateway.name);

  constructor(private readonly payments: PaymentsConfig) {}

  /** Create a Payment Link (POST /payment_links) — C81 Payment Link document. */
  async createPaymentLink(args: CreatePaymentLinkArgs): Promise<RazorpayPaymentLink> {
    this.assertEnabled();
    const body: Record<string, unknown> = {
      amount: args.amountPaise,
      currency: args.currency ?? 'INR',
      accept_partial: false,
      description: args.description,
      customer: args.customer,
      notify: { email: true, sms: true, whatsapp: false },
      reminder_enable: true,
      callback_method: 'get',
    };
    if (args.orderRef) body.notes = { order_ref: String(args.orderRef) };
    if (args.callbackUrl) body.callback_url = args.callbackUrl;
    const res = await this.request('POST', '/payment_links', body);
    if (!res?.id || !res?.short_url) {
      throw new RazorpayGatewayError(
        'RAZORPAY_BAD_RESPONSE',
        'Razorpay payment link response missing id/short_url',
        200,
        res,
      );
    }
    return { id: String(res.id), short_url: String(res.short_url) };
  }

  /** Create a payment Order (POST /orders). */
  async createOrder(args: CreateOrderArgs): Promise<RazorpayOrder> {
    this.assertEnabled();
    const body: Record<string, unknown> = {
      amount: args.amountPaise,
      currency: args.currency ?? 'INR',
    };
    if (args.receipt) body.receipt = args.receipt;
    const res = await this.request('POST', '/orders', body);
    if (!res?.id) {
      throw new RazorpayGatewayError(
        'RAZORPAY_BAD_RESPONSE',
        'Razorpay order response missing id',
        200,
        res,
      );
    }
    return {
      id: String(res.id),
      amount: Number(res.amount ?? args.amountPaise),
      currency: String(res.currency ?? args.currency ?? 'INR'),
    };
  }

  /** Gate: no HTTP call when outbound is disabled. */
  private assertEnabled(): void {
    if (!this.payments.hasRazorpayOutbound()) {
      throw new RazorpayGatewayError(
        'RAZORPAY_DISABLED',
        'Razorpay outbound disabled (set RAZORPAY_ENABLED=true and both keys)',
      );
    }
  }

  /** Basic auth header from the API key pair (base64(key_id:key_secret)). */
  private authHeader(): string {
    const keyId = this.payments.razorpayKeyId();
    const keySecret = this.payments.razorpayKeySecret();
    if (!keyId || !keySecret) {
      throw new RazorpayGatewayError(
        'RAZORPAY_NOT_CONFIGURED',
        'Razorpay key id/secret not configured',
      );
    }
    return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
  }

  /** One fetch wrapper: global fetch, JSON body, typed error on non-ok. */
  private async request(method: string, path: string, body: Record<string, unknown>): Promise<any> {
    const url = `${this.payments.razorpayBaseUrl().replace(/\/$/, '')}${path}`;
    // Auth is built BEFORE the try so a missing key throws RAZORPAY_NOT_CONFIGURED
    // (a typed config error), never a network error, and never reaches fetch.
    const headers = { 'Content-Type': 'application/json', Authorization: this.authHeader() };
    let res: Response;
    try {
      res = await fetch(url, {
        method,
        headers,
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw new RazorpayGatewayError(
        'RAZORPAY_NETWORK_ERROR',
        `Razorpay ${method} ${path} network error: ${(e as Error).message}`,
      );
    }
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    if (!res.ok) {
      const message = `Razorpay ${method} ${path} failed: ${res.status} ${JSON.stringify(json ?? '')}`;
      this.logger.warn(message);
      throw new RazorpayGatewayError('RAZORPAY_HTTP_ERROR', message, res.status, json);
    }
    return json ?? {};
  }
}
