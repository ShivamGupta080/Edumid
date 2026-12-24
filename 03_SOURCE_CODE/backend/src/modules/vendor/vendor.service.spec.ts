import { NotFoundException } from '@nestjs/common';
import { VendorService } from './vendor.service';

/**
 * Vendor READ-endpoint specs (directive §12.3/§16.3 vendor-first) — mock the pg
 * pool and assert on the SQL + params the service issues (same style as
 * commission.service.spec.ts / attendance.service.spec.ts). No live DB, no curl,
 * no E2E; every fixture is synthetic. Honesty contract is asserted directly:
 * schema-less fields come back null, no-row comes back {data:null}+meta.reason.
 */
describe('VendorService (vendor-scoped GET reads)', () => {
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

  const vendorUser = { sub: 'user-v1', role: 'vendor_admin', vendor: 'vendor-1', client: null };
  const noVendorUser = { sub: 'user-x', role: 'field_executive', vendor: null, client: null };

  const PROFILE_SQL = () => (sql: string) =>
    sql.includes('FROM users u') && sql.includes('JOIN vendors v') && sql.includes('u.owner_vendor_id = $2');
  const CLIENT_ACCESS_SQL = () => (sql: string) =>
    sql.includes('FROM clients WHERE id = $1') && sql.includes('owner_vendor_id = $2');
  const PROJECT_SQL = () => (sql: string) =>
    sql.includes('FROM projects p') && sql.includes('ORDER BY p.created_at DESC') && sql.includes('LIMIT 1');
  const COUNTS_SQL = () => (sql: string) => sql.includes('COUNT(*)::int AS assigned');
  const STUDENT_SQL = () => (sql: string) =>
    sql.includes('FROM students s') && sql.includes('WHERE s.id = $1') && sql.includes('s.deleted_at IS NULL');
  const PRINT_ORDER_SQL = () => (sql: string) => sql.includes('FROM print_orders po');

  // ── 1. GET /vendor/profile ───────────────────────────────────────────────
  describe('profile', () => {
    it('returns the vendor staff identity + vendor org, honest nulls for schema-less fields', async () => {
      const pool = mockPool([
        (sql) =>
          PROFILE_SQL()(sql)
            ? {
                rows: [
                  {
                    user_id: 'user-v1',
                    full_name: 'Ravi Kumar',
                    email: 'ravi@vendor.test',
                    phone: '+919000000001',
                    account_status: 'active',
                    vendor_id: 'vendor-1',
                    vendor_code: 'mID1008',
                    vendor_name: 'Acme Vendor',
                    vendor_kind: 'sub_vendor',
                    vendor_status: 'active',
                  },
                ],
              }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.profile(vendorUser);

      // Real fields come through, scoped by the verified vendor claim.
      expect(pool.calls[0].params).toEqual(['user-v1', 'vendor-1']);
      expect(res.data.user).toEqual({
        id: 'user-v1', full_name: 'Ravi Kumar', email: 'ravi@vendor.test',
        phone: '+919000000001', status: 'active',
      });
      expect(res.data.vendor).toEqual({
        id: 'vendor-1', code: 'mID1008', name: 'Acme Vendor',
        kind: 'sub_vendor', status: 'active',
      });
      // Honesty: fields the schema does not store are explicit nulls + a reason.
      expect(res.data.school).toBeNull();
      expect(res.data.personal_info).toBeNull();
      expect(res.data.emergency_contact).toBeNull();
      expect(res.data.signature).toBeNull();
      expect(res.meta.reason).toMatch(/not stored/i);
    });

    it('returns {data:null, reason:no_vendor_scope} when the caller has no vendor claim', async () => {
      const pool = mockPool();
      const svc = new VendorService(pool as any);
      const res: any = await svc.profile(noVendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_vendor_scope');
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('returns {data:null, reason:vendor_profile_not_found} when the row is missing', async () => {
      const pool = mockPool([() => undefined]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.profile(vendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('vendor_profile_not_found');
    });
  });

  // ── 2. GET /vendor/clients/:clientId/project ─────────────────────────────
  describe('clientProject', () => {
    it('404s (never leaks) when the client is not owned/serviced by the vendor', async () => {
      const pool = mockPool([() => undefined]); // access check → no row
      const svc = new VendorService(pool as any);
      await expect(svc.clientProject(vendorUser, '99999999-9999-4999-8999-999999999999')).rejects.toThrow(NotFoundException);
    });

    it('a malformed :clientId 404s CLIENT_NOT_FOUND BEFORE any query (D-60)', async () => {
      const pool = mockPool([() => ({ rows: [{}], rowCount: 1 })]); // permissive: would match ANY id
      const svc = new VendorService(pool as any);
      await expect(svc.clientProject(vendorUser, 'not-a-uuid')).rejects.toMatchObject({
        status: 404,
        response: { code: 'CLIENT_NOT_FOUND' },
      });
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('returns the real project + roster counts + photo-based progress, honest nulls', async () => {
      const pool = mockPool([
        (sql) => (CLIENT_ACCESS_SQL()(sql) ? { rows: [{}], rowCount: 1 } : undefined),
        (sql) =>
          PROJECT_SQL()(sql)
            ? {
                rows: [
                  {
                    id: 'proj-1', name: 'Spring 2027 ID Cards', status: 'active',
                    product_kind: 'id_card', created_at: '2026-11-01', updated_at: '2026-12-01',
                  },
                ],
              }
            : undefined,
        (sql) =>
          COUNTS_SQL()(sql)
            ? { rows: [{ assigned: 40, photos_captured: 30, status_active: 38, status_graduated: 2, status_left: 0 }] }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.clientProject(vendorUser, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');

      // Tenancy: project read is filtered by the caller's vendor (owner OR servicing).
      const projCall = pool.calls.find((c) => c.sql.includes('FROM projects p'))!;
      expect(projCall.params).toEqual(['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'vendor-1']);
      expect(projCall.sql).toContain('owner_vendor_id');
      expect(projCall.sql).toContain('servicing_vendor_id');
      expect(projCall.sql).toMatch(/OR\s+c?\.?servicing_vendor_id = \$2/);

      expect(res.data.project.name).toBe('Spring 2027 ID Cards');
      expect(res.data.project.status).toBe('active');
      expect(res.data.counts.assigned).toBe(40);
      expect(res.data.counts.photos_captured).toBe(30);
      expect(res.data.counts.progress_pct).toBe(75); // 30/40
      // Honesty: session/address/contact/dates are not columns → null + reason.
      expect(res.data.session).toBeNull();
      expect(res.data.address).toBeNull();
      expect(res.data.contact_person).toBeNull();
      expect(res.data.contact_mobile).toBeNull();
      expect(res.data.assigned_date).toBeNull();
      expect(res.data.deadline).toBeNull();
      expect(res.meta.reason).toMatch(/not columns/i);
    });

    it('returns {data:null, reason:no_project_for_client} when the client has no project', async () => {
      const pool = mockPool([
        (sql) => (CLIENT_ACCESS_SQL()(sql) ? { rows: [{}], rowCount: 1 } : undefined),
        (sql) => (PROJECT_SQL()(sql) ? { rows: [] } : undefined),
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.clientProject(vendorUser, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_project_for_client');
    });

    it('progress_pct is null (not 0) when the roster is empty — never a fabricated 0%', async () => {
      const pool = mockPool([
        (sql) => (CLIENT_ACCESS_SQL()(sql) ? { rows: [{}], rowCount: 1 } : undefined),
        (sql) =>
          PROJECT_SQL()(sql)
            ? { rows: [{ id: 'proj-1', name: 'P', status: 'draft', product_kind: 'id_card', created_at: 'x', updated_at: 'y' }] }
            : undefined,
        (sql) => (COUNTS_SQL()(sql) ? { rows: [{ assigned: 0, photos_captured: 0, status_active: 0, status_graduated: 0, status_left: 0 }] } : undefined),
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.clientProject(vendorUser, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
      expect(res.data.counts.assigned).toBe(0);
      expect(res.data.counts.progress_pct).toBeNull();
    });
  });

  // ── 3. GET /vendor/students/:studentId/collection-workflow ───────────────
  describe('studentCollectionWorkflow', () => {
    it('404s when the student is not in a vendor-owned/serviced client', async () => {
      const pool = mockPool([() => undefined]);
      const svc = new VendorService(pool as any);
      await expect(svc.studentCollectionWorkflow(vendorUser, '88888888-8888-4888-8888-888888888888')).rejects.toThrow(NotFoundException);
    });

    it('a malformed :studentId 404s STUDENT_NOT_FOUND BEFORE any query (D-60)', async () => {
      const pool = mockPool([() => ({ rows: [{}], rowCount: 1 })]); // permissive: would match ANY id
      const svc = new VendorService(pool as any);
      await expect(svc.studentCollectionWorkflow(vendorUser, 'not-a-uuid')).rejects.toMatchObject({
        status: 404,
        response: { code: 'STUDENT_NOT_FOUND' },
      });
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('returns real student status + photo + linked print order, honest nulls for steps', async () => {
      const pool = mockPool([
        (sql) =>
          STUDENT_SQL()(sql)
            ? {
                rows: [
                  {
                    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', admission_no: 'ADM-1',
                    full_name: 'Asha', status: 'active', verified_at: '2026-12-02',
                    updated_at: '2026-12-03', photo_captured: true,
                  },
                ],
              }
            : undefined,
        (sql) =>
          PRINT_ORDER_SQL()(sql)
            ? { rows: [{ id: 'po-1', order_no: 'PO100001', status: 'printing', confirmed_at: '2026-12-05', released_at: '2026-12-06' }] }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.studentCollectionWorkflow(vendorUser, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

      // Tenancy: student read is filtered by the caller's vendor. D-93 swapped
      // the binding order — the student id is `$1`, the vendor `$2` — because
      // the previous `[vendorId, studentId]` pair fed the student id into a
      // placeholder the SQL never used, so every vendor call 500'd on bind.
      const stuCall = pool.calls.find((c) => c.sql.includes('FROM students s'))!;
      expect(stuCall.params).toEqual(['bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'vendor-1']);
      expect(stuCall.sql).toMatch(/owner_vendor_id = \$2 OR servicing_vendor_id = \$2/);

      expect(res.data.student).toEqual({
        id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', admission_no: 'ADM-1', full_name: 'Asha', status: 'active',
        verified_at: '2026-12-02', photo_captured: true, updated_at: '2026-12-03',
      });
      expect(res.data.print_order).toEqual({
        id: 'po-1', order_no: 'PO100001', status: 'printing',
        confirmed_at: '2026-12-05', released_at: '2026-12-06',
      });
      expect(res.data.identity_recorded).toBe(true);
      // Honesty: per-step workflow fields are not stored → null + reason.
      expect(res.data.data_status).toBeNull();
      expect(res.data.submission_status).toBeNull();
      expect(res.data.sync_status).toBeNull();
      expect(res.data.data_completion_pct).toBeNull();
      expect(res.data.collected_by).toBeNull();
      expect(res.meta.reason).toMatch(/not stored/i);
    });

    it('returns print_order:null when the student\'s client has no print order yet', async () => {
      const pool = mockPool([
        (sql) =>
          STUDENT_SQL()(sql)
            ? { rows: [{ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', admission_no: 'A', full_name: 'A', status: 'active', verified_at: null, updated_at: null, photo_captured: false }] }
            : undefined,
        (sql) => (PRINT_ORDER_SQL()(sql) ? { rows: [] } : undefined),
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.studentCollectionWorkflow(vendorUser, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
      expect(res.data.print_order).toBeNull();
      expect(res.data.student.photo_captured).toBe(false);
    });
  });

  // ── 4. GET /vendor/social-cards ──────────────────────────────────────────
  describe('socialCards', () => {
    it('returns {data:null, reason:no_vendor_scope} when the caller has no vendor claim', async () => {
      const pool = mockPool();
      const svc = new VendorService(pool as any);
      const res: any = await svc.socialCards(noVendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_vendor_scope');
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('is HONEST-EMPTY (no-social-cards-table) — never invents a card', async () => {
      const pool = mockPool();
      const svc = new VendorService(pool as any);
      const res: any = await svc.socialCards(vendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.available).toBe(false);
      expect(res.meta.reason).toBe('no-social-cards-table');
      expect(pool.query).not.toHaveBeenCalled(),
        'no social_cards table exists — nothing to query, nothing invented';
    });
  });

  // ── 5. GET /vendor/print-jobs ────────────────────────────────────────────
  describe('printJobs', () => {
    const PRINT_JOBS_SQL = () => (sql: string) =>
      sql.includes('FROM print_orders po') &&
      sql.includes('owner_vendor_id = $1') &&
      sql.includes('servicing_vendor_id = $1');

    it('returns {data:null, reason:no_vendor_scope} when the caller has no vendor claim', async () => {
      const pool = mockPool();
      const svc = new VendorService(pool as any);
      const res: any = await svc.printJobs(noVendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_vendor_scope');
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('returns the vendor REAL print orders, scoped to owner OR servicing vendor', async () => {
      const pool = mockPool([
        (sql) =>
          PRINT_JOBS_SQL()(sql)
            ? {
                rows: [
                  {
                    order_id: 'po-1', order_no: 'PO100001', quote_id: 'q-1', version: 1, status: 'printing',
                    confirmed_at: '2026-11-21', released_at: '2026-11-22', created_at: '2026-11-20',
                    project_id: 'proj-1', project_name: 'Spring 2027 ID Cards', product_kind: 'id_card',
                    client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', client_name: 'Green Valley Public School', job_count: 3,
                  },
                  {
                    order_id: 'po-2', order_no: 'PO100002', quote_id: null, version: 2, status: 'completed',
                    confirmed_at: null, released_at: null, created_at: '2026-11-19',
                    project_id: null, project_name: null, product_kind: null,
                    client_id: null, client_name: null, job_count: 0,
                  },
                ],
              }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.printJobs(vendorUser);

      // Tenancy: the read is filtered by the caller's verified vendor claim.
      expect(pool.calls[0].params).toEqual(['vendor-1']);
      expect(pool.calls[0].sql).toMatch(/owner_vendor_id = \$1/);
      expect(pool.calls[0].sql).toMatch(/servicing_vendor_id = \$1/);

      // D8: quote_id + version are real print_orders columns and must be selected
      // (screen 15 matches an order by quote_id, screen 16 renders Version).
      expect(pool.calls[0].sql).toMatch(/po\.quote_id/);
      expect(pool.calls[0].sql).toMatch(/po\.version/);

      // Real rows come through verbatim; absent per-student identity is null.
      expect(res.data[0]).toEqual({
        order_id: 'po-1', order_no: 'PO100001', quote_id: 'q-1', version: 1, status: 'printing',
        confirmed_at: '2026-11-21', released_at: '2026-11-22', created_at: '2026-11-20',
        project_id: 'proj-1', project_name: 'Spring 2027 ID Cards', product_kind: 'id_card',
        client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', client_name: 'Green Valley Public School', job_count: 3,
      });
      expect(res.data[1].quote_id).toBeNull();
      expect(res.data[1].version).toBe(2);
      expect(res.data[1].job_count).toBe(0);
      expect(res.meta.reason).toMatch(/not a column/i);
    });

    it('returns {data:null, reason:no_print_jobs} when the vendor has no print orders', async () => {
      const pool = mockPool([() => ({ rows: [] })]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.printJobs(vendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_print_jobs');
    });
  });

  // ── 6. GET /vendor/production-jobs (screen 17 Production floor) ──────────
  describe('productionJobs', () => {
    const PRODUCTION_JOBS_SQL = () => (sql: string) =>
      sql.includes('FROM production_jobs pj') &&
      sql.includes('owner_vendor_id = $1') &&
      sql.includes('servicing_vendor_id = $1');

    it('returns {data:null, reason:no_vendor_scope} when the caller has no vendor claim', async () => {
      const pool = mockPool();
      const svc = new VendorService(pool as any);
      const res: any = await svc.productionJobs(noVendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_vendor_scope');
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('returns real production_jobs rows scoped to owner OR servicing vendor, honest nulls', async () => {
      const pool = mockPool([
        (sql) =>
          PRODUCTION_JOBS_SQL()(sql)
            ? {
                rows: [
                  {
                    job_id: 'job-1', print_order_id: 'po-1', status: 'in_progress',
                    released_at: '2026-11-22', created_at: '2026-11-21', reprint_id: null,
                    order_no: 'PO100678', quote_id: 'q-1',
                    project_id: 'proj-1', project_name: 'Spring 2027 ID Cards',
                    client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', client_name: 'Green Valley Public School',
                    operator_id: 'user-op', operator_name: 'Ravi Kumar',
                    started_at: '2026-11-22T09:12:00Z', qc_failures: 24, cards_total: 2040,
                  },
                  {
                    job_id: 'job-2', print_order_id: 'po-2', status: 'released',
                    released_at: null, created_at: '2026-11-20', reprint_id: null,
                    order_no: 'PO100679', quote_id: null,
                    project_id: null, project_name: null,
                    client_id: null, client_name: null,
                    operator_id: null, operator_name: null,
                    started_at: null, qc_failures: 0, cards_total: null,
                  },
                ],
              }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.productionJobs(vendorUser);

      // Tenancy: filtered by the caller's verified vendor claim, same as printJobs().
      expect(pool.calls[0].params).toEqual(['vendor-1']);
      expect(pool.calls[0].sql).toMatch(/owner_vendor_id = \$1/);
      expect(pool.calls[0].sql).toMatch(/servicing_vendor_id = \$1/);
      expect(pool.calls[0].sql).toMatch(/p\.deleted_at IS NULL/);

      // Derived-from-real-table fields are read, not invented.
      expect(pool.calls[0].sql).toMatch(/production_stage_events/);
      expect(pool.calls[0].sql).toMatch(/qc_records/);
      expect(pool.calls[0].sql).toMatch(/quote_items/);

      expect(res.data[0]).toEqual({
        job_id: 'job-1', print_order_id: 'po-1', order_no: 'PO100678', status: 'in_progress',
        project_id: 'proj-1', project_name: 'Spring 2027 ID Cards',
        client_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', client_name: 'Green Valley Public School',
        released_at: '2026-11-22', started_at: '2026-11-22T09:12:00Z',
        qc_approved: null, operator_id: 'user-op', operator_name: 'Ravi Kumar',
        cards_total: 2040, cards_done: null, qc_failures: 24,
        quote_id: 'q-1', reprint_id: null, created_at: '2026-11-21',
      });
      // Honesty: no column anywhere for these two.
      expect(res.data[0].cards_done).toBeNull();
      expect(res.data[0].qc_approved).toBeNull();
      expect(res.meta.reason).toMatch(/cards_done/);
      expect(res.meta.reason).toMatch(/qc_approved/);
      // A missing LEFT JOIN row stays null, never a zero-filled guess.
      expect(res.data[1].operator_id).toBeNull();
      expect(res.data[1].started_at).toBeNull();
      expect(res.data[1].cards_total).toBeNull();
    });

    it('returns {data:null, reason:no_production_jobs} when the vendor has no jobs', async () => {
      const pool = mockPool([() => ({ rows: [] })]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.productionJobs(vendorUser);
      expect(res.data).toBeNull();
      expect(res.meta.reason).toBe('no_production_jobs');
    });
  });

  // ── 7. D-93 authority gate (all five school-wide reads) ──────────────────
  describe('assertVendorSide (D-93)', () => {
    const D021_STUDENT = {
      sub: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      role: 'student',
      vendor: 'vendor-1',
      client: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    };
    const SCHOOL_SIDE = { sub: 'u-school', role: 'school_admin', vendor: 'vendor-1', client: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' };

    const schoolWide = (svc: any, user: any) => [
      () => svc.clientProject(user, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
      () => svc.studentCollectionWorkflow(user, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),
      () => svc.socialCards(user),
      () => svc.printJobs(user),
      () => svc.productionJobs(user),
    ];

    it('refuses a D-021-shaped student token on every school-wide read BEFORE any query', async () => {
      for (let i = 0; i < schoolWide(null, D021_STUDENT).length; i++) {
        const pool = mockPool();
        const svc = new VendorService(pool as any);
        await expect(schoolWide(svc, D021_STUDENT)[i]()).rejects.toMatchObject({
          status: 403,
          response: { code: 'NOT_AUTHORISED' },
        });
        expect(pool.query).not.toHaveBeenCalled();
      }
    });

    it('refuses every client-carrying school role, before any query', async () => {
      for (const role of ['school_admin', 'super_principal', 'vice_principal', 'teacher', 'staff', 'parent', 'driver']) {
        const user = { ...SCHOOL_SIDE, role };
        for (let i = 0; i < schoolWide(null, user).length; i++) {
          const pool = mockPool();
          const svc = new VendorService(pool as any);
          await expect(schoolWide(svc, user)[i]()).rejects.toMatchObject({ status: 403 });
          expect(pool.query).not.toHaveBeenCalled();
        }
      }
    });

    it('403 outranks the 404 id guard — a garbage id never becomes an existence oracle', async () => {
      const pool = mockPool([() => ({ rows: [{}], rowCount: 1 })]); // permissive
      const svc = new VendorService(pool as any);
      await expect(svc.studentCollectionWorkflow(D021_STUDENT, 'not-a-uuid')).rejects.toMatchObject({
        status: 403,
        response: { code: 'NOT_AUTHORISED' },
      });
      expect(pool.query).not.toHaveBeenCalled();
    });

    it('never over-blocks: a vendor-side caller (client null) still reaches the query', async () => {
      const pool = mockPool([(sql) => (sql.includes('FROM print_orders po') ? { rows: [], rowCount: 0 } : undefined)]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.printJobs({ sub: 'v1', role: 'vendor_staff', vendor: 'vendor-1', client: null });
      expect(res.meta.reason).toBe('no_print_jobs');
      expect(pool.query).toHaveBeenCalledTimes(1);
    });

    it('super_admin is not blocked by the vendor-side gate', async () => {
      const pool = mockPool([(sql) => (sql.includes('FROM print_orders po') ? { rows: [], rowCount: 0 } : undefined)]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.printJobs({ sub: 'sa', role: 'super_admin', vendor: 'vendor-1', client: null });
      expect(res.meta.reason).toBe('no_print_jobs');
      expect(pool.query).toHaveBeenCalledTimes(1);
    });

    it('keeps /vendor/profile (the caller OWN users row) open to a school account', async () => {
      const pool = mockPool([
        (sql) =>
          PROFILE_SQL()(sql)
            ? {
                rows: [
                  {
                    user_id: 'u-school', full_name: 'Principal', email: 'p@x', phone: null,
                    account_status: 'active', vendor_id: 'vendor-1', vendor_code: 'V1',
                    vendor_name: 'Vendor', vendor_kind: 'main_vendor', vendor_status: 'active',
                  },
                ],
              }
            : undefined,
      ]);
      const svc = new VendorService(pool as any);
      const res: any = await svc.profile(SCHOOL_SIDE);
      expect(res.data.user.full_name).toBe('Principal');
      expect(pool.query).toHaveBeenCalledTimes(1);
    });
  });
});
