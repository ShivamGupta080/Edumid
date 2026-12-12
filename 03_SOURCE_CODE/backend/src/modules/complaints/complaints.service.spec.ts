import { ForbiddenException, NotFoundException, BadRequestException } from '@nestjs/common';
import { ComplaintsService } from './complaints.service';

/**
 * Unit tests for the Complaints + SLA service (C37 lifecycle, C44 SLA,
 * C56 reopen). The pg Pool is mocked; no real student/school data is used.
 */

type Row = Record<string, any>;

/** Build a fake pg Pool whose `query` dispatches on the SQL text. */
function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

const schoolUser = { sub: 'user-1', role: 'school_admin', vendor: null, client: 'client-1' };
const superAdmin = { sub: 'sa-1', role: 'super_admin', vendor: null, client: 'client-1' };

// Complaint ids MUST be valid UUIDs: loadOwn() applies a UUID-format guard
// (empty-not-leak convention — a garbage/non-UUID id must 404, never reach pg
// and 500). Placeholder ids like 'c-1' would be rejected by that guard before
// status/permission logic runs, so the lifecycle tests below use real-shaped
// UUID fixtures to actually exercise confirm-close / reopen / resolve paths.
const CID = '11111111-1111-4111-8111-111111111111';
const CID_OTHER = '22222222-2222-4222-8222-222222222222'; // a foreign (other-tenant) complaint

describe('ComplaintsService', () => {
  it('raise inserts status=open, raised_by=caller, tenant = caller OWN client, and a created event (C37)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaint_categories') ? [{ id: 'cat-1', response_deadline_hours: 4, resolution_deadline_hours: 48 }] : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO complaints')) return undefined;
        // client_id from the token, never a body id
        expect(params[0]).toBe('client-1');
        expect(params[3]).toBe('user-1'); // raised_by = caller
        return [{ id: CID, status: 'open', priority: 'High', reopen_count: 0 }];
      },
      (sql, params) => {
        if (!sql.includes('INSERT INTO complaint_events')) return undefined;
        expect(params[2]).toBe('created');
        expect(params[4]).toBe('open');
        return [{ id: 'e-1' }];
      },
    ]);
    const svc = new ComplaintsService(pool);
    const res = await svc.raise(schoolUser as any, { subject: 'Card cracked', priority: 'High', categoryId: 'cat-1' });
    expect(res.data.status).toBe('open');
    expect(res.data.priority).toBe('High');
    // SLA clocks are computed from the category deadlines (C44)
    const insertSql = pool.query.mock.calls.find((c: any[]) => c[0].includes('INSERT INTO complaints'))[0];
    expect(insertSql).toContain("now() + ($7 || ' hours')::interval");
  });

  it('list scopes to the caller OWN school (never a body/query client id)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql, params) => {
        if (!sql.includes('FROM complaints c')) return undefined;
        expect(params[0]).toBe('client-1');
        expect(sql).toContain('c.client_id = $1');
        expect(sql).toContain('ORDER BY c.created_at DESC');
        return [{ id: CID, status: 'open', overdue: true, reopen_count: 0 }];
      },
    ]);
    const svc = new ComplaintsService(pool);
    const res = await svc.list(schoolUser as any);
    expect(res.data[0].overdue).toBe(true);
  });

  it('detail returns 404 for a foreign (other-tenant) complaint id', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints c') ? [] : undefined), // not this tenant's row
    ]);
    const svc = new ComplaintsService(pool);
    await expect(svc.detail(schoolUser as any, CID_OTHER)).rejects.toBeInstanceOf(NotFoundException);
  });

  // detail() reads `WHERE c.id = $1` on its OWN inline path (it does NOT go
  // through loadOwn()), so it must apply the SAME UUID-format guard loadOwn()
  // has: a garbage / non-UUID id must 404 BEFORE pg sees it — otherwise pg
  // raises 22P02 `invalid input syntax for type uuid` and the route 500s.
  it('detail rejects a garbage / non-UUID id with 404 BEFORE any pg query (empty-not-leak, same guard as loadOwn)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('FROM complaints c') ? [] : undefined),
    ]);
    const svc = new ComplaintsService(pool);
    await expect(svc.detail(schoolUser as any, 'not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
    // The guard must fire BEFORE pg is handed the garbage id (guard-first order).
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes('FROM complaints c'))).toBe(false);
  });

  it('resolve sets status=resolved without auto-closing (C37)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('SELECT * FROM complaints') ? [{ id: CID, client_id: 'client-1', status: 'open' }] : undefined),
      (sql, params) => {
        if (!sql.includes("SET status = 'resolved'")) return undefined;
        expect(params[1]).toBe('client-1');
        return [{ id: CID, status: 'resolved', reopen_count: 0 }];
      },
      (sql, params) => {
        if (!sql.includes('INSERT INTO complaint_events')) return undefined;
        expect(params[2]).toBe('resolved');
        return [{ id: 'e-1' }];
      },
    ]);
    const svc = new ComplaintsService(pool);
    const res = await svc.resolve(schoolUser as any, CID, { note: 'fixed' });
    expect(res.data.status).toBe('resolved');
  });

  it('confirm-close refuses a complaint that is not resolved (C37 confirm-before-close)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('SELECT * FROM complaints') ? [{ id: CID, client_id: 'client-1', status: 'open' }] : undefined),
    ]);
    const svc = new ComplaintsService(pool);
    await expect(svc.confirmClose(schoolUser as any, CID, {})).rejects.toBeInstanceOf(BadRequestException);
  });

  it('reopen within 7 days of resolution is allowed (C56)', async () => {
    const resolvedAt = new Date(Date.now() - 2 * 86_400_000); // 2 days ago
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('SELECT * FROM complaints')
        ? [{ id: CID, client_id: 'client-1', status: 'resolved', resolved_at: resolvedAt, reopen_count: 0 }] : undefined),
      (sql, params) => {
        if (!sql.includes("SET status = 'open'")) return undefined;
        expect(sql).toContain('reopen_count + 1');
        expect(params[0]).toBe('user-1'); // reopened_by = requester
        expect(params[1]).toBe('still damaged');
        return [{ id: CID, status: 'open', reopen_count: 1 }];
      },
      (sql, params) => {
        if (!sql.includes('INSERT INTO complaint_events')) return undefined;
        expect(params[2]).toBe('reopened');
        expect(params[3]).toBe('resolved');
        expect(params[4]).toBe('open');
        return [{ id: 'e-2' }];
      },
    ]);
    const svc = new ComplaintsService(pool);
    const res = await svc.reopen(schoolUser as any, CID, { reason: 'still damaged' });
    expect(res.data.status).toBe('open');
    expect(res.data.reopenCount).toBe(1);
  });

  it('reopen after 7 days is blocked for a school user but allowed for a Super Admin (C56)', async () => {
    const resolvedAt = new Date(Date.now() - 10 * 86_400_000); // 10 days ago

    // School user → 403 after the window.
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('SELECT * FROM complaints')
        ? [{ id: CID, client_id: 'client-1', status: 'resolved', resolved_at: resolvedAt, reopen_count: 0 }] : undefined),
    ]);
    const svc = new ComplaintsService(pool);
    await expect(svc.reopen(schoolUser as any, CID, { reason: 'late' }))
      .rejects.toBeInstanceOf(ForbiddenException);
    // No reopen write happened.
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes("SET status = 'open'"))).toBe(false);

    // Super Admin may reopen after the window.
    const pool2 = mockPool([
      (sql) => (sql.includes('FROM clients WHERE id = $1') ? [{ id: 'client-1' }] : undefined),
      (sql) => (sql.includes('SELECT * FROM complaints')
        ? [{ id: CID, client_id: 'client-1', status: 'resolved', resolved_at: resolvedAt, reopen_count: 0 }] : undefined),
      (sql) => (sql.includes("SET status = 'open'") ? [{ id: CID, status: 'open', reopen_count: 1 }] : undefined),
      (sql) => (sql.includes('INSERT INTO complaint_events') ? [{ id: 'e-3' }] : undefined),
    ]);
    const svc2 = new ComplaintsService(pool2);
    const res = await svc2.reopen(superAdmin as any, CID, { reason: 'platform escalation' });
    expect(res.data.status).toBe('open');
  });
});
