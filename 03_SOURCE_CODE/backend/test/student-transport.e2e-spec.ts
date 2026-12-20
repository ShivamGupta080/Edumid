import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { randomUUID } from 'crypto';
import { createApp } from '../src/main';
import { uniqueEmail, uniquePhone } from './helpers/unique';
import { vendorCodeFor } from './vendor-login.util';

/**
 * P1-5 safeguard (8) — backend half: the Student bus screen's REAL trip data.
 *
 * The owner D4 "b" safeguard 8 says the Student bus-screen demo values must be
 * replaced with real trip data. This spec covers the BACKEND read surface:
 * GET /api/student/transport returns the student's OWN active transport
 * assignment (route + driver + trip status). It NEVER returns another
 * student's bus (a student cannot pass ?student_id), NEVER another school's
 * data, and NEVER the child's own GPS coordinates (no lat/lng/ts fields).
 * A student with no assignment -> honest { data: null, meta.available:false }.
 *
 * The mobile Dart rendering of this payload (demo-value replacement) is the
 * mobile lane and is NOT covered here (sibling in-flight).
 */
describe('Student own bus (safeguard 8 backend) (e2e)', () => {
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
      `INSERT INTO clients (school_code, name, owner_vendor_id, status) VALUES ($1,$2,$3,'active') RETURNING id`,
      [`${schoolCode}-${Date.now()}`, 'Test School', vendorId],
    );
    return { clientId: c.rows[0].id as string };
  }

  /** A student row with a KNOWN id, and a login whose user id = that student id. */
  async function seedStudentUser(clientId: string, name: string): Promise<{ token: string; studentId: string }> {
    const studentId = randomUUID();
    await pool.query(
      `INSERT INTO students (id, client_id, admission_no, full_name, profile, custom_fields, status)
       VALUES ($1,$2,$3,$4,'{}'::jsonb,'{}'::jsonb,'active')`,
      [studentId, clientId, `ADM-${Date.now()}-${Math.floor(Math.random() * 1e6)}`, name],
    );
    const email = uniqueEmail('student');
    const hash = await argon2.hash(password);
    await pool.query(
      `INSERT INTO users (id, email, phone, password_hash, full_name, status, email_verified, phone_verified, client_id)
       VALUES ($1,$2,$3,$4,$5,'active',TRUE,TRUE,$6)`,
      [studentId, email, uniquePhone(), hash, name, clientId],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [studentId, await roleId('student')]);
    const login = await request(app.getHttpServer()).post('/api/v1/auth/login').send({ email, password, vendorCode: await vendorCodeFor(pool, email) });
    return { token: login.body.accessToken as string, studentId };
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
    await pool.query(
      `INSERT INTO student_transport_assignments (client_id, student_id, route, driver_id, active)
       VALUES ($1,$2,$3,$4,TRUE)`,
      [clientId, studentId, route, driverId],
    );
  }

  async function seedActiveTrip(clientId: string, driverId: string) {
    await pool.query(
      `INSERT INTO trips (client_id, driver_id, vehicle, route, status)
       VALUES ($1,$2,'UP-16-B-0001','r1','active')`,
      [clientId, driverId],
    );
  }

  it('student sees their OWN bus: route + driver + trip status, NEVER coordinates', async () => {
    const { clientId } = await seedSchool('STA');
    const { token, studentId } = await seedStudentUser(clientId, 'Student One');
    const did = `std-${Date.now()}-1`;
    await seedDriver(clientId, did, 'Driver One');
    await seedAssignment(clientId, studentId, 'Route-A', did);
    await seedActiveTrip(clientId, did);

    const res = await request(app.getHttpServer())
      .get('/api/v1/student/transport').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    const d = res.body.data as any;
    expect(d.studentId).toBe(studentId);
    expect(d.studentName).toBe('Student One');
    expect(d.route).toBe('Route-A');
    expect(d.driverId).toBe(did);
    expect(d.driverName).toBe('Driver One');
    expect(d.tripActive).toBe(true);
    const keys = Object.keys(d);
    for (const k of ['lat', 'lng', 'ts', 'speed', 'heading', 'coordinates']) {
      expect(keys).not.toContain(k);
    }
  });

  it('a student with NO assignment gets an honest null bus (meta.available false)', async () => {
    const { clientId } = await seedSchool('STB');
    const { token } = await seedStudentUser(clientId, 'Student One');
    const res = await request(app.getHttpServer())
      .get('/api/v1/student/transport').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
    expect(res.body.meta.available).toBe(false);
  });

  it('a student CANNOT read ANOTHER student\'s bus via ?student_id (own-record isolation, 404)', async () => {
    const { clientId } = await seedSchool('STC');
    const { token } = await seedStudentUser(clientId, 'Student One');
    const other = await seedStudentUser(clientId, 'Student Two');
    const did = `std-${Date.now()}-1`;
    await seedDriver(clientId, did, 'Driver One');
    await seedAssignment(clientId, other.studentId, 'Route-B', did);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/transport?student_id=${other.studentId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });

  it('a student never reads ANOTHER SCHOOL\'s student (C22, 404)', async () => {
    const a = await seedSchool('STD');
    const b = await seedSchool('STE');
    const { token } = await seedStudentUser(a.clientId, 'Student A');
    const sB = await seedStudentUser(b.clientId, 'Student B');
    const did = `std-${Date.now()}-1`;
    await seedDriver(b.clientId, did, 'Driver B');
    await seedAssignment(b.clientId, sB.studentId, 'Route-B', did);
    const res = await request(app.getHttpServer())
      .get(`/api/v1/student/transport?student_id=${sB.studentId}`).set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(404);
  });
});
