import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M3 — bulk import (mapping + validation + duplicate detection) e2e.
 */
describe('M3 imports (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedVendor(vendorCode: string, schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const suffix = Date.now();
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${suffix}`, `School`, vendorId],
    );
    const email = `imp-${vendorCode.toLowerCase()}-${suffix}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, clientId: c.rows[0].id as string };
  }

  it('imports valid rows, rejects invalid + duplicates, records batch', async () => {
    const { token, clientId } = await seedVendor('mID4001', 'sc4001');
    const suffix = Date.now();
    const rows = [
      { name: 'Aarav', adm: `ADM-1-${suffix}`, roll: '1', dob: '01012010' },
      { name: '', adm: `ADM-2-${suffix}`, roll: '2' },        // invalid: no name
      { name: 'Bhavna', adm: `ADM-1-${suffix}`, roll: '3' },  // duplicate in batch
      { name: 'Chirag', adm: '', roll: '4' },                 // invalid: no admission
    ];
    const mapping = { name: 'full_name', adm: 'admission_no', roll: 'roll_no' };
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/imports/students`)
      .set('Authorization', `Bearer ${token}`)
      .send({ rows, mapping, idempotency_key: `imp-key-1-${suffix}` });
    expect(res.status).toBe(200);
    expect(res.body.data.total_rows).toBe(4);
    expect(res.body.data.valid_rows).toBe(1);   // only Aarav
    expect(res.body.data.error_rows).toBe(3);
    expect(res.body.data.status).toBe('completed');
    expect(res.body.errors.length).toBe(3);

    // only the valid student persisted
    const count = await pool.query('SELECT count(*)::int AS n FROM students WHERE client_id = $1', [clientId]);
    expect(count.rows[0].n).toBe(1);
  });

  it('idempotent replay returns the same batch (no double import)', async () => {
    const { token, clientId } = await seedVendor('mID4002', 'sc4002');
    const sfx = Date.now();
    const payload = { rows: [{ name: 'Zoya', adm: `ADM-Z-${sfx}`, dob: '01012010' }], mapping: { name: 'full_name', adm: 'admission_no' }, idempotency_key: `imp-key-2-${sfx}` };
    const r1 = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/imports/students`).set('Authorization', `Bearer ${token}`).send(payload);
    expect(r1.body.data.valid_rows).toBe(1);
    const r2 = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/imports/students`).set('Authorization', `Bearer ${token}`).send(payload);
    expect(r2.body.duplicate).toBe(true);
    const count = await pool.query('SELECT count(*)::int AS n FROM students WHERE client_id = $1', [clientId]);
    expect(count.rows[0].n).toBe(1); // not imported twice
  });

  it('empty rows → 400', async () => {
    const { token, clientId } = await seedVendor('mID4003', 'sc4003');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/imports/students`).set('Authorization', `Bearer ${token}`)
      .send({ rows: [] });
    expect(res.status).toBe(400);
  });

  /** D-61 (malformed-id guard class): `clients.id` is uuid → garbage clientId used to 500. */
  it('MALFORMED-ID GUARD (D-61): non-UUID clientId on imports → 404, never 500', async () => {
    const { token } = await seedVendor('mID4004', 'sc4004');
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };

    const post = await request(srv)
      .post('/api/v1/clients/not-a-uuid/imports/students').set(auth)
      .send({ rows: [{ full_name: 'A', admission_no: 'ADM-G-1', dob: '01012010' }] });
    expect(post.status).toBe(404);
    expect(post.body.code).toBe('CLIENT_NOT_FOUND');

    const list = await request(srv).get('/api/v1/clients/not-a-uuid/imports').set(auth);
    expect(list.status).toBe(404);
    expect(list.body.code).toBe('CLIENT_NOT_FOUND');

    // no over-block: a well-formed but absent uuid still reaches the scoped query → empty/404, never 500
    const absent = await request(srv)
      .get('/api/v1/clients/11111111-1111-4111-8111-111111111111/imports').set(auth);
    expect(absent.status).toBe(200);
    expect(absent.body.data).toEqual([]);
  });
});
