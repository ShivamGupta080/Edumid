import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-94 — the WRITE surface of the same D-93 bypass.
 *
 * `src/modules/data/students.controller.ts` guards all five roster routes with
 * `@RequireScope('vendor')` and nothing else, and `StudentsService` scopes only
 * on `user.vendor`. `ScopeGuard` resolves that claim from
 * `users.owner_vendor_id`, which every D-021-provisioned school account carries
 * — so a STUDENT token passes the scope and reaches the roster service, where
 * the vendor filter resolves to ITS OWN school (owner_vendor_id). Measured on
 * the unfixed code: a student token lists the whole school roster and can
 * create, patch and soft-delete student records.
 *
 * `GET /clients` (`clients.controller.ts`) is the same shape: `@RequireScope`
 * only, scoped to `owner_vendor_id`, so a student token lists the school
 * itself.
 *
 * Fix: the vendor-side discriminator (D-91's `!user.client`) applied to the
 * roster + client-list surface, i.e. the same gate D-93 put on `/vendor/*`.
 */
describe('Student roster write authority (D-94) (e2e)', () => {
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

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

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

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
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

  it('D-94: a D-021-shaped STUDENT token cannot list, create, patch or delete roster rows', async () => {
    const { clientId, vendorId } = await seedSchool('SRA1');
    const victim = await seedStudentRow(clientId, 'SRA-1', 'Other Family Child');
    const student = await seedUser(clientId, 'student', vendorId);
    const claims = JSON.parse(Buffer.from(student.split('.')[1], 'base64url').toString('utf8'));
    expect(claims.vendor).toBe(vendorId);
    expect(claims.client).toBe(clientId);

    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/students`)
      .set(auth(student));
    expect(list.status).toBe(403);
    expect(list.body.code).toBe('NOT_AUTHORISED');

    const create = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students`)
      .set(auth(student))
      .send({ admission_no: 'INJECTED-1', full_name: 'Injected Child', dob: '2012-05-04' });
    expect(create.status).toBe(403);
    expect(create.body.code).toBe('NOT_AUTHORISED');

    const patch = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${clientId}/students/${victim}`)
      .set(auth(student))
      .send({ full_name: 'Renamed By Student' });
    expect(patch.status).toBe(403);

    const del = await request(app.getHttpServer())
      .delete(`/api/v1/clients/${clientId}/students/${victim}`)
      .set(auth(student));
    expect(del.status).toBe(403);

    // Nothing was written: the victim row is untouched and no injected row exists.
    const after = await pool.query('SELECT full_name, deleted_at FROM students WHERE id = $1', [victim]);
    expect(after.rows[0].full_name).toBe('Other Family Child');
    expect(after.rows[0].deleted_at).toBeNull();
    const injected = await pool.query('SELECT 1 FROM students WHERE admission_no = $1', ['INJECTED-1']);
    expect(injected.rowCount).toBe(0);
  });

  it('D-94: a STUDENT token cannot enumerate the school via GET /clients', async () => {
    const { clientId, vendorId } = await seedSchool('SRA2');
    const student = await seedUser(clientId, 'student', vendorId);
    const res = await request(app.getHttpServer()).get('/api/v1/clients').set(auth(student));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
  });

  it('D-94 control: the vendor app still owns the roster write surface', async () => {
    const { clientId, vendorId } = await seedSchool('SRA3');
    const existing = await seedStudentRow(clientId, 'SRA3-1', 'Existing Child');
    const vendorStaff = await seedUser(null, 'vendor_staff', vendorId);

    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/students`)
      .set(auth(vendorStaff));
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBe(1);

    const created = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students`)
      .set(auth(vendorStaff))
      .send({ admission_no: 'SRA3-NEW', full_name: 'New Child', dob: '2012-05-04' });
    expect(created.status).toBe(201);

    const patched = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${clientId}/students/${existing}`)
      .set(auth(vendorStaff))
      .send({ full_name: 'Existing Child Renamed' });
    expect(patched.status).toBe(200);

    const listed = await request(app.getHttpServer())
      .get('/api/v1/clients')
      .set(auth(vendorStaff));
    expect(listed.status).toBe(200);
    expect(listed.body.data.some((c: any) => c.id === clientId)).toBe(true);
  });

  it('D-94 control: an anonymous caller still gets 401', async () => {
    const { clientId } = await seedSchool('SRA4');
    const res = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/students`);
    expect(res.status).toBe(401);
  });
});
