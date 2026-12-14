import { NotFoundException } from '@nestjs/common';
import { ApprovalsService } from './approvals.service';

/**
 * Approvals module malformed-`:id` guards (D-52).
 *
 * Every route on `ApprovalsController` (`POST /vendor/applications/:id/…`:
 * vendor-approve, vendor-reject, assign-role, approve, reject) funnels the RAW
 * path `:id` into `getApplication` → `SELECT … FROM vendor_applications WHERE id = $1`.
 * `vendor_applications.id` is a uuid column, so any non-UUID segment raised pg
 * `22P02 invalid input syntax for type uuid` → unhandled → HTTP 500 (same class
 * as D-08/D-10/D-27/D-29/D-48/D-49/D-50/D-51).
 *
 * Convention: garbage → 404 with the module's own code (`APPLICATION_NOT_FOUND`),
 * NEVER 500, and the guard fires BEFORE any pg query. The `@RequirePermission`
 * guard runs before the controller method, so a 403 outranks the 404 (no
 * id-oracle). Valid-format unknown UUIDs still reach pg (no over-block).
 */
describe('ApprovalsService malformed-id guards (D-52)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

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

  const build = (pool: any) => new ApprovalsService(pool);

  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? '';
    }
  };

  const VALID = '00000000-0000-0000-0000-000000000001';
  const mainVendor = { sub: 'u-mv', role: 'main_vendor', vendor: 'v-1', client: null } as any;
  const superAdmin = { sub: 'u-sa', role: 'super_admin', vendor: null, client: null } as any;

  // ── Stage 1 (Main Vendor) ────────────────────────────────────────────────
  it('vendorApprove garbage :id → NotFound APPLICATION_NOT_FOUND, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(svc.vendorApprove(mainVendor, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.vendorApprove(mainVendor, 'not-a-uuid'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  it('vendorReject garbage :id → NotFound APPLICATION_NOT_FOUND, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(svc.vendorReject(mainVendor, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.vendorReject(mainVendor, 'not-a-uuid'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  // ── Stage 2 / override (Super Admin) ─────────────────────────────────────
  it('assignRole garbage :id → NotFound APPLICATION_NOT_FOUND, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(svc.assignRole(superAdmin, 'not-a-uuid', 'main_vendor')).rejects.toThrow(
      NotFoundException,
    );
    const code = await codeOf(svc.assignRole(superAdmin, 'not-a-uuid', 'main_vendor'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  it('overrideApprove garbage :id → NotFound APPLICATION_NOT_FOUND, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(svc.overrideApprove(superAdmin, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.overrideApprove(superAdmin, 'not-a-uuid'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  it('reject garbage :id → NotFound APPLICATION_NOT_FOUND, NEVER queries pg', async () => {
    const pool = mockPool();
    const svc = build(pool);
    await expect(svc.reject(superAdmin, 'not-a-uuid')).rejects.toThrow(NotFoundException);
    const code = await codeOf(svc.reject(superAdmin, 'not-a-uuid'));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  it('SQL-injection-shaped :id → NotFound APPLICATION_NOT_FOUND, no query', async () => {
    const pool = mockPool();
    const svc = build(pool);
    const code = await codeOf(svc.vendorApprove(mainVendor, "1' OR '1'='1"));
    expect(pool.query).not.toHaveBeenCalled();
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  // ── No over-block: a well-formed but unknown UUID still reaches pg ───────
  it('vendorApprove valid-format UNKNOWN uuid still reaches pg (no over-block) → 404', async () => {
    const pool = mockPool(); // SELECT returns 0 rows
    const svc = build(pool);
    const code = await codeOf(svc.vendorApprove(mainVendor, VALID));
    expect(pool.query).toHaveBeenCalledTimes(1);
    expect(code).toBe('APPLICATION_NOT_FOUND');
  });

  it('happy path control: pending vendor_review application still transitions', async () => {
    const pool = mockPool([
      (sql) =>
        sql.includes('FROM vendor_applications')
          ? {
              rows: [
                {
                  id: VALID,
                  applicant_user_id: '00000000-0000-0000-0000-0000000000cc',
                  requested_role: 'vendor_admin',
                  status: 'pending',
                  stage: 'vendor_review',
                  linked_main_vendor_id: 'v-1',
                },
              ],
              rowCount: 1,
            }
          : undefined,
      (sql) => (sql.includes('UPDATE vendor_applications') ? { rows: [], rowCount: 1 } : undefined),
      (sql) => (sql.includes('INSERT INTO audit_events') ? { rows: [], rowCount: 1 } : undefined),
    ]);
    const svc = build(pool);
    const out = await svc.vendorApprove(mainVendor, VALID);
    expect(out).toEqual({ data: { id: VALID, status: 'vendor_approved', stage: 'role_assignment' } });
    expect(pool.query).toHaveBeenCalled();
  });
});
