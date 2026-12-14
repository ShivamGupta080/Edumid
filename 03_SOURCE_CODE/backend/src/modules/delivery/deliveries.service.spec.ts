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

// ── Item 3: D-65(b) — body-supplied `student_id` (single-student shipment) ───
// `shipments.student_id` / `students.id` are uuid columns. A malformed body id
// used to flow straight into `SELECT s.id FROM students … WHERE s.id = $1` →
// pg `22P02` → HTTP 500. It must 404 (STUDENT_NOT_FOUND) BEFORE any pg query,
// and a well-formed-but-absent uuid must still reach pg (no over-block).

describe('DeliveriesService dispatch body student_id guard (D-65b)', () => {
  const ORDER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const PROJECT = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  const ABSENT_STUDENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const GARBAGE = 'not-a-uuid';
  const calls: Array<{ sql: string; params: any[] }> = [];

  const makePool = () => ({
    query: jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      if (sql.includes('FROM print_orders o')) {
        return { rows: [{ id: ORDER, status: 'ready_for_dispatch', project_id: PROJECT, client_id: 'c1' }], rowCount: 1 };
      }
      if (sql.includes('FROM delivery_channels')) return { rows: [{ code: 'vrl', api_backed: false }], rowCount: 1 };
      if (sql.includes('SUM(oi.qty)')) return { rows: [{ n: 10 }], rowCount: 1 };
      if (sql.includes('SUM(dispatched_qty)')) return { rows: [{ n: 0 }], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    }),
    connect: jest.fn(),
  } as any);

  const user = { sub: 'u', vendor: 'v', client: 'c', role: 'vendor_admin' } as any;

  beforeEach(() => { calls.length = 0; });

  it('dispatch: malformed body student_id → 404 STUDENT_NOT_FOUND, raw id NEVER reaches pg', async () => {
    const svc = new DeliveriesService(makePool(), {} as any);
    await expect(
      svc.dispatch(user, ORDER, { channel: 'vrl', student_id: GARBAGE } as any, {} as any),
    ).rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
    expect(calls.some((c) => c.params.includes(GARBAGE))).toBe(false);
    expect(calls.some((c) => c.sql.includes('FROM students s'))).toBe(false);
  });

  it('dispatch: well-formed but absent student_id still queries pg (no over-block)', async () => {
    const svc = new DeliveriesService(makePool(), {} as any);
    await expect(
      svc.dispatch(user, ORDER, { channel: 'vrl', student_id: ABSENT_STUDENT } as any, {} as any),
    ).rejects.toMatchObject({ status: 400, response: { code: 'STUDENT_NOT_IN_ORDER_PROJECT' } });
    expect(calls.some((c) => c.params.includes(ABSENT_STUDENT))).toBe(true);
  });

  // Review finding on D-65(b): the gate must be PRESENCE-based, not truthiness —
  // `''`/0/false skip `if (dto.student_id)` yet still get bound into the uuid
  // column at the INSERT (pg 22P02 → 500), and the channel gateway has already
  // been called by then (an external shipment with no local row).
  it('dispatch: empty-string student_id → 404 STUDENT_NOT_FOUND, never bound into the INSERT', async () => {
    const svc = new DeliveriesService(makePool(), {} as any);
    await expect(
      svc.dispatch(user, ORDER, { channel: 'vrl', student_id: '' } as any, {} as any),
    ).rejects.toMatchObject({ status: 404, response: { code: 'STUDENT_NOT_FOUND' } });
    expect(calls.some((c) => c.sql.includes('INSERT INTO shipments'))).toBe(false);
  });

  it('dispatch: out-of-scope order + malformed student_id → ORDER_NOT_FOUND (scope outranks the guard)', async () => {
    const pool = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('FROM print_orders o')) return { rows: [], rowCount: 0 }; // not the caller's order
        return { rows: [], rowCount: 0 };
      }),
      connect: jest.fn(),
    } as any;
    const svc = new DeliveriesService(pool, {} as any);
    await expect(
      svc.dispatch(user, ORDER, { channel: 'vrl', student_id: GARBAGE } as any, {} as any),
    ).rejects.toMatchObject({ status: 404, response: { code: 'ORDER_NOT_FOUND' } });
  });
});

// ── Item 2: receipt confirmation vs class distribution separation ────────────

describe('DeliveriesService receipt authorisation (item 2)', () => {
  const pool = {
    query: jest.fn(async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM shipments s')) return { rows: [{ id: params[0], status: 'shipped', dispatched_qty: 10, received_qty: 10, distributed_qty: 0, print_order_id: 'po-1', project_id: 'proj-1' }] };
      if (sql.includes('UPDATE shipments')) return { rows: [{ id: params[0], status: 'delivered' }] };
      if (sql.includes('INTO delivery_receipts')) return { rows: [{ id: 'r1' }] };
      if (sql.includes('INTO shipment_events')) return { rows: [] };
      if (sql.includes('INTO audit_events')) return { rows: [] };
      if (sql.includes('FROM shipments WHERE print_order_id')) return { rows: [] };
      if (sql.includes('SUM(oi.qty)') || sql.includes('count(*)::int')) return { rows: [{ n: 10 }] };
      if (sql.includes('FROM print_orders')) return { rows: [{ status: 'shipped' }] };
      if (sql.includes('UPDATE print_orders')) return { rows: [] };
      return { rows: [], rowCount: 0 };
    }),
    connect: jest.fn(),
  } as any;
  const SID = '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012';
  const principal = { sub: 'u-p', role: 'school_admin', vendor: null, client: 'c1' };
  const sp = { sub: 'u-sp', role: 'super_principal', vendor: null, client: 'c1' };
  const owner = { sub: 'u-o', role: 'super_admin', vendor: null, client: null };
  const teacher = { sub: 'u-t', role: 'teacher', vendor: null, client: 'c1' };
  const vp = { sub: 'u-vp', role: 'vice_principal', vendor: null, client: 'c1' };
  const co = { sub: 'u-co', role: 'school_coordinator', vendor: null, client: 'c1' };
  const staff = { sub: 'u-st', role: 'staff', vendor: null, client: 'c1' };
  const student = { sub: 'u-s', role: 'student', vendor: null, client: 'c1' };
  const parent = { sub: 'u-par', role: 'parent', vendor: null, client: 'c1' };

  it('receipt confirmation: Teacher/VP/Coordinator/Staff/Student/Parent → 403 RECEIPT_NOT_PERMITTED (gate before any write)', async () => {
    const svc = new DeliveriesService(pool as unknown as Pool, {} as any);
    for (const u of [teacher, vp, co, staff, student, parent]) {
      await expect(svc.confirmReceipt(u as any, SID, { action: 'confirm_full' }, {} as any))
        .rejects.toMatchObject({ status: 403, response: { code: 'RECEIPT_NOT_PERMITTED' } });
    }
  });

  it('receipt confirmation: Principal / Super Principal / Owner pass', async () => {
    const svc = new DeliveriesService(pool as unknown as Pool, {} as any);
    for (const u of [principal, sp, owner]) {
      const r = await svc.confirmReceipt(u as any, SID, { action: 'confirm_full' }, {} as any);
      expect(r.data.action).toBe('confirm_full');
    }
  });

  it('class card distribution: Teacher keeps it (distribute passes); Student/Parent/Coordinator/Staff → 403 DISTRIBUTE_NOT_PERMITTED', async () => {
    const svc = new DeliveriesService(pool as unknown as Pool, {} as any);
    const r = await svc.confirmReceipt(teacher as any, SID, { action: 'distribute', qty: 5 }, {} as any);
    expect(r.data.action).toBe('distribute');
    for (const u of [student, parent, co, staff]) {
      await expect(svc.confirmReceipt(u as any, SID, { action: 'distribute', qty: 5 }, {} as any))
        .rejects.toMatchObject({ status: 403, response: { code: 'DISTRIBUTE_NOT_PERMITTED' } });
    }
  });
});
