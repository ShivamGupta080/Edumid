import { NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { ParentService } from './parent.service';

/**
 * POST /parent/verify + GET /parent/wards/:id/verification — the parent's
 * confirmation of ward data (Verify screen "Approve details").
 *
 * Contract (task): a parent confirms their OWN ward → a row is saved (who/when/
 * version/fields) + a `parent_verified` card_events row; GET returns the current
 * state `{verified,verifiedAt,by}`; another family's child → 404 (no id oracle,
 * same rule as wardProfile / wardCardPayload); a non-parent role → 403 (wardIds
 * throws ROLE).
 */
describe('ParentService — verify ward + verification state', () => {
  const WARD = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
  const OTHER = 'a43fe2be-e9d2-4973-b376-8eb790623437';
  const parentUser = { sub: 'u-parent', role: 'parent', client: 'c1' } as any;

  let pool: { query: jest.Mock };
  let service: ParentService;
  let cardEvents: { recordCardEvent: jest.Mock };
  let forms: { buildStudentCardPayload: jest.Mock };

  function mockPool(opts: {
    phone?: string | null;
    wards?: string[];
    wardRow?: any;
    proofVersion?: number | null;
    insertRow?: any;
    parentName?: string | null;
  } = {}) {
    const wards = opts.wards ?? [];
    pool = {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('SELECT phone FROM users')) return Promise.resolve({ rows: [{ phone: opts.phone ?? null }] });
        if (sql.includes('SELECT s.id FROM students')) return Promise.resolve({ rows: wards.map((id) => ({ id })) });
        if (sql.includes('FROM students s') && sql.includes('s.class_id')) {
          return Promise.resolve({ rows: opts.wardRow ? [opts.wardRow] : [] });
        }
        if (sql.includes('SELECT MAX(p.version)')) {
          return Promise.resolve({ rows: [{ v: opts.proofVersion ?? null }] });
        }
        if (sql.includes('INSERT INTO parent_verifications')) {
          return Promise.resolve({ rows: [opts.insertRow ?? { id: 'ver-1', created_at: new Date('2026-12-20T10:00:00Z') }] });
        }
        if (sql.includes('SELECT full_name FROM users')) {
          return Promise.resolve({ rows: [{ full_name: opts.parentName ?? null }] });
        }
        if (sql.includes('FROM parent_verifications')) {
          return Promise.resolve({ rows: [] });
        }
        return Promise.resolve({ rows: [] });
      }),
    };
    cardEvents = { recordCardEvent: jest.fn().mockResolvedValue(undefined) };
    forms = {
      buildStudentCardPayload: jest
        .fn()
        .mockResolvedValue({
          fields: [
            { key: 'fullName', label: 'Student Name', value: 'Aarav Sharma' },
            { key: 'admissionNo', label: 'Admission Number', value: 'DEMOADM001' },
            { key: 'className', label: 'Class', value: '10-A' },
          ],
        }),
    };
    service = new ParentService(pool as unknown as Pool, forms as any, cardEvents as any);
  }

  // ── POST /parent/verify ───────────────────────────────────────────────────
  it('confirms the caller\'s OWN ward → inserts a row + parent_verified card event', async () => {
    mockPool({ wards: [WARD], wardRow: { id: WARD, client_id: 'c1', class_id: 'cls-1' }, proofVersion: 3 });
    const out = await service.verifyWard(parentUser, { student_id: WARD, note: 'Looks good' });

    const insertCall = pool.query.mock.calls.find((c) => String(c[0]).includes('INSERT INTO parent_verifications'));
    expect(insertCall).toBeTruthy();
    // [client_id, student_id, parent_user_id, proof_version, fields::jsonb, note]
    expect(insertCall![1][0]).toBe('c1');
    expect(insertCall![1][1]).toBe(WARD);
    expect(insertCall![1][2]).toBe('u-parent');
    expect(insertCall![1][3]).toBe(3);
    expect(insertCall![1][5]).toBe('Looks good');
    const fieldsJson = JSON.parse(insertCall![1][4]);
    expect(Array.isArray(fieldsJson)).toBe(true);
    expect(fieldsJson.length).toBe(3); // every show:true field recorded

    // card_events parent_verified event
    expect(cardEvents.recordCardEvent).toHaveBeenCalledTimes(1);
    const ev = cardEvents.recordCardEvent.mock.calls[0][0];
    expect(ev.stage).toBe('parent_verified');
    expect(ev.status).toBe('verified');
    expect(ev.studentId).toBe(WARD);
    expect(ev.clientId).toBe('c1');
    expect(ev.actorId).toBe('u-parent');
    expect(ev.meta.proof_version).toBe(3);
    expect(ev.meta.field_keys).toEqual(['fullName', 'admissionNo', 'className']);

    expect(out.data.verified).toBe(true);
    expect(out.data.studentId).toBe(WARD);
    expect(out.data.proofVersion).toBe(3);
    expect(out.data.by).toEqual({ id: 'u-parent', fullName: null });
  });

  it('narrows the snapshot to the requested fields when fields is provided', async () => {
    mockPool({ wards: [WARD], wardRow: { id: WARD, client_id: 'c1', class_id: 'cls-1' } });
    await service.verifyWard(parentUser, { student_id: WARD, fields: ['fullName'] });
    const insertCall = pool.query.mock.calls.find((c) => String(c[0]).includes('INSERT INTO parent_verifications'));
    const fieldsJson = JSON.parse(insertCall![1][4]);
    expect(fieldsJson.map((f: any) => f.key)).toEqual(['fullName']);
  });

  it('a foreign / garbage ward id → 404 STUDENT_NOT_FOUND (no id oracle), no insert', async () => {
    mockPool({ wards: [WARD] });
    await expect(service.verifyWard(parentUser, { student_id: OTHER })).rejects.toBeInstanceOf(NotFoundException);
    expect(cardEvents.recordCardEvent).not.toHaveBeenCalled();
    const inserts = pool.query.mock.calls.filter((c) => String(c[0]).includes('INSERT INTO parent_verifications'));
    expect(inserts.length).toBe(0);
  });

  it('a non-parent role → 403 (wardIds role gate)', async () => {
    mockPool({ wards: [WARD] });
    const teacher = { sub: 'u-t', role: 'teacher', client: 'c1' } as any;
    await expect(service.verifyWard(teacher, { student_id: WARD })).rejects.toMatchObject({ response: { code: 'ROLE' } });
  });

  // ── GET /parent/wards/:id/verification ────────────────────────────────────
  it('returns the latest verification row for an OWN ward', async () => {
    mockPool({
      wards: [WARD],
      wardRow: { id: WARD, client_id: 'c1', class_id: 'cls-1' },
      parentName: 'Mrs Sharma',
    });
    // override the parent_verifications read
    (pool.query as jest.Mock).mockImplementation((sql: string) => {
      if (sql.includes('SELECT phone FROM users')) return Promise.resolve({ rows: [{ phone: null }] });
      if (sql.includes('SELECT s.id FROM students')) return Promise.resolve({ rows: [{ id: WARD }] });
      if (sql.includes('FROM parent_verifications')) {
        return Promise.resolve({
          rows: [{
            id: 'ver-9', student_id: WARD, parent_user_id: 'u-parent',
            proof_version: 2, fields: [{ key: 'fullName', label: 'Student Name', value: 'Aarav' }],
            note: null, created_at: new Date('2026-12-19T08:00:00Z'), parent_name: 'Mrs Sharma',
          }],
        });
      }
      return Promise.resolve({ rows: [] });
    });

    const out = await service.wardVerification(parentUser, WARD);
    expect(out.data.verified).toBe(true);
    expect(out.data.id).toBe('ver-9');
    expect(out.data.verifiedAt).toEqual(new Date('2026-12-19T08:00:00Z'));
    expect(out.data.by).toEqual({ id: 'u-parent', fullName: 'Mrs Sharma' });
    expect(out.data.proofVersion).toBe(2);
    expect(out.data.fields.length).toBe(1);
  });

  it('a never-confirmed OWN ward → honest {verified:false}, not fabricated', async () => {
    mockPool({ wards: [WARD] });
    const out = await service.wardVerification(parentUser, WARD);
    expect(out.data).toEqual({
      verified: false, studentId: WARD, verifiedAt: null, by: null,
      proofVersion: null, fields: [], note: null,
    });
  });

  it('a foreign ward → 404 (no id oracle)', async () => {
    mockPool({ wards: [WARD] });
    await expect(service.wardVerification(parentUser, OTHER)).rejects.toBeInstanceOf(NotFoundException);
  });
});
