import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `orders` module (D-98).
 *
 * `orders.controller.ts` puts `@RequireScope('vendor')` on the six §3.7 pipeline
 * routes (quote-create, quote-accept, print-order-confirm, production-release,
 * start-printing, qc) and `OrdersService` then only checks `user.vendor`.
 * `ScopeGuard` resolves that claim from the JWT, which IS `users.owner_vendor_id`,
 * and every D-021-provisioned school login carries its school's owner_vendor_id
 * AS that claim — so a student / parent / teacher / driver token passes the scope
 * AND the service gate, and every scoped lookup (`assertProject`,
 * `getScopedQuote`, `getScopedOrder`, `getScopedJob`) then matches the caller's
 * OWN school's vendor. Result on the unfixed code: an end-recipient token can
 * CREATE a quote, ACCEPT a quote (locking pricing), CONFIRM a print order,
 * RELEASE production, START PRINTING and RECORD QC for its school — the D-93
 * class, but on the WRITE side of the money/fulfilment lifecycle.
 *
 * The seventh route, `POST /client/quotes/:quoteId/accept` (PRS §15.3 — the
 * Principal's own quote acceptance), checks `user.client` only, so every
 * client-scoped role — student, parent, teacher, staff, driver — can lock the
 * school's pricing. Its only consumer is the school console's quotes page
 * (`web/src/app/school/quotes/page.tsx`), i.e. the Principal surface.
 *
 * Caller matrix (grep'd, not guessed): the six vendor routes are called ONLY by
 * the vendor console (`web/src/lib/api.ts:325-347`, `web/src/app/vendor/pipeline
 * /page.tsx`); `client/quotes/:id/accept` only by `web/src/lib/api.ts:502` from
 * the school quotes page; `mobile/lib` has no caller of either (the owner app
 * honest-blocks the row: `owner_screens.dart:1961`).
 *
 * The assertions target the ORDERING as well as the refusal: each route is
 * called with a well-formed but non-existent id, so on the unfixed code the
 * answer is the 404 the scoped lookup produces (`PROJECT_NOT_FOUND`,
 * `QUOTE_NOT_FOUND`, `ORDER_NOT_FOUND`, `JOB_NOT_FOUND`) while the fixed code
 * answers 403 `NOT_AUTHORISED` first — no id/existence oracle.
 */
describe('Orders vendor-side + quote authority (D-98) (e2e)', () => {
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
      await pool.query('DELETE FROM quote_items WHERE quote_id IN (SELECT id FROM quotes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[])))', [ids]);
      await pool.query('DELETE FROM quotes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [ids]);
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

  /** Same insert as seedUser, but returns the row id as well (needed for created_by). */
  async function seedUserWithId(clientId: string | null, roleKey: string, vendorId: string | null = null) {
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
    return { id: u.rows[0].id as string, token: login.body.accessToken as string };
  }

  async function seedProject(clientId: string, createdBy: string) {
    const p = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, 'Orders Project', createdBy],
    );
    return p.rows[0].id as string;
  }

  /** Every §3.7 pipeline route, with a well-formed but unknown id. */
  const vendorRoutes = (id: string) =>
    [
      ['quote-create', `/api/v1/projects/${id}/quotes`, {}],
      ['quote-accept', `/api/v1/quotes/${id}/accept`, undefined],
      ['print-order-confirm', `/api/v1/projects/${id}/print-orders`, { quote_id: id }],
      ['production-release', `/api/v1/print-orders/${id}/release`, undefined],
      ['start-printing', `/api/v1/production-jobs/${id}/start-printing`, undefined],
      ['qc', `/api/v1/production-jobs/${id}/qc`, { disposition: 'accept' }],
    ] as const;

  it('D-98: a D-021-shaped STUDENT token cannot drive the print pipeline (403 before any lookup)', async () => {
    const { clientId, vendorId } = await seedSchool('ORD1');
    const token = await seedUser(clientId, 'student', vendorId);

    // D-021 provisioning: the school's owner_vendor_id rides as the `vendor` claim.
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    expect(claims.vendor).toBe(vendorId);
    expect(claims.client).toBe(clientId);

    for (const [name, path, body] of vendorRoutes(randomUUID())) {
      const req = request(app.getHttpServer()).post(path).set(auth(token));
      const res = await (body === undefined ? req : req.send(body));
      expect(`${name}:${res.status}`).toBe(`${name}:403`);
      expect(`${name}:${res.body.code}`).toBe(`${name}:NOT_AUTHORISED`);
    }
  });

  it('D-98: a both-claim SCHOOL_ADMIN token is refused the pipeline too (the largest both-claim group: 111 accounts)', async () => {
    const { clientId, vendorId } = await seedSchool('ORD7');
    const token = await seedUser(clientId, 'school_admin', vendorId);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${randomUUID()}/start-printing`)
      .set(auth(token));
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');
    // …and it keeps the door it IS allowed: the client quote acceptance.
    const ok = await request(app.getHttpServer())
      .post(`/api/v1/client/quotes/${randomUUID()}/accept`)
      .set(auth(token));
    expect(ok.status).toBe(404);
    expect(ok.body.code).toBe('QUOTE_NOT_FOUND');
  });

  it('D-98: parent / teacher / staff / driver tokens are refused the same way', async () => {
    const { clientId, vendorId } = await seedSchool('ORD2');
    for (const role of ['parent', 'teacher', 'staff', 'driver'] as const) {
      const token = await seedUser(clientId, role, vendorId);
      const id = randomUUID();
      const res = await request(app.getHttpServer()).post(`/api/v1/production-jobs/${id}/start-printing`).set(auth(token));
      expect(`${role}:${res.status}`).toBe(`${role}:403`);
      expect(`${role}:${res.body.code}`).toBe(`${role}:NOT_AUTHORISED`);
    }
  });

  it('D-98: an end-recipient role cannot accept a quote on the client door (pricing lock)', async () => {
    const { clientId, vendorId } = await seedSchool('ORD3');
    const id = randomUUID();
    for (const role of ['student', 'parent', 'teacher', 'staff', 'driver'] as const) {
      const token = await seedUser(clientId, role, vendorId);
      const res = await request(app.getHttpServer()).post(`/api/v1/client/quotes/${id}/accept`).set(auth(token));
      expect(`${role}:${res.status}`).toBe(`${role}:403`);
      expect(`${role}:${res.body.code}`).toBe(`${role}:NOT_AUTHORISED`);
    }
  });

  it('D-98: a student token cannot CREATE a quote on a REAL project (write proof: 201 + a row on the unfixed code)', async () => {
    const { clientId, vendorId } = await seedSchool('ORD6');
    const principal = await seedUserWithId(clientId, 'school_admin');
    const projectId = await seedProject(clientId, principal.id);
    const studentToken = await seedUser(clientId, 'student', vendorId);

    const res = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`)
      .set(auth(studentToken))
      .send({ total_amount: 500, items: [{ description: 'Hijacked', qty: 1, unit_price: 500 }] });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_AUTHORISED');

    const rows = await pool.query('SELECT count(*)::int AS n FROM quotes WHERE project_id = $1', [projectId]);
    expect(rows.rows[0].n).toBe(0);

    // CONTROL — the vendor console's own user still creates a quote on the same project.
    const vendorToken = await seedUser(null, 'vendor_admin', vendorId);
    const ok = await request(app.getHttpServer())
      .post(`/api/v1/projects/${projectId}/quotes`)
      .set(auth(vendorToken))
      .send({ total_amount: 500 });
    expect(ok.status).toBe(201);
    expect(ok.body.data.status).toBe('draft');
  });

  it('CONTROL: a real vendor-side user still reaches the pipeline (no over-block)', async () => {
    const { vendorId } = await seedSchool('ORD4');
    // A genuine vendor console user: owner_vendor_id set, NO client claim.
    const token = await seedUser(null, 'vendor_admin', vendorId);
    const res = await request(app.getHttpServer())
      .post(`/api/v1/production-jobs/${randomUUID()}/start-printing`)
      .set(auth(token));
    // The gate must NOT be what refuses it: an unknown job is a 404, not a 403.
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('JOB_NOT_FOUND');
  });

  it('CONTROL: the school Principal still accepts a quote (client door stays open)', async () => {
    const { clientId } = await seedSchool('ORD5');
    const token = await seedUser(clientId, 'school_admin');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/client/quotes/${randomUUID()}/accept`)
      .set(auth(token));
    // Past the gate, the unknown quote is a 404 — proof the gate did not refuse the Principal.
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('QUOTE_NOT_FOUND');
  });

  it('CONTROL: an anonymous caller is 401 on both doors', async () => {
    const id = randomUUID();
    const a = await request(app.getHttpServer()).post(`/api/v1/projects/${id}/quotes`).send({});
    const b = await request(app.getHttpServer()).post(`/api/v1/client/quotes/${id}/accept`);
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
  });
});
