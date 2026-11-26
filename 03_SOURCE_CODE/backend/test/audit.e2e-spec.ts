import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { Pool } from 'pg';
import { createApp } from '../src/main';

describe('Audit + RBAC enforcement (e2e)', () => {
  let app: INestApplication;
  let pool: Pool;
  const password = 'Str0ngPass!23';

  beforeAll(async () => {
    app = await createApp(); await app.init();
    pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://edumid:edumid@localhost:5432/edumid' });
  });
  afterAll(async () => { await app.close(); await pool.end(); });

  /** Seed an active user with an arbitrary role key + a set of permission keys. */
  async function seedUserWithPerms(roleKey: string, permKeys: string[], vendorId?: string): Promise<string> {
    // Ensure permissions exist.
    for (const key of permKeys) {
      await pool.query('INSERT INTO permissions (key) VALUES ($1) ON CONFLICT (key) DO NOTHING', [key]);
    }
    const role = await pool.query(
      `INSERT INTO roles (key, name) VALUES ($1,$1) ON CONFLICT (key) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
      [roleKey],
    );
    const roleId = role.rows[0].id;
    for (const key of permKeys) {
      await pool.query(
        `INSERT INTO role_permissions (role_id, permission_id)
         SELECT $1, id FROM permissions WHERE key = $2 ON CONFLICT DO NOTHING`,
        [roleId, key],
      );
    }
    const email = `audit-${roleKey}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@test.com`;
    const hash = await argon2.hash(password);
    const u = await pool.query(
      `INSERT INTO users (email, phone, password_hash, full_name, status, email_verified, phone_verified, owner_vendor_id)
       VALUES ($1,$2,$3,'Auditor','active',TRUE,TRUE,$4) RETURNING id`,
      [email, `+91${Date.now().toString().slice(-7)}${Math.floor(Math.random() * 100)}`, hash, vendorId ?? null],
    );
    await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [u.rows[0].id, roleId]);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login').send({ email, password });
    return login.body.accessToken as string;
  }

  it('a user WITH report.view_scoped can write an audit event', async () => {
    const token = await seedUserWithPerms('auditor_ok', ['report.view_scoped']);
    const res = await request(app.getHttpServer())
      .post('/api/v1/audit')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'test.action', target: 'obj-1', meta: { k: 'v' } });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);

    // Event actually persisted (append-only table).
    const db = await pool.query("SELECT action, target FROM audit_events WHERE action = 'test.action' ORDER BY id DESC LIMIT 1");
    expect(db.rows[0].target).toBe('obj-1');
  });

  it('a user WITHOUT the permission is denied (403) — deny before touch', async () => {
    const token = await seedUserWithPerms('auditor_no', ['some.other.perm']);
    const res = await request(app.getHttpServer())
      .post('/api/v1/audit')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'test.denied' });
    expect(res.status).toBe(403);
  });

  it('audit list is platform-scoped: non-super_admin denied (403)', async () => {
    const token = await seedUserWithPerms('auditor_list', ['report.view_scoped']);
    const res = await request(app.getHttpServer())
      .get('/api/v1/audit').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(403); // not platform scope
  });

  it('super_admin can list audit events (platform scope)', async () => {
    const token = await seedUserWithPerms('super_admin', []);
    const res = await request(app.getHttpServer())
      .get('/api/v1/audit').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});
