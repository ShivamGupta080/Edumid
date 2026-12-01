import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Payments / gateway configuration — C87, PRS §19.13 (audit finding 6.3).
 *
 * The Razorpay webhook secret is read ONLY from the environment
 * (RAZORPAY_WEBHOOK_SECRET). There is deliberately NO hard-coded fallback:
 * a payment is never marked Successful without a server-verified gateway
 * confirmation (BR-090), and with no configured secret the webhook handler
 * refuses to verify anything (returns 503). This keeps the secret out of code
 * and forces the operator to provide it per environment.
 */
export const PAYMENTS_KEYS = {
  RAZORPAY_WEBHOOK_SECRET: 'razorpay.webhookSecret',
  RAZORPAY_ENABLED: 'razorpay.enabled',
  RAZORPAY_KEY_ID: 'razorpay.keyId',
  RAZORPAY_KEY_SECRET: 'razorpay.keySecret',
  RAZORPAY_BASE_URL: 'razorpay.baseUrl',
} as const;

@Injectable()
export class PaymentsConfig {
  constructor(private readonly config: ConfigService) {}

  /** Server-held Razorpay webhook signing secret (HMAC-SHA256 key). */
  razorpayWebhookSecret(): string {
    const v = this.config.get<string>(PAYMENTS_KEYS.RAZORPAY_WEBHOOK_SECRET);
    return v ?? '';
  }

  /** True when a webhook secret is configured (webhook verification enabled). */
  hasRazorpayWebhookSecret(): boolean {
    return this.razorpayWebhookSecret().trim().length > 0;
  }

  /** Razorpay OUTBOUND: 'true' enables real payment-link/order creation. */
  razorpayEnabled(): boolean {
    return this.config.get<boolean>(PAYMENTS_KEYS.RAZORPAY_ENABLED) === true;
  }

  /** Razorpay API key id (Basic auth user). */
  razorpayKeyId(): string {
    return this.config.get<string>(PAYMENTS_KEYS.RAZORPAY_KEY_ID) ?? '';
  }

  /** Razorpay API key secret (Basic auth password). */
  razorpayKeySecret(): string {
    return this.config.get<string>(PAYMENTS_KEYS.RAZORPAY_KEY_SECRET) ?? '';
  }

  /** Razorpay API base URL (default https://api.razorpay.com/v1). */
  razorpayBaseUrl(): string {
    return (
      this.config.get<string>(PAYMENTS_KEYS.RAZORPAY_BASE_URL) ??
      'https://api.razorpay.com/v1'
    );
  }

  /**
   * The single gate for REAL Razorpay outbound calls: enabled AND both keys
   * configured. When false the flows keep their current placeholder/manual
   * behaviour (public checkout placeholder link, client-supplied gateway_ref)
   * so nothing breaks without credentials. Mirrors the SHIPROCKET_ENABLED gate.
   */
  hasRazorpayOutbound(): boolean {
    return (
      this.razorpayEnabled() &&
      this.razorpayKeyId().trim().length > 0 &&
      this.razorpayKeySecret().trim().length > 0
    );
  }
}
