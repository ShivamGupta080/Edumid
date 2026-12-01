import { RazorpayGateway, RazorpayGatewayError } from './razorpay.gateway';
import { PaymentsConfig } from '../../config/payments.config';

/**
 * Razorpay OUTBOUND gateway specs (C87/C81) — stub global fetch and assert on
 * the request body, auth header and error contract. No real network, no real
 * credentials; every fixture is synthetic.
 */
describe('RazorpayGateway', () => {
  const originalFetch = global.fetch;

  /** A fake PaymentsConfig (the gateway reads settings through this interface). */
  function config(overrides: Partial<PaymentsConfig> = {}): PaymentsConfig {
    return {
      hasRazorpayOutbound: () => true,
      razorpayKeyId: () => 'rzp_test_KEYID',
      razorpayKeySecret: () => 'rzp_test_KEYSECRET',
      razorpayBaseUrl: () => 'https://api.razorpay.com/v1',
      ...overrides,
    } as unknown as PaymentsConfig;
  }

  /** Stub global.fetch and capture the calls. */
  function stubFetch(impl: (url: string, init: any) => { ok: boolean; status: number; json: () => Promise<any> }) {
    const fetchMock = jest.fn(async (url: string, init: any) => impl(url, init));
    (global as any).fetch = fetchMock;
    return fetchMock;
  }

  afterEach(() => {
    (global as any).fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('POSTs the exact Payment Link body (amount paise, customer, notify, notes, callback) with Basic auth', async () => {
    const fetchMock = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'plink_test123', short_url: 'https://pay.razorpay.com/plink_test123' }),
    }));
    const gw = new RazorpayGateway(config());

    const link = await gw.createPaymentLink({
      amountPaise: 350000, // 50% advance of ₹7000 → ₹3500 → 350000 paise
      currency: 'INR',
      customer: { name: 'Aarav Sharma', email: 'aarav@example.com', contact: '9876543210' },
      description: 'EdumID order PO100001 advance payment',
      orderRef: 'order-1',
      callbackUrl: 'https://www.edumid.com/order/abc123',
    });

    expect(link).toEqual({ id: 'plink_test123', short_url: 'https://pay.razorpay.com/plink_test123' });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.razorpay.com/v1/payment_links');
    expect(init.method).toBe('POST');
    // Basic auth = base64(key_id:key_secret) — never the raw secret.
    expect(init.headers.Authorization).toBe(
      `Basic ${Buffer.from('rzp_test_KEYID:rzp_test_KEYSECRET').toString('base64')}`,
    );
    const body = JSON.parse(init.body);
    expect(body.amount).toBe(350000);           // paise (rupees × 100)
    expect(body.currency).toBe('INR');
    expect(body.accept_partial).toBe(false);
    expect(body.customer).toEqual({ name: 'Aarav Sharma', email: 'aarav@example.com', contact: '9876543210' });
    expect(body.notify).toEqual({ email: true, sms: true, whatsapp: false });
    expect(body.reminder_enable).toBe(true);
    expect(body.notes).toEqual({ order_ref: 'order-1' }); // correlation reference
    expect(body.callback_url).toBe('https://www.edumid.com/order/abc123');
    expect(body.callback_method).toBe('get');
  });

  it('omits notes/callback when not supplied', async () => {
    const fetchMock = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'plink_x', short_url: 'https://pay.razorpay.com/plink_x' }),
    }));
    const gw = new RazorpayGateway(config());
    await gw.createPaymentLink({ amountPaise: 1000 });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.notes).toBeUndefined();
    expect(body.callback_url).toBeUndefined();
  });

  it('disabled → throws a typed error and makes NO HTTP call', async () => {
    const fetchMock = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'plink_x', short_url: 'https://pay.razorpay.com/plink_x' }),
    }));
    const gw = new RazorpayGateway(config({ hasRazorpayOutbound: () => false }));

    await expect(gw.createPaymentLink({ amountPaise: 1000 })).rejects.toBeInstanceOf(RazorpayGatewayError);
    await expect(gw.createPaymentLink({ amountPaise: 1000 })).rejects.toMatchObject({ code: 'RAZORPAY_DISABLED' });
    await expect(gw.createOrder({ amountPaise: 1000 })).rejects.toMatchObject({ code: 'RAZORPAY_DISABLED' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('non-ok response → typed error with the HTTP status (never a silent success)', async () => {
    const fetchMock = stubFetch(() => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'BAD_ACCESS_KEY', description: 'Invalid key' } }),
    }));
    const gw = new RazorpayGateway(config());

    await expect(gw.createPaymentLink({ amountPaise: 1000 })).rejects.toBeInstanceOf(RazorpayGatewayError);
    await expect(gw.createPaymentLink({ amountPaise: 1000 })).rejects.toMatchObject({
      code: 'RAZORPAY_HTTP_ERROR',
      status: 401,
    });
    expect(fetchMock).toHaveBeenCalled();
  });

  it('missing keys → typed RAZORPAY_NOT_CONFIGURED (auth never built from empty secret)', async () => {
    const fetchMock = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'plink_x', short_url: 'https://pay.razorpay.com/plink_x' }),
    }));
    const gw = new RazorpayGateway(
      config({ hasRazorpayOutbound: () => true, razorpayKeyId: () => '', razorpayKeySecret: () => '' }),
    );
    await expect(gw.createPaymentLink({ amountPaise: 1000 })).rejects.toMatchObject({
      code: 'RAZORPAY_NOT_CONFIGURED',
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('createOrder POSTs /orders with amount in paise and returns the order', async () => {
    const fetchMock = stubFetch(() => ({
      ok: true,
      status: 200,
      json: async () => ({ id: 'order_MB123', amount: 350000, currency: 'INR' }),
    }));
    const gw = new RazorpayGateway(config());

    const order = await gw.createOrder({ amountPaise: 350000, currency: 'INR', receipt: 'INV100001' });
    expect(order).toEqual({ id: 'order_MB123', amount: 350000, currency: 'INR' });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.razorpay.com/v1/orders');
    const body = JSON.parse(init.body);
    expect(body.amount).toBe(350000);
    expect(body.currency).toBe('INR');
    expect(body.receipt).toBe('INV100001');
  });
});
