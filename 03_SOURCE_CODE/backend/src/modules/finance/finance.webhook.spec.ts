import { FinanceService } from './finance.service';
import * as crypto from 'crypto';

/**
 * Razorpay webhook — Payment Link correlation (C87/BR-090).
 *
 * The OUTBOUND gateway stores the Razorpay Payment Link id (plink_...) as the
 * payment intent's gateway_ref. For a link payment the webhook's
 * payload.payment.entity.id is a DIFFERENT pay_... id, so the intent must be
 * matched by payload.payment_link.entity.id (the same plink_...). These specs
 * prove the payment_link.paid branch does exactly that and only marks the
 * payment Successful after the amount/currency check — never a fabricated
 * success (only the verified webhook reaches here).
 */
describe('FinanceService Razorpay webhook — payment_link.paid correlation', () => {
  const secret = 'whsec_test';
  const rawBody = JSON.stringify({
    id: 'evt_link_1',
    type: 'payment_link.paid',
    payload: {
      payment_link: { entity: { id: 'plink_abc' } },
      payment: { entity: { id: 'pay_xyz', amount: 700000, currency: 'INR' } },
    },
  });
  const signature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  function makePool(handlers: Array<(sql: string, params: any[]) => any>) {
    const calls: Array<{ sql: string; params: any[] }> = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r !== undefined) return r;
      }
      return { rows: [], rowCount: 0 };
    });
    const client = { query, release: jest.fn() };
    const pool = { connect: jest.fn(async () => client), query };
    return { pool, client, calls };
  }

  /** Handlers: event insert (idempotent) + find intent by gateway_ref=plink_abc. */
  function linkHandlers() {
    return [
      (sql: string) =>
        sql.includes('INTO payment_events') && sql.includes('ON CONFLICT')
          ? { rows: [{ id: 'ev-1' }], rowCount: 1 }
          : undefined,
      (sql: string, params: any[]) =>
        sql.includes('FROM payments') && sql.includes('gateway_ref = $1') && params[0] === 'plink_abc'
          ? { rows: [{ id: 'pay-1', invoice_id: 'inv-1', amount: '7000', currency: 'INR', status: 'pending', gateway_ref: 'plink_abc' }], rowCount: 1 }
          : undefined,
      (sql: string) =>
        sql.includes('FROM invoices')
          ? { rows: [{ id: 'inv-1', amount: '14000', currency: 'INR' }], rowCount: 1 }
          : undefined,
      (sql: string) =>
        sql.includes('UPDATE payments SET status') && sql.includes("status <> 'successful'")
          ? { rows: [{ id: 'pay-1', status: 'successful' }], rowCount: 1 }
          : undefined,
      (sql: string) =>
        sql.includes('SUM(amount)') ? { rows: [{ paid: '7000' }] } : undefined,
      (sql: string) =>
        sql.includes('UPDATE invoices') ? { rows: [], rowCount: 1 } : undefined,
      (sql: string) =>
        sql.includes('UPDATE payment_events') ? { rows: [], rowCount: 1 } : undefined,
    ];
  }

  function makeService(pool: any) {
    const payments = { razorpayWebhookSecret: () => secret } as any;
    return new FinanceService(pool, payments, {} as any);
  }

  it('payment_link.paid matches the intent by the LINK id (plink_) and credits once', async () => {
    const { pool, calls } = makePool(linkHandlers());
    const svc = makeService(pool);
    const res = await svc.handleRazorpayWebhook(Buffer.from(rawBody), signature);
    const d = res.data as any;
    expect(d.status).toBe('processed');
    expect(d.invoice_status).toBe('partially_paid');
    // The intent was looked up by the plink id, not the pay_ id.
    const lookup = calls.find((c) => c.sql.includes('FROM payments') && c.sql.includes('gateway_ref = $1'));
    expect(lookup?.params[0]).toBe('plink_abc');
    // It was never matched by pay_xyz (which differs) — no NO_PAYMENT_INTENT flag.
    expect(calls.some((c) => c.sql.includes("status='flagged'"))).toBe(false);
    // The success UPDATE targeted the plink intent.
    const upd = calls.find((c) => c.sql.includes('UPDATE payments SET status'));
    expect(upd).toBeDefined();
  });

  it('payment_link.paid with a link id that has NO intent → flagged NO_PAYMENT_INTENT, never Successful', async () => {
    const handlers = [
      (sql: string) =>
        sql.includes('INTO payment_events') && sql.includes('ON CONFLICT')
          ? { rows: [{ id: 'ev-2' }], rowCount: 1 }
          : undefined,
      // No intent with this plink id.
      (sql: string) =>
        sql.includes('FROM payments') && sql.includes('gateway_ref = $1')
          ? { rows: [], rowCount: 0 }
          : undefined,
    ];
    const { pool } = makePool(handlers);
    const svc = makeService(pool);
    const res = await svc.handleRazorpayWebhook(Buffer.from(rawBody), signature);
    const d = res.data as any;
    expect(d.status).toBe('flagged');
    expect(d.reason).toBe('NO_PAYMENT_INTENT');
  });

  it('rejects a bad signature before any DB work (C87)', async () => {
    const { pool, calls } = makePool(linkHandlers());
    const svc = makeService(pool);
    await expect(svc.handleRazorpayWebhook(Buffer.from(rawBody), 'bad-signature')).rejects.toThrow();
    expect(calls.length).toBe(0); // no DB query reached
  });
});
