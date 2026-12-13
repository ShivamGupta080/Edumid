import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';

/**
 * Tasks service specs (PRS §3.8 C51, §14.12) — mock the pg pool and assert on
 * the SQL + params the service issues (same style as attendance.service.spec.ts).
 * C51 is asserted directly: a client scope never receives `notes` or internal
 * tasks; a vendor scope receives its assigned internal tasks; super_admin sees
 * all. Tenant scoping is enforced from the token, never a body id.
 */
describe('TasksService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  /** A pool mock whose responses are driven by per-test SQL handlers. */
  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const schoolUser = { sub: 'user-1', role: 'school_admin', vendor: null, client: 'client-1' };
  const vendorUser = { sub: 'user-7', role: 'main_vendor', vendor: 'vendor-1', client: null };
  const superAdmin = { sub: 'sa-1', role: 'super_admin', vendor: null, client: null };

  // Real UUIDs — the service UUID-guards every :id before it reaches pg, so a
  // fixture id must be a well-formed UUID to exercise the SQL paths at all.
  const TID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d';

  /** A realistic tasks row (internal `notes` present to prove C51 stripping). */
  const taskRow = (over: any = {}) => ({
    id: 'task-1', client_id: 'client-1', project_id: 'proj-1', order_id: null,
    title: 'Collect missing photos', detail: 'Chase the field photographer',
    status: 'todo', priority: 'Medium', deadline: null, client_visible: false,
    notes: 'internal-secret', assigned_to_vendor_id: 'vendor-1',
    assigned_to_user_id: null, created_by: 'user-9', is_blocker: false,
    created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', ...over,
  });

  const createDto = {
    client_id: 'client-1', project_id: 'proj-1', title: 'Collect missing photos',
    detail: 'Chase the field photographer', priority: 'High' as const,
    client_visible: true, notes: 'internal-secret', assigned_to_vendor_id: 'vendor-1',
  };

  it('create for a school caller is tenant-locked to their OWN client and records created_by', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO tasks')) return undefined;
        expect(params[0]).toBe('client-1'); // client_id from the token, never a body id
        expect(params[12]).toBe('user-1');  // created_by = the caller
        return { rows: [taskRow({ created_by: 'user-1', client_visible: true })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.create(schoolUser, createDto);
    expect(res.data.status).toBe('todo');
    expect(res.data.client_visible).toBe(true);
    const insert = pool.calls.find((c) => c.sql.includes('INSERT INTO tasks'))!;
    expect(insert.params[5]).toBe('todo');    // default status
    expect(insert.params[6]).toBe('High');    // approved priority
    expect(insert.params[8]).toBe(true);      // client_visible
  });

  it('create for a school caller rejects a foreign body client_id (tenant isolation)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(
      svc.create(schoolUser, { ...createDto, client_id: 'client-other' }),
    ).rejects.toThrow(NotFoundException);
    expect(pool.calls.some((c) => c.sql.includes('INSERT INTO tasks'))).toBe(false);
  });

  it('create for a vendor caller takes client_id from the body (token has no client claim)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-9' }] } : undefined),
      (sql, params) => {
        if (!sql.includes('INSERT INTO tasks')) return undefined;
        expect(params[0]).toBe('client-9'); // supplied body client, validated to exist
        expect(params[12]).toBe('user-7');  // created_by = the vendor caller
        return { rows: [taskRow({ client_id: 'client-9', created_by: 'user-7' })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.create(vendorUser, { ...createDto, client_id: 'client-9' });
    expect(res.data.notes).toBe('internal-secret'); // vendor may see internal notes (C51)
  });

  it('create rejects an unapproved status (C51 — no invented states)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(
      svc.create(schoolUser, { ...createDto, status: 'urgent' as any }),
    ).rejects.toThrow(BadRequestException);
  });

  it('list for a school caller returns ONLY client_visible tasks and NEVER notes (C51)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql, params) => {
        if (!sql.includes('FROM tasks t')) return undefined;
        expect(params[0]).toBe('client-1');
        expect(sql).toContain('t.client_id = $1');
        expect(sql).toContain('t.client_visible = TRUE'); // C51: milestones only
        return { rows: [taskRow({ client_visible: true })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.list(schoolUser);
    expect(res.data[0].notes).toBeNull(); // C51: notes stripped for a client scope
    expect(res.data[0].client_visible).toBe(true);
  });

  it('list for a vendor caller returns internal tasks assigned to their vendor org (C51)', async () => {
    const pool = mockPool([
      (sql, params) => {
        if (!sql.includes('FROM tasks t')) return undefined;
        expect(params[0]).toBe('vendor-1');
        expect(sql).toContain('t.assigned_to_vendor_id = $1');
        return { rows: [taskRow()] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.list(vendorUser);
    expect(res.data[0].notes).toBe('internal-secret'); // vendor sees internal notes (C51)
  });

  it('list for a super_admin returns everything, notes included', async () => {
    const pool = mockPool([
      (sql) => {
        if (!sql.includes('FROM tasks t')) return undefined;
        expect(sql).not.toContain('t.client_visible');
        expect(sql).not.toContain('t.assigned_to_vendor_id');
        return { rows: [taskRow({ client_id: 'client-2' })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.list(superAdmin);
    expect(res.data[0].notes).toBe('internal-secret');
    expect(res.data[0].client_id).toBe('client-2');
  });

  it('list 404s a school caller with no live client scope (empty-not-leak)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [] } : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(svc.list(schoolUser)).rejects.toThrow(NotFoundException);
  });

  it('overdue filters deadline < now() AND status <> done within the caller scope', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql) => {
        if (!sql.includes('FROM tasks t')) return undefined;
        expect(sql).toContain('t.deadline < now()');
        expect(sql).toContain("t.status <> 'done'");
        return { rows: [taskRow({ status: 'in_progress', deadline: '2026-12-01T00:00:00Z', is_blocker: true, overdue: true })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.overdue(schoolUser);
    expect(res.data[0].is_blocker).toBe(true);
    expect(res.data[0].overdue).toBe(true);
    expect(res.data[0].notes).toBeNull(); // C51: stripped for a client scope
  });

  it('detail 404s a foreign-tenant or non-visible task (C51 empty-not-leak)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql) => (sql.includes('FROM tasks t') ? { rows: [] } : undefined), // not this scope's row
    ]);
    const svc = new TasksService(pool as any);
    await expect(svc.detail(schoolUser, TID)).rejects.toThrow(NotFoundException);
  });

  it('detail never leaks notes to a school caller even when the row has them (C51)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql) => (sql.includes('FROM tasks t') ? { rows: [taskRow({ client_visible: true })] } : undefined),
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.detail(schoolUser, TID);
    expect(res.data.notes).toBeNull();
  });

  // UUID-format guard (empty-not-leak convention, run-92): a garbage / non-UUID
  // :id must 404 BEFORE it reaches `WHERE id = $N` — a raw id raises pg
  // `22P02 invalid input syntax for type uuid` → 500. Reproduced on :5433.
  it('detail rejects a garbage/non-UUID id with 404 and NEVER queries pg (guard-before-pg)', async () => {
    const pool = mockPool();
    const svc = new TasksService(pool as any);
    await expect(svc.detail(schoolUser, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    // STRICTER (mock-pool would otherwise mask the real pg 22P02→500): the garbage
    // id must NEVER reach pool.query at all — guard fires before resolveReadScope
    // AND before the tasks SELECT.
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('update rejects a garbage/non-UUID id with 404 and NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = new TasksService(pool as any);
    await expect(
      svc.update(schoolUser, 'not-a-uuid', { status: 'done' }),
    ).rejects.toThrow(NotFoundException);
    expect(pool.calls.some((c) => c.sql.includes('FROM tasks WHERE id'))).toBe(false);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE tasks'))).toBe(false);
  });

  it('update is denied for a caller who is not the creator / assigned vendor (C51)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql) => (sql.includes('FROM tasks WHERE id = $1')
        ? { rows: [taskRow({ created_by: 'user-9', assigned_to_vendor_id: 'vendor-1' })] }
        : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(
      svc.update(schoolUser, TID, { status: 'done' }),
    ).rejects.toThrow(ForbiddenException);
    expect(pool.calls.some((c) => c.sql.includes('UPDATE tasks'))).toBe(false);
  });

  it('update allows the assigned vendor (C51)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM tasks WHERE id = $1')
        ? { rows: [taskRow({ assigned_to_vendor_id: 'vendor-1' })] }
        : undefined),
      (sql, params) => {
        if (!sql.includes('UPDATE tasks')) return undefined;
        expect(params[0]).toBe('done');
        expect(params[1]).toBe(TID);
        return { rows: [taskRow({ status: 'done' })] };
      },
    ]);
    const svc = new TasksService(pool as any);
    const res = await svc.update(vendorUser, TID, { status: 'done' });
    expect(res.data.status).toBe('done');
  });

  it('update 404s a foreign-tenant task for a school caller (tenant isolation)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM clients') ? { rows: [{ id: 'client-1' }] } : undefined),
      (sql) => (sql.includes('FROM tasks WHERE id = $1')
        ? { rows: [taskRow({ client_id: 'client-other' })] }
        : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(
      svc.update(schoolUser, TID, { status: 'done' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('update rejects an unapproved status', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM tasks WHERE id = $1')
        ? { rows: [taskRow({ assigned_to_vendor_id: 'vendor-1' })] }
        : undefined),
    ]);
    const svc = new TasksService(pool as any);
    await expect(
      svc.update(vendorUser, TID, { status: 'shipped' as any }),
    ).rejects.toThrow(BadRequestException);
  });
});
