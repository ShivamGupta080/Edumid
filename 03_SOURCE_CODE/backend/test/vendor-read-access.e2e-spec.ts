import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `vendor` module READ authority (D-93).
 *
 * `src/modules/vendor/vendor.controller.ts` puts `@RequireScope('vendor')` on
 * all five READ routes and nothing else. ScopeGuard resolves the `vendor` claim
 * as `users.owner_vendor_id`, and D-021-provisioned STUDENT logins (plus every
 * signup-approved principal) carry the school's owner_vendor_id AS that claim —
 * so a real student token satisfies `@RequireScope('vendor')` and the vendor
 * service then scopes to the SCHOOL's vendor, which is the student's own school.
 *
 * Result on the unfixed code: a student token read another child's collection
 * workflow (admission_no, full_name, status, verified_at, photo_captured) plus
 * the school's print-order state, a cross-student PII read in the same tenant —
 * exactly the D-75 shape (scope-only route, school-wide payload, no role gate).
 *
 * Caller matrix (grep'd, not guessed): `vendor/lib/vendor_screens.dart` is the
 * ONLY consumer of all five routes — `vendorProfile` (616/621/802/807),
 * `vendorClientProject` (1146/1152), `vendorStudentCollectionWorkflow`
 * (1967/1973), `vendorSocialCards` (2381/2385), `vendorPrintJobs` (2568);
 * `web/src` has zero hits. The fix is therefore a VENDOR-SIDE gate, not an
 * own-row narrowing nobody consumes.
 *
 * Gate: `assertVendorSide(user)` as the FIRST statement of every route — a
 * caller that carries a CLIENT claim is school-side (D-91's own discriminator)
 * and is refused 403 NOT_AUTHORISED; vendor-side callers (no client claim)
 * keep the tenant scoping the service already applies; `super_admin` bypasses.
 */
describe('Vendor read authority (D-93) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
  });

  afterAll(async () => {
    const ids = [...new Set(clients)];
    if (ids.length) {
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) {
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE owner_vendor_id = ANY($1::uuid[]))', [vendors]);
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

  /** One school (client) owned by a unique vendor, per run. */
  async function seedSchool(code: string) {
    const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'main_vendor','active') RETURNING id`,
      [`${code}-${suffix}`, `V ${code}`],
    );
    vendors.push(v.rows[0].id as string);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${suffix}`, `School ${code}`, v.rows[0].id],
    );
    clients.push(c.rows[0].id as string);
    return { clientId: c.rows[0].id as string, vendorId: v.rows[0].id as string };
  }

  async function seedStudentRow(clientId: string, admissionNo: string, fullName: string) {
    const s = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [clientId, admissionNo, fullName],
    );
    return s.rows[0].id as string;
  }

  async function seedUser(clientId: string | null, roleKey: string, vendorId: string | null = null) {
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
    return login.body.accessToken as string;
  }

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('D-93: a D-021-shaped STUDENT token cannot read another child’s collection workflow', async () => {
    const { clientId, vendorId } = await seedSchool('VRA1');
    const other = await seedStudentRow(clientId, 'VRA-OTHER', 'Other Family Child');
    const self = await seedStudentRow(clientId, 'VRA-SELF', 'Own Child');

    // The student is provisioned the way D-021 does it: the school's
    // owner_vendor_id rides as the `vendor` claim. That claim is what
    // @RequireScope('vendor') accepts — the denial below proves the bypass is
    // closed for the REAL token shape, not a shape the product never produces.
    const student = await seedUser(clientId, 'student', vendorId);
    const claims = JSON.parse(Buffer.from(student.split('.')[1], 'base64url').toString('utf8'));
    expect(claims.vendor).toBe(vendorId);
    expect(claims.client).toBe(clientId);

    const otherChild = await request(app.getHttpServer())
      .get(`/api/v1/vendor/students/${other}/collection-workflow`)
      .set(auth(student));
    expect(otherChild.status).toBe(403);
    expect(otherChild.body.code).toBe('NOT_AUTHORISED');

    // No id oracle: a garbage id is refused the same way, and 403 precedes 404.
    const garbage = await request(app.getHttpServer())
      .get('/api/v1/vendor/students/not-a-uuid/collection-workflow')
      .set(auth(student));
    expect(garbage.status).toBe(403);

    // The student's own row is no longer served here either (its own-data door
    // is /student/*), so the /vendor/* surface is closed to it. The roster write
    // API and GET /clients shared the same bypass and are gated by D-94.
    const own = await request(app.getHttpServer())
      .get(`/api/v1/vendor/students/${self}/collection-workflow`)
      .set(auth(student));
    expect(own.status).toBe(403);
  });

  it('D-93: every client-carrying school role is refused on the four school-wide vendor reads', async () => {
    const { clientId, vendorId } = await seedSchool('VRA2');
    const studentId = await seedStudentRow(clientId, 'VRA2-1', 'Child Two');
    const principal = await seedUser(clientId, 'school_admin', vendorId);
    const teacher = await seedUser(clientId, 'teacher');
    const parent = await seedUser(clientId, 'parent');

    // The four SCHOOL-WIDE reads (another tenant's student PII, its project,
    // its print-order ledger) are closed to every client-carrying caller.
    // Two denial doors are legitimate and both are 403: ScopeGuard (`SCOPE`)
    // when the account carries no vendor claim at all, and assertVendorSide
    // (`NOT_AUTHORISED`) when it does carry the school's vendor claim (the
    // D-021 shape) — the point is that neither shape reaches a query.
    for (const token of [principal, teacher, parent]) {
      const routes = [
        `/api/v1/vendor/clients/${clientId}/project`,
        `/api/v1/vendor/students/${studentId}/collection-workflow`,
        '/api/v1/vendor/social-cards',
        '/api/v1/vendor/print-jobs',
      ];
      for (const route of routes) {
        const res = await request(app.getHttpServer()).get(route).set(auth(token));
        expect([route, res.status]).toEqual([route, 403]);
        expect(['SCOPE', 'NOT_AUTHORISED']).toContain(res.body.code);
      }
    }

    // The D-021-shaped principal (vendor claim present) is refused by the
    // service gate specifically — proving the bypass this fix closes.
    const d021Shape = await request(app.getHttpServer())
      .get('/api/v1/vendor/print-jobs')
      .set(auth(principal));
    expect(d021Shape.body.code).toBe('NOT_AUTHORISED');

    // /vendor/profile is the caller's OWN users row (`WHERE u.id = $1`), so it
    // keeps its scope-only behaviour: a school account still reads itself.
    const ownProfile = await request(app.getHttpServer()).get('/api/v1/vendor/profile').set(auth(principal));
    expect(ownProfile.status).toBe(200);
    expect(ownProfile.body.data.user.full_name).toBe('school_admin-seed');
  });

  it('D-93 control: the vendor app’s own callers keep every route', async () => {
    const { clientId, vendorId } = await seedSchool('VRA3');
    const studentId = await seedStudentRow(clientId, 'VRA3-1', 'Child Three');
    const vendorStaff = await seedUser(null, 'vendor_staff', vendorId);
    const vendorAdmin = await seedUser(null, 'vendor_admin', vendorId);

    // vendor_staff: full surface, real data for its own school.
    const profile = await request(app.getHttpServer()).get('/api/v1/vendor/profile').set(auth(vendorStaff));
    expect(profile.status).toBe(200);
    expect(profile.body.data.vendor.id).toBe(vendorId);

    const project = await request(app.getHttpServer())
      .get(`/api/v1/vendor/clients/${clientId}/project`)
      .set(auth(vendorStaff));
    expect(project.status).toBe(200);

    const workflow = await request(app.getHttpServer())
      .get(`/api/v1/vendor/students/${studentId}/collection-workflow`)
      .set(auth(vendorStaff));
    expect(workflow.status).toBe(200);
    expect(workflow.body.data.student.id).toBe(studentId);
    expect(workflow.body.data.student.full_name).toBe('Child Three');

    const cards = await request(app.getHttpServer()).get('/api/v1/vendor/social-cards').set(auth(vendorStaff));
    expect(cards.status).toBe(200);

    const jobs = await request(app.getHttpServer()).get('/api/v1/vendor/print-jobs').set(auth(vendorStaff));
    expect(jobs.status).toBe(200);

    // vendor_admin (the second real vendor-app role) keeps the surface too.
    const adminJobs = await request(app.getHttpServer()).get('/api/v1/vendor/print-jobs').set(auth(vendorAdmin));
    expect(adminJobs.status).toBe(200);
  });

  it('D-93 control: a foreign vendor gets 404 (tenant isolation unchanged) and anon gets 401', async () => {
    const a = await seedSchool('VRA4');
    const b = await seedSchool('VRA5');
    const studentId = await seedStudentRow(b.clientId, 'VRA5-1', 'Foreign Child');
    const vendorA = await seedUser(null, 'vendor_staff', a.vendorId);

    const foreignStudent = await request(app.getHttpServer())
      .get(`/api/v1/vendor/students/${studentId}/collection-workflow`)
      .set(auth(vendorA));
    expect(foreignStudent.status).toBe(404);
    expect(foreignStudent.body.code).toBe('STUDENT_NOT_FOUND');

    const foreignClient = await request(app.getHttpServer())
      .get(`/api/v1/vendor/clients/${b.clientId}/project`)
      .set(auth(vendorA));
    expect(foreignClient.status).toBe(404);

    const anon = await request(app.getHttpServer()).get('/api/v1/vendor/profile');
    expect(anon.status).toBe(401);
  });
});
