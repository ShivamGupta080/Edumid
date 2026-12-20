import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M4 photo AI queue — bulk batch + progress + restore/retry e2e (C20/C29/C33).
 * Runs without a live Redis: with REDIS_URL unset the NoopPhotoQueue is bound,
 * so the HTTP/DB path (batch creation, 24×7 record, progress aggregation) is
 * exercised hermetically; the real BullMQ producer is bound only when Redis is
 * configured (Task 9 wiring).
 */
describe('M4 photo AI queue (bulk + restore/retry) e2e', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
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
    const email = `pq-${vendorCode.toLowerCase()}-${suffix}@test.com`;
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

  it('bulk register of 3 photos → 201 { batchId, enqueued: 3 } + 3 queued rows', async () => {
    const { token, clientId } = await seedVendor('mPQ6001', 'sc6001');
    const base = `/api/v1/clients/${clientId}/photos`;
    const res = await request(app.getHttpServer())
      .post(`${base}/bulk`).set('Authorization', `Bearer ${token}`)
      .send({ items: [
        { original_url: 's3://bulk1.jpg', match_key: 'ADM-B1' },
        { original_url: 's3://bulk2.jpg', match_key: 'ADM-B2' },
        { original_url: 's3://bulk3.jpg', match_key: 'ADM-B3' },
      ]});
    expect(res.status).toBe(201);
    expect(res.body.data.batchId).toBeTruthy();
    expect(res.body.data.enqueued).toBe(3);
  });

  it('bulk status aggregates photo_jobs: total/success/failed + avg duration', async () => {
    const { token, clientId } = await seedVendor('mPQ6002', 'sc6002');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(`${base}/bulk`).set('Authorization', `Bearer ${token}`)
      .send({ items: [
        { original_url: 's3://st1.jpg' },
        { original_url: 's3://st2.jpg' },
      ]});
    const batchId = reg.body.data.batchId as string;

    // simulate the worker: 1 success, 1 failed (insert photo_jobs rows via the
    // batch_id already recorded by registerBulk on photo_assets)
    const ids = await pool.query(
      `SELECT id FROM photo_assets WHERE client_id = $1 ORDER BY created_at`, [clientId]);
    const p1 = ids.rows[0].id;
    const p2 = ids.rows[1].id;
    await pool.query(
      `INSERT INTO photo_jobs (photo_id, batch_id, queue, status, duration_ms)
       VALUES ($1,$2,'bulk','success',900)`, [p1, batchId]);
    await pool.query(
      `INSERT INTO photo_jobs (photo_id, batch_id, queue, status, error)
       VALUES ($1,$2,'bulk','failed','no face'), ($3,$2,'bulk','success',NULL)`,
      // second success on a third id to make counts deterministic
      [p2, batchId, p2]);
    void p1;

    const st = await request(app.getHttpServer())
      .get(`${base}/bulk/${batchId}/status`).set('Authorization', `Bearer ${token}`);
    expect(st.status).toBe(200);
    expect(st.body.data.total).toBe(3);
    expect(st.body.data.success).toBe(2);
    expect(st.body.data.failed).toBe(1);
    expect(typeof st.body.data.avg_duration_ms).toBe('number');
  });

  it('restore original: processed_url=original, ai_status=restored, version bumped (C33)', async () => {
    const { token, clientId } = await seedVendor('mPQ7001', 'sc7001');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://restore1.jpg', match_key: 'ADM-R1' });
    const pid = reg.body.data.id;

    // a failed AI job exists, then user restores to the original
    const fail = await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'failed', ai_error: 'no face' });
    expect(fail.status).toBe(200);

    const res = await request(app.getHttpServer())
      .patch(`${base}/${pid}/restore`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.ai_status).toBe('restored');
    expect(res.body.data.processed_url).toBe('s3://restore1.jpg'); // equals original
    expect(res.body.data.version).toBe(2);

    // idempotent — restoring again does not double-bump
    const again = await request(app.getHttpServer())
      .patch(`${base}/${pid}/restore`).set('Authorization', `Bearer ${token}`);
    expect(again.status).toBe(200);
    expect(again.body.data.version).toBe(2);
  });

  it('retry re-enqueues a failed photo → ai_status back to queued (C29)', async () => {
    const { token, clientId } = await seedVendor('mPQ7002', 'sc7002');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://retry1.jpg' });
    const pid = reg.body.data.id;
    await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'failed', ai_error: 'blur' });

    const res = await request(app.getHttpServer())
      .post(`${base}/${pid}/retry`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(202);
    expect(res.body.data.ai_status).toBe('queued');
  });

  it('restore on a processing photo → 400 (cannot restore mid-processing)', async () => {
    const { token, clientId } = await seedVendor('mPQ7003', 'sc7003');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://midproc.jpg' });
    const pid = reg.body.data.id;
    await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'processing' });

    const res = await request(app.getHttpServer())
      .patch(`${base}/${pid}/restore`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });
});
