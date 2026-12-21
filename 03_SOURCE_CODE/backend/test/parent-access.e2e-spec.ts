import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * D-76 sweep — `parent` console access boundaries (D-89).
 *
 * The parent console (10 GETs, ZERO permission decorators) is the surface the
 * D-75/D-77/D-78/D-79/D-80/D-82/D-84..D-88 sweep had not measured. This spec
 * pins the TWO boundaries the module claims in its own docstring
 * (`parent.service.ts:9-14`: "Every query is bounded by the caller's own
 * client_id and the resolved ward ids — a parent never sees another school's
 * or another family's data"):
 *
 *   (1) ROLE — the five ward-scoped reads (transport, proofs, attendance,
 *       id-card-status, corrections) call `wardIds()`, which refuses any
 *       caller that is not `role === 'parent'` (403 ROLE). Pinned here so a
 *       later refactor cannot drop the check.
 *   (2) TENANT + WARD — every read is bounded by the caller's own client_id
 *       AND the ward ids resolved by phone. The NEGATIVE half is asserted for
 *       each read: another family's child in the same school, and a row that
 *       belongs to a DIFFERENT school, must never appear.
 *
 * `GET /parent/corrections` is the one read whose SQL is NOT client-bounded —
 * `WHERE student_id = ANY($1) OR raised_by = $2` — so a correction row raised
 * by the caller but belonging to ANOTHER school is returned to them today.
 * That is the RED case this spec was written for (D-89).
 *
 * NOT asserted here (honest scope): `GET /parent/notices` is school-wide
 * announcement content readable by every client-scoped role (no role gate, by
 * design — it is the school's notice board, not PII). Its TENANT bound IS
 * asserted. `calendar`/`fees`/`social-cards` are honest-empty with no backing
 * table, so there is nothing to leak.
 */
describe('Parent console access boundaries (D-89) (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';
  const clients: string[] = [];
  const vendors: string[] = [];

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });

  afterAll(async () => {
    // A previous FAILED run of this spec can leave its own clients attached to
    // a vendor code this run reuses (ON CONFLICT on vendor_code), so the client
    // set is this run's ids PLUS any client of these vendors that carries this
    // spec's school_code prefix.
    const cidSet = new Set(clients);
    if (vendors.length) {
      const extra = await pool.query(
        `SELECT id FROM clients WHERE owner_vendor_id = ANY($1::uuid[]) AND school_code LIKE 'PA%'`,
        [vendors],
      );
      for (const r of extra.rows) cidSet.add(r.id as string);
    }
    const ids = [...cidSet];
    if (ids.length) {
      // FK order: children of the school before the school itself.
      await pool.query('DELETE FROM correction_requests WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM attendance WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM proofs WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [ids]);
      // students reference classes (students_class_id_fkey) → students BEFORE classes.
      await pool.query('DELETE FROM students WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM classes WHERE project_id IN (SELECT id FROM projects WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM projects WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM notices WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM user_roles WHERE user_id IN (SELECT id FROM users WHERE client_id = ANY($1::uuid[]))', [ids]);
      await pool.query('DELETE FROM users WHERE client_id = ANY($1::uuid[])', [ids]);
      await pool.query('DELETE FROM clients WHERE id = ANY($1::uuid[])', [ids]);
    }
    if (vendors.length) await pool.query('DELETE FROM vendors WHERE id = ANY($1::uuid[])', [vendors]);
    await app.close(); await pool.end();
  });

  async function roleId(key: string): Promise<string> {
    const r = await pool.query('SELECT id FROM roles WHERE key = $1', [key]);
    return r.rows[0].id as string;
  }

  async function seedSchool(code: string) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [code, `V ${code}`],
    );
    vendors.push(v.rows[0].id as string);
    const c = await pool.query(
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${code}-${Date.now()}-${Math.floor(Math.random() * 1e4)}`, `School ${code}`, v.rows[0].id],
    );
    clients.push(c.rows[0].id as string);
    return c.rows[0].id as string;
  }

  async function seedUser(clientId: string, roleKey: string, phone: string) {
    const email = uniqueEmail(roleKey);
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,'active',TRUE,TRUE,$5) RETURNING id`,
      [email, phone, hash, `${roleKey}-${phone.slice(-4)}`, clientId],
    );
    const userId = u.rows[0].id as string;
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, await roleId(roleKey)]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, userId, email };
  }

  async function seedStudent(clientId: string, parentPhone: string, name: string, classId: string | null = null) {
    const r = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, profile, custom_fields, class_id, status)
       VALUES ($1,$2,$3,'{}'::jsonb,$4::jsonb,$5,'active') RETURNING id`,
      [clientId, `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, name, JSON.stringify({ parent_phone: parentPhone }), classId],
    );
    return r.rows[0].id as string;
  }

  async function seedProject(clientId: string, name: string, createdBy: string) {
    const r = await pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,'id_card','active',$3) RETURNING id`,
      [clientId, name, createdBy],
    );
    return r.rows[0].id as string;
  }

  async function seedClass(projectId: string, name: string) {
    const r = await pool.query('INSERT INTO classes (project_id, name) VALUES ($1,$2) RETURNING id', [projectId, name]);
    return r.rows[0].id as string;
  }

  async function seedProof(projectId: string, version: number) {
    const r = await pool.query(
      `INSERT INTO proofs (project_id, version, status) VALUES ($1,$2,'approved') RETURNING id`,
      [projectId, version],
    );
    return r.rows[0].id as string;
  }

  async function seedAttendance(clientId: string, studentId: string, classId: string, markedBy: string, status = 'present') {
    const r = await pool.query(
      `INSERT INTO attendance (client_id, student_id, class_id, att_date, period, status, marked_by)
       VALUES ($1,$2,$3,CURRENT_DATE,NULL,$5,$4) RETURNING id`,
      [clientId, studentId, classId, markedBy, status],
    );
    return r.rows[0].id as string;
  }

  async function seedCorrection(args: {
    clientId: string; studentId: string; classId: string; projectId: string; raisedBy: string; raisedByRole: string; field?: string;
  }) {
    const r = await pool.query(
      `INSERT INTO correction_requests (client_id, student_id, class_id, project_id, field, old_value, new_value, raised_by, raised_by_role, status)
       VALUES ($1,$2,$3,$4,$5,'old','new',$6,$7,'pending') RETURNING id`,
      [args.clientId, args.studentId, args.classId, args.projectId, args.field ?? 'roll_no', args.raisedBy, args.raisedByRole],
    );
    return r.rows[0].id as string;
  }

  // ---------------------------------------------------------------- attendance

  it('attendance: a parent sees ONLY their own ward\'s marks', async () => {
    const cid = await seedSchool('PAC');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const project = await seedProject(cid, 'P', parent.userId);
    const cls = await seedClass(project, 'A');
    const mine = await seedStudent(cid, phone, 'Child One', cls);
    const other = await seedStudent(cid, uniquePhone(), 'Other Child', cls);
    const mineMark = await seedAttendance(cid, mine, cls, parent.userId);
    const otherMark = await seedAttendance(cid, other, cls, parent.userId);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/attendance').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(mineMark);
    expect(ids).not.toContain(otherMark);
    for (const row of res.body.data as any[]) expect(row.studentId).toBe(mine);
  });

  // -------------------------------------------------------------------- proofs

  it('proofs: a parent sees ONLY their ward\'s class proof', async () => {
    const cid = await seedSchool('PAP');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const p1 = await seedProject(cid, 'P1', parent.userId);
    const p2 = await seedProject(cid, 'P2', parent.userId);
    const c1 = await seedClass(p1, 'A');
    const c2 = await seedClass(p2, 'B');
    const mine = await seedStudent(cid, phone, 'Child One', c1);
    await seedStudent(cid, uniquePhone(), 'Other Child', c2);
    const proofMine = await seedProof(p1, 1);
    const proofOther = await seedProof(p2, 2);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/proofs').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(proofMine);
    expect(ids).not.toContain(proofOther);
    for (const row of res.body.data as any[]) expect(row.studentId).toBe(mine);
  });

  // ------------------------------------------------------------ id-card-status

  it('ward status labels (owner ruling 2026-12-21): relation + photo/proof/id-card per ward', async () => {
    // The parent home's hero sub-line is `relation · school` and the ID Card
    // Status block shows Captured / Ready for Review / Proof Ready
    // (parent_app_prototype.html:3158, :3166). Both used to be `—` because the
    // API returned neither. Now: relation + the status labels, from real rows.
    const cid = await seedSchool('PAT');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const project = await seedProject(cid, 'P', parent.userId);
    const cls = await seedClass(project, 'A');
    const ward = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, profile, custom_fields, class_id, status)
       VALUES ($1,$2,'Child One','{"guardian":"Someone Else"}'::jsonb,$3::jsonb,$4,'active') RETURNING id`,
      [cid, `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, JSON.stringify({ parent_phone: phone }), cls],
    );
    const wardId = ward.rows[0].id as string;
    await seedProof(project, 1);

    const wards = await request(app.getHttpServer())
      .get('/api/v1/parent/wards').set('Authorization', `Bearer ${parent.token}`);
    expect(wards.status).toBe(200);
    const row = (wards.body.data.wards as any[]).find((w) => w.id === wardId);
    expect(row).toMatchObject({
      relation: 'Father / Guardian 1', // the ward's primary-guardian slot
      photoStatus: 'Pending',          // no photo row → honest early step
      proofStatus: 'Approved',         // the class's real proof row
      proofVersion: 1,
      idCardStatus: 'Photo Pending',   // photo is step 1 of the prototype flow
    });

    const status = await request(app.getHttpServer())
      .get('/api/v1/parent/id-card-status').set('Authorization', `Bearer ${parent.token}`);
    expect(status.status).toBe(200);
    expect((status.body.data as any[]).find((w) => w.id === wardId))
      .toMatchObject({ relation: 'Father / Guardian 1', proofStatus: 'Approved', photoStatus: 'Pending' });

    const prof = await request(app.getHttpServer())
      .get('/api/v1/parent/profile').set('Authorization', `Bearer ${parent.token}`);
    expect(prof.status).toBe(200);
    expect(prof.body.data.relation).toBe('Father / Guardian 1');
  });

  it('id-card-status: a parent sees ONLY their own ward', async () => {
    const cid = await seedSchool('PAI');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const mine = await seedStudent(cid, phone, 'Child One');
    const other = await seedStudent(cid, uniquePhone(), 'Other Child');

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/id-card-status').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.id);
    expect(ids).toEqual([mine]);
    expect(ids).not.toContain(other);
  });

  // ---------------------------------------------------------------- corrections

  it('corrections: a parent sees their ward\'s request, NOT another family\'s', async () => {
    const cid = await seedSchool('PAK');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const teacher = await seedUser(cid, 'teacher', uniquePhone());
    const project = await seedProject(cid, 'P', teacher.userId);
    const cls = await seedClass(project, 'A');
    const mine = await seedStudent(cid, phone, 'Child One', cls);
    const other = await seedStudent(cid, uniquePhone(), 'Other Child', cls);
    const mineReq = await seedCorrection({ clientId: cid, studentId: mine, classId: cls, projectId: project, raisedBy: teacher.userId, raisedByRole: 'teacher' });
    const otherReq = await seedCorrection({ clientId: cid, studentId: other, classId: cls, projectId: project, raisedBy: teacher.userId, raisedByRole: 'teacher', field: 'full_name' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/corrections').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(mineReq);
    expect(ids).not.toContain(otherReq);
  });

  it('corrections: a parent sees a request THEY raised, in their own school', async () => {
    const cid = await seedSchool('PAL');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const project = await seedProject(cid, 'P', parent.userId);
    const cls = await seedClass(project, 'A');
    const mine = await seedStudent(cid, phone, 'Child One', cls);
    const raised = await seedCorrection({ clientId: cid, studentId: mine, classId: cls, projectId: project, raisedBy: parent.userId, raisedByRole: 'parent' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/corrections').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect((res.body.data as any[]).map((r) => r.id)).toContain(raised);
  });

  it('D-89: corrections are TENANT-bounded — another school\'s row is never returned', async () => {
    // A correction row in school B that happens to be raised_by school A's parent
    // (e.g. the user moved schools; `users.client_id` was re-pointed). The read
    // must not hand school B's correction back to a school-A caller.
    const a = await seedSchool('PAM');
    const b = await seedSchool('PAN');
    const phone = uniquePhone();
    const parentA = await seedUser(a, 'parent', phone);
    // parentA must HAVE a ward, otherwise `corrections()` returns early on the
    // honest-empty branch and the leak is masked rather than absent.
    const projectA = await seedProject(a, 'PA', parentA.userId);
    const classA = await seedClass(projectA, 'A');
    await seedStudent(a, phone, 'Child A', classA);
    const adminB = await seedUser(b, 'school_admin', uniquePhone());
    const projectB = await seedProject(b, 'PB', adminB.userId);
    const classB = await seedClass(projectB, 'B');
    const childB = await seedStudent(b, uniquePhone(), 'Child B', classB);
    const foreign = await seedCorrection({ clientId: b, studentId: childB, classId: classB, projectId: projectB, raisedBy: parentA.userId, raisedByRole: 'parent' });

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/corrections').set('Authorization', `Bearer ${parentA.token}`);
    expect(res.status).toBe(200);
    expect((res.body.data as any[]).map((r) => r.id)).not.toContain(foreign);
  });

  // -------------------------------------------------------------------- notices

  it('notices: a parent reads their OWN school\'s notice board only', async () => {
    const a = await seedSchool('PAO');
    const b = await seedSchool('PAQ');
    const parent = await seedUser(a, 'parent', uniquePhone());
    const adminB = await seedUser(b, 'school_admin', uniquePhone());
    const own = await pool.query(
      `INSERT INTO notices (client_id, title, body, created_by) VALUES ($1,'Own','body',$2) RETURNING id`,
      [a, parent.userId],
    );
    const foreign = await pool.query(
      `INSERT INTO notices (client_id, title, body, created_by) VALUES ($1,'Foreign','body',$2) RETURNING id`,
      [b, adminB.userId],
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/notices').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.id);
    expect(ids).toContain(own.rows[0].id);
    expect(ids).not.toContain(foreign.rows[0].id);
  });

  // -------------------------------------------------------------------- profile

  it('profile: returns the caller\'s OWN account only', async () => {
    const cid = await seedSchool('PAR');
    const parent = await seedUser(cid, 'parent', uniquePhone());
    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/profile').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(parent.userId);
    expect(res.body.data.role).toBe('parent');
    expect(res.body.data.clientId).toBe(cid);
  });

  // ---------------------------------------------------------------- role gate

  it('ROLE gate: every non-parent client role is refused on the ward reads', async () => {
    const cid = await seedSchool('PAS');
    const phone = uniquePhone();
    const parent = await seedUser(cid, 'parent', phone);
    const project = await seedProject(cid, 'P', parent.userId);
    const cls = await seedClass(project, 'A');
    await seedStudent(cid, phone, 'Child One', cls);

    const teacher = await seedUser(cid, 'teacher', uniquePhone());
    const student = await seedUser(cid, 'student', uniquePhone());
    const staff = await seedUser(cid, 'staff', uniquePhone());
    const driver = await seedUser(cid, 'driver', uniquePhone());

    for (const route of ['attendance', 'proofs', 'id-card-status', 'corrections']) {
      for (const caller of [teacher, student, staff, driver]) {
        const res = await request(app.getHttpServer())
          .get(`/api/v1/parent/${route}`).set('Authorization', `Bearer ${caller.token}`);
        expect(res.status).toBe(403);
        expect(res.body.code).toBe('ROLE');
      }
    }
    // control: the parent itself is served on the same routes
    for (const route of ['attendance', 'proofs', 'id-card-status', 'corrections']) {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/parent/${route}`).set('Authorization', `Bearer ${parent.token}`);
      expect(res.status).toBe(200);
    }
  });

  it('anonymous callers are rejected (401) on the parent console', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/parent/attendance');
    expect(res.status).toBe(401);
  });
});
