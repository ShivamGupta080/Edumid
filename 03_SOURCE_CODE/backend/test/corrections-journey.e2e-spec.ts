import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * J4 — Correction journey (role → real business endpoint → real persistence).
 * Corrections module (Type-2 reprint source; owner ruling D6=A): a teacher raises a
 * data correction against an ON-RECORD field, the CLASS-SCOPED teacher reviews +
 * approves (C24), and ANY of {Principal, VP, Super Principal, Coordinator} gives the
 * final sign-off (no threshold). A correction must be teacher-approved before
 * sign-off; a teacher not assigned to the class cannot approve; the requester /
 * reviewer / approver is ALWAYS the VERIFIED token identity.
 *
 * Driven against the REAL HTTP surface (supertest) with REAL login tokens and
 * asserted against REAL DB rows (correction_requests + correction_audit) — not mocks.
 */
describe('J4 correction journey: raise → teacher-approve → sign-off (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp();
    await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5433/edumid' });
  }, 60000);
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
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, 'Journey School', vendorId],
    );
    return { clientId: c.rows[0].id as string };
  }

  async function seedSchoolUser(clientId: string, roleKey: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, uniquePhone(), hash, roleKey, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId };
  }

  /** Class (project-scoped) + a student in it. */
  async function seedClassAndStudent(clientId: string, createdBy: string) {
    const p = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,'Journey Project','student_id','active',$2) RETURNING id`,
      [clientId, createdBy],
    );
    const projectId = p.rows[0].id as string;
    const c = await pool.query(
      `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,'Class 9-A','academic') RETURNING id`,
      [projectId],
    );
    const classId = c.rows[0].id as string;
    const s = await pool.query(
      `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, status)
       VALUES ($1,$2,$3,12,'Ada Lovelace','active') RETURNING id`,
      [clientId, classId, `JC-${Date.now()}-${Math.floor(Math.random() * 1e6)}`],
    );
    return { classId, studentId: s.rows[0].id as string };
  }

  it('J4 happy path: teacher raises → teacher-approve → principal sign-off (persisted + audited)', async () => {
    const { clientId } = await seedSchool('jcA');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const teacher = await seedSchoolUser(clientId, 'teacher');
    await pool.query(`INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`, [teacher.userId, classId, principal.userId]);

    // 1. Teacher raises a correction on the student's on-record full_name.
    const raised = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${teacher.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Ada King Lovelace' });
    expect(raised.status).toBe(201);
    const correctionId = raised.body.data.id;
    expect(raised.body.data.status).toBe('pending');
    expect(raised.body.data.raised_by_role).toBe('teacher'); // VERIFIED token role, not a body field
    expect(raised.body.data.old_value).toBe('Ada Lovelace'); // re-read server-side
    expect(raised.body.data.class_id).toBe(classId);

    // 2. Sign-off BEFORE teacher approval is blocked (must be teacher-approved first).
    const earlySignOff = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(earlySignOff.status).toBe(400);
    expect(earlySignOff.body.code).toBe('TEACHER_APPROVAL_REQUIRED');

    // 3. C24 class-scoped teacher review + approve.
    const tApproved = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${teacher.token}`)
      .send({ note: 'verified against admission register' });
    expect(tApproved.status).toBe(200);
    expect(tApproved.body.data.status).toBe('teacher_approved');
    expect(tApproved.body.data.teacher_id).toBe(teacher.userId);
    // teacher-approve is only valid while pending (state machine).
    const again = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(again.status).toBe(400);
    expect(again.body.code).toBe('NOT_PENDING');

    // 4. Final sign-off by the Principal (any of the sign-off set, no threshold).
    const signedOff = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(signedOff.status).toBe(200);
    expect(signedOff.body.data.status).toBe('signed_off');
    expect(signedOff.body.data.signed_off_by).toBe(principal.userId);

    // PERSISTENCE: terminal DB row reflects the full journey.
    const row = (await pool.query('SELECT * FROM correction_requests WHERE id = $1', [correctionId])).rows[0];
    expect(row.status).toBe('signed_off');
    expect(row.raised_by).toBe(teacher.userId);
    expect(row.teacher_id).toBe(teacher.userId);
    expect(row.signed_off_by).toBe(principal.userId);
    expect(row.new_value).toBe('Ada King Lovelace');
    expect(row.signed_off_at).not.toBeNull();

    // AUDIT: create → teacher.approve → sign_off all recorded.
    const audits = await pool.query('SELECT action FROM correction_audit WHERE correction_id = $1 ORDER BY created_at, action', [correctionId]);
    const actions = audits.rows.map((r) => r.action).sort();
    expect(actions).toEqual(['create', 'sign_off', 'teacher.approve']);
  }, 60000);

  it('J4 PARENT raise (§21.4 "Build both"): parent submits → class teacher approves → principal signs off (persisted + audited)', async () => {
    const { clientId } = await seedSchool('jcE');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const teacher = await seedSchoolUser(clientId, 'teacher');
    await pool.query(`INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`, [teacher.userId, classId, principal.userId]);
    // The parent is a client-scoped caller (own child's school) — the empty-not-leak
    // scope check in raise() keys off users.client_id == student.client_id.
    const parent = await seedSchoolUser(clientId, 'parent');

    // 1. Parent raises a correction on the child's on-record full_name. The
    //    VERIFIED token role is 'parent' → raiserRole defaults to 'parent' and the
    //    D8 parents.correction gate (default ON) is enforced server-side.
    const raised = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${parent.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Ada Lovelace King' });
    expect(raised.status).toBe(201);
    const correctionId = raised.body.data.id;
    expect(raised.body.data.raised_by_role).toBe('parent'); // VERIFIED token default, not a client-supplied field
    expect(raised.body.data.old_value).toBe('Ada Lovelace'); // re-read server-side
    expect(raised.body.data.class_id).toBe(classId);
    expect(raised.body.data.status).toBe('pending');

    // 2. Sign-off BEFORE teacher approval is blocked (same gate as the teacher path).
    const earlySignOff = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(earlySignOff.status).toBe(400);
    expect(earlySignOff.body.code).toBe('TEACHER_APPROVAL_REQUIRED');

    // 3. C24 class-scoped teacher review + approve of the PARENT-submitted correction.
    const tApproved = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${teacher.token}`)
      .send({ note: 'parent-submitted; verified against admission register' });
    expect(tApproved.status).toBe(200);
    expect(tApproved.body.data.status).toBe('teacher_approved');

    // 4. Final sign-off by the Principal.
    const signedOff = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(signedOff.status).toBe(200);
    expect(signedOff.body.data.status).toBe('signed_off');

    // PERSISTENCE: raised_by is the PARENT, raised_by_role='parent', teacher + sign-off recorded.
    const row = (await pool.query('SELECT * FROM correction_requests WHERE id = $1', [correctionId])).rows[0];
    expect(row.status).toBe('signed_off');
    expect(row.raised_by).toBe(parent.userId);
    expect(row.raised_by_role).toBe('parent');
    expect(row.teacher_id).toBe(teacher.userId);
    expect(row.signed_off_by).toBe(principal.userId);
    expect(row.new_value).toBe('Ada Lovelace King');

    // AUDIT: create (raised_by_role=parent) → teacher.approve → sign_off.
    const audits = await pool.query('SELECT action FROM correction_audit WHERE correction_id = $1 ORDER BY created_at, action', [correctionId]);
    const actions = audits.rows.map((r) => r.action).sort();
    expect(actions).toEqual(['create', 'sign_off', 'teacher.approve']);
  }, 60000);

  it('J4 PARENT gate (D8): parent raise is DENIED with CORRECTION_DISABLED when the Principal turns parents.correction OFF', async () => {
    const { clientId } = await seedSchool('jcF');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const parent = await seedSchoolUser(clientId, 'parent');

    // Principal turns the PARENT correction channel OFF for this school (client scope, role_key NULL).
    await pool.query(
      `INSERT INTO settings (scope, scope_id, role_key, key, value, updated_by)
       VALUES ('client', $1, NULL, 'parents.correction', '{"enabled":false}'::jsonb, $2)
       ON CONFLICT (scope, COALESCE(scope_id,'00000000-0000-0000-0000-000000000000'::uuid), COALESCE(role_key,''), key)
       DO UPDATE SET value = EXCLUDED.value`,
      [clientId, principal.userId],
    );

    const denied = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${parent.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Should Not Persist' });
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('CORRECTION_DISABLED');

    // nothing persisted — the gate fires before the INSERT.
    const rows = await pool.query('SELECT id FROM correction_requests WHERE student_id = $1', [studentId]);
    expect(rows.rows.length).toBe(0);
  }, 60000);

  it('J4 class scope (C24): a teacher NOT assigned to the class cannot approve (403)', async () => {
    const { clientId } = await seedSchool('jcB');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const raiser = await seedSchoolUser(clientId, 'teacher'); // assigned
    await pool.query(`INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`, [raiser.userId, classId, principal.userId]);
    const outsider = await seedSchoolUser(clientId, 'teacher'); // NOT assigned to classId

    const raised = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${raiser.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Grace Hopper' });
    expect(raised.status).toBe(201);
    const correctionId = raised.body.data.id;

    const denied = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${outsider.token}`)
      .send({});
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('NOT_ASSIGNED_TO_CLASS');

    // the assigned teacher can still approve → the workflow is not dead-ended.
    const ok = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${raiser.token}`)
      .send({});
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('teacher_approved');
  }, 60000);

  it('J4 sign-off set is role-gated: a teacher cannot give final sign-off (403)', async () => {
    const { clientId } = await seedSchool('jcC');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const teacher = await seedSchoolUser(clientId, 'teacher');
    await pool.query(`INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`, [teacher.userId, classId, principal.userId]);

    const raised = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${teacher.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Alan Turing' });
    const correctionId = raised.body.data.id;
    await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/teacher-approve`).set('Authorization', `Bearer ${teacher.token}`)
      .send({});

    // a teacher is NOT in the sign-off set {Principal, VP, Super Principal, Coordinator}.
    const denied = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${teacher.token}`)
      .send({});
    expect(denied.status).toBe(403);
    expect(denied.body.code).toBe('SIGN_OFF_NOT_PERMITTED');

    // the Principal CAN sign off.
    const ok = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(ok.status).toBe(200);
    expect(ok.body.data.status).toBe('signed_off');
  }, 60000);

  it('J4 reject path: teacher rejects with a reason → terminal rejected (never reaches reprint)', async () => {
    const { clientId } = await seedSchool('jcD');
    const principal = await seedSchoolUser(clientId, 'school_admin');
    const { classId, studentId } = await seedClassAndStudent(clientId, principal.userId);
    const teacher = await seedSchoolUser(clientId, 'teacher');
    await pool.query(`INSERT INTO user_classes (user_id, class_id, assigned_by) VALUES ($1,$2,$3)`, [teacher.userId, classId, principal.userId]);

    const raised = await request(app.getHttpServer())
      .post('/api/v1/corrections').set('Authorization', `Bearer ${teacher.token}`)
      .send({ student_id: studentId, field: 'full_name', new_value: 'Bad Data' });
    const correctionId = raised.body.data.id;

    const rejected = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/reject`).set('Authorization', `Bearer ${teacher.token}`)
      .send({ reject_reason: 'no supporting evidence' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe('rejected');

    // a rejected correction cannot be signed off.
    const signOff = await request(app.getHttpServer())
      .post(`/api/v1/corrections/${correctionId}/sign-off`).set('Authorization', `Bearer ${principal.token}`)
      .send({});
    expect(signOff.status).toBe(400);
    expect(signOff.body.code).toBe('TEACHER_APPROVAL_REQUIRED');

    const row = (await pool.query('SELECT status, reject_reason FROM correction_requests WHERE id = $1', [correctionId])).rows[0];
    expect(row.status).toBe('rejected');
    expect(row.reject_reason).toBe('no supporting evidence');
  }, 60000);
});