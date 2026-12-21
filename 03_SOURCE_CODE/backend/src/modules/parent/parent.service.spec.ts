import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { ParentService } from './parent.service';

/**
 * Parent console — the demo/app-critical reads.
 *
 * The parent↔ward link now has TWO accepted predicates (migration 0074): the
 * school-managed `students.parent_user_id`, OR the legacy phone contract
 * `students.custom_fields->>'parent_phone' = users.phone`. The phone alone
 * cannot work when the child's own login account already holds the parent's
 * mobile (`users.phone` is UNIQUE), which is exactly the demo school's state —
 * every /parent/* screen used to come back empty.
 *
 * Pinned here: the ward resolver (both predicates, tenant-bounded), the
 * ward-scoped child profile (own ward 200, another family's child 404, garbage
 * id 404 without a DB hit), the targeted notices read, and the parent-only gate.
 */
describe('ParentService — ward link + child profile + targeted notices', () => {
  const WARD = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
  const OTHER = 'a43fe2be-e9d2-4973-b376-8eb790623437';
  const parentUser = { sub: 'u-parent', role: 'parent', client: 'c1' } as any;

  let pool: { query: jest.Mock };
  let service: ParentService;

  function mockPool(opts: { phone?: string | null; wards?: string[]; wardRow?: any; noticeRows?: any[]; profileRows?: any[]; me?: any } = {}) {
    const wards = opts.wards ?? [];
    pool = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('SELECT phone FROM users')) return Promise.resolve({ rows: [{ phone: opts.phone ?? null }] });
        if (sql.includes('SELECT id, full_name, email, phone')) {
          return Promise.resolve({ rows: [{ id: 'u-parent', full_name: opts.me?.full_name ?? null, email: 'p@x', phone: null, status: 'active', client_id: 'c1', created_at: null }] });
        }
        if (sql.includes('SELECT phone, full_name FROM users')) return Promise.resolve({ rows: [{ phone: opts.phone ?? null, full_name: opts.me?.full_name ?? null }] });
        if (sql.includes('SELECT full_name FROM users')) return Promise.resolve({ rows: opts.me ? [opts.me] : [] });
        if (sql.includes('SELECT s.id FROM students')) {
          return Promise.resolve({ rows: wards.map((id) => ({ id })) });
        }
        if (sql.includes('FROM students s') && sql.includes('has_photo')) {
          return Promise.resolve({ rows: opts.wardRow ? [opts.wardRow] : [] });
        }
        if (sql.includes('SELECT s.id, s.profile, s.custom_fields')) return Promise.resolve({ rows: opts.profileRows ?? [] });
        if (sql.includes('FROM notices')) return Promise.resolve({ rows: opts.noticeRows ?? [] });
        return Promise.resolve({ rows: [] });
      }),
    };
    service = new ParentService(pool as unknown as Pool);
  }

  // ── ward link ─────────────────────────────────────────────────────────────
  it('wardIds accepts parent_user_id OR the phone contract, tenant-bounded', async () => {
    mockPool({ phone: null, wards: [WARD] });
    await service.transport(parentUser);
    const call = (pool.query as jest.Mock).mock.calls.find((c) => String(c[0]).includes('SELECT s.id FROM students'));
    expect(call).toBeTruthy();
    const sql = String(call![0]);
    expect(sql).toContain('s.parent_user_id = $3');
    expect(sql).toContain("s.custom_fields->>'parent_phone' = $2");
    expect(sql).toContain('s.client_id = $1');
    expect(sql).toContain('s.deleted_at IS NULL');
    expect(call![1]).toEqual(['c1', '', 'u-parent']);
  });

  it('a parent with NO phone still resolves wards through parent_user_id', async () => {
    mockPool({
      phone: null,
      wards: [WARD],
      wardRow: { id: WARD, full_name: 'Aarav Sharma', admission_no: 'DEMOADM001', has_photo: true },
    });
    const res: any = await service.idCardStatus(parentUser);
    expect(res.data).toHaveLength(1);
    expect(res.data[0]).toMatchObject({ id: WARD, hasPhoto: true });
  });

  it('a non-parent role is refused (403 ROLE) before any ward query', async () => {
    mockPool({ wards: [WARD] });
    const teacher = { sub: 'u-t', role: 'teacher', client: 'c1' } as any;
    await expect(service.transport(teacher)).rejects.toBeInstanceOf(ForbiddenException);
    expect((pool.query as jest.Mock).mock.calls.some((c) => String(c[0]).includes('FROM students'))).toBe(false);
  });

  it('id-card-status carries the prototype status labels per ward (photo/proof/id-card)', async () => {
    mockPool({
      wards: [WARD],
      me: { full_name: 'Demo Parent' },
      wardRow: {
        id: WARD, full_name: 'Aarav Sharma', admission_no: 'DEMOADM001', has_photo: true,
        class_id: null, profile: { guardian: 'Rakesh Sharma' }, custom_fields: {},
        print_release_status: 'not_sent', class_name: 'Class 10-A',
      },
    });
    const res: any = await service.idCardStatus(parentUser);
    expect(res.data[0]).toMatchObject({
      id: WARD, className: 'Class 10-A', relation: 'Father / Guardian 1',
      photoStatus: 'Captured', idCardStatus: 'Photo Captured',
    });
    // proofStatus/studentDataStatus are honest nulls when no proof row / form
    // settings are reachable — never a fabricated label.
    expect(res.data[0]).toHaveProperty('proofStatus');
    expect(res.data[0]).toHaveProperty('studentDataStatus');
  });

  // ── child profile (ward dashboard "Details") ──────────────────────────────
  it('wardProfile returns the child detail for the caller OWN ward', async () => {
    mockPool({
      wards: [WARD],
      wardRow: {
        id: WARD, admission_no: 'DEMOADM001', roll_no: 1, full_name: 'Aarav Sharma',
        profile: { dob: '2010-04-12', gender: 'Male', bloodGroup: 'B+', address: '12 MG Road, Indore', guardian: 'Rakesh Sharma' },
        custom_fields: {}, status: 'active', class_id: 'c1', class_name: 'Class 10-A', has_photo: true,
      },
    });
    const res: any = await service.wardProfile(parentUser, WARD);
    expect(res.data).toMatchObject({
      id: WARD, fullName: 'Aarav Sharma', className: 'Class 10-A', admissionNo: 'DEMOADM001',
      dob: '2010-04-12', gender: 'Male', bloodGroup: 'B+', father: 'Rakesh Sharma',
      address: '12 MG Road, Indore', hasPhoto: true,
    });
  });

  it('wardProfile 404s another family\'s child (no id oracle)', async () => {
    mockPool({ wards: [WARD] });
    await expect(service.wardProfile(parentUser, OTHER)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('wardProfile 404s a garbage id WITHOUT touching the DB', async () => {
    mockPool({ wards: [WARD] });
    await expect(service.wardProfile(parentUser, 'not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
    expect((pool.query as jest.Mock).mock.calls.some((c) => String(c[0]).includes('has_photo'))).toBe(false);
  });

  // ── profile: relation (owner ruling 2026-12-21) ───────────────────────────
  it('profile returns `relation` from the ward guardian slot (prototype hero sub-line)', async () => {
    mockPool({
      wards: [WARD],
      me: { full_name: 'Demo Parent' },
      profileRows: [{ id: WARD, profile: { guardian: 'Rakesh Sharma' }, custom_fields: {} }],
    });
    const res: any = await service.profile(parentUser);
    expect(res.data).toMatchObject({ relation: 'Father / Guardian 1', fullName: 'Demo Parent' });
  });

  it('profile returns relation null (honest "—") when no ward/guardian information exists', async () => {
    mockPool({ wards: [], me: { full_name: 'Demo Parent' } });
    const res: any = await service.profile(parentUser);
    expect(res.data.relation).toBeNull();
  });

  // ── notices ───────────────────────────────────────────────────────────────
  it('notices filters by targeting: broadcast + own class + own student only', async () => {
    mockPool({
      wards: [WARD],
      noticeRows: [{ id: 'n1', title: 'Sports Day', body: 'b', created_at: '2026-12-01', target_scope: 'full_school', target_ids: [], attachments: [] }],
    });
    const res: any = await service.notices(parentUser);
    expect(res.data[0]).toMatchObject({ id: 'n1', targetScope: 'full_school' });
    const sql = String((pool.query as jest.Mock).mock.calls.find((c) => String(c[0]).includes('FROM notices'))![0]);
    expect(sql).toContain("n.target_scope = 'full_school'");
    expect(sql).toContain("n.target_scope = 'student'");
    expect(sql).toContain("n.target_scope = 'class'");
    expect(sql).toContain('n.client_id = $1');
    expect(sql).not.toContain("target_scope = 'staff'");
  });
});
