import { ForbiddenException } from '@nestjs/common';
import { CorrectionsService } from './corrections.service';

/**
 * P1-3 §20.8 / D8 — parent/student CORRECTION settings gate.
 * When the Principal has turned the correction channel OFF for a role
 * (parent/student), a self-service correction raise is DENIED. Defaults ON
 * (owner-recorded default per C23/C29 + D6=A). Unit-only (pool mocked, B4).
 */
describe('CorrectionsService — parent/student correction settings gate (P1-3)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [{ id: 'cor-1' }], rowCount: 1 };
    });
    return { query, calls };
  }

  const parent = { sub: 'user-parent', role: 'parent', vendor: null, client: 'client-1' };

  const studentHandler = (sql: string) =>
    sql.includes('FROM students s') && sql.includes('JOIN classes') && sql.includes('WHERE s.id =')
      ? { rows: [{ id: 'student-1', class_id: 'class-1', project_id: 'project-1', client_id: 'client-1', full_name: 'Aarav Sharma' }] }
      : undefined;

  const settingsHandler = (enabled: boolean) => (sql: string) =>
    sql.includes('FROM settings')
      ? { rows: [{ value: { enabled } }] }
      : undefined;

  it('DENIES a parent correction raise when parent.correction is OFF', async () => {
    const pool = mockPool([studentHandler, settingsHandler(false)]);
    const service = new CorrectionsService(pool as any);
    await expect(
      service.raise(parent as any, {
        student_id: 'student-1', field: 'date_of_birth', new_value: '2010-01-02',
        reason: 'Typo', evidence: { type: 'none' },
      } as any),
    ).rejects.toMatchObject({ response: { code: 'CORRECTION_DISABLED' } });
  });

  it('ALLOWS a parent correction raise when the setting is ON (default)', async () => {
    const pool = mockPool([studentHandler, settingsHandler(true)]);
    const service = new CorrectionsService(pool as any);
    const r = await service.raise(parent as any, {
      student_id: 'student-1', field: 'date_of_birth', new_value: '2010-01-02',
      reason: 'Typo', evidence: { type: 'none' },
    } as any);
    expect(r.data.id).toBeTruthy();
  });
});