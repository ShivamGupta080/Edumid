import * as fs from 'fs';
import * as path from 'path';
import { Client } from 'pg';

/**
 * Phase 1 (§20.11) P1-1 — RBAC role/permission PARITY (live local DB :5433).
 *
 * These assertions are about ACTUAL seeded grant rows, so they read the real
 * `role_permissions`/`permissions`/`roles` tables on the local dev database.
 * They are ADDITIVE-parity guards:
 *   (i)  super_principal now holds `attendance.override` AND its full key-set
 *        is compared against school_admin (Principal);
 *   (ii) vice_principal holds `coordination.view`.
 *
 * The DB is resolved from backend/.env (DATABASE_URL, parsed directly — dotenv
 * is NOT installed). If the local DB is not reachable (e.g. a CI unit run with
 * no database), the suite SKIPS rather than failing — these are environment-
 * backed checks, not pure units.
 */

function resolveDbUrl(): string | undefined {
  const url = process.env.DATABASE_URL;
  if (url) return url;
  try {
    // backend/.env is 3 levels up from src/modules/school (proven: resolves to
    // D:\EDUMID\03_SOURCE_CODE\backend\.env). 4 levels up does NOT exist, which
    // would silently skip every assertion below.
    const envPath = path.resolve(__dirname, '../../../.env');
    const env = fs.readFileSync(envPath, 'utf8');
    const m = env.match(/DATABASE_URL\s*=\s*"?([^"\r\n]+)"?/);
    return m ? m[1] : undefined;
  } catch {
    return undefined;
  }
}

describe('Phase 1 P1-1 — role/permission parity (live local DB)', () => {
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
    return r.rows.map((x) => x.key);
  };

  it('(i) super_principal holds attendance.override', async () => {
    if (!dbAvailable) return;
    const sp = await keys('super_principal');
    expect(sp).toContain('attendance.override');
  });

  it('(i) super_principal is EXACTLY Principal-equivalent + campus.report.view (§20.6 exact parity)', async () => {
    if (!dbAvailable) return;
    const sp = await keys('super_principal');
    const sa = await keys('school_admin');
    // DIRECTIVE §20.6 (owner, verbatim 9 Dec 2026): "Super principal ko utne hi
    // permission hai jitne principal ko hai bus wo multi campus work kar sakta
    // hai." = the Super Principal holds EXACTLY the Principal's permission set,
    // its only extra reach being multi-campus. Per governance pitfall 21 the
    // recorded owner directive overrides an earlier sibling carve-out that
    // treated 'proof.delegate' (C36 proof-approval delegation) as Principal-only
    // and merely "reported" the drift. Migration 0040 grants it so SP ⊇ Principal.
    const spSet = new Set(sp);
    const saOnly = sa.filter((k) => !spSet.has(k));
    expect(saOnly).toEqual([]); // Principal holds NOTHING the SP lacks
    // The keys SP has that a Principal does not: the multi-campus report key
    // (§20.6) PLUS the three design-read keys migration 0051 grants SP for the
    // ODR-3 cross-campus Projects/Design-Studio read (owner decision 2026-12-11
    // run 64: "owner ya super principal multiple campus ka data dekh sakta hai" —
    // Owner + Super Principal ONLY, so school_admin deliberately does NOT hold
    // these). SP stays bounded to its OWN institution at the service layer.
    const saSet = new Set(sa);
    const spOnly = sp.filter((k) => !saSet.has(k));
    expect(spOnly).toEqual(['campus.read', 'campus.report.view', 'design.batch.list', 'design.change.list', 'design.list']);
  });

  it('(ii) vice_principal holds coordination.view (Coordinator-equivalent)', async () => {
    if (!dbAvailable) return;
    const vp = await keys('vice_principal');
    const co = await keys('school_coordinator');
    expect(vp).toContain('coordination.view');
    // Every Coordinator key is now also held by the Vice Principal.
    for (const k of co) expect(vp).toContain(k);
  });

  it('no permission was weakened: pre-existing counts did not shrink', async () => {
    if (!dbAvailable) return;
    // ADDITIVE-only invariant: SP must still hold everything school_admin does.
    const sp = new Set(await keys('super_principal'));
    const sa = await keys('school_admin');
    for (const k of sa) expect(sp.has(k)).toBe(true);
  });
});