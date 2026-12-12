import { NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DeliveriesService } from './deliveries.service';

/**
 * D-16 guard tests — malformed-id → 500 class (§21.6(3)/D-08/D-10/D-11/D-14/D-15).
 *
 * A garbage / non-UUID `:id` path param MUST 404 BEFORE it reaches any
 * `WHERE id = $N` query; a raw id raises Postgres `22P02 invalid input syntax
 * for type uuid` → 500, violating the documented empty-not-leak convention.
 *
 * These tests assert the guard is the FIRST statement of the scoped helpers
 * (`getScopedOrder` / `getScopedShipment`) — `pool.query` is NEVER called with
 * a garbage id (guard-before-pg). Mirrors run-92's tasks guard contract.
 */
describe('DeliveriesService malformed-id guard (D-16)', () => {
  let service: DeliveriesService;
  const pool = { query: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    service = new DeliveriesService(pool as unknown as Pool, {} as any);
  });

  const GARBAGE = 'not-a-uuid';
  const user = { sub: 'u', vendor: 'v', client: 'c', role: 'vendor_admin' } as any;

  it('markReadyForDispatch: garbage orderId → 404, pool.query NEVER called', async () => {
    await expect(service.markReadyForDispatch(user, GARBAGE, {}, {} as any)).rejects.toThrow(
      NotFoundException,
    );
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('dispatch: garbage orderId → 404, pool.query NEVER called', async () => {
    await expect(
      service.dispatch(user, GARBAGE, { channel: 'vrl' }, {} as any),
    ).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('listShipments: garbage orderId → 404, pool.query NEVER called', async () => {
    await expect(service.listShipments(user, GARBAGE)).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('updateTracking: garbage shipmentId → 404, pool.query NEVER called', async () => {
    await expect(
      service.updateTracking(user, GARBAGE, { status: 'delivered' }, {} as any),
    ).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('confirmReceipt: garbage shipmentId → 404, pool.query NEVER called', async () => {
    await expect(
      service.confirmReceipt(user, GARBAGE, { action: 'confirm_full' }, {} as any),
    ).rejects.toThrow(NotFoundException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('a valid-format (nonexistent) UUID still queries — guard does not over-block', async () => {
    const VALID = '11111111-1111-4111-8111-111111111111';
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 });
    await expect(service.listShipments(user, VALID)).rejects.toThrow(NotFoundException);
    expect(pool.query).toHaveBeenCalled(); // reached pg (clean 404, not guard-blocked)
  });
});
