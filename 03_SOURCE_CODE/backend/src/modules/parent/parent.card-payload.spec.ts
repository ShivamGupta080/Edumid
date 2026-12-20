import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { ParentService } from './parent.service';

/**
 * GET /parent/wards/:id/card-payload — the child's ID-card payload for the
 * parent app (same shape as the school card-payload: Form Settings show:true
 * fields + values, `hidden` keys, `missingRequired`, the project's selected
 * `design`).
 *
 * Pinned here: the ward must resolve through the caller's OWN ward set
 * (`parent_user_id` link OR the legacy phone contract), another family's child
 * is 404 (never 403 — no id oracle), a non-parent role is 403, and the payload
 * carries only the fields the school switched ON.
 *
 * Unit-only: pool mocked, no live DB.
 */
describe('ParentService — ward ID-card payload', () => {
  const WARD = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
  const OTHER = 'a43fe2be-e9d2-4973-b376-8eb790623437';
  const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
  const CLASS = 'c221f773-b58c-45c6-b880-085037bc0dd9';
  const DESIGN = 'af70760a-58b7-4e81-8256-8bc3fc8e48a4';

  const parentUser = { sub: 'f6835461-eca2-4329-a71b-63b3b18ce47b', role: 'parent', client: CID } as any;

  let pool: { query: jest.Mock };
  let service: ParentService;

  const settings = {
    admn: 'auto',
    fields: {
      student: [
        { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true, type: 'text', options: [] },
        { k: 'name', label: 'Full name', on: true, req: true, lock: false, type: 'text', options: [] },
        { k: 'mother', label: 'Mother name', on: true, req: false, lock: false, type: 'text', options: [] },
        { k: 'aadhaar', label: 'Aadhaar', on: false, req: false, lock: false, type: 'text', options: [] },
      ],
    },
    custom: { student: [], teacher: [], staff: [] },
  };

  function mockPool(opts: { wards?: string[] } = {}) {
    const wards = opts.wards ?? [WARD];
    pool = {
      query: jest.fn().mockImplementation((sql: string, params: any[]) => {
        if (sql.includes('SELECT phone FROM users')) return Promise.resolve({ rows: [{ phone: null }] });
        if (sql.includes('SELECT s.id FROM students s') && sql.includes('parent_user_id')) {
          return Promise.resolve({ rows: wards.map((id) => ({ id })) });
        }
        if (sql.includes('s.admission_no, s.roll_no, s.full_name, s.profile')) {
          const found = params[0] === WARD;
          return Promise.resolve({
            rows: found
              ? [
                  {
                    id: WARD,
                    client_id: CID,
                    admission_no: 'DEMOADM001',
                    roll_no: '1',
                    full_name: 'Aarav Sharma',
                    profile: { motherName: 'Kavita Sharma', aadhaar: '1234-5678-9012' },
                    custom_fields: {},
                    class_name: 'Class 5-A',
                    class_id: CLASS,
                  },
                ]
              : [],
          });
        }
        if (sql.includes('FROM form_settings')) {
          return Promise.resolve({ rows: [{ id: 'fs1', settings, updated_at: '2026-12-20T00:00:00Z' }] });
        }
        if (sql.includes('design_selections')) {
          return Promise.resolve({
            rows: [{ design_id: DESIGN, design_name: 'Classic Blue', design_json: { background: '#315efb', accent: '#ffffff' } }],
          });
        }
        return Promise.resolve({ rows: [] });
      }),
    };
    service = new ParentService(pool as unknown as Pool);
  }

  it('own ward → the same payload shape, only show:true fields, with the design', async () => {
    mockPool();
    const r: any = await service.wardCardPayload(parentUser, WARD);
    expect(r.data.studentId).toBe(WARD);
    expect(r.data.source).toBe('form_settings');
    expect(r.data.fields.map((f: any) => f.key)).toEqual(['admno', 'name', 'mother']);
    expect(r.data.hiddenKeys).toEqual(['aadhaar']);
    const byKey = Object.fromEntries(r.data.fields.map((f: any) => [f.key, f.value]));
    expect(byKey.name).toBe('Aarav Sharma');
    expect(byKey.mother).toBe('Kavita Sharma');
    // the switched-off Aadhaar value never reaches the payload
    expect(JSON.stringify(r.data.fields)).not.toContain('1234-5678-9012');
    expect(r.data.design).toEqual({
      designId: DESIGN,
      designName: 'Classic Blue',
      color: '#315efb',
      accent: '#ffffff',
    });
    // the student read is tenant-bounded (token client)
    const read = pool.query.mock.calls.find((c: any[]) => c[0].includes('s.admission_no, s.roll_no'));
    expect(read[1]).toEqual([WARD, CID]);
  });

  it('another family\'s child → 404 (never 403: no id oracle)', async () => {
    mockPool();
    await expect(service.wardCardPayload(parentUser, OTHER)).rejects.toBeInstanceOf(NotFoundException);
    // the foreign id never reaches a query
    const touchedForeign = pool.query.mock.calls.some((c: any[]) => JSON.stringify(c[1] ?? []).includes(OTHER));
    expect(touchedForeign).toBe(false);
  });

  it('a garbage id → 404 without a students query', async () => {
    mockPool();
    await expect(service.wardCardPayload(parentUser, 'w1')).rejects.toBeInstanceOf(NotFoundException);
    expect(pool.query.mock.calls.some((c: any[]) => c[0].includes('s.admission_no, s.roll_no'))).toBe(false);
  });

  it('a non-parent role is refused (403)', async () => {
    mockPool();
    const student = { sub: WARD, role: 'student', client: CID } as any;
    await expect(service.wardCardPayload(student, WARD)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
