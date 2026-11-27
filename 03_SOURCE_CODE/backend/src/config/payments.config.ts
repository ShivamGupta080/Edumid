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
}
