import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { randomUUID } from 'crypto';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { mintIdentityToken } from '../src/modules/student-identity/card-token';
import { vendorCodeFor } from './vendor-login.util';

/**
 * PRS §15.3/§15.4 — student identity (read-only), staff operations and the
 * principal finance endpoints. Covers the genuinely-absent contract endpoints:
 *   GET /api/student/id-card, /id-card/pdf, /vcard; GET /api/verify-card/:token
 *   POST /api/staff/gate-scan; GET /api/staff/bus-manifest/:routeId
 *   GET /api/client/invoices; POST /api/client/quotes/:id/accept;
 *   POST /api/client/payments/initiate
 * PII rules (C28): the public verify + staff projections withhold DOB / parent
 * phone / address; a student can only ever read their OWN card.
 */
describe('Student identity + staff + principal finance (e2e)', () => {
  // cold first connection (createApp + argon2 + pool spin-up) can exceed jest's 5s default — see e2e skill
  jest.setTimeout(60000);
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(schoolCode: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [schoolCode, `V ${schoolCode}`],
    );
    const vendorId = v.rows[0].id;
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id, name`,
      [`${schoolCode}-${Date.now()}`, 'Test School', vendorId],
    );
    return { clientId: c.rows[0].id as string, clientName: c.rows[0].name as string };
  }

  /** School-side user (student / school_admin / staff) — client-scoped token. */
  async function seedSchoolUser(clientId: string, roleKey: string, fixedId?: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES (COALESCE($5, gen_random_uuid()), $1,$2,$3,$4,'active',TRUE,TRUE,$6) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, fixedId ?? null, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  const PARENT_PHONE = '+919876543210';
  const PARENT_ADDRESS = '1 Secret Lane';

  async function seedStudent(clientId: string, admissionNo: string, classId?: string) {
    const res = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile, custom_fields)
       VALUES ($1,$2,$3,12,'Ada Lovelace',$4,$5) RETURNING id`,
      [clientId, classId ?? null, admissionNo,
        JSON.stringify({ dob: '1999-01-01', class_name: 'Class 8-A' }),
        JSON.stringify({ valid_till: '2027-03-31', parent_phone: PARENT_PHONE, address: PARENT_ADDRESS })],
    );
    return res.rows[0].id as string;
  }

  it('student reads own digital id-card and gets a signed verification token', async () => {
    const { clientId } = await seedSchool('si1');
    const studentId = await seedStudent(clientId, 'SI-1001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId); // user.id = student.id

    const res = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.student.full_name).toBe('Ada Lovelace');
    expect(res.body.data.student.admission_no).toBe('SI-1001');
    expect(res.body.data.card.width).toBe(1050);
    expect(typeof res.body.data.verification_token).toBe('string');
    expect(res.body.data.verification_token).toContain('.');
  });

  it('id-card pdf is a watermarked "Digital Copy" PDF', async () => {
    const { clientId } = await seedSchool('si2');
    const studentId = await seedStudent(clientId, 'SI-2001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);

    const res = await request(app.getHttpServer())
      .get('/api/v1/student/id-card/pdf').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    const body = Buffer.from(res.body);
    expect(body.slice(0, 5).toString('latin1')).toBe('%PDF-');
    // uncompressed stream → the dynamic watermark is greppable (§15.4)
    expect(body.toString('latin1')).toContain('For Verification Only');
  });

  it('vcard withholds parent phone/address/DOB (C28) and carries the helpline', async () => {
    const { clientId } = await seedSchool('si3');
    const studentId = await seedStudent(clientId, 'SI-3001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);

    const res = await request(app.getHttpServer())
      .get('/api/v1/student/vcard').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/vcard');
    expect(res.text).toContain('BEGIN:VCARD');
    expect(res.text).toContain('Ada Lovelace');
    expect(res.text).toContain('X-EMERGENCY-HELPLINE');
    // C28/§15.4: no DOB and no parent contact / address in the vCard.
    expect(res.text).not.toContain('1999-01-01');
    expect(res.text).not.toContain(PARENT_PHONE);
    expect(res.text).not.toContain(PARENT_ADDRESS);
  });

  it('public verify-card honours a signed token and withholds DOB/parent', async () => {
    const { clientId, clientName } = await seedSchool('si4');
    const studentId = await seedStudent(clientId, 'SI-4001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);

    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // PUBLIC — no Authorization header.
    const res = await request(app.getHttpServer()).get(`/api/v1/verify-card/${vtoken}`);
    expect(res.status).toBe(200);
    expect(res.body.valid).toBe(true);
    expect(res.body.data.name).toBe('Ada Lovelace');
    expect(res.body.data.admission_no).toBe('SI-4001');
    expect(res.body.data.enrolment_status).toBeTruthy();
    expect(res.body.data.institution).toBe(clientName);
    // C28: public projection never leaks DOB or parent contact / address.
    expect(res.body.data.dob).toBeUndefined();
    expect(res.body.data.parent_phone).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('1999-01-01');
    expect(JSON.stringify(res.body)).not.toContain(PARENT_PHONE);
    expect(JSON.stringify(res.body)).not.toContain(PARENT_ADDRESS);
  });

  it('verify-card rejects an invalid / tampered token (401)', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/verify-card/bogus.signature');
    expect(res.status).toBe(401);
  });

  it('a student cannot read another student card via student_id (C28/tenancy)', async () => {
    const a = await seedSchool('si5a');
    const b = await seedSchool('si5b');
    const studentB = await seedStudent(b.clientId, 'SI-5002');
    const { token } = await seedSchoolUser(a.clientId, 'student', await seedStudent(a.clientId, 'SI-5001'));

    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card?student_id=${studentB}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404); // empty-not-leak
  });

  it('principal lists own school invoices (client-scoped)', async () => {
    const { clientId } = await seedSchool('si6');
    await pool.query(
      `INSERT INTO invoices (client_id, invoice_no, kind, status, amount, gst_amount, currency, issued_at)
       VALUES ($1,$2,'final','issued',1500,0,'INR',now())`,
      [clientId, `INV-SI6-${Date.now()}`],
    );
    const { token } = await seedSchoolUser(clientId, 'school_admin');

    const res = await request(app.getHttpServer())
      .get('/api/v1/client/invoices').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
    expect(String(res.body.data[0].amount)).toBe('1500.00');
  });

  it('principal accepts a quote (locks pricing, audited)', async () => {
    const { clientId } = await seedSchool('si7');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const pr = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'P','student_id','active',$2) RETURNING id`,
      [clientId, principal.userId],
    );
    const projectId = pr.rows[0].id as string;
    const q = await pool.query(
      `INSERT INTO quotes (project_id, version, status, total_amount) VALUES ($1,1,'draft',900) RETURNING id`,
      [projectId],
    );
    const quoteId = q.rows[0].id as string;

    const res = await request(app.getHttpServer())
      .post(`/api/v1/client/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('accepted');
    // priced locked in DB
    const row = await pool.query('SELECT status FROM quotes WHERE id = $1', [quoteId]);
    expect(row.rows[0].status).toBe('accepted');
    // accepting again → 400 BAD_STATE
    const again = await request(app.getHttpServer())
      .post(`/api/v1/client/quotes/${quoteId}/accept`).set('Authorization', `Bearer ${principal.token}`);
    expect(again.status).toBe(400);
  });

  it('principal initiates a payment (pending — never successful; C87)', async () => {
    const { clientId } = await seedSchool('si8');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const inv = await pool.query(
      `INSERT INTO invoices (client_id, invoice_no, kind, status, amount, gst_amount, currency, issued_at)
       VALUES ($1,$2,'final','issued',2000,0,'INR',now()) RETURNING id, amount`,
      [clientId, `INV-SI8-${Date.now()}`],
    );
    const invoiceId = inv.rows[0].id as string;

    const res = await request(app.getHttpServer())
      .post('/api/v1/client/payments/initiate').set('Authorization', `Bearer ${principal.token}`)
      .send({ invoice_id: invoiceId, amount: 2000, gateway_ref: `si8-${Date.now()}` });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('pending');
    // no vendor-reachable/client path may mark it successful
    const row = await pool.query('SELECT status FROM payments WHERE invoice_id = $1', [invoiceId]);
    expect(row.rows[0].status).toBe('pending');
  });

  it('staff gate-scan validates + audits an entry scan', async () => {
    const { clientId } = await seedSchool('si9');
    const studentId = await seedStudent(clientId, 'SI-9001');
    const { token } = await seedSchoolUser(clientId, 'staff');

    const res = await request(app.getHttpServer())
      .post('/api/v1/staff/gate-scan').set('Authorization', `Bearer ${token}`)
      .send({ student_id: studentId, direction: 'in', gate: 'main' });
    expect(res.status).toBe(201);
    expect(res.body.data.accepted).toBe(true);
    expect(res.body.data.direction).toBe('in');
    expect(res.body.data.student.admission_no).toBe('SI-9001');
    // audited (C16)
    const audit = await pool.query(
      `SELECT 1 FROM audit_events WHERE action = 'staff.gate_scan' AND target = $1`,
      [`student:${studentId}`],
    );
    expect(audit.rowCount).toBe(1);
    // D-03 (owner-approved 2026-12-07): scan must PERSIST to gate_scans, not just audit.
    expect(res.body.data.persisted).toBe(true);
    const scan = await pool.query(
      `SELECT 1 FROM gate_scans WHERE student_id = $1 AND direction = 'in'`,
      [studentId],
    );
    expect(scan.rowCount).toBe(1);
    // unknown student → 404
    const bad = await request(app.getHttpServer())
      .post('/api/v1/staff/gate-scan').set('Authorization', `Bearer ${token}`)
      .send({ student_id: randomUUID() });
    expect(bad.status).toBe(404);
  });

  it('staff bus-manifest returns the roster without parent PII (C28)', async () => {
    const { clientId } = await seedSchool('si10');
    const staff = await seedSchoolUser(clientId, 'staff');
    // students.class_id has an FK → classes.id, so create a real project + class.
    const pr = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'P','student_id','active',$2) RETURNING id`,
      [clientId, staff.userId],
    );
    const classId = randomUUID();
    await pool.query(
      `INSERT INTO classes (id, project_id, name, class_scope) VALUES ($1,$2,'Class 8-A','class')`,
      [classId, pr.rows[0].id],
    );
    await seedStudent(clientId, 'SI-10001', classId);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/staff/bus-manifest/${classId}`).set('Authorization', `Bearer ${staff.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.route_resolved_as).toBe('class');
    expect(res.body.data.students.length).toBeGreaterThanOrEqual(1);
    const s = res.body.data.students[0];
    expect(s.admission_no).toBe('SI-10001');
    expect(s.boarding_status).toBe('pending');
    // C28: staff projection has identification fields only — no parent phone/address.
    expect(s.parent_phone).toBeUndefined();
    expect(s.address).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(PARENT_PHONE);
    expect(JSON.stringify(res.body)).not.toContain(PARENT_ADDRESS);
  });

  it('unauthenticated access to protected new routes → 401', async () => {
    const r1 = await request(app.getHttpServer()).get('/api/v1/student/id-card');
    expect(r1.status).toBe(401);
    const r2 = await request(app.getHttpServer()).get('/api/v1/client/invoices');
    expect(r2.status).toBe(401);
    const r3 = await request(app.getHttpServer()).post('/api/v1/staff/gate-scan').send({});
    expect(r3.status).toBe(401);
  });

  it('public identity/vcard returns the form-settings-allowed fields for a signed token', async () => {
    const { clientId, clientName } = await seedSchool('vc1');
    const studentId = await seedStudent(clientId, 'VC-1001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);

    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // PUBLIC — no Authorization header.
    const res = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.kind).toBe('student');
    expect(res.body.data.person.name).toBe('Ada Lovelace');
    expect(res.body.data.person.admission_no).toBe('VC-1001');
    // form-settings-allowed fields (same set as the printed card).
    const keys = (res.body.data.fields as Array<{ key: string }>).map((f) => f.key);
    expect(keys).toContain('name');
    expect(keys).toContain('admission_no');
    expect(res.body.data.school.name).toBe(clientName);
    // 08027c6: the share URL carries the /api/v1 global prefix (the route mounts
    // at /api/v1/verify-card/:token — a bare /api/verify-card/ would 404).
    expect(res.body.data.verification_url).toContain('/api/v1/verify-card/');
    // C28: the public V-card never leaks DOB / parent contact / address.
    expect(JSON.stringify(res.body)).not.toContain('1999-01-01');
    expect(JSON.stringify(res.body)).not.toContain(PARENT_PHONE);
    expect(JSON.stringify(res.body)).not.toContain(PARENT_ADDRESS);
  });

  it('identity/vcard rejects a tampered token (401) — no cross-user detail leak', async () => {
    const { clientId } = await seedSchool('vc2');
    const studentId = await seedStudent(clientId, 'VC-2001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);
    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // Flip a char in the payload part → HMAC mismatch → must reject.
    const [body, mac] = vtoken.split('.');
    const tampered = `${body.slice(0, -1)}${body.endsWith('A') ? 'B' : 'A'}.${mac}`;
    const res = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${tampered}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CARD_TOKEN');
  });

  it('identity/vcard resolves a staff member via a signed staff token (role + staff id)', async () => {
    const { clientId } = await seedSchool('vc3');
    const staff = await seedSchoolUser(clientId, 'staff');
    const vtoken = mintIdentityToken(staff.userId, clientId, 'staff');

    const res = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.kind).toBe('staff');
    expect(res.body.data.person.name).toBe('staff');
    expect(res.body.data.person.role).toBe('staff');
    expect(res.body.data.person.staff_id).toBeTruthy();
  });

  it('revoking a token blacklists it — the public vcard then returns 401 (lost-card revocation)', async () => {
    const { clientId } = await seedSchool('rv1');
    const studentId = await seedStudent(clientId, 'RV-1001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);
    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // Before revoke: public read works.
    const before = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(before.status).toBe(200);

    // A client-scoped user of the SAME school revokes it.
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const revoke = await request(app.getHttpServer())
      .post(`/api/v1/identity/vcard/${vtoken}/revoke`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(revoke.status).toBe(200);
    expect(revoke.body.revoked).toBe(true);

    // Revoked → public verify + vcard both reject (lost/compromised card dead).
    const after = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(after.status).toBe(401);
    const verify = await request(app.getHttpServer()).get(`/api/v1/verify-card/${vtoken}`);
    expect(verify.status).toBe(401);

    // Idempotent: revoking again is a no-op success (still revoked).
    const again = await request(app.getHttpServer())
      .post(`/api/v1/identity/vcard/${vtoken}/revoke`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(again.status).toBe(200);
  });

  it('a school cannot revoke another school\'s card token (401) — no cross-client revocation', async () => {
    const { clientId } = await seedSchool('rv2');
    const studentId = await seedStudent(clientId, 'RV-2001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);
    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // Different school's principal tries to revoke → must fail.
    const other = await seedSchool('rv2b');
    const outsider = await seedSchoolUser(other.clientId, 'school_admin');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/identity/vcard/${vtoken}/revoke`)
      .set('Authorization', `Bearer ${outsider.token}`);
    expect(res.status).toBe(401);

    // Original token still live.
    const stillLive = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(stillLive.status).toBe(200);
  });

  it('an inactive (left) student\'s vcard stops working — status-based revocation', async () => {
    const { clientId } = await seedSchool('rv3');
    const studentId = await seedStudent(clientId, 'RV-3001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId);
    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;
    expect((await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`)).status).toBe(200);

    // Mark the student inactive (left school).
    await pool.query(`UPDATE students SET status = 'inactive' WHERE id = $1`, [studentId]);
    const res = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('INVALID_CARD_TOKEN');
  });

  it('public vcard includes the school\'s persisted vcard_extras (fee QR / UPI / hero video / YouTube)', async () => {
    const { clientId } = await seedSchool('vcx');
    const studentId = await seedStudent(clientId, 'VCX-1001');
    const { token, userId } = await seedSchoolUser(clientId, 'student', studentId);
    const card = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${token}`);
    const vtoken = card.body.data.verification_token as string;

    // School persists V-card extras via the client-scoped settings store.
    await pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ('client', $1, '', 'vcard_extras', $2, $3)
       ON CONFLICT (scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid), COALESCE(role_key,''), key)
       DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [clientId, JSON.stringify({ upiId: 'school@upi', feeAmount: '1500', feeQr: 'https://cdn/fee.png', paymentLink: 'https://pay/abc', heroVideo: 'https://cdn/hero.mp4', youtube: 'https://youtube.com/@darjeeschool' }), userId],
    );

    const res = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${vtoken}`);
    expect(res.status).toBe(200);
    const ex = res.body.data.school.extras;
    expect(ex.upiId).toBe('school@upi');
    expect(ex.feeAmount).toBe('1500');
    expect(ex.feeQr).toBe('https://cdn/fee.png');
    expect(ex.paymentLink).toBe('https://pay/abc');
    expect(ex.heroVideo).toBe('https://cdn/hero.mp4');
    expect(ex.youtube).toBe('https://youtube.com/@darjeeschool');

    // A different school with no extras -> extras null.
    const { clientId: cid2 } = await seedSchool('vcx2');
    const st2 = await seedStudent(cid2, 'VCX-2001');
    const { token: tok2 } = await seedSchoolUser(cid2, 'student', st2);
    const card2 = await request(app.getHttpServer())
      .get('/api/v1/student/id-card').set('Authorization', `Bearer ${tok2}`);
    const res2 = await request(app.getHttpServer()).get(`/api/v1/identity/vcard/${card2.body.data.verification_token}`);
    expect(res2.status).toBe(200);
    expect(res2.body.data.school.extras).toBeNull();
  });

  // ---- Proof-reading ID-card PDFs (role-scoped: teacher / principal) ----

  async function seedClass(clientId: string, createdBy: string, name: string) {
    const p = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1, $2, 'student_id', 'active', $3) RETURNING id`,
      [clientId, `Project ${name}`, createdBy],
    );
    const c = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1, $2, 'academic') RETURNING id`,
      [p.rows[0].id, name],
    );
    return { classId: c.rows[0].id as string, className: name };
  }

  async function seedActiveStudent(clientId: string, admissionNo: string, classId: string) {
    const res = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, status, profile, custom_fields)
       VALUES ($1,$2,$3,12,'Ada Lovelace','active',$4,$5) RETURNING id`,
      [clientId, classId, admissionNo,
        JSON.stringify({ class_name: 'Class 8-A' }),
        JSON.stringify({ valid_till: '2027-03-31' })],
    );
    return res.rows[0].id as string;
  }

  it('teacher downloads the proof-reading PDF of their assigned class', async () => {
    const { clientId } = await seedSchool('icp1');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const cls = await seedClass(clientId, principal.userId, 'Class 9-A');
    await seedActiveStudent(clientId, 'ICP-1001', cls.classId);
    await seedActiveStudent(clientId, 'ICP-1002', cls.classId);
    const teacher = await seedSchoolUser(clientId, 'teacher');
    await pool.query(
      `INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`,
      [teacher.userId, cls.classId, principal.userId],
    );

    const res = await request(app.getHttpServer())
      .get(`/api/v1/id-cards/class-pdf?class_id=${cls.classId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    const body = Buffer.from(res.body).toString('latin1');
    expect(body.slice(0, 5)).toBe('%PDF-');
    expect(body).toContain('Ada Lovelace'); // student card in the batch
    expect(body).toContain('Class 9-A'); // class header
    expect(body).toContain('PROOF COPY'); // proof-reading watermark
  });

  it('teacher cannot download a class that is not assigned to them (403)', async () => {
    const { clientId } = await seedSchool('icp2');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const cls = await seedClass(clientId, principal.userId, 'Class 10-B');
    await seedActiveStudent(clientId, 'ICP-2001', cls.classId);
    const teacher = await seedSchoolUser(clientId, 'teacher'); // no user_classes row

    const res = await request(app.getHttpServer())
      .get(`/api/v1/id-cards/class-pdf?class_id=${cls.classId}`)
      .set('Authorization', `Bearer ${teacher.token}`);
    expect(res.status).toBe(403);
  });

  it('principal downloads a class-wise PDF of ALL classes (proof reading)', async () => {
    const { clientId } = await seedSchool('icp3');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const c1 = await seedClass(clientId, principal.userId, 'Class 6-A');
    const c2 = await seedClass(clientId, principal.userId, 'Class 7-B');
    await seedActiveStudent(clientId, 'ICP-3001', c1.classId);
    await seedActiveStudent(clientId, 'ICP-3002', c2.classId);

    const res = await request(app.getHttpServer())
      .get('/api/v1/id-cards/classes-pdf')
      .set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(200);
    const body = Buffer.from(res.body).toString('latin1');
    expect(body.slice(0, 5)).toBe('%PDF-');
    expect(body).toContain('Class 6-A'); // class-wise sections
    expect(body).toContain('Class 7-B');
    expect(body).toContain('Ada Lovelace');
  });

  it('principal can download the PDF of any specific class', async () => {
    const { clientId } = await seedSchool('icp4');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const cls = await seedClass(clientId, principal.userId, 'Class 5-C');
    await seedActiveStudent(clientId, 'ICP-4001', cls.classId);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/id-cards/class-pdf?class_id=${cls.classId}`)
      .set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(200);
    expect(Buffer.from(res.body).toString('latin1')).toContain('Class 5-C');
  });

  it('a student cannot download a class ID-card PDF (403) — own-card only', async () => {
    const { clientId } = await seedSchool('icp5');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const cls = await seedClass(clientId, principal.userId, 'Class 8-D');
    const sid = await seedActiveStudent(clientId, 'ICP-5001', cls.classId);
    const student = await seedSchoolUser(clientId, 'student', sid);

    const res = await request(app.getHttpServer())
      .get(`/api/v1/id-cards/class-pdf?class_id=${cls.classId}`)
      .set('Authorization', `Bearer ${student.token}`);
    expect(res.status).toBe(403);
  });

  it('a garbage class_id yields 404 (never a PG invalid-uuid 500)', async () => {
    const { clientId } = await seedSchool('icp6');
    const principal = await seedSchoolUser(clientId, 'school_admin');

    const res = await request(app.getHttpServer())
      .get('/api/v1/id-cards/class-pdf?class_id=not-a-uuid')
      .set('Authorization', `Bearer ${principal.token}`);
    expect(res.status).toBe(404); // clean 404, never a PG invalid-uuid 500
  });

  // ---- Parent wards (real, phone-matched) + ward PDF download ----

  async function seedParent(clientId: string, phone: string) {
    const email = uniqueEmail('parent');
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,'Parent User','active',TRUE,TRUE,$4) RETURNING id`,
      [email, phone, hash, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`,
      [userId, await roleId('parent')],
    );
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  async function seedWardWithParent(clientId: string, classId: string, admissionNo: string, name: string, phone: string) {
    const res = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, status, profile, custom_fields)
       VALUES ($1,$2,$3,1,$4,'active',$5,$6) RETURNING id`,
      [clientId, classId, admissionNo, name,
        JSON.stringify({ class_name: 'Class 3-A' }),
        JSON.stringify({ parent_phone: phone })],
    );
    return res.rows[0].id as string;
  }

  it('parent resolves their wards by phone and downloads the ward PDF', async () => {
    const { clientId } = await seedSchool('pwr1');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const cls = await seedClass(clientId, principal.userId, 'Class 3-A');
    const phone = uniquePhone(); // per-run unique — the DB persists between runs
    const w1 = await seedWardWithParent(clientId, cls.classId, 'PWR-1001', 'Ward One', phone);
    await seedWardWithParent(clientId, cls.classId, 'PWR-1002', 'Ward Two', phone);
    const parent = await seedParent(clientId, phone);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/wards').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const wards = res.body.data.wards as Array<Record<string, unknown>>;
    expect(wards.length).toBe(2);
    expect(wards[0].full_name).toBe('Ward One');
    expect(wards[0].class_name).toBe('Class 3-A');

    // The real ward id makes the ward PDF download work end-to-end.
    const pdf = await request(app.getHttpServer())
      .get(`/api/v1/student/id-card/pdf?student_id=${w1}`)
      .set('Authorization', `Bearer ${parent.token}`);
    expect(pdf.status).toBe(200);
    expect(Buffer.from(pdf.body).toString('latin1')).toContain('For Verification Only');
  });

  it('a parent with no phone-matched students gets an empty ward list', async () => {
    const { clientId } = await seedSchool('pwr2');
    const parent = await seedParent(clientId, uniquePhone()); // no student matches
    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/wards').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.wards).toEqual([]);
  });

  it('a non-parent cannot list wards (403)', async () => {
    const { clientId } = await seedSchool('pwr3');
    const student = await seedSchoolUser(clientId, 'student'); // no fixed id needed
    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/wards').set('Authorization', `Bearer ${student.token}`);
    expect(res.status).toBe(403);
  });

  // --- 3f1124e: GET /api/identity/my-vcard (digital V-card for every role) ---

  it('a linked student gets their own digital V-card via /identity/my-vcard', async () => {
    const { clientId } = await seedSchool('mv1');
    const studentId = await seedStudent(clientId, 'MV-1001');
    const { token } = await seedSchoolUser(clientId, 'student', studentId); // user.id = student.id

    const res = await request(app.getHttpServer())
      .get('/api/v1/identity/my-vcard').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.kind).toBe('student');
    expect(res.body.data.person.name).toBe('Ada Lovelace');
    expect(res.body.data.person.role).toBe('student');
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.token).toContain('.');
    // 08027c6: the share URL carries the /api/v1 global prefix (the route mounts
    // at /api/v1/identity/vcard/:token — a bare /api/identity/vcard/ would 404).
    expect(res.body.data.url).toContain(`/api/v1/identity/vcard/${res.body.data.token}`);
    expect(res.body.data.school).toBeTruthy();
    // NOTE: the minted token's PUBLIC card resolves only when the school has a
    // card design (getCardBundle). A fresh seed school has none → the public
    // vcard honestly 404s there; the demo school (with a design) round-trips 200
    // — proven live (E3 run 111). This test covers the NEW endpoint's contract.
  });

  it('a school_admin gets their own staff V-card via /identity/my-vcard', async () => {
    const { clientId } = await seedSchool('mv2');
    const { token } = await seedSchoolUser(clientId, 'school_admin');

    const res = await request(app.getHttpServer())
      .get('/api/v1/identity/my-vcard').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.kind).toBe('staff');
    expect(res.body.data.person.role).toBe('school_admin');
    expect(typeof res.body.data.token).toBe('string');
  });

  it('a student account with NO linked students row gets 404 STUDENT_NOT_FOUND', async () => {
    // The demo-data gap contract: a floating student account (no matching
    // students.id) must 404, never 500 — the honest empty-not-leak shape.
    const { clientId } = await seedSchool('mv3');
    const { token } = await seedSchoolUser(clientId, 'student'); // random id, no students row

    const res = await request(app.getHttpServer())
      .get('/api/v1/identity/my-vcard').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('STUDENT_NOT_FOUND');
  });
});
