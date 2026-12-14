import * as fs from 'fs';
import * as path from 'path';
import { Client } from 'pg';

/**
 * D-47 (RBAC gap) — vendor_staff bundle guards for migration 0059.
 *
 * Asserts the POST-grant live-DB grant set on local :5433:
 *   (i)  vendor_staff holds EXACTLY the 21 Group-A keys (owner bundle
 *        2026-12-14): dispatch.mark_ready, dispatch.record_courier,
 *        project.create/edit, client.create/edit, student.view/create/edit/
 *        soft_delete, student.card.send_print, student.photo.upload, and the
 *        vendor design workflow (design.create/list/batch.create/list/release/
 *        job.enqueue/revision.publish/change.raise/change.list);
 *   (ii) vendor_staff does NOT hold the Group-B EXCLUDED keys
 *        (vendor_application.*, design.change.decide, design.proof.lock,
 *        design.instance.proof.generate) — owner "skip group b";
 *   (iii) the grant count is EXACTLY 21 (no more, no less — set-diff, not
 *         count-only).
 *
 * SKIPS (not fails) when the local DB is unreachable — environment-backed, not
 * pure unit. Reads backend/.env directly (dotenv is NOT installed).
 */
const GROUP_A = [
  'dispatch.mark_ready',
  'dispatch.record_courier',
  'project.create',
  'project.edit',
  'client.create',
  'client.edit',
  'student.view',
  'student.create',
  'student.edit',
  'student.soft_delete',
  'student.card.send_print',
  'student.photo.upload',
  'design.create',
  'design.list',
  'design.batch.create',
  'design.batch.list',
  'design.batch.release',
  'design.job.enqueue',
  'design.revision.publish',
  'design.change.raise',
  'design.change.list',
];
const GROUP_B_EXCLUDED = [
  'vendor_application.approve',
  'vendor_application.assign_final_role',
  'vendor_application.list',
  'vendor_application.reject',
  'design.change.decide',
  'design.proof.lock',
  'design.instance.proof.generate',
];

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

describe('D-47 vendor_staff bundle — migration 0059 grant alignment (live local DB)', () => {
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

  it('vendor_staff holds EXACTLY the 21 Group-A keys (0059 grant)', async () => {
    if (!dbAvailable) return;
    const vs = await keys('vendor_staff');
    expect(vs).toEqual([...GROUP_A].sort());
  });

  it('vendor_staff does NOT hold the Group-B excluded keys (owner skip group b)', async () => {
    if (!dbAvailable) return;
    const vs = await keys('vendor_staff');
    for (const k of GROUP_B_EXCLUDED) {
      expect(vs).not.toContain(k);
    }
  });

  it('vendor_staff grant count is EXACTLY 21 (set-diff, not count-only)', async () => {
    if (!dbAvailable) return;
    const vs = await keys('vendor_staff');
    expect(vs.length).toBe(21);
    // A-minus-B empty (every held key is a Group-A key) AND B-minus-A empty.
    const held = new Set(vs);
    const want = new Set(GROUP_A);
    const extra = [...held].filter((k) => !want.has(k));
    const missing = [...want].filter((k) => !held.has(k));
    expect(extra).toEqual([]);
    expect(missing).toEqual([]);
  });
});
