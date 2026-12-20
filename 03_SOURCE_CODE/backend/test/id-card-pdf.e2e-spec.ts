import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * J10 — Student ID-card PDF (Digital Copy) e2e.
 *
 * Drives the terminal endpoint of the id-card journey: GET /student/id-card/pdf
 * returns a real, valid, watermarked PDF (application/pdf, %PDF-1.4 body,
 * id-card-<admission>.pdf filename) for a student whose photo has been
 * reviewed/approved (C20/C29 gate) on a client with a provisioned ID-card
 * template (auto-seeded on first template GET). Empty-not-leak asserted: a
 * garbage/unknown student_id 404s (never a 500), and a student belonging to
 * another client 404s (cross-tenant isolation).
 */
describe('J10 id-card PDF (e2e)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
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
    const email = `idc-${vendorCode.toLowerCase()}-${suffix}@test.com`;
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

  async function seedStudent(clientId: string, admissionNo: string, classId?: string) {
    const res = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, status, profile, custom_fields)
       VALUES ($1,$2,$3,12,'Ada Lovelace','active',$4,$5) RETURNING id`,
      [clientId, classId ?? null, admissionNo,
        JSON.stringify({ dob: '1999-01-01', class_name: 'Class 8-A' }),
        JSON.stringify({ valid_till: '2027-03-31' })],
    );
    return res.rows[0].id as string;
  }

  /** A school_admin (principal) bound to the campus — client-scoped token. */
  async function seedPrincipal(clientId: string, key: string) {
    const email = uniqueEmail(`idc-${key}`);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Principal','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, clientId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='school_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId: u.rows[0].id as string };
  }

  /** Provision photo (uploaded, reviewed/approved) + auto-seeded template. */
  async function provision(clientId: string, studentId: string, token: string) {
    const reg = await request(app.getHttpServer())
      .post(`/api/v1/clients/${clientId}/photos`).set('Authorization', `Bearer ${token}`)
      .send({ student_id: studentId, filename: 'face.png', mime: 'image/png', data_base64: pngBase64 });
    expect(reg.status).toBe(201);
    // C20/C29 gate — photo must be approved before it is applied to a card.
    const rev = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${clientId}/photos/${reg.body.data.id}/review`)
      .set('Authorization', `Bearer ${token}`)
      .send({ decision: 'approved' });
    expect(rev.status).toBe(200);
    // auto-seed the default ID-card template on first GET.
    const t = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientId}/template`).set('Authorization', `Bearer ${token}`);
    expect(t.status).toBe(200);
    expect(t.body.data.product_kind).toBe('student_id');
  }

  /** GET the id-card PDF (client-scoped) and return the raw response. */
  async function getPdf(token: string, studentId: string) {
    return request(app.getHttpServer())
      .get(`/api/v1/student/id-card/pdf?student_id=${studentId}`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true).parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
  }

  it('returns a valid watermarked PDF for the student id-card (Digital Copy)', async () => {
    const vendor = await seedVendor('mID9101', 'sc9101');
    const studentId = await seedStudent(vendor.clientId, 'ADM-9101');
    await provision(vendor.clientId, studentId, vendor.token);
    const principal = await seedPrincipal(vendor.clientId, 'p9101');

    const res = await getPdf(principal.token, studentId);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    const body = res.body as Buffer;
    expect(Buffer.isBuffer(body)).toBe(true);
    // real PDF signature + a valid object count.
    expect(body.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    expect(body.length).toBeGreaterThan(500);
    // watermarked "Digital Copy" text present in the PDF content stream.
    expect(body.toString('latin1')).toContain('Digital Copy');
    // filename: id-card-<admission_no>.pdf
    const cd = res.headers['content-disposition'] as string;
    expect(cd).toContain('id-card-ADM-9101.pdf');
  });

  it('garbage student_id → 404 (empty-not-leak, never a 500)', async () => {
    const vendor = await seedVendor('mID9102', 'sc9102');
    const studentId = await seedStudent(vendor.clientId, 'ADM-9102');
    await provision(vendor.clientId, studentId, vendor.token);
    const principal = await seedPrincipal(vendor.clientId, 'p9102');

    const res = await getPdf(principal.token, 'not-a-uuid');
    expect(res.status).toBe(404);
  });

  it('another campus\u2019s student → 404 (cross-tenant isolation)', async () => {
    const a = await seedVendor('mID9103', 'sc9103');
    const b = await seedVendor('mID9104', 'sc9104');
    const studentA = await seedStudent(a.clientId, 'ADM-9103');
    await provision(a.clientId, studentA, a.token);
    // Principal of campus B requests campus A's student → must 404 (empty-not-leak).
    const principalB = await seedPrincipal(b.clientId, 'p9104');

    const res = await getPdf(principalB.token, studentA);
    expect(res.status).toBe(404);
  });

  it('class-wise PDF (role-scoped, principal) renders from the live project design', async () => {
    const vendor = await seedVendor('mID9105', 'sc9105');
    const principal = await seedPrincipal(vendor.clientId, 'p9105');
    // project + class in the principal's campus
    const proj = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'ID Project','id_card','active',$2) RETURNING id`,
      [vendor.clientId, principal.userId],
    );
    const cls = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,'Class 8-A','academic') RETURNING id`,
      [proj.rows[0].id],
    );
    const classId = cls.rows[0].id as string;
    const studentId = await seedStudent(vendor.clientId, 'ADM-9105', classId);
    await provision(vendor.clientId, studentId, vendor.token);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/id-cards/class-pdf?class_id=${classId}`)
      .set('Authorization', `Bearer ${principal.token}`)
      .buffer(true).parse((r, cb) => {
        const chunks: Buffer[] = [];
        r.on('data', (c) => chunks.push(c));
        r.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/pdf/);
    const body = res.body as Buffer;
    expect(Buffer.isBuffer(body)).toBe(true);
    expect(body.subarray(0, 8).toString('latin1')).toBe('%PDF-1.4');
    const cd = res.headers['content-disposition'] as string;
    expect(cd).toContain('id-cards-');
  });
});
