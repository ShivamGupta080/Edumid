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
  const user = { sub: 'u', vendor: 'v', client: 'c', role: 'vendor_admin' } as any;
  const req = {} as any;

  it('acceptQuote: garbage quoteId → 404, pool.query NEVER called', async () => {
    await expect(service.acceptQuote(user, GARBAGE, req)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('acceptQuoteForClient: garbage quoteId → 404, pool.query NEVER called', async () => {
    await expect(service.acceptQuoteForClient(user, GARBAGE, req)).rejects.toThrow(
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
});
