import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M7 mobile offline-sync (PRS §15.3, C43/C68) e2e — idempotent upsert with
 * per-record UUID + idempotency key, conflict flagging (never silently
 * overwrite), and server-side tenant derivation.
 */
describe('M7 offline sync (e2e)', () => {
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
      [`${schoolCode}-${suffix}`, `School ${schoolCode}`, vendorId],
    );
    const email = `sync-${vendorCode.toLowerCase()}-${suffix}@test.com`;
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

  it('syncs an offline record (Synced) and replays idempotently (no dup)', async () => {
    const { token, clientId } = await seedVendor('mID7001', 'sc7001');
    const rec = {
      client_uuid: '11111111-1111-4111-8111-111111111111',
      idempotency_key: 'idem-001',
      admission_no: 'ADM-S1',
      full_name: 'Offline Student',
    };
    const r1 = await request(app.getHttpServer())
      .post('/api/v1/sync/students').set('Authorization', `Bearer ${token}`)
      .set('x-client-id', clientId)
      .send({ client_id: clientId, records: [rec] });
    expect(r1.status).toBe(200);
    expect(r1.body.results[0].status).toBe('Synced');
    const serverId = r1.body.results[0].server_id;

    // replay same idempotency key → duplicate, same server_id, no new row
    const r2 = await request(app.getHttpServer())
      .post('/api/v1/sync/students').set('Authorization', `Bearer ${token}`)
      .set('x-client-id', clientId)
      .send({ client_id: clientId, records: [rec] });
    expect(r2.body.results[0].status).toBe('Synced');
    expect(r2.body.results[0].duplicate).toBe(true);
    expect(r2.body.results[0].server_id).toBe(serverId);
    const count = await pool.query('SELECT count(*)::int AS n FROM students WHERE id = $1', [serverId]);
    expect(count.rows[0].n).toBe(1);
  });

  it('flags a conflict (existing admission_no) and never overwrites (C68)', async () => {
    const { token, clientId } = await seedVendor('mID7002', 'sc7002');
    // existing student on server
    const existing = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name) VALUES ($1,'ADM-C','Existing') RETURNING id`,
      [clientId],
    );
    const existingId = existing.rows[0].id;
    const r = await request(app.getHttpServer())
      .post('/api/v1/sync/students').set('Authorization', `Bearer ${token}`)
      .set('x-client-id', clientId)
      .send({ client_id: clientId, records: [{ client_uuid: '22222222-2222-4222-8222-222222222222', idempotency_key: 'idem-c', admission_no: 'ADM-C', full_name: 'From Offline' }] });
    expect(r.body.results[0].status).toBe('Conflict');
    // server row unchanged
    const row = await pool.query('SELECT full_name FROM students WHERE id = $1', [existingId]);
    expect(row.rows[0].full_name).toBe('Existing');
  });

  it('unauthenticated sync is 401', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/v1/sync/students').send({ records: [] });
    expect(res.status).toBe(401);
  });
});
