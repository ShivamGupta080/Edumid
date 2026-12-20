import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

// 1x1 transparent PNG — deterministic base64 photo payload.
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M8AAAMBAQDJ/pLvAAAAAElFTkSuQmCC';

/** M4 — photo assets + AI queue + review (C20/C29/C3) e2e. */
describe('M4 photos (e2e)', () => {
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
    const email = `ph-${vendorCode.toLowerCase()}-${suffix}@test.com`;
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

  it('register → queued → success (processed 1:1) → approved', async () => {
    const { token, clientId } = await seedVendor('mID5001', 'sc5001');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://bucket/img1.jpg', source: 'upload', match_key: 'ADM-1' });
    expect(reg.status).toBe(201);
    expect(reg.body.data.ai_status).toBe('queued');
    const pid = reg.body.data.id;

    const ai = await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'success', processed_url: 's3://bucket/img1_sq.jpg' });
    expect(ai.body.data.ai_status).toBe('success');
    expect(ai.body.data.processed_url).toBe('s3://bucket/img1_sq.jpg');

    const rev = await request(app.getHttpServer())
      .patch(`${base}/${pid}/review`).set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved' });
    expect(rev.body.data.review_status).toBe('approved');
  });

  it('needs_review path + original never altered (C33/C29)', async () => {
    const { token, clientId } = await seedVendor('mID5002', 'sc5002');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://bucket/img2.jpg' });
    const pid = reg.body.data.id;
    const originalUrl = 's3://bucket/img2.jpg';

    // uncertain AI → needs_review, no processed_url applied unapproved
    const ai = await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'needs_review', ai_error: 'multiple faces' });
    expect(ai.body.data.ai_status).toBe('needs_review');
    expect(ai.body.data.processed_url).toBeNull(); // never auto-applied

    // original_url unchanged
    const row = await pool.query('SELECT original_url FROM photo_assets WHERE id = $1', [pid]);
    expect(row.rows[0].original_url).toBe(originalUrl);

    // bad status rejected
    const bad = await request(app.getHttpServer())
      .patch(`${base}/${pid}/ai-status`).set('Authorization', `Bearer ${token}`)
      .send({ status: 'bogus' });
    expect(bad.status).toBe(400);
  });

  it('bulk-match assigns approved photos by admission_no', async () => {
    const { token, clientId } = await seedVendor('mID5004', 'sc5004');
    const base = `/api/v1/clients/${clientId}/photos`;
    // a student + an approved photo with matching match_key
    const stu = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name) VALUES ($1,'ADM-BM','BM Student') RETURNING id`,
      [clientId],
    );
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://bm.jpg', match_key: 'ADM-BM' });
    const pid = reg.body.data.id;
    await request(app.getHttpServer())
      .patch(`${base}/${pid}/review`).set('Authorization', `Bearer ${token}`).send({ decision: 'approved' });

    const bm = await request(app.getHttpServer())
      .post(`${base}/bulk-match`).set('Authorization', `Bearer ${token}`);
    expect(bm.body.data.matched).toBe(1);
    const row = await pool.query('SELECT photo_asset_id FROM students WHERE id = $1', [stu.rows[0].id]);
    expect(row.rows[0].photo_asset_id).toBe(pid);
  });

  it('unauthenticated → 401', async () => {
    const { clientId } = await seedVendor('mID5003', 'sc5003');
    const res = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/photos`);
    expect(res.status).toBe(401);
  });

  it('correct() resets review to pending, bumps version, records event (C29)', async () => {
    const { token, clientId } = await seedVendor('mID5005', 'sc5005');
    const base = `/api/v1/clients/${clientId}/photos`;
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ original_url: 's3://img_correct.jpg', match_key: 'ADM-C' });
    const pid = reg.body.data.id;
    await request(app.getHttpServer())
      .patch(`${base}/${pid}/review`).set('Authorization', `Bearer ${token}`).send({ decision: 'approved' });

    // an authorised user replaces the processed result → must go back to review
    const corr = await request(app.getHttpServer())
      .patch(`${base}/${pid}/correct`).set('Authorization', `Bearer ${token}`)
      .send({ data_base64: PNG, mime: 'image/png', kind: 'replace' });
    expect(corr.status).toBe(200);
    expect(corr.body.data.review_status).toBe('pending');
    expect(corr.body.data.version).toBe(2);

    // correction + prior approve + attempt are all recorded (C29 audit trail)
    const ev = await pool.query(
      `SELECT event, decision FROM photo_review_events WHERE photo_id = $1 ORDER BY id`,
      [pid],
    );
    const events = ev.rows.map((r) => r.event);
    expect(events).toContain('approve');
    expect(events).toContain('correction');
  });

  it('soft-delete permanently erases photo + file + audit (C6/C33/C40)', async () => {
    const { token, clientId } = await seedVendor('mID5006', 'sc5006');
    const base = `/api/v1/clients/${clientId}/photos`;
    // student + a base64 photo, approved and assigned
    const stu = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name) VALUES ($1,'ADM-ER','Erasable') RETURNING id`,
      [clientId],
    );
    const reg = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ student_id: stu.rows[0].id, filename: 'face.png', mime: 'image/png', data_base64: PNG });
    const pid = reg.body.data.id;
    const filePath = reg.body.data.url; // uploads/<uuid>.png
    await request(app.getHttpServer())
      .patch(`${base}/${pid}/review`).set('Authorization', `Bearer ${token}`).send({ decision: 'approved' });
    await request(app.getHttpServer())
      .post(`${base}/${pid}/assign/${stu.rows[0].id}`).set('Authorization', `Bearer ${token}`);
    const abs = path.resolve(process.cwd(), filePath);
    expect(fs.existsSync(abs)).toBe(true);

    // soft-delete the student (C6) → photo + derivatives permanently erased (C40)
    const del = await request(app.getHttpServer())
      .delete(`/api/v1/clients/${clientId}/students/${stu.rows[0].id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    expect(del.body.photos_erased).toBe(1);

    // storage-index row gone, file unlinked, reference cleared
    const row = await pool.query(`SELECT 1 FROM photo_assets WHERE id = $1`, [pid]);
    expect(row.rowCount).toBe(0);
    expect(fs.existsSync(abs)).toBe(false);
    const st = await pool.query(`SELECT deleted_at, photo_asset_id FROM students WHERE id = $1`, [stu.rows[0].id]);
    expect(st.rows[0].deleted_at).toBeTruthy();
    expect(st.rows[0].photo_asset_id).toBeNull();

    // C6: deletion audited with the erasure count
    const audit = await pool.query(
      `SELECT meta FROM audit_events WHERE action = 'student.soft_deleted' AND target = 'student:${stu.rows[0].id}'`,
    );
    expect(audit.rows.length).toBe(1);
    expect(audit.rows[0].meta.photos_erased).toBe(1);
  });
});
