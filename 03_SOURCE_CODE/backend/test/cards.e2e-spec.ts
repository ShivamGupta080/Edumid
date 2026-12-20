import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/** M2/M4 — ID-card generation + template provisioning (OPTION A) e2e. */
describe('M2/M4 cards (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  // 1x1 red PNG (base64) — small enough to exercise the base64 upload path.
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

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
    const email = `cd-${vendorCode.toLowerCase()}-${suffix}@test.com`;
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

  async function seedStudent(clientId: string, admissionNo: string, printStatus = 'sent') {
    const res = await pool.query(
      `INSERT INTO students (client_id, admission_no, roll_no, full_name, profile, custom_fields, print_release_status)
       VALUES ($1,$2,12,'Ada Lovelace',$3,$4,$5) RETURNING id`,
      [clientId, admissionNo,
        JSON.stringify({ dob: '1999-01-01', class_name: 'Class 8-A' }),
        JSON.stringify({ valid_till: '2027-03-31' }),
        printStatus],
    );
    return res.rows[0].id as string;
  }

  it('uploads a base64 photo and stores it processed (OPTION A)', async () => {
    const { token, clientId } = await seedVendor('mID9001', 'sc9001');
    const studentId = await seedStudent(clientId, 'ADM-9001');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/photos`).set('Authorization', `Bearer ${token}`)
      .send({ student_id: studentId, filename: 'face.png', mime: 'image/png', data_base64: pngBase64 });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeTruthy();
    expect(res.body.data.student_id).toBe(studentId);
    expect(res.body.data.url).toMatch(/^uploads\/.+\.png$/);

    // file actually written
    const abs = path.resolve(process.cwd(), res.body.data.url);
    expect(fs.existsSync(abs)).toBe(true);

    // row stored processed but PENDING review (C20/C29 gate — never auto-approved)
    const row = await pool.query(
      `SELECT ai_status, review_status, match_key FROM photo_assets WHERE id = $1`,
      [res.body.data.id],
    );
    expect(row.rows[0].ai_status).toBe('processed');
    expect(row.rows[0].review_status).toBe('pending');
    expect(row.rows[0].match_key).toBe(studentId);
  });

  it('lists photos for a client', async () => {
    const { token, clientId } = await seedVendor('mID9002', 'sc9002');
    const studentId = await seedStudent(clientId, 'ADM-9002');
    await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/photos`).set('Authorization', `Bearer ${token}`)
      .send({ student_id: studentId, filename: 'face.png', mime: 'image/png', data_base64: pngBase64 });
    const list = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/photos`).set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.length).toBeGreaterThanOrEqual(1);
    expect(list.body.data[0].match_key).toBe(studentId);
  });

  it('auto-seeds a default ID-card template on first GET', async () => {
    const { token, clientId } = await seedVendor('mID9003', 'sc9003');
    const res = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/template`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Default ID Card');
    expect(res.body.data.product_kind).toBe('student_id');
    expect(res.body.data.version).toBe(1);
    expect(res.body.data.design.width).toBe(1050);
    expect(res.body.data.design.height).toBe(675);
    expect(res.body.data.design.background).toBe('#1A237E');
    expect(res.body.data.design.fields.photo).toMatchObject({ x: 40, y: 120, w: 240, h: 300 });
    expect(res.body.data.design.fields.name).toMatchObject({ x: 320, y: 200, size: 36 });
    // second call returns the same seeded template (idempotent)
    const again = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/template`).set('Authorization', `Bearer ${token}`);
    expect(again.body.data.template_id).toBe(res.body.data.template_id);
  });

  it('builds one render-ready card from student data + photo', async () => {
    const { token, clientId } = await seedVendor('mID9004', 'sc9004');
    const studentId = await seedStudent(clientId, 'ADM-9004');
    const reg = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/photos`).set('Authorization', `Bearer ${token}`)
      .send({ student_id: studentId, filename: 'face.png', mime: 'image/png', data_base64: pngBase64 });
    // C20/C29 gate: the photo must be reviewed (approved) before it is applied.
    await request(app.getHttpServer())
      .patch(`/api/v1/clients/${clientId}/photos/${reg.body.data.id}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved' });

    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.student.full_name).toBe('Ada Lovelace');
    expect(res.body.data.student.admission_no).toBe('ADM-9004');
    expect(res.body.data.photo_url).toMatch(/^uploads\//);
    const card = res.body.data.card;
    expect(card.width).toBe(1050);
    expect(card.height).toBe(675);
    expect(card.background).toBe('#1A237E');
    expect(card.photo).toMatchObject({ x: 40, y: 120, w: 240, h: 300 });
    expect(card.photo.url).toMatch(/^uploads\//);
    // QR encodes the encrypted V-card link (HMAC-signed token, never a raw id).
    expect(card.qr).toBeTruthy();
    expect(card.qr.data).toContain('/verify-card/');
    expect(card.qr.data).toContain('.'); // token = body.signature
    expect(card.qr).toMatchObject({ x: 880, y: 500, w: 130, h: 130 });
    const fields = card.fields as Array<{ key: string; text: string }>;
    const byKey = Object.fromEntries(fields.map((f) => [f.key, f]));
    expect(byKey.name.text).toBe('Ada Lovelace');
    expect(byKey.roll_no.text).toBe('12');
    expect(byKey.admission_no.text).toBe('ADM-9004');
    expect(byKey.class.text).toBe('Class 8-A');
    expect(byKey.valid_till.text).toBe('2027-03-31');
  });

  it('card photo is null when student has no photo', async () => {
    const { token, clientId } = await seedVendor('mID9005', 'sc9005');
    const studentId = await seedStudent(clientId, 'ADM-9005');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.photo_url).toBeNull();
    expect(res.body.data.card.photo).toBeNull();
    const byKey = Object.fromEntries(
      (res.body.data.card.fields as Array<{ key: string; text: string }>).map((f: any) => [f.key, f]),
    );
    expect(byKey.name.text).toBe('Ada Lovelace');
  });

  it('builds a batch of cards', async () => {
    const { token, clientId } = await seedVendor('mID9006', 'sc9006');
    const s1 = await seedStudent(clientId, 'ADM-9006A');
    const s2 = await seedStudent(clientId, 'ADM-9006B');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/cards/batch`)
      .set('Authorization', `Bearer ${token}`)
      .send({ student_ids: [s1, s2] });
    expect(res.status).toBe(201);
    expect(res.body.data.cards.length).toBe(2);
    expect(res.body.data.cards[0].student.id).toBe(s1);
    expect(res.body.data.cards[1].student.id).toBe(s2);
    // batch with empty ids → 400
    const bad = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/cards/batch`)
      .set('Authorization', `Bearer ${token}`)
      .send({ student_ids: [] });
    expect(bad.status).toBe(400);
  });

  it('DENIES the card build until the school sends the student for printing (P1-3 gate)', async () => {
    const { token, clientId } = await seedVendor('mID9010', 'sc9010');
    const studentId = await seedStudent(clientId, 'ADM-9010', 'not_sent');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${studentId}/card`)
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403);
    expect(JSON.stringify(res.body)).toContain('NOT_SENT_FOR_PRINTING');
  });

  it('cross-tenant: another vendor cannot read this client template', async () => {
    const a = await seedVendor('mID9007', 'sc9007');
    const b = await seedVendor('mID9008', 'sc9008');
    // vendor B tries to read vendor A's client template → 404 (empty-not-leak)
    const res = await request(app.getHttpServer())
      .get(`/api/v1/clients/${a.clientId}/template`).set('Authorization', `Bearer ${b.token}`);
    expect(res.status).toBe(404);
  });

  it('unauthenticated → 401', async () => {
    const { clientId } = await seedVendor('mID9009', 'sc9009');
    const res = await request(app.getHttpServer()).get(`/api/v1/clients/${clientId}/template`);
    expect(res.status).toBe(401);
  });

  /**
   * D-62 (malformed-id guard class): `clients.id` and `students.id` are uuid
   * columns — a raw non-UUID client/student id used to reach pg 22P02 → 500.
   */
  it('MALFORMED-ID GUARD (D-62): non-UUID client/student ids → 404, never 500', async () => {
    const { token, clientId } = await seedVendor('mID9011', 'sc9011');
    const studentId = await seedStudent(clientId, 'ADM-9011');
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };

    const tplGarbage = await request(srv).get('/api/v1/clients/not-a-uuid/template').set(auth);
    expect(tplGarbage.status).toBe(404);
    expect(tplGarbage.body.code).toBe('CLIENT_NOT_FOUND');

    const cardClientGarbage = await request(srv)
      .post(`/api/v1/clients/not-a-uuid/students/${studentId}/card`).set(auth);
    expect(cardClientGarbage.status).toBe(404);
    expect(cardClientGarbage.body.code).toBe('CLIENT_NOT_FOUND');

    const cardStudentGarbage = await request(srv)
      .post(`/api/v1/clients/${clientId}/students/not-a-uuid/card`).set(auth);
    expect(cardStudentGarbage.status).toBe(404);
    expect(cardStudentGarbage.body.code).toBe('STUDENT_NOT_FOUND');

    const batchGarbage = await request(srv)
      .post(`/api/v1/clients/${clientId}/students/cards/batch`).set(auth)
      .send({ student_ids: ['not-a-uuid'] });
    expect(batchGarbage.status).toBe(404);
    expect(batchGarbage.body.code).toBe('STUDENT_NOT_FOUND');

    // no over-block: a well-formed but absent uuid still reaches the scoped query → 404
    const absent = await request(srv)
      .post(`/api/v1/clients/${clientId}/students/22222222-2222-4222-8222-222222222222/card`).set(auth);
    expect(absent.status).toBe(404);
    expect(absent.body.code).toBe('STUDENT_NOT_FOUND');
  });
});
