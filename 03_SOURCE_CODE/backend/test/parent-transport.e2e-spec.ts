import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * P1-5 safeguard (3) — parent sees ONLY their own child's bus.
 *
 * Owner §20.4 D4 "b" safeguard 3: a parent resolves their linked child
 * (phone-bound via students.custom_fields->>'parent_phone', same rule as the
 * rest of the parent console) and reads the child's ACTIVE transport
 * assignment — bus/route identity + driver + trip status. NEVER another
 * family's bus, NEVER another school's data, and NEVER the child's own GPS
 * coordinates (no lat/lng/ts in the payload).
 *
 * Also covers the assignment WRITE that populates student_transport_assignments:
 * a school admin (school_admin) assigns a student to a route/bus (+optional
 * driver); non-admins are refused; cross-school targets 404 (C22).
 *
 * The student MOBILE bus-screen (safeguard 8 demo-value replacement) stays
 * EXCLUDED — this spec is backend-only.
 */
describe('Parent own-child bus (safeguard 3) (e2e)', () => {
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

  /** Seed a user with a SPECIFIC phone (so a student's parent_phone can match it). */
  async function seedUser(clientId: string, roleKey: string, phone: string): Promise<{ token: string; userId: string }> {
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
    return { token: login.body.accessToken as string, userId };
  }

  async function seedStudent(clientId: string, parentPhone: string, name: string): Promise<string> {
    const r = await pool.query(
      `INSERT INTO students (client_id, admission_no, full_name, profile, custom_fields, status)
       VALUES ($1,$2,$3,'{}'::jsonb,$4::jsonb,'active') RETURNING id`,
      [clientId, `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, name, JSON.stringify({ parent_phone: parentPhone })],
    );
    return r.rows[0].id as string;
  }

  async function seedDriver(clientId: string, id: string, name: string) {
    await pool.query(
      `INSERT INTO transport_drivers (id, client_id, name, driver_code, mobile, vehicle, route, status, gps_enabled)
       VALUES ($1,$2,$3,$4,'+91 90000 00000','UP-16-B-0001','r1','Active',TRUE)
       ON CONFLICT (id) DO UPDATE SET client_id = EXCLUDED.client_id, name = EXCLUDED.name`,
      [id, clientId, name, `DRV-${id.toUpperCase()}`],
    );
  }

  async function seedAssignment(clientId: string, studentId: string, route: string, driverId: string | null) {
    const r = await pool.query(
      `INSERT INTO student_transport_assignments (client_id, student_id, route, driver_id, active)
       VALUES ($1,$2,$3,$4,TRUE) RETURNING id`,
      [clientId, studentId, route, driverId],
    );
    return r.rows[0].id as string;
  }

  async function seedActiveTrip(clientId: string, driverId: string) {
    await pool.query(
      `INSERT INTO trips (client_id, driver_id, vehicle, route, status)
       VALUES ($1,$2,'UP-16-B-0001','r1','active')`,
      [clientId, driverId],
    );
  }

  async function seedAdmin(clientId: string) {
    return seedUser(clientId, 'school_admin', uniquePhone());
  }

  it('parent sees their OWN child\'s bus: route + driver + trip status, NEVER coordinates', async () => {
    const { clientId } = await seedSchool('PTA');
    const phone = uniquePhone();
    const parent = await seedUser(clientId, 'parent', phone);
    const s1 = await seedStudent(clientId, phone, 'Child One');
    const did = `ptd-${Date.now()}-1`;
    await seedDriver(clientId, did, 'Driver One');
    await seedAssignment(clientId, s1, 'Route-A', did);
    await seedActiveTrip(clientId, did);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/transport').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const data = res.body.data as any[];
    expect(data).toHaveLength(1);
    const row = data[0];
    expect(row.studentId).toBe(s1);
    expect(row.studentName).toBe('Child One');
    expect(row.route).toBe('Route-A');
    expect(row.driverId).toBe(did);
    expect(row.driverName).toBe('Driver One');
    expect(row.tripActive).toBe(true);
    // safeguard (3): NEVER the child's coordinates / raw fix fields
    const keys = Object.keys(row);
    for (const k of ['lat', 'lng', 'ts', 'speed', 'heading', 'coordinates']) {
      expect(keys).not.toContain(k);
    }
  });

  it('parent NEVER sees another family\'s child (bus bound to a different parent_phone)', async () => {
    const { clientId } = await seedSchool('PTB');
    const phone = uniquePhone();
    const parent = await seedUser(clientId, 'parent', phone);
    const s1 = await seedStudent(clientId, phone, 'Child One');
    const did1 = `ptd-${Date.now()}-1`;
    await seedDriver(clientId, did1, 'Driver One');
    await seedAssignment(clientId, s1, 'Route-A', did1);
    // a DIFFERENT family's child + bus, same school
    const other = await seedStudent(clientId, uniquePhone(), 'Other Child');
    const did2 = `ptd-${Date.now()}-2`;
    await seedDriver(clientId, did2, 'Driver Two');
    await seedAssignment(clientId, other, 'Route-B', did2);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/transport').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const ids = (res.body.data as any[]).map((r) => r.studentId);
    expect(ids).toContain(s1);
    expect(ids).not.toContain(other);
  });

  it('a parent with NO wards gets an honest empty list', async () => {
    const { clientId } = await seedSchool('PTC');
    const parent = await seedUser(clientId, 'parent', uniquePhone());
    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/transport').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });

  it('a ward with NO assignment shows an honest null route (not fabricated)', async () => {
    const { clientId } = await seedSchool('PTD');
    const phone = uniquePhone();
    const parent = await seedUser(clientId, 'parent', phone);
    const s1 = await seedStudent(clientId, phone, 'Child One');
    // no assignment row for s1
    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/transport').set('Authorization', `Bearer ${parent.token}`);
    expect(res.status).toBe(200);
    const row = (res.body.data as any[]).find((r) => r.studentId === s1);
    expect(row).toBeDefined();
    expect(row.route).toBeNull();
    expect(row.driverId).toBeNull();
    expect(row.tripActive).toBe(false);
  });

  it('a parent never sees another SCHOOL\'s family even with the same phone', async () => {
    const phone = uniquePhone();
    const a = await seedSchool('PTE');
    const b = await seedSchool('PTF');
    const parentA = await seedUser(a.clientId, 'parent', phone);
    const sA = await seedStudent(a.clientId, phone, 'Child A');
    const didA = `ptd-${Date.now()}-1`;
    await seedDriver(a.clientId, didA, 'Driver A');
    await seedAssignment(a.clientId, sA, 'Route-A', didA);
    // same phone but in a DIFFERENT school (never visible to parentA)
    await seedStudent(b.clientId, phone, 'Child B');
    const didB = `ptd-${Date.now()}-2`;
    await seedDriver(b.clientId, didB, 'Driver B');
    await seedAssignment(b.clientId, (await pool.query('SELECT id FROM students WHERE client_id=$1', [b.clientId])).rows[0].id as string, 'Route-B', didB);

    const res = await request(app.getHttpServer())
      .get('/api/v1/parent/transport').set('Authorization', `Bearer ${parentA.token}`);
    expect(res.status).toBe(200);
    const data = res.body.data as any[];
    expect(data).toHaveLength(1);
    expect(data[0].studentId).toBe(sA);
    expect(data[0].route).toBe('Route-A');
  });

  it('a school admin CAN assign a student to a route/bus (write side of safeguard 3)', async () => {
    const { clientId } = await seedSchool('PTG');
    const admin = await seedAdmin(clientId);
    const s1 = await seedStudent(clientId, uniquePhone(), 'Child One');
    const did = `ptd-${Date.now()}-1`;
    await seedDriver(clientId, did, 'Driver One');

    const res = await request(app.getHttpServer())
      .post(`/api/v1/transport/students/${s1}/assign`)
      .set('Authorization', `Bearer ${admin.token}`)
      .send({ route: 'Route-A', driverId: did });
    expect(res.status).toBe(200);
    const row = res.body.data as any;
    expect(row.studentId).toBe(s1);
    expect(row.route).toBe('Route-A');
    expect(row.driverId).toBe(did);

    const chk = await pool.query(
      `SELECT route, driver_id, active FROM student_transport_assignments WHERE student_id=$1 AND client_id=$2`,
      [s1, clientId],
    );
    expect(chk.rows[0].route).toBe('Route-A');
    expect(chk.rows[0].driver_id).toBe(did);
    expect(chk.rows[0].active).toBe(true);
  });

  it('a NON-school-admin CANNOT assign (role guard, 403)', async () => {
    const { clientId } = await seedSchool('PTH');
    const parent = await seedUser(clientId, 'parent', uniquePhone());
    const s1 = await seedStudent(clientId, uniquePhone(), 'Child One');
    const did = `ptd-${Date.now()}-1`;
    await seedDriver(clientId, did, 'Driver One');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/transport/students/${s1}/assign`)
      .set('Authorization', `Bearer ${parent.token}`)
      .send({ route: 'Route-A', driverId: did });
    expect(res.status).toBe(403);
  });

  it('a school admin CANNOT assign a student from ANOTHER school (404, C22)', async () => {
    const a = await seedSchool('PTI');
    const b = await seedSchool('PTJ');
    const adminA = await seedAdmin(a.clientId);
    const sB = await seedStudent(b.clientId, uniquePhone(), 'Child B');
    const did = `ptd-${Date.now()}-1`;
    await seedDriver(a.clientId, did, 'Driver A');
    const res = await request(app.getHttpServer())
      .post(`/api/v1/transport/students/${sB}/assign`)
      .set('Authorization', `Bearer ${adminA.token}`)
      .send({ route: 'Route-A', driverId: did });
    expect(res.status).toBe(404);
  });
});
