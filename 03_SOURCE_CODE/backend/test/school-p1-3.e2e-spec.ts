import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';

/**
 * P1-3 §20.8 / D8 — photo approval gate + parent/student settings, e2e.
 * Full journey: the Principal toggles parent.photo_upload OFF → a parent
 * self-service upload is DENIED (PHOTO_UPLOAD_DISABLED); a vendor card build
 * is DENIED until a school-side role sends the student for printing
 * (NOT_SENT_FOR_PRINTING); after send-print the vendor build succeeds.
 * Uses the portable Postgres :5433 test cluster (REAL_DATA_LOADED: NO).
 */
describe('P1-3 photo approval gate + settings (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  // 1x1 red PNG (base64) — valid for the base64 upload path.
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function seedSchool(vendorCode: string, schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${Date.now()}`, `School`, vendorId],
    );
    return { vendorId, clientId: c.rows[0].id as string };
  }

  async function seedUser(clientId: string | null, vendorId: string | null, roleKey: string, name: string) {
    const email = `p13-${roleKey}-${Date.now()}-${Math.floor(Math.random() * 1e5)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id, owner_vendor_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5,$6) RETURNING id`,
      [email, uniquePhone(), hash, name, clientId, vendorId],
    );
    const role = await pool.query(`SELECT id FROM roles WHERE key=$1`, [roleKey]);
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password });
    return login.body.accessToken as string;
  }

  async function seedStudent(clientId: string, admissionNo: string, printStatus = 'not_sent') {
    const res = await pool.query(
      `INSERT INTO students (client_id, admission_no, roll_no, full_name, profile, custom_fields, print_release_status)
       VALUES ($1,$2,7,'Ada Lovelace',$3,$4,$5) RETURNING id`,
      [clientId, admissionNo, JSON.stringify({ class_name: 'Class 8-A' }), JSON.stringify({}), printStatus],
    );
    return res.rows[0].id as string;
  }

  it('P1-3 journey: settings gate + send-print + vendor card build', async () => {
    const { vendorId, clientId } = await seedSchool('mIDP13A', 'scP13A');
    const principal = await seedUser(clientId, null, 'school_admin', 'Principal');
    const parent = await seedUser(clientId, null, 'parent', 'Parent');
    const vendor = await seedUser(null, vendorId, 'vendor_admin', 'Vendor');
    const s1 = await seedStudent(clientId, 'ADM-P13-1', 'not_sent');

    // defaults ON (owner-recorded default)
    const settings0 = await request(app.getHttpServer())
      .get('/api/v1/school/settings').set('Authorization', `Bearer ${principal}`);
    expect(settings0.status).toBe(200);
    expect(settings0.body.data.parents.photo_upload).toBe(true);
    expect(settings0.body.data.students.correction).toBe(true);

    // Principal turns OFF parent photo_upload
    const off = await request(app.getHttpServer())
      .patch('/api/v1/school/settings').set('Authorization', `Bearer ${principal}`)
      .send({ group: 'parents', setting: 'photo_upload', enabled: false });
    expect(off.status).toBe(200);

    // parent self-service upload: the parent holds NO `student.photo.upload`
    // (owner-approved RBAC 0058 grants it to school_admin/super_principal only;
    // 0059 to vendor_staff), so the PERMISSION guard fires first with FORBIDDEN —
    // the settings gate (PHOTO_UPLOAD_DISABLED) is covered by the unit spec
    // (school-data.p1-3.spec.ts). Deliberate: 0067_missing_role_grants.sql does NOT
    // grant the key to `parent`, because uploadOwnStudentPhoto scopes the target by
    // client_id only (no ward check) — granting it would let any parent upload for
    // any student in the school. The grant follows that scoping fix, not before it.
    const up = await request(app.getHttpServer())
      .post(`/api/v1/school/students/${s1}/photo`).set('Authorization', `Bearer ${parent}`)
      .send({ data_base64: pngBase64, mime: 'image/png', filename: 'me.png' });
    expect(up.status).toBe(403);
    expect(JSON.stringify(up.body)).toContain('FORBIDDEN');

    // vendor card build BEFORE the school sends for printing → DENIED
    const before = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${s1}/card`).set('Authorization', `Bearer ${vendor}`);
    expect(before.status).toBe(403);
    expect(JSON.stringify(before.body)).toContain('NOT_SENT_FOR_PRINTING');

    // Principal sends the student for printing
    const send = await request(app.getHttpServer())
      .post(`/api/v1/school/students/${s1}/send-print`).set('Authorization', `Bearer ${principal}`);
    expect(send.status).toBe(200);
    expect(send.body.data.print_release_status).toBe('sent');

    // vendor card build now succeeds
    const after = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/students/${s1}/card`).set('Authorization', `Bearer ${vendor}`);
    expect(after.status).toBe(201);
    expect(after.body.data.student.full_name).toBe('Ada Lovelace');

    // settings reflect OFF
    const settings1 = await request(app.getHttpServer())
      .get('/api/v1/school/settings').set('Authorization', `Bearer ${principal}`);
    expect(settings1.body.data.parents.photo_upload).toBe(false);
  });

  it('a parent cannot change the school settings (Principal-only, NOT_PERMITTED)', async () => {
    const { clientId } = await seedSchool('mIDP13B', 'scP13B');
    const parent = await seedUser(clientId, null, 'parent', 'Parent2');
    const res = await request(app.getHttpServer())
      .patch('/api/v1/school/settings').set('Authorization', `Bearer ${parent}`)
      .send({ group: 'students', setting: 'correction', enabled: false });
    expect(res.status).toBe(403);
    // guard-layer denial (settings.manage) — the parent lacks the permission
    expect(JSON.stringify(res.body)).toContain('FORBIDDEN');
  });
});