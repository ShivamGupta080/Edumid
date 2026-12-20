import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `cards` module (D-96).
 *
 * `cards.controller.ts` puts `@RequireScope('vendor')` on all three routes
 * (`GET clients/:clientId/template`, `POST .../students/:studentId/card`,
 * `POST .../students/cards/batch`) and `CardsService.requireVendor()` then only
 * checks `user.vendor`. `ScopeGuard` resolves that claim from the JWT, which is
 * `users.owner_vendor_id`, and every D-021-provisioned school login carries its
 * school's owner_vendor_id AS that claim — so a student / parent / teacher /
 * driver token passes the scope AND the service gate, and `assertClient()` then
 * matches the caller's OWN school (owner_vendor_id = user.vendor). Result on the
 * unfixed code: any school-side token can read the school's ID-card template
 * design, and build the render-ready card bundle of ANY child of the school —
 * `full_name`, `admission_no`, `profile`, class, plus a freshly minted
 * HMAC-signed V-card QR token — for one student or a whole batch. That is the
 * D-90 PII class (a cross-student read), reached through the vendor console.
 *
 * Caller matrix (grep'd, not guessed): only the vendor web consoles call these
 * routes — `web/src/app/design-studio/page.tsx`, `web/src/app/vendor/schools/
 * [clientId]/page.tsx` and `web/src/app/clients/[clientId]/page.tsx`; `web/src`
 * has no school-side caller, and `mobile/lib/principal/principal_extras.dart`
 * honest-blocks the flow ("cards.buildCard ... requires (P1-3 §20.8 / D8) ...
 * Disabled"). The student/parent-facing ID card does NOT use these routes: it
 * goes through `CardsService.getCardBundle(clientId, studentId)` — a 2-arg
 * method with NO user and no gate — so this fix cannot strand the school apps.
 *
 * Gate: the same client-claim discriminator D-91/D-93/D-94/D-95 use, applied
 * inside `requireVendor()` (the single chokepoint behind all three routes) and
 * BEFORE the uuid guard, so 403 outranks 404 (no id/existence oracle).
 */
describe('Cards vendor-side authority (D-96) (e2e)', () => {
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
      await pool.query('DELETE FROM template_versions WHERE template_id IN (SELECT id FROM templates WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM templates WHERE client_id = ANY($1::uuid[])', [ids]);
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

  async function seedStudent(clientId: string) {
    // print_release_status = 'sent' is the P1-3 §20.8 / D8 hard gate: card data
    // reaches a vendor ONLY after the school sends the student for printing. The
    // seed must clear it, otherwise the card POST would 403 NOT_SENT_FOR_PRINTING
    // and the denial assertion below would pass for the wrong reason.
    const r = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, profile, custom_fields, print_release_status)
       VALUES ($1,$2,$3,'{}'::jsonb,'{}'::jsonb,'sent') RETURNING id`,
      [clientId, `ADM-${Math.random().toString(36).slice(2, 8)}`, 'Child One'],
    );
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

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  it('D-96: a D-021-shaped STUDENT token cannot read the template or build any child card', async () => {
    const { clientId, vendorId } = await seedSchool('CVA1');
    const studentId = await seedStudent(clientId);
    // D-021 provisioning: the school's owner_vendor_id rides as the `vendor` claim.
    const token = await seedUser(clientId, 'student', vendorId);

    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    expect(claims.vendor).toBe(vendorId);
    expect(claims.client).toBe(clientId);

    const tpl = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/template`).set(auth(token));
    expect(tpl.status).toBe(403);
    expect(tpl.body.code).toBe('NOT_AUTHORISED');

    const one = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
      .set(auth(token));
    expect(one.status).toBe(403);
    expect(one.body.code).toBe('NOT_AUTHORISED');

    const batch = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/cards/batch`)
      .set(auth(token))
      .send({ student_ids: [studentId] });
    expect(batch.status).toBe(403);
    expect(batch.body.code).toBe('NOT_AUTHORISED');
  });

  it('D-96: every other client-carrying school role is refused too (parent/teacher/staff/driver)', async () => {
    const { clientId, vendorId } = await seedSchool('CVA2');
    const studentId = await seedStudent(clientId);
    for (const role of ['parent', 'teacher', 'staff', 'driver']) {
      const token = await seedUser(clientId, role, vendorId);
      const r = await request(app.getHttpServer())
        .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
        .set(auth(token));
      expect({ role, status: r.status }).toEqual({ role, status: 403 });
    }
  });

  it('D-96 control: a real vendor-side caller keeps full access', async () => {
    const { clientId, vendorId } = await seedSchool('CVA3');
    const studentId = await seedStudent(clientId);
    const token = await seedUser(null, 'vendor_staff', vendorId);

    const tpl = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/template`).set(auth(token));
    expect(tpl.status).toBe(200);

    const one = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
      .set(auth(token));
    expect(one.status).toBe(201);
    expect(one.body.data).toBeDefined();
  });

  it('D-96 control: a foreign vendor gets 404 (tenant) and an anonymous caller 401', async () => {
    const { clientId } = await seedSchool('CVA4');
    const other = await seedSchool('CVA5');
    const foreign = await seedUser(null, 'vendor_admin', other.vendorId);

    const tpl = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/template`).set(auth(foreign));
    expect(tpl.status).toBe(404);
    expect(tpl.body.code).toBe('CLIENT_NOT_FOUND');

    const anon = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/template`);
    expect(anon.status).toBe(401);
  });
});
