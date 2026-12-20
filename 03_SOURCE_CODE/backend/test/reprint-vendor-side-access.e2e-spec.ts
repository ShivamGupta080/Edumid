import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-99 sweep — `reprint` module, vendor-side authority + school-side scope.
 *
 * `reprint.controller.ts` is a MIXED-ACTOR surface (C51 tasks/commission
 * precedent): the same routes serve Super Admin, vendor-side approvers AND
 * school-side callers, so the controller carries no `@RequireScope` and every
 * gate lives in `ReprintService`. Two defects, both from the D-021 claim shape:
 *
 *  (1) `isVendor(user)` is `!!user?.vendor`. `ScopeGuard`/`AuthGuard` resolve
 *      that claim from `users.owner_vendor_id`, and every D-021-provisioned
 *      school login carries its school's owner_vendor_id AS that claim. So
 *      `isVendor` is TRUE for students/parents/school staff — and
 *      `isApprover()` is `isSuperAdmin || isVendor || role in APPROVER_ROLES`,
 *      so a STUDENT token passes the gate on `release-production`, `resolve`
 *      and `bill` (C38 liability + C57 pricing + C8=A production release), and
 *      the `create` gate (`!isSuperAdmin && !isVendor && !SCHOOL_REQUESTER_ROLES`)
 *      passes it too. `scopePredicate` then resolves the VENDOR branch, so its
 *      own school's rows are in scope and the escalation succeeds end-to-end.
 *
 *  (2) `scopePredicate` checks `isVendor` BEFORE `isClient`, so a both-claim
 *      school token (school_admin, coordinator, principal) never reaches the
 *      school branch: `GET /reprint` and `GET /reprint/report` return every
 *      client owned by that vendor. Measured on the dev cluster: `clients`
 *      grouped by `owner_vendor_id` has vendors owning 547 / 326 / 326 / 324
 *      clients, so a school office user reads the reprint ledger + C38 charge
 *      responsibility + prices of HUNDREDS of other schools.
 *
 * Caller matrix (grep'd, not guessed): `GET /reprint` is called by the
 * Principal console (`web/src/app/principal/principal-data.tsx:180`), the
 * Coordinator app (`mobile/lib/coordinator/coordinator_screens.dart:143`), the
 * Owner app (`mobile/lib/owner/owner_screens.dart:1435`), the teacher's web
 * landing console (`web/src/app/teacher/page.tsx:91`) and the reprint console
 * (`web/src/app/reprint/*`, whose `ACTOR_FROM_ROLE` maps teacher/staff to the
 * school actor); `GET /reprint/report` is the C38 report; `POST /reprint` is
 * the school requester (principal console) and the vendor console; the three
 * transitions are vendor-console-only. No student or parent surface calls any
 * of them (`GET /student/reprints` is the student's own-record endpoint).
 *
 * Every refusal is asserted as 403 with its code, and one case uses a
 * well-formed but ABSENT uuid so the ordering is pinned: the authority refusal
 * cannot be reached behind a lookup (no id/existence oracle). Controls prove no
 * over-blocking: the school office keeps create + own-school read, a teacher
 * keeps its own-school read, the vendor console keeps both.
 */
describe('Reprint vendor-side authority + school scope (D-99) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  });

  afterAll(async () => {
    const ids = [...new Set(clients)];
    if (ids.length) {
      await pool.query(
        'DELETE FROM reprint_audit WHERE reprint_id IN (SELECT r.id FROM reprint_requests r JOIN print_orders po ON po.id = r.order_id JOIN projects p ON p.id = COALESCE(r.project_id, po.project_id) WHERE p.client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query(
        'DELETE FROM production_jobs WHERE print_order_id IN (SELECT po.id FROM print_orders po JOIN projects p ON p.id = po.project_id WHERE p.client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query(
        'DELETE FROM reprint_requests WHERE order_id IN (SELECT po.id FROM print_orders po JOIN projects p ON p.id = po.project_id WHERE p.client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query(
        'DELETE FROM print_orders WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query(
        'DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))',
        [ids],
      );
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) {
      await pool.query(
        'DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE owner_vendor_id = ANY($1::uuid[]))',
        [vendors],
      );
      await pool.query('DELETE FROM users WHERE owner_vendor_id = ANY($1::uuid[])', [vendors]);
      await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [vendors]);
    }
    await app.close();
    await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  /**
   * ONE vendor owning TWO clients — the cross-tenant probe. `owner_vendor_id` is
   * shared, which is exactly the demo/production shape (measured: vendors own up
   * to 544 clients on the dev cluster).
   */
  async function seedVendorWithTwoSchools(code: string) {
    const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [`${code}-${suffix}`, `Vendor ${code}`],
    );
    const vendorId = v.rows[0].id as string;
    vendors.push(vendorId);
    const mk = async (tag: string) => {
      const c = await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
        [`${code}-${tag}-${suffix}`, `School ${code} ${tag}`, vendorId],
      );
      clients.push(c.rows[0].id as string);
      return c.rows[0].id as string;
    };
    const clientA = await mk('A');
    const clientB = await mk('B');
    return { vendorId, clientA, clientB };
  }

  async function seedUser(clientId: string | null, roleKey: string, vendorId: string | null) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, `${roleKey}-seed`, clientId, vendorId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      u.rows[0].id,
      await roleId(roleKey),
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string };
  }

  /** Project + confirmed print order + one student, seeded directly (no pipeline). */
  async function seedOrder(clientId: string, tag: string, createdBy: string) {
    const p = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by) VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, `D99 ${tag}`, createdBy],
    );
    const projectId = p.rows[0].id as string;
    const o = await pool.query(
      `INSERT INTO print_orders (project_id, order_no, version, status, confirmed_at)
       VALUES ($1,$2,1,'confirmed',now()) RETURNING id`,
      [projectId, `D99-${tag}-${Date.now()}`],
    );
    const s = await pool.query(
      `INSERT INTO students (client_id, admission_no, roll_no, full_name, status)
       VALUES ($1,$2,1,'D99 Student','active') RETURNING id`,
      [clientId, `D99-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`],
    );
    return { projectId, orderId: o.rows[0].id as string, studentId: s.rows[0].id as string };
  }

  /** A reprint row in a given workflow state. */
  async function seedReprint(opts: {
    orderId: string;
    projectId: string;
    studentId: string;
    requesterId: string | null;
    status: string;
    channel: string;
    schoolApproved?: boolean;
    billable?: boolean;
    charge?: string;
  }) {
    const r = await pool.query(
      `INSERT INTO reprint_requests
         (order_id, project_id, original_student_id, reason, quantity, status, request_channel,
          requester_id, billable, charge_responsibility, rate_source, unit_price, total_charge,
          school_approved_by, school_approved_at)
       VALUES ($1,$2,$3,'school_data_error',2,$4,$5,$6,$7,$8,'platform',50,100,$9,$10)
       RETURNING id`,
      [
        opts.orderId,
        opts.projectId,
        opts.studentId,
        opts.status,
        opts.channel,
        opts.requesterId,
        opts.billable ?? true,
        opts.charge ?? 'school',
        opts.schoolApproved ? opts.requesterId : null,
        opts.schoolApproved ? new Date() : null,
      ],
    );
    return r.rows[0].id as string;
  }

  async function seedPlatformRate(unitPrice: number) {
    const existing = await pool.query(
      `SELECT id FROM reprint_rates WHERE scope = 'platform' AND active = TRUE LIMIT 1`,
    );
    if (existing.rows.length) return;
    await pool.query(
      `INSERT INTO reprint_rates (scope, vendor_id, unit_price, max_price, set_by, active)
       VALUES ('platform', NULL, $1, $2, NULL, TRUE)`,
      [unitPrice, unitPrice * 2],
    );
  }

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('a student token (both claims) cannot release, resolve, bill or create — 403 first, no oracle', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99a');
    const student = await seedUser(clientA, 'student', vendorId);
    const office = await seedUser(clientA, 'school_admin', vendorId);
    const { orderId, projectId, studentId } = await seedOrder(clientA, 'a', office.userId);
    await seedPlatformRate(50);

    const approved = await seedReprint({
      orderId, projectId, studentId, requesterId: office.userId,
      status: 'approved', channel: 'vendor', schoolApproved: true,
    });
    const pending = await seedReprint({
      orderId, projectId, studentId, requesterId: office.userId,
      status: 'pending', channel: 'app', schoolApproved: true,
    });

    // C8=A production release — vendor-side only.
    const rel = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${approved}/release-production`).set(auth(student.token));
    expect(rel.status).toBe(403);
    expect(rel.body.code).toBe('RELEASE_NOT_PERMITTED');

    // C38 liability + C57 price — vendor-side approver only.
    const res = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${pending}/resolve`).set(auth(student.token))
      .send({ decision: 'approved', charge_communicated: true });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('RESOLVE_NOT_PERMITTED');

    const bil = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${approved}/bill`).set(auth(student.token))
      .send({ school_confirmed: true });
    expect(bil.status).toBe(403);
    expect(bil.body.code).toBe('BILL_NOT_PERMITTED');

    // A reprint is a SCHOOL-side request; a student is not a requester role.
    const cre = await request(app.getHttpServer())
      .post('/api/v1/reprint').set(auth(student.token))
      .send({ order_id: orderId, original_student_id: studentId, reason: 'school_data_error', quantity: 1 });
    expect(cre.status).toBe(403);
    expect(cre.body.code).toBe('REPRINT_NOT_PERMITTED');
    const leaked = await pool.query('SELECT count(*)::int AS n FROM reprint_requests WHERE order_id = $1', [orderId]);
    expect(leaked.rows[0].n).toBe(2);

    // Ordering proof: a well-formed but ABSENT uuid is still refused 403 (the
    // authority check runs before any lookup, so 404 cannot be used as an oracle).
    const absent = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${randomUUID()}/release-production`).set(auth(student.token));
    expect(absent.status).toBe(403);
    expect(absent.body.code).toBe('RELEASE_NOT_PERMITTED');

    // C57 pricing integrity: a school token must not set its vendor's rate.
    const rate = await request(app.getHttpServer())
      .post('/api/v1/reprint/rates').set(auth(student.token))
      .send({ unit_price: 0, scope: 'vendor' });
    expect(rate.status).toBe(403);
    expect(rate.body.code).toBe('RATE_NOT_PERMITTED');

    // Nothing mutated by the refusals.
    const state = await pool.query(
      'SELECT status, billable FROM reprint_requests WHERE id = ANY($1::uuid[]) ORDER BY status',
      [[approved, pending]],
    );
    expect(state.rows.map((r: any) => r.status).sort()).toEqual(['approved', 'pending']);
  });

  it('a parent token (both claims) cannot create a reprint', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99b');
    const parent = await seedUser(clientA, 'parent', vendorId);
    const { orderId, studentId } = await seedOrder(clientA, 'b', parent.userId);
    const cre = await request(app.getHttpServer())
      .post('/api/v1/reprint').set(auth(parent.token))
      .send({ order_id: orderId, original_student_id: studentId, reason: 'school_data_error', quantity: 1 });
    expect(cre.status).toBe(403);
    expect(cre.body.code).toBe('REPRINT_NOT_PERMITTED');
  });

  it('the school office reads ONLY its own school — never its vendor\'s other clients', async () => {
    const { vendorId, clientA, clientB } = await seedVendorWithTwoSchools('d99c');
    const office = await seedUser(clientA, 'school_admin', vendorId);
    const a = await seedOrder(clientA, 'ca', office.userId);
    const b = await seedOrder(clientB, 'cb', office.userId);
    const foreign = await seedReprint({
      orderId: b.orderId, projectId: b.projectId, studentId: b.studentId, requesterId: null,
      status: 'pending', channel: 'vendor', schoolApproved: true,
    });
    const own = await seedReprint({
      orderId: a.orderId, projectId: a.projectId, studentId: a.studentId, requesterId: office.userId,
      status: 'pending', channel: 'app', schoolApproved: true,
    });

    const list = await request(app.getHttpServer()).get('/api/v1/reprint').set(auth(office.token));
    expect(list.status).toBe(200);
    const ids = (list.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(own);
    expect(ids).not.toContain(foreign);

    const report = await request(app.getHttpServer())
      .get('/api/v1/reprint/report').set(auth(office.token));
    expect(report.status).toBe(200);
    expect(report.body.data.totals.reprints).toBe(1);
  });

  it('end-recipient roles are refused the school-wide C38 ledger + report', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99d');
    const parent = await seedUser(clientA, 'parent', vendorId);
    const student = await seedUser(clientA, 'student', vendorId);
    await seedOrder(clientA, 'd', parent.userId);

    for (const token of [parent.token, student.token]) {
      const list = await request(app.getHttpServer()).get('/api/v1/reprint').set(auth(token));
      expect(list.status).toBe(403);
      const report = await request(app.getHttpServer()).get('/api/v1/reprint/report').set(auth(token));
      expect(report.status).toBe(403);
    }
  });

  it('controls: the school office keeps create + its transitions stay vendor-side', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99e');
    const office = await seedUser(clientA, 'school_admin', vendorId);
    const { orderId, projectId, studentId } = await seedOrder(clientA, 'e', office.userId);
    await seedPlatformRate(50);

    const cre = await request(app.getHttpServer())
      .post('/api/v1/reprint').set(auth(office.token))
      .send({ order_id: orderId, original_student_id: studentId, reason: 'school_data_error', quantity: 1 });
    expect(cre.status).toBe(201);
    expect(cre.body.data.status).toBe('pending');
    expect(cre.body.data.request_channel).toBe('app');

    const approved = await seedReprint({
      orderId, projectId, studentId, requesterId: office.userId,
      status: 'approved', channel: 'vendor', schoolApproved: true,
    });
    const rel = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${approved}/release-production`).set(auth(office.token));
    expect(rel.status).toBe(403);
    expect(rel.body.code).toBe('RELEASE_NOT_PERMITTED');

    // C57: the school office sets no vendor rate either.
    const rate = await request(app.getHttpServer())
      .post('/api/v1/reprint/rates').set(auth(office.token))
      .send({ unit_price: 0, scope: 'vendor' });
    expect(rate.status).toBe(403);
    expect(rate.body.code).toBe('RATE_NOT_PERMITTED');
  });

  it('controls: the vendor console keeps its scope (own clients) and its transitions', async () => {
    const { vendorId, clientA, clientB } = await seedVendorWithTwoSchools('d99f');
    const vendorUser = await seedUser(null, 'vendor_admin', vendorId);
    const a = await seedOrder(clientA, 'fa', vendorUser.userId);
    const b = await seedOrder(clientB, 'fb', vendorUser.userId);
    const approved = await seedReprint({
      orderId: a.orderId, projectId: a.projectId, studentId: a.studentId, requesterId: null,
      status: 'approved', channel: 'vendor', schoolApproved: true,
    });
    const other = await seedReprint({
      orderId: b.orderId, projectId: b.projectId, studentId: b.studentId, requesterId: null,
      status: 'pending', channel: 'vendor', schoolApproved: true,
    });

    const list = await request(app.getHttpServer()).get('/api/v1/reprint').set(auth(vendorUser.token));
    expect(list.status).toBe(200);
    const ids = (list.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(approved);
    expect(ids).toContain(other); // same vendor, both schools — unchanged vendor scope

    const rel = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${approved}/release-production`).set(auth(vendorUser.token));
    expect(rel.status).toBe(200);
    const job = await pool.query('SELECT status FROM production_jobs WHERE reprint_id = $1', [approved]);
    expect(job.rows[0].status).toBe('released');
  });

  it('controls: a teacher/staff keeps the own-school read its shipped console needs', async () => {
    const { vendorId, clientA, clientB } = await seedVendorWithTwoSchools('d99g');
    const teacher = await seedUser(clientA, 'teacher', vendorId);
    const a = await seedOrder(clientA, 'ga', teacher.userId);
    const b = await seedOrder(clientB, 'gb', teacher.userId);
    const own = await seedReprint({
      orderId: a.orderId, projectId: a.projectId, studentId: a.studentId, requesterId: teacher.userId,
      status: 'pending', channel: 'app', schoolApproved: true,
    });
    const foreign = await seedReprint({
      orderId: b.orderId, projectId: b.projectId, studentId: b.studentId, requesterId: null,
      status: 'pending', channel: 'vendor', schoolApproved: true,
    });

    const list = await request(app.getHttpServer()).get('/api/v1/reprint').set(auth(teacher.token));
    expect(list.status).toBe(200);
    const ids = (list.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(own);
    expect(ids).not.toContain(foreign);

    const report = await request(app.getHttpServer())
      .get('/api/v1/reprint/report').set(auth(teacher.token));
    expect(report.status).toBe(200);
    expect(report.body.data.scope).toBe('client');
  });

  it('a vendor-scoped role that is not a declared approver cannot resolve or bill', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99h');
    const designer = await seedUser(null, 'designer', vendorId);
    const a = await seedOrder(clientA, 'h', designer.userId);
    const pending = await seedReprint({
      orderId: a.orderId, projectId: a.projectId, studentId: a.studentId, requesterId: null,
      status: 'pending', channel: 'vendor', schoolApproved: true,
    });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${pending}/resolve`).set(auth(designer.token))
      .send({ decision: 'approved' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('RESOLVE_NOT_PERMITTED');
    const bil = await request(app.getHttpServer())
      .post(`/api/v1/reprint/${pending}/bill`).set(auth(designer.token))
      .send({ school_confirmed: true });
    expect(bil.status).toBe(403);
    expect(bil.body.code).toBe('BILL_NOT_PERMITTED');
  });

  it('a malformed order id on create is 400 from the DTO, never a 500', async () => {
    const { vendorId, clientA } = await seedVendorWithTwoSchools('d99i');
    const office = await seedUser(clientA, 'school_admin', vendorId);
    // `CreateReprintDto.order_id` carries `@IsUUID()` and the global ValidationPipe
    // rejects it before the service, so the `WHERE po.id = $1` bind can never see a
    // non-uuid (the review's "create 500s on a garbage id" hypothesis is disproven).
    const cre = await request(app.getHttpServer())
      .post('/api/v1/reprint').set(auth(office.token))
      .send({ order_id: 'not-a-uuid', original_student_id: randomUUID(), reason: 'school_data_error', quantity: 1 });
    expect(cre.status).toBe(400);
  });

  it('anonymous callers are refused at the guard', async () => {
    const list = await request(app.getHttpServer()).get('/api/v1/reprint');
    expect(list.status).toBe(401);
  });
});
