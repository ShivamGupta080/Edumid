import * as fs from 'fs';
import * as path from 'path';
import { Client } from 'pg';

/**
 * Master RBAC audit (2026-12-14) — grant-alignment guards for migration 0058.
 *
 * Asserts the POST-repair live-DB grant sets on local :5433:
 *   (i)  school_admin + super_principal hold `student.photo.upload`;
 *   (ii) school_coordinator holds `complaint.close` + `complaint.reopen`
 *        (VP=Coordinator complaint updates);
 *   (iii) vice_principal does NOT hold design.instance.* / design.proof.lock /
 *        receipt.confirm (owner spec: NO proof sign-off, NO checkout);
 *   (iv) teacher does NOT hold `complaint.reopen`;
 *   (v)  vice_principal and school_coordinator grant sets are IDENTICAL
 *        (owner spec "Vice Principal = Coordinator").
 *
 * SKIPS (not fails) when the local DB is unreachable — environment-backed, not
 * pure unit. Reads backend/.env directly (dotenv is NOT installed).
 */
function resolveDbUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  try {
    const envPath = path.resolve(__dirname, '../../../.env');
    const env = fs.readFileSync(envPath, 'utf8');
    const m = env.match(/DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/);
    return m ? m[1] : undefined;
  } catch {
    return undefined;
  }
}

describe('Master RBAC audit — migration 0058 grant alignment (live local DB)', () => {
  let client: Client;
  let dbAvailable = false;

  beforeAll(async () => {
    const url = resolveDbUrl();
    if (!url) return;
    client = new Client({ connectionString: url });
    try {
      await client.connect();
      dbAvailable = true;
    } catch {
      dbAvailable = false;
    }
  });

  afterAll(async () => {
    if (dbAvailable) await client.end();
  });

  const keys = async (roleKey: string): Promise<string[]> => {
    const r = await client.query(
      `SELECT p.key FROM role_permissions rp
         JOIN roles r ON r.id = rp.role_id
         JOIN permissions p ON p.id = rp.permission_id
        WHERE r.key = $1 ORDER BY p.key`,
      [roleKey],
    );
    return r.rows.map((x: any) => x.key);
  };

  it('school_admin + super_principal hold student.photo.upload (0058 grant)', async () => {
    if (!dbAvailable) return;
    const admin = await keys('school_admin');
    const sp = await keys('super_principal');
    expect(admin).toContain('student.photo.upload');
    expect(sp).toContain('student.photo.upload');
  });

  it('school_coordinator holds complaint.close + complaint.reopen (0058 grant)', async () => {
    if (!dbAvailable) return;
    const co = await keys('school_coordinator');
    expect(co).toContain('complaint.close');
    expect(co).toContain('complaint.reopen');
  });

  it('vice_principal does NOT hold design.instance.* / design.proof.lock / receipt.confirm (0058 revoke)', async () => {
    if (!dbAvailable) return;
    const vp = await keys('vice_principal');
    for (const k of ['design.instance.create', 'design.instance.map', 'design.instance.proof.generate', 'design.proof.lock', 'receipt.confirm']) {
      expect(vp).not.toContain(k);
    }
  });

  it('teacher does NOT hold complaint.reopen (0058 revoke)', async () => {
    if (!dbAvailable) return;
    const t = await keys('teacher');
    expect(t).not.toContain('complaint.reopen');
  });

  it('vice_principal and school_coordinator grant sets are IDENTICAL (VP = Coordinator)', async () => {
    if (!dbAvailable) return;
    const vp = await keys('vice_principal');
    const co = await keys('school_coordinator');
    expect(vp).toEqual(co);
  });
});
