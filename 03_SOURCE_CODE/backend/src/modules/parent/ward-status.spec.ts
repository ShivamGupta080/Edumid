import { Pool } from 'pg';
import { proofStatusLabel, wardRelation, wardStatuses } from './ward-status';

/**
 * Parent-ward status projection — owner ruling 2026-12-21 (prototype wins).
 *
 * The parent app's hero sub-line (`relation`) and the ID Card Status pills
 * (`photoStatus` / `studentDataStatus` / `proofStatus` / `idCardStatus`) are
 * pinned here: every label is derived from a real row, and a ward with no
 * photo / no proof yields the honest early step (never a sample value).
 */
describe('ward-status — parent ward relation + photo/proof/id-card labels', () => {
  const WARD = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
  const CLASS = 'c221f773-b58c-45c6-b880-085037bc0dd9';

  // ── relation ──────────────────────────────────────────────────────────────
  it('relation: the parent name matching the primary guardian → Father / Guardian 1', () => {
    expect(wardRelation('Rakesh Sharma', { guardian: 'Rakesh Sharma' })).toBe('Father / Guardian 1');
    expect(wardRelation('  rakesh   sharma ', { fatherName: 'Rakesh Sharma' })).toBe('Father / Guardian 1');
  });

  it('relation: the parent name matching motherName → Mother / Guardian 2', () => {
    expect(wardRelation('Priya Sharma', { guardian: 'Rakesh Sharma', motherName: 'Priya Sharma' }))
      .toBe('Mother / Guardian 2');
  });

  it('relation: no name match but the ward HAS guardian slots → the primary-guardian slot', () => {
    expect(wardRelation('Parent Demo', { guardian: 'Rakesh Sharma' })).toBe('Father / Guardian 1');
    expect(wardRelation('Parent Demo', { motherName: 'Priya Sharma' })).toBe('Mother / Guardian 2');
  });

  it('relation: an explicit school-managed value wins verbatim', () => {
    expect(wardRelation('Anyone', { guardian: 'Rakesh Sharma' }, { parent_relation: 'Uncle / Guardian' }))
      .toBe('Uncle / Guardian');
    expect(wardRelation('Anyone', { parentRelation: 'Local Guardian' })).toBe('Local Guardian');
  });

  it('relation: a ward with NO guardian information is honest null (renders "—")', () => {
    expect(wardRelation('Parent Demo', {})).toBeNull();
    expect(wardRelation(null, null, null)).toBeNull();
  });

  // ── proof label mapping ───────────────────────────────────────────────────
  it('proofStatusLabel maps the stored proof states to the prototype vocabulary', () => {
    expect(proofStatusLabel('review')).toBe('Ready for Review');
    expect(proofStatusLabel('approved')).toBe('Approved');
    expect(proofStatusLabel('changes_requested')).toBe('Changes Requested');
    expect(proofStatusLabel('draft')).toBe('Draft');
    expect(proofStatusLabel(null)).toBeNull();
  });

  // ── per-ward statuses ─────────────────────────────────────────────────────
  function mockPool(opts: { photo?: any; proofs?: any[]; events?: any[] } = {}) {
    return {
      query: jest.fn().mockImplementation((sql: string) => {
        if (sql.includes('JOIN photo_assets')) {
          return Promise.resolve({ rows: opts.photo ? [opts.photo] : [] });
        }
        if (sql.includes('FROM proofs p')) return Promise.resolve({ rows: opts.proofs ?? [] });
        if (sql.includes('FROM card_events')) return Promise.resolve({ rows: opts.events ?? [] });
        return Promise.resolve({ rows: [] });
      }),
    };
  }

  const forms = (missing: string[] = []) => ({
    buildStudentCardPayload: jest.fn().mockResolvedValue({ missingRequired: missing }),
  }) as any;

  const ward = (extra: Record<string, any> = {}) => ({
    id: WARD,
    class_id: CLASS,
    profile: { guardian: 'Rakesh Sharma', dob: '2010-04-12' },
    custom_fields: {},
    print_release_status: 'not_sent',
    ...extra,
  });

  it('photo present → Captured (+ public url); no photo → Pending / Photo Pending', async () => {
    const withPhoto = mockPool({ photo: { url: '/media/a.jpg', id: 'pa1' } });
    const a = await wardStatuses(withPhoto as unknown as Pool, 'c1', [ward()], forms(), 'Parent Demo');
    expect(a.get(WARD)).toMatchObject({
      relation: 'Father / Guardian 1', hasPhoto: true, photoStatus: 'Captured', idCardStatus: 'Photo Captured',
    });

    const noPhoto = mockPool();
    const b = await wardStatuses(noPhoto as unknown as Pool, 'c1', [ward()], forms(), 'Parent Demo');
    expect(b.get(WARD)).toMatchObject({ hasPhoto: false, photoStatus: 'Pending', idCardStatus: 'Photo Pending' });
  });

  it('a proof in review → proofStatus Ready for Review + idCardStatus Proof Ready', async () => {
    const pool = mockPool({
      photo: { url: '/media/a.jpg', id: 'pa1' },
      proofs: [{ class_id: CLASS, version: 2, status: 'review', created_at: '2026-12-20T10:00:00Z' }],
    });
    const res = await wardStatuses(pool as unknown as Pool, 'c1', [ward()], forms(), 'Parent Demo');
    expect(res.get(WARD)).toMatchObject({
      proofStatus: 'Ready for Review', proofVersion: 2, idCardStatus: 'Proof Ready',
      proofUpdatedAt: '2026-12-20T10:00:00.000Z',
    });
  });

  it('an approved proof + print_release_status sent → Printing; a delivered card_event → Delivered', async () => {
    const proofs = [{ class_id: CLASS, version: 3, status: 'approved', created_at: '2026-12-20T10:00:00Z' }];
    const printing = mockPool({ photo: { url: '/media/a.jpg', id: 'pa1' }, proofs });
    const p = await wardStatuses(
      printing as unknown as Pool, 'c1',
      [ward({ print_release_status: 'sent' })], forms(), 'Parent Demo',
    );
    expect(p.get(WARD)).toMatchObject({ proofStatus: 'Approved', idCardStatus: 'Printing' });

    const delivered = mockPool({
      photo: { url: '/media/a.jpg', id: 'pa1' }, proofs,
      events: [{ student_id: WARD, stage: 'delivery', status: 'delivered', created_at: '2026-12-21T09:00:00Z' }],
    });
    const d = await wardStatuses(
      delivered as unknown as Pool, 'c1',
      [ward({ print_release_status: 'sent' })], forms(), 'Parent Demo',
    );
    expect(d.get(WARD)).toMatchObject({ idCardStatus: 'Delivered' });
  });

  it('studentDataStatus comes from Form Settings: no missingRequired → Complete, else Incomplete', async () => {
    const pool = mockPool({ photo: { url: '/media/a.jpg', id: 'pa1' } });
    const ok = await wardStatuses(pool as unknown as Pool, 'c1', [ward()], forms([]), 'Parent Demo');
    expect(ok.get(WARD)?.studentDataStatus).toBe('Complete');

    const incomplete = await wardStatuses(pool as unknown as Pool, 'c1', [ward()], forms(['dob']), 'Parent Demo');
    expect(incomplete.get(WARD)?.studentDataStatus).toBe('Incomplete');
  });

  it('a ward with NO class never fabricates a proof (honest null)', async () => {
    const pool = mockPool({ photo: { url: '/media/a.jpg', id: 'pa1' } });
    const res = await wardStatuses(
      pool as unknown as Pool, 'c1', [ward({ class_id: null })], forms(), 'Parent Demo',
    );
    expect(res.get(WARD)).toMatchObject({ proofStatus: null, proofVersion: null, idCardStatus: 'Photo Captured' });
  });
});
