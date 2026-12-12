import { BadRequestException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';

/**
 * P-111 — complaints lifecycle status validation (C37/C44).
 * Locks the allowed status set: open / resolved / closed / escalated.
 * `escalated` was added because the app's Escalate button sent status='escalated'
 * but the service previously accepted only open/resolved/closed → Escalate 400'd.
 * Unit-only: pool mocked, no live DB (B4).
 */
describe('SchoolDataService — complaints status validation (P-111)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };

  const user = { id: 'u1', role: 'school_admin', clientId: 'c1' } as any;
  const CID = '22222222-2222-4222-8222-222222222222'; // D-12 UUID-format :id

  beforeEach(() => {
    pool = {
      query: jest.fn().mockImplementation((_sql: string, params: unknown[]) => ({
        rows: [
          { id: 'x', subject: 's', detail: 'd', status: params[0], created_at: new Date() },
        ],
      })),
    };
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('accepts escalated (SLA) — no VALIDATION throw (was 400 before P-111)', async () => {
    const r = await service.updateComplaintStatus(user, CID, { status: 'escalated' } as any);
    expect(r.data.status).toBe('escalated');
    // P1-6 cross-campus: the complaint is scoped to the caller's allowed campus
    // SET (client_id = ANY($3::uuid[])); a single-campus caller resolves to ['c1'].
    const call = pool.query.mock.calls.find((c: any[]) => c[0].includes('UPDATE complaints'));
    expect(call).toBeDefined();
    // P1-6 cross-campus: the complaint is scoped to the caller's allowed campus
    // SET (client_id = ANY($3::uuid[])); a single-campus caller resolves to ['c1'].
    expect(call[0]).toContain('client_id = ANY($3::uuid[])');
    expect(call[1]).toEqual(['escalated', CID, ['c1']]);
  });

  it('accepts open, resolved and closed', async () => {
    for (const s of ['open', 'resolved', 'closed']) {
      await service.updateComplaintStatus(user, CID, { status: s } as any);
    }
    expect(pool.query).toHaveBeenCalledTimes(3);
  });

  it('rejects an unknown status with VALIDATION before any query', async () => {
    await expect(
      service.updateComplaintStatus(user, CID, { status: 'bogus' } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a missing status with BadRequestException', async () => {
    await expect(
      service.updateComplaintStatus(user, CID, {} as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});

/**
 * Regression guard for the overview class count (was hardcoded 0).
 * `overview()` must return the real active-class count for the caller's
 * school (project-scoped, deleted excluded) — never a fabricated 0.
 */
describe('SchoolDataService — overview class count (not hardcoded 0)', () => {
  let service: SchoolDataService;
  let pool: { query: jest.Mock };

  const user = { id: 'u1', role: 'school_admin', clientId: 'c1' } as any;
  const CID = '22222222-2222-4222-8222-222222222222'; // D-12 UUID-format :id

  beforeEach(() => {
    pool = { query: jest.fn() };
    // Satisfy the queries in overview() order: school row, then Promise.all
    // (students, staff, classes, pendingProofs, principal).
    pool.query
      .mockResolvedValueOnce({ rows: [{ id: 'c1', name: 'Demo', school_code: 'DEMO100' }] })
      .mockResolvedValueOnce({ rows: [{ n: 13 }] })        // students
      .mockResolvedValueOnce({ rows: [{ n: 3 }] })         // staff
      .mockResolvedValueOnce({ rows: [{ n: 4 }] })         // classes  ← the fix
      .mockResolvedValueOnce({ rows: [{ n: 0 }] })         // pendingProofs
      .mockResolvedValueOnce({ rows: [{ full_name: 'Rajesh' }] }); // principal
    service = new SchoolDataService(pool as unknown as Pool);
    (service as any).resolveClient = jest.fn().mockResolvedValue('c1');
  });

  it('returns the real classes count, not 0', async () => {
    const r = await service.overview(user as any);
    expect(r.data.counts.classes).toBe(4);
  });

  it('counts classes with the same project-scoped, deleted-excluded query as classes()', async () => {
    await service.overview(user as any);
    const classQuery = pool.query.mock.calls
      .map((c) => c[0] as string)
      .find((q) => q.includes('FROM classes c'));
    expect(classQuery).toBeDefined();
    expect(classQuery).toContain('JOIN projects p ON p.id = c.project_id');
    // P1-6 cross-campus: campus scoping is a SET filter (p.client_id = ANY($1::uuid[])),
    // not a single-campus `p.client_id = $1`. Same project-scope, deleted-excluded semantics.
    expect(classQuery).toContain('p.client_id = ANY($1::uuid[])');
    expect(classQuery).toContain('c.deleted_at IS NULL');
    expect(classQuery).toContain('p.deleted_at IS NULL');
  });

  it('defaults classes to 0 only when the query returns no row', async () => {
    pool.query
      .mockReset()
      .mockResolvedValueOnce({ rows: [{ id: 'c1', name: 'Demo', school_code: 'DEMO100' }] })
      .mockResolvedValueOnce({ rows: [{ n: 13 }] })
      .mockResolvedValueOnce({ rows: [{ n: 3 }] })
      .mockResolvedValueOnce({ rows: [] })                 // classes: no rows
      .mockResolvedValueOnce({ rows: [{ n: 0 }] })
      .mockResolvedValueOnce({ rows: [{ full_name: 'Rajesh' }] });
    const r = await service.overview(user as any);
    expect(r.data.counts.classes).toBe(0);
  });
});
