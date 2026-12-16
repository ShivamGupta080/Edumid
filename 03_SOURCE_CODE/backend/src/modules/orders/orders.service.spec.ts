import { NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { OrdersService } from './orders.service';

/**
 * D-16 guard tests — malformed-id → 500 class (§21.6(3)/D-08/D-10/D-11/D-14/D-15).
 *
 * A garbage / non-UUID `:id` path param MUST 404 BEFORE it reaches any
 * `WHERE id = $N` query; a raw id raises Postgres `22P02 invalid input syntax
 * for type uuid` → 500, violating the documented empty-not-leak convention.
 *
 * Asserts the guard is the FIRST statement of the scoped helpers
 * (`assertProject` / `getScopedQuote` / `getClientQuote` / `getScopedOrder` /
 * `getScopedJob`) — `pool.query` is NEVER called with a garbage id
 * (guard-before-pg). Mirrors run-92's tasks guard contract.
 */
describe('OrdersService malformed-id guard (D-16)', () => {
  let service: OrdersService;
  const pool = { query: jest.fn() };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OrdersService(pool as unknown as Pool);
  });

  const GARBAGE = 'not-a-uuid';
  // D-98: the pipeline is vendor-side, so the fixture models a REAL vendor
  // console caller — owner_vendor_id set, NO client claim (a caller carrying both
  // is a D-021 school login and is refused by assertVendorSide).
  const user = { sub: 'u', vendor: 'v', client: null, role: 'vendor_admin' } as any;
  const principal = { sub: 'u', vendor: null, client: 'c', role: 'school_admin' } as any;
  const req = {} as any;

  it('acceptQuote: garbage quoteId → 404, pool.query NEVER called', async () => {
    await expect(service.acceptQuote(user, GARBAGE, req)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('acceptQuoteForClient: garbage quoteId → 404, pool.query NEVER called', async () => {
    await expect(service.acceptQuoteForClient(principal, GARBAGE, req)).rejects.toThrow(
      NotFoundException,
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('createQuote: garbage projectId → 404 PROJECT_NOT_FOUND, pool.query NEVER called', async () => {
    await expect(service.createQuote(user, GARBAGE, {} as any)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('confirmPrintOrder: garbage projectId → 404, pool.query NEVER called', async () => {
    await expect(service.confirmPrintOrder(user, GARBAGE, GARBAGE, req)).rejects.toThrow(
      NotFoundException,
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('releaseProduction: garbage printOrderId → 404, pool.query NEVER called', async () => {
    await expect(service.releaseProduction(user, GARBAGE, req)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('startPrinting: garbage jobId → 404, pool.query NEVER called', async () => {
    await expect(service.startPrinting(user, GARBAGE, req)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('recordQc: garbage jobId → 404, pool.query NEVER called', async () => {
    await expect(service.recordQc(user, GARBAGE, { disposition: 'accept' })).rejects.toThrow(
      NotFoundException,
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a valid-format (nonexistent) UUID still queries — guard does not over-block', async () => {
    const VALID = '22222222-2222-4222-8222-222222222222';
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
    await expect(service.acceptQuote(user, VALID, req)).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalled(); // reached pg (clean 404, not guard-blocked)
  });

  /**
   * D-98: `@RequireScope('vendor')` is a tenant claim, so a D-021 school login
   * (both claims) passes the scope and used to pass the service check. The gate
   * must refuse it BEFORE any query — 403 outranks 404, so no id/existence oracle.
   */
  it('D-98: a D-021 caller (both claims) is refused 403 with ZERO queries on every pipeline door', async () => {
    const d021 = { sub: 'u', vendor: 'v', client: 'c', role: 'student' } as any;
    for (const call of [
      () => service.createQuote(d021, GARBAGE, {} as any),
      () => service.acceptQuote(d021, GARBAGE, req),
      () => service.confirmPrintOrder(d021, GARBAGE, GARBAGE, req),
      () => service.releaseProduction(d021, GARBAGE, req),
      () => service.startPrinting(d021, GARBAGE, req),
      () => service.recordQc(d021, GARBAGE, { disposition: 'accept' } as any),
    ]) {
      await expect(call()).rejects.toMatchObject({ response: { code: 'NOT_AUTHORISED' } });
    }
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('D-98: an end-recipient role is refused 403 on the client quote door, the Principal is not', async () => {
    const student = { sub: 'u', vendor: null, client: 'c', role: 'student' } as any;
    await expect(service.acceptQuoteForClient(student, GARBAGE, req)).rejects.toMatchObject({
      response: { code: 'NOT_AUTHORISED' },
    });
    expect(pool.query).not.toHaveBeenCalled();
    // The Principal reaches the (garbage) id guard → 404, i.e. the gate let it through.
    await expect(service.acceptQuoteForClient(principal, GARBAGE, req)).rejects.toThrow(NotFoundException);
  });
});
