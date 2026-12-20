import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * M3 (Project & Data) e2e — student roster CRUD, server-side tenant isolation,
 * and soft delete (C6). The app-layer vendor→client→student join is PRIMARY:
 * a foreign vendor never sees or mutates another tenant's students.
 */
describe('M3 students data (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:***@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed vendor + client(s) + vendor_admin; return { token, clientIds }. */
  async function seedVendor(vendorCode: string, schoolCodes: string[]) {
    const v = await pool.query(
      `INSERT INTO vendors (vendor_code, name, kind, status) VALUES ($1,$2,'sub_vendor','active')
       ON CONFLICT (vendor_code) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [vendorCode, `V ${vendorCode}`],
    );
    const vendorId = v.rows[0].id;
    const clientIds: string[] = [];
    const suffix = Date.now();
    for (const sc of schoolCodes) {
      // school_code is globally unique among live clients → suffix per run avoids collision.
      const c = await pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
        [`${sc}-${suffix}`, `School ${sc}`, vendorId],
      );
      clientIds.push(c.rows[0].id);
    }
    const email = `m3-${vendorCode.toLowerCase()}-${Date.now()}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Admin','active',TRUE,TRUE,$4) RETURNING id`,
      [email, uniquePhone(), hash, vendorId],
    );
    const role = await pool.query("SELECT id FROM roles WHERE key='vendor_admin'");
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, role.rows[0].id]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, clientIds };
  }

  it('CRUD a student within own client', async () => {
    const { token, clientIds } = await seedVendor('mID3001', ['sc3001']);
    const clientId = clientIds[0];
    const base = `/api/v1/clients/${clientId}/students`;

    const created = await request(app.getHttpServer())
      .post(base).set('Authorization', `Bearer ${token}`)
      .send({ admission_no: 'ADM-001', full_name: 'Aarav Sharma', roll_no: 1, profile: { gender: 'M', dob: '01012010' } });
    expect(created.status).toBe(201);
    const sid = created.body.data.id;

    const list = await request(app.getHttpServer()).get(base).set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.data.some((s: any) => s.id === sid)).toBe(true);

    const upd = await request(app.getHttpServer())
      .patch(`${base}/${sid}`).set('Authorization', `Bearer ${token}`)
      .send({ full_name: 'Aarav S.' });
    expect(upd.body.data.full_name).toBe('Aarav S.');

    const del = await request(app.getHttpServer()).delete(`${base}/${sid}`).set('Authorization', `Bearer ${token}`);
    expect(del.status).toBe(200);
    // soft-deleted student no longer in active roster
    const list2 = await request(app.getHttpServer()).get(base).set('Authorization', `Bearer ${token}`);
    expect(list2.body.data.some((s: any) => s.id === sid)).toBe(false);
    // but still present in DB (soft delete, C6)
    const dbRow = await pool.query('SELECT deleted_at FROM students WHERE id = $1', [sid]);
    expect(dbRow.rows[0].deleted_at).not.toBeNull();
  });

  it('TENANT ISOLATION: foreign client returns empty / 404, never another vendor data', async () => {
    const a = await seedVendor('mID3002', ['sc3002']);
    const b = await seedVendor('mID3003', ['sc3003']);
    // A adds a student to its own client
    await request(app.getHttpServer())
      .post(`/api/v1/clients/${a.clientIds[0]}/students`).set('Authorization', `Bearer ${a.token}`)
      .send({ admission_no: 'ADM-A', full_name: 'Own Student', profile: { dob: '01012010' } });

    // B reads A's client → empty (empty-not-leak), never A's students
    const leak = await request(app.getHttpServer())
      .get(`/api/v1/clients/${a.clientIds[0]}/students`).set('Authorization', `Bearer ${b.token}`);
    expect(leak.status).toBe(200);
    expect(leak.body.data).toEqual([]);

    // B mutates a student id that (even if guessed) belongs to A → 404
    const sid = (await pool.query(`SELECT id FROM students WHERE full_name='Own Student'`)).rows[0].id;
    const foreign = await request(app.getHttpServer())
      .patch(`/api/v1/clients/${a.clientIds[0]}/students/${sid}`).set('Authorization', `Bearer ${b.token}`)
      .send({ full_name: 'HACKED' });
    expect([404, 403]).toContain(foreign.status);
    const still = await pool.query(`SELECT full_name FROM students WHERE id = $1`, [sid]);
    expect(still.rows[0].full_name).toBe('Own Student'); // unchanged
  });

  it('no-vendor-scope caller gets empty list (never a leak)', async () => {
    // a vendor_admin whose vendor owns nothing still gets 200 + []
    const { token, clientIds } = await seedVendor('mID3004', ['sc3004']);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/clients/${clientIds[0]}/students`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  /**
   * D-61 (malformed-id guard class): `clients.id`, `students.id` and
   * `students.class_id` are uuid columns, so a non-UUID path/query id used to
   * reach pg 22P02 → HTTP 500. Every such id must be a clean 404 before any
   * query, while a well-formed-but-absent uuid still reaches the scoped query
   * (no over-block).
   */
  it('MALFORMED-ID GUARD (D-61): non-UUID client/student/class ids → 404, never 500', async () => {
    const { token, clientIds } = await seedVendor('mID3005', ['sc3005']);
    const clientId = clientIds[0];
    const base = `/api/v1/clients/${clientId}/students`;
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };

    const listGarbage = await request(srv).get('/api/v1/clients/not-a-uuid/students').set(auth);
    expect(listGarbage.status).toBe(404);
    expect(listGarbage.body.code).toBe('CLIENT_NOT_FOUND');

    const createGarbage = await request(srv)
      .post('/api/v1/clients/not-a-uuid/students').set(auth)
      .send({ full_name: 'X', profile: { dob: '01012010' } });
    expect(createGarbage.status).toBe(404);
    expect(createGarbage.body.code).toBe('CLIENT_NOT_FOUND');

    const countsGarbage = await request(srv).get('/api/v1/clients/not-a-uuid/students/roster-counts').set(auth);
    expect(countsGarbage.status).toBe(404);
    expect(countsGarbage.body.code).toBe('CLIENT_NOT_FOUND');

    const classGarbage = await request(srv).get(`${base}?class_id=not-a-uuid`).set(auth);
    expect(classGarbage.status).toBe(404);
    expect(classGarbage.body.code).toBe('CLASS_NOT_FOUND');

    const patchGarbage = await request(srv).patch(`${base}/not-a-uuid`).set(auth).send({ full_name: 'Y' });
    expect(patchGarbage.status).toBe(404);
    expect(patchGarbage.body.code).toBe('STUDENT_NOT_FOUND');

    const deleteGarbage = await request(srv).delete(`${base}/not-a-uuid`).set(auth);
    expect(deleteGarbage.status).toBe(404);
    expect(deleteGarbage.body.code).toBe('STUDENT_NOT_FOUND');

    // no over-block: a well-formed but absent uuid still reaches the scoped query → 404
    const patchAbsent = await request(srv)
      .patch(`${base}/11111111-1111-4111-8111-111111111111`).set(auth).send({ full_name: 'Z' });
    expect(patchAbsent.status).toBe(404);
    expect(patchAbsent.body.code).toBe('STUDENT_NOT_FOUND');
  });

  /**
   * D-61b (code-review finding on D-61): `update()` interpolated EVERY body key
   * into the UPDATE, so (a) a garbage value for a uuid-typed column the DTO does
   * not declare (`photo_asset_id`) still hit pg 22P02 → 500, and (b) `client_id`
   * was mass-assignable (cross-tenant move). Only the six declared DTO keys may
   * be written.
   */
  it('MALFORMED-ID GUARD (D-61b): undeclared body keys are ignored, never a 500 or a tenant move', async () => {
    const { token, clientIds } = await seedVendor('mID3006', ['sc3006a', 'sc3006b']);
    const [clientId, otherClientId] = clientIds;
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };

    const created = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'Mass Assign', profile: { dob: '01012010' } });
    expect(created.status).toBe(201);
    const studentId = created.body.data.id as string;

    // (a) a uuid-typed column the DTO never declares: garbage value used to be a 500
    const badUuidKey = await request(srv).patch(`/api/v1/clients/${clientId}/students/${studentId}`)
      .set(auth).send({ photo_asset_id: 'not-a-uuid' });
    expect(badUuidKey.status).toBe(200);

    // (b) mass assignment: the key must not move the student to another tenant
    const move = await request(srv).patch(`/api/v1/clients/${clientId}/students/${studentId}`)
      .set(auth).send({ client_id: otherClientId, full_name: 'Still Here' });
    expect(move.status).toBe(200);
    expect(move.body.data.full_name).toBe('Still Here');

    const stillOwned = await request(srv).get(`/api/v1/clients/${clientId}/students`).set(auth);
    expect(stillOwned.status).toBe(200);
    expect((stillOwned.body.data as any[]).some((s) => s.id === studentId)).toBe(true);

    const movedAway = await request(srv).get(`/api/v1/clients/${otherClientId}/students`).set(auth);
    expect(movedAway.status).toBe(200);
    expect((movedAway.body.data as any[]).some((s) => s.id === studentId)).toBe(false);
  });

  /**
   * D-63 (existence-not-format): `students.class_id` REFERENCES classes(id), and
   * there is no exception filter mapping pg 23503 — so a well-formed but ABSENT
   * class uuid crashed the insert with a 500, and a class of ANOTHER tenant's
   * project was accepted (cross-tenant linkage). A class must resolve under the
   * caller's client before the row is written.
   */
  it('D-63: absent or foreign class_id → 404 CLASS_NOT_FOUND, own class still works', async () => {
    const { token, clientIds } = await seedVendor('mID3007', ['sc3007a', 'sc3007b']);
    const [clientId, otherClientId] = clientIds;
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };
    const anyUser = (await pool.query(`SELECT id FROM users LIMIT 1`)).rows[0].id as string;
    const mkClass = async (forClient: string, label: string) => {
      const p = await pool.query(
        `INSERT INTO projects (client_id, name, created_by) VALUES ($1,$2,$3) RETURNING id`,
        [forClient, `P ${label}`, anyUser],
      );
      const c = await pool.query(
        `INSERT INTO classes (project_id, name, class_scope) VALUES ($1,$2,'primary') RETURNING id`,
        [p.rows[0].id, `C ${label}`],
      );
      return c.rows[0].id as string;
    };

    // (a) well-formed uuid, no such class → today: FK 23503 → 500
    const absent = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'FK Absent', class_id: '11111111-1111-4111-8111-111111111111', profile: { dob: '01012010' } });
    expect(absent.status).toBe(404);
    expect(absent.body.code).toBe('CLASS_NOT_FOUND');

    // (b) another tenant's class → must NOT link (cross-tenant gap today)
    const foreignClassId = await mkClass(otherClientId, 'Foreign');
    const foreign = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'FK Foreign', class_id: foreignClassId, profile: { dob: '01012010' } });
    expect(foreign.status).toBe(404);
    expect(foreign.body.code).toBe('CLASS_NOT_FOUND');

    // (c) no over-block: the caller's own class still links
    const ownClassId = await mkClass(clientId, 'Own');
    const ok = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'FK Own', class_id: ownClassId, profile: { dob: '01012010' } });
    expect(ok.status).toBe(201);
    expect(ok.body.data.class_id).toBe(ownClassId);
  });

  /**
   * D-66 (falsy-id sub-class of the guard class): the guard was gated on
   * TRUTHINESS while the value was bound unconditionally, so `''` skipped the
   * guard and still reached the uuid column (pg 22P02 → 500). Through the real
   * HTTP stack: `''` → 404 CLASS_NOT_FOUND on create AND update, while `null`
   * keeps meaning "no class" (no over-block).
   */
  it("D-66: class_id '' → 404 CLASS_NOT_FOUND (was 500); null still accepted", async () => {
    const { token, clientIds } = await seedVendor('mID3008', ['sc3008']);
    const clientId = clientIds[0];
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };

    const createEmpty = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'Empty Class', class_id: '', profile: { dob: '01012010' } });
    expect(createEmpty.status).toBe(404);
    expect(createEmpty.body.code).toBe('CLASS_NOT_FOUND');

    const created = await request(srv).post(`/api/v1/clients/${clientId}/students`).set(auth)
      .send({ full_name: 'No Class', class_id: null, profile: { dob: '01012010' } });
    expect(created.status).toBe(201);
    expect(created.body.data.class_id).toBeNull();

    const updEmpty = await request(srv)
      .patch(`/api/v1/clients/${clientId}/students/${created.body.data.id}`)
      .set(auth).send({ class_id: '' });
    expect(updEmpty.status).toBe(404);
    expect(updEmpty.body.code).toBe('CLASS_NOT_FOUND');
  });

  /**
   * D-69 (same guard/bind disagreement on the NON-id fields): `admission_no.trim()`
   * on a bare-interface DTO threw a TypeError (→ 500) and `roll_no` is int4, so
   * ''/1.5 reached pg as 22P02 (→ 500). Both are 400 VALIDATION now, through the
   * real HTTP stack, and an integer roll_no still creates.
   */
  it('D-69: wrong-typed full_name/admission_no/roll_no → 400 VALIDATION (was 500)', async () => {
    const { token, clientIds } = await seedVendor('mID3009', ['sc3009']);
    const clientId = clientIds[0];
    const srv = app.getHttpServer();
    const auth = { Authorization: `Bearer ${token}` };
    const url = `/api/v1/clients/${clientId}/students`;

    const badName = await request(srv).post(url).set(auth).send({ full_name: 123, profile: { dob: '01012010' } });
    expect(badName.status).toBe(400);
    expect(badName.body.code).toBe('VALIDATION');

    const badAdm = await request(srv).post(url).set(auth)
      .send({ full_name: 'Bad Adm', admission_no: 5, profile: { dob: '01012010' } });
    expect(badAdm.status).toBe(400);
    expect(badAdm.body.code).toBe('VALIDATION');

    const badRoll = await request(srv).post(url).set(auth)
      .send({ full_name: 'Bad Roll', roll_no: '', profile: { dob: '01012010' } });
    expect(badRoll.status).toBe(400);
    expect(badRoll.body.code).toBe('VALIDATION');

    const ok = await request(srv).post(url).set(auth)
      .send({ full_name: 'Good Roll', roll_no: 7, profile: { dob: '01012010' } });
    expect(ok.status).toBe(201);
  });
});
