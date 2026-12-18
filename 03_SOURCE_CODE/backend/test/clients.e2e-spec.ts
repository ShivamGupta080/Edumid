import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';

/**
 * Clients module (e2e) — D-70.
 *
 * The module had UNIT coverage only, so the `servicingVendorId` / `schoolCode`
 * paths were never exercised through the real HTTP stack. This suite drives
 * every clients route (POST /clients, PATCH /clients/:id, GET /clients) with a
 * real vendor token and asserts:
 *   - the D-66 falsy/non-uuid `servicingVendorId` behaviour survives the HTTP
 *     layer (404, never 500);
 *   - own-vendor isolation (a foreign vendor's client is a 404, never a row);
 *   - the D-70(b) DTO hardening: a NON-STRING body field is a 400 at the edge
 *     (was a TypeError/pg 22P02 → 500) and an UNDECLARED field is rejected by
 *     the global ValidationPipe instead of being silently ignored.
 */
describe('Clients module (e2e) — D-70', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    jest.setTimeout(60000);
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => {
    await app.close();
    await pool.end();
  });

  /** Seed a vendor (+ its vendor_admin login). Returns { token, vendorId }. */
  async function seedVendor(vendorCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const email = uniqueEmail(`d70-${vendorCode.toLowerCase()}`);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    // vendor_admin is the Sub-Vendor web-console role; it holds client.create /
    // client.edit from the tracked chain (0067_missing_role_grants.sql).
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      u.rows[0].id,
      role.rows[0].id,
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    expect(login.status).toBe(200);
    return { token: login.body.accessToken as string, vendorId: vendorId as string };
  }

  /** Unique per run AND ≤24 chars: clients.school_code is UNIQUE + varchar(24). */
  let seq = 0;
  const code = (tag: string) =>
    `${tag}${(++seq).toString(36)}${Date.now().toString(36).slice(-6)}${Math.floor(Math.random() * 90 + 10)}`;

  it('POST /clients creates a client the caller owns (201, normalised code)', async () => {
    const { token, vendorId } = await seedVendor(`mID70A${Date.now() % 100000}`);
    const sc = code('sc70a');
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: sc, name: 'D70 School' });
    expect(res.status).toBe(201);
    expect(res.body.data.school_code).toBe(sc.toUpperCase());
    expect(res.body.data.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
    // owner is the caller's verified vendor claim, never a body value
    const row = await pool.query('SELECT owner_vendor_id FROM clients WHERE id = $1', [res.body.data.id]);
    expect(row.rows[0].owner_vendor_id).toBe(vendorId);
  });

  it('POST /clients rejects a duplicate live school_code with 409', async () => {
    const { token } = await seedVendor(`mID70B${Date.now() % 100000}`);
    const sc = code('sc70b');
    const first = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: sc, name: 'Dup 1' });
    expect(first.status).toBe(201);
    const second = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: sc, name: 'Dup 2' });
    expect(second.status).toBe(409);
    expect(second.body.code).toBe('SCHOOL_CODE_TAKEN');
  });

  it('POST /clients rejects a caller without vendor scope (403) and an anonymous caller (401)', async () => {
    const { vendorId } = await seedVendor(`mID70C${Date.now() % 100000}`);
    const anon = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .send({ schoolCode: code('sc70c'), name: 'Anon' });
    expect(anon.status).toBe(401);

    // A school-scoped user (no vendor claim) is refused by ScopeGuard.
    const schoolEmail = uniqueEmail('d70-school');
    const hash = await argon2.hash(password);
    const sc = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [code('sc70c-home'), 'Home school', vendorId],
    );
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Principal','active',TRUE,TRUE,$4) RETURNING id`,
      [schoolEmail, uniquePhone(), hash, sc.rows[0].id],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='school_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [
      u.rows[0].id,
      role.rows[0].id,
    ]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: schoolEmail, password });
    expect(login.status).toBe(200);
    const forbidden = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .send({ schoolCode: code('sc70c2'), name: 'School-made' });
    expect(forbidden.status).toBe(403);
  });

  it('POST /clients: falsy / malformed / absent servicingVendorId are 404, never 500 (D-66 through HTTP)', async () => {
    const { token } = await seedVendor(`mID70D${Date.now() % 100000}`);
    for (const bad of ['', 'not-a-vendor', '11111111-1111-4111-8111-111111111111']) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/clients')
        .set('Authorization', `Bearer ${token}`)
        .send({ schoolCode: code('sc70d'), name: 'Bad vendor', servicingVendorId: bad });
      expect(res.status).toBe(404);
      expect(res.body.code).toBe('VENDOR_NOT_FOUND');
    }
  });

  it('POST /clients accepts a servicing vendor that really exists', async () => {
    const { token, vendorId } = await seedVendor(`mID70E${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70e'), name: 'With servicing', servicingVendorId: vendorId });
    expect(res.status).toBe(201);
    const row = await pool.query('SELECT servicing_vendor_id FROM clients WHERE id = $1', [res.body.data.id]);
    expect(row.rows[0].servicing_vendor_id).toBe(vendorId);
  });

  it('PATCH /clients/:id edits an owned client and 404s a foreign / malformed id', async () => {
    const a = await seedVendor(`mID70F${Date.now() % 100000}`);
    const b = await seedVendor(`mID70G${Date.now() % 100000}`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${a.token}`)
      .send({ schoolCode: code('sc70f'), name: 'Editable' });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    const upd = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${id}`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ name: 'Renamed' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.name).toBe('Renamed');

    // foreign vendor: empty-not-leak 404, never another tenant's row
    const foreign = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${id}`)
      .set('Authorization', `Bearer ${b.token}`)
      .send({ name: 'Hijack' });
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe('CLIENT_NOT_FOUND');

    // malformed id → 404 (not a pg 22P02 500)
    const garbage = await request(app.getHttpServer())
      .patch('/api/v1/clients/not-a-uuid')
      .set('Authorization', `Bearer ${a.token}`)
      .send({ name: 'X' });
    expect(garbage.status).toBe(404);
    expect(garbage.body.code).toBe('CLIENT_NOT_FOUND');

    // PATCH servicingVendorId:'' is a 404 too (D-66 through HTTP)
    const emptyVendor = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${id}`)
      .set('Authorization', `Bearer ${a.token}`)
      .send({ servicingVendorId: '' });
    expect(emptyVendor.status).toBe(404);
    expect(emptyVendor.body.code).toBe('VENDOR_NOT_FOUND');
  });

  it('GET /clients lists only the caller\'s own clients', async () => {
    const a = await seedVendor(`mID70H${Date.now() % 100000}`);
    const b = await seedVendor(`mID70I${Date.now() % 100000}`);
    const scA = code('sc70h');
    const scB = code('sc70i');
    expect((await request(app.getHttpServer()).post('/api/v1/clients').set('Authorization', `Bearer ${a.token}`).send({ schoolCode: scA, name: 'A' })).status).toBe(201);
    expect((await request(app.getHttpServer()).post('/api/v1/clients').set('Authorization', `Bearer ${b.token}`).send({ schoolCode: scB, name: 'B' })).status).toBe(201);
    const listA = await request(app.getHttpServer()).get('/api/v1/clients').set('Authorization', `Bearer ${a.token}`);
    expect(listA.status).toBe(200);
    const codes = (listA.body.data as any[]).map((c) => c.school_code);
    expect(codes).toContain(scA.toUpperCase());
    expect(codes).not.toContain(scB.toUpperCase());
  });

  // ---- D-70(b): edge validation (was TypeError / pg 22P02 → 500) ----
  it('POST /clients rejects a NON-STRING schoolCode with 400 (was 500 TypeError)', async () => {
    const { token } = await seedVendor(`mID70J${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: 12345, name: 'Typed' });
    expect(res.status).toBe(400);
    const n = await pool.query("SELECT count(*)::int AS n FROM clients WHERE name = 'Typed'");
    expect(n.rows[0].n).toBe(0);
  });

  it('POST /clients rejects a NON-STRING name with 400 (was 500 TypeError)', async () => {
    const { token } = await seedVendor(`mID70K${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70k'), name: 42 });
    expect(res.status).toBe(400);
  });

  it('PATCH /clients/:id rejects a NON-STRING name with 400 (was 500 TypeError)', async () => {
    const { token } = await seedVendor(`mID70L${Date.now() % 100000}`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70l'), name: 'Patch target' });
    expect(created.status).toBe(201);
    const res = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 42 });
    expect(res.status).toBe(400);
    const row = await pool.query('SELECT name FROM clients WHERE id = $1', [created.body.data.id]);
    expect(row.rows[0].name).toBe('Patch target');
  });

  it('POST /clients rejects an UNDECLARED body field with 400 (ValidationPipe whitelist)', async () => {
    const { token } = await seedVendor(`mID70M${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70m'), name: 'Whitelisted', owner_vendor_id: '00000000-0000-4000-8000-000000000000' });
    expect(res.status).toBe(400);
  });

  it('POST /clients rejects an OVER-LONG schoolCode with 400 (was 500 pg 22001)', async () => {
    const { token } = await seedVendor(`mID70N${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: `LONG-${'X'.repeat(40)}`, name: 'Too long' });
    expect(res.status).toBe(400);
  });

  it('POST /clients rejects a schoolCode that only OVERFLOWS after toUpperCase() with 400', async () => {
    // 'ß'.repeat(24) is 24 chars → passes a naive @MaxLength(24), then
    // toUpperCase() makes it 48 → pg 22001 → 500. Normalise at the edge.
    const { token } = await seedVendor(`mID70P${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: 'ß'.repeat(24), name: 'Sharp s' });
    expect(res.status).toBe(400);
  });

  it('PATCH /clients/:id rejects a NULL name / status with 400 (was 500 TypeError / 23502)', async () => {
    const { token } = await seedVendor(`mID70Q${Date.now() % 100000}`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70q'), name: 'Null target' });
    expect(created.status).toBe(201);
    const id = created.body.data.id;

    // `@IsOptional()` skips validation for null too, so null used to reach the
    // service: name.trim() → TypeError 500, status = NULL → 23502 500.
    const r1 = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: null });
    expect(r1.status).toBe(400);

    const r2 = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: null });
    expect(r2.status).toBe(400);

    const row = await pool.query('SELECT name, status FROM clients WHERE id = $1', [id]);
    expect(row.rows[0].name).toBe('Null target');
    expect(row.rows[0].status).toBe('active');
  });

  it('PATCH /clients/:id still clears the servicing vendor with an explicit null', async () => {
    const { token, vendorId } = await seedVendor(`mID70R${Date.now() % 100000}`);
    const created = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70r'), name: 'Clear vendor', servicingVendorId: vendorId });
    expect(created.status).toBe(201);
    expect(created.body.data).toBeTruthy();

    const res = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ servicingVendorId: null });
    expect(res.status).toBe(200);
    const row = await pool.query('SELECT servicing_vendor_id FROM clients WHERE id = $1', [created.body.data.id]);
    expect(row.rows[0].servicing_vendor_id).toBeNull();
  });

  it('POST /clients rejects a NON-STRING servicingVendorId with 400 (type error, not an id oracle)', async () => {
    const { token } = await seedVendor(`mID70S${Date.now() % 100000}`);
    const res = await request(app.getHttpServer())
      .post('/api/v1/clients')
      .set('Authorization', `Bearer ${token}`)
      .send({ schoolCode: code('sc70s'), name: 'Typed vendor', servicingVendorId: 123 });
    expect(res.status).toBe(400);
  });
});
