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
    const r = await service.updateComplaintStatus(user, 'x', { status: 'escalated' } as any);
    expect(r.data.status).toBe('escalated');
    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining('UPDATE complaints'),
      ['escalated', 'x', 'c1'],
    );
  });

  it('accepts open, resolved and closed', async () => {
    for (const s of ['open', 'resolved', 'closed']) {
      await service.updateComplaintStatus(user, 'x', { status: s } as any);
    }
    expect(pool.query).toHaveBeenCalledTimes(3);
  });

  it('rejects an unknown status with VALIDATION before any query', async () => {
    await expect(
      service.updateComplaintStatus(user, 'x', { status: 'bogus' } as any),
    ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('rejects a missing status with BadRequestException', async () => {
    await expect(
      service.updateComplaintStatus(user, 'x', {} as any),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(pool.query).not.toHaveBeenCalled();
  });
});
