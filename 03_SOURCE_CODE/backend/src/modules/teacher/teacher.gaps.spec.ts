import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TeacherService } from './teacher.service';

/**
 * Teacher backend gaps (Step 2) — class-scoped reprint decision (C25) and the
 * card-delivery read. Mock the pg pool and assert on the SQL + scoping, the
 * same style as teacher.home.spec.ts. No live DB: these prove the class scope,
 * the decision state machine and the honest delivery derivation.
 */
describe('TeacherService (reprint decision · card deliveries)', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[] } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rows ? r.rows.length : 0 };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const teacher = { sub: 'user-1', role: 'teacher', vendor: null, client: 'client-1' } as any;
  const REPRINT = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
  const REPRINT_OTHER = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';
  const PROJECT = 'cccccccc-3333-4333-8333-cccccccccccc';
  const STUDENT = 'dddddddd-4444-4444-8444-dddddddddddd';
  const STUDENT_OTHER = 'dddddddd-4444-4444-8444-ddddddddeeee'; // not in caller's classes
  const CLASS_A = 'eeeeeeee-5555-4555-8555-eeeeeeeeeeee';

  function build(pool: any) {
    const notif = { list: jest.fn(async () => ({ data: { unread: 0, notifications: [] } })) };
    const attendance = { bulkMark: jest.fn() };
    const formSettings = { entityDoc: jest.fn(async () => ({ doc: { entity: 'students', tab: 'student', admissionMode: 'auto', fields: [], custom: [] }, updatedAt: null })) };
    return { svc: new TeacherService(pool as any, notif as any, attendance as any, formSettings as any) };
  }

  describe('decideReprint', () => {
    it('approves a pending class-scoped reprint: sets approved + school_approved_by/at and audits', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM reprint_requests') && sql.includes('JOIN user_classes')
            ? {
                rows: [
                  {
                    id: REPRINT,
                    project_id: PROJECT,
                    original_student_id: STUDENT,
                    status: 'pending',
                    reason: 'lost_damaged',
                    quantity: 1,
                    request_channel: 'app',
                    created_at: '2026-12-22T10:00:00Z',
                  },
                ],
              }
            : undefined,
        (sql) =>
          sql.includes('UPDATE reprint_requests') && sql.includes('school_approved_at')
            ? {
                rows: [
                  {
                    id: REPRINT,
                    project_id: PROJECT,
                    status: 'approved',
                    school_approved_by: 'user-1',
                    school_approved_at: '2026-12-22T12:00:00Z',
                    reject_reason: null,
                    reason: 'lost_damaged',
                    quantity: 1,
                    created_at: '2026-12-22T10:00:00Z',
                  },
                ],
              }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.decideReprint(teacher, REPRINT, { decision: 'approve' });

      expect(res.data.status).toBe('approved');
      expect(res.data.schoolApprovedBy).toBe('user-1');
      // The scope query must carry client + teacher assignment.
      const scope = pool.calls.find((c) => c.sql.includes('FROM reprint_requests'))!;
      expect(scope.params[0]).toBe(REPRINT);
      expect(scope.params[1]).toBe('client-1');
      expect(scope.params[2]).toBe('user-1');
      // Audit row appended.
      const audit = pool.calls.find((c) => c.sql.includes('INSERT INTO reprint_audit'))!;
      expect(audit.params[0]).toBe(REPRINT);
      expect(audit.params[1]).toBe('teacher.decision');
      expect(audit.params[4]).toBe('approved');
    });

    it('rejects a pending class-scoped reprint with a reason and audits', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM reprint_requests') && sql.includes('JOIN user_classes')
            ? {
                rows: [
                  {
                    id: REPRINT,
                    project_id: PROJECT,
                    original_student_id: STUDENT,
                    status: 'pending',
                    reason: 'changed_photo',
                    quantity: 1,
                    request_channel: 'app',
                    created_at: '2026-12-22T10:00:00Z',
                  },
                ],
              }
            : undefined,
        (sql) =>
          sql.includes('UPDATE reprint_requests') && sql.includes("status = 'rejected'")
            ? {
                rows: [
                  {
                    id: REPRINT,
                    project_id: PROJECT,
                    status: 'rejected',
                    reject_reason: 'duplicate card, will re-request',
                    created_at: '2026-12-22T10:00:00Z',
                  },
                ],
              }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.decideReprint(teacher, REPRINT, {
        decision: 'reject',
        note: 'duplicate card, will re-request',
      });

      expect(res.data.status).toBe('rejected');
      const upd = pool.calls.find((c) => c.sql.includes("status = 'rejected'"))!;
      expect(upd.params[0]).toBe('duplicate card, will re-request');
      const audit = pool.calls.find((c) => c.sql.includes('INSERT INTO reprint_audit'))!;
      expect(audit.params[4]).toBe('rejected');
    });

    it('rejects an unknown decision with INVALID_DECISION', async () => {
      const { svc } = build(mockPool());
      await expect(svc.decideReprint(teacher, REPRINT, { decision: 'maybe' })).rejects.toMatchObject({
        response: { code: 'INVALID_DECISION' },
      });
    });

    it('404s a garbage id before any query (no id oracle)', async () => {
      const pool = mockPool();
      const { svc } = build(pool);
      await expect(svc.decideReprint(teacher, 'not-a-uuid', { decision: 'approve' })).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(pool.calls.length).toBe(0);
    });

    it('404s a reprint whose student is NOT in the caller assigned classes (class scope)', async () => {
      const pool = mockPool(); // no rows → 0 rows from the scope SELECT
      const { svc } = build(pool);
      await expect(
        svc.decideReprint(teacher, REPRINT_OTHER, { decision: 'approve' }),
      ).rejects.toMatchObject({ response: { code: 'REPRINT_NOT_FOUND' } });
    });

    it('400s a reprint that is already decided', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM reprint_requests') && sql.includes('JOIN user_classes')
            ? {
                rows: [
                  {
                    id: REPRINT,
                    project_id: PROJECT,
                    original_student_id: STUDENT,
                    status: 'approved',
                    reason: 'lost_damaged',
                    quantity: 1,
                    created_at: '2026-12-22T10:00:00Z',
                  },
                ],
              }
            : undefined,
      ]);
      const { svc } = build(pool);
      await expect(svc.decideReprint(teacher, REPRINT, { decision: 'approve' })).rejects.toMatchObject({
        response: { code: 'ALREADY_DECIDED' },
      });
    });
  });

  describe('cardDeliveries', () => {
    it('derives the delivery state per student from card_events, scoped to the assigned classes', async () => {
      const pool = mockPool([
        (sql) =>
          sql.includes('FROM students') && sql.includes('JOIN user_classes')
            ? {
                rows: [
                  {
                    id: STUDENT,
                    full_name: 'PRIYANSHU SHAKYA',
                    admission_no: 'ADM001',
                    class_id: CLASS_A,
                    class_name: 'Class 6-A',
                    sent_at: '2026-12-18T09:00:00Z',
                    received_at: null,
                  },
                  {
                    id: REPRINT_OTHER,
                    full_name: 'ALIYA',
                    admission_no: 'ADM002',
                    class_id: CLASS_A,
                    class_name: 'Class 6-A',
                    sent_at: '2026-12-18T09:00:00Z',
                    received_at: '2026-12-20T11:00:00Z',
                  },
                ],
              }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.cardDeliveries(teacher);

      expect(res.data).toHaveLength(2);
      expect(res.data[0].deliveryStatus).toBe('sent');
      expect(res.data[1].deliveryStatus).toBe('received');
      expect(res.data[1].receivedAt).toBe('2026-12-20T11:00:00Z');
      const call = pool.calls.find((c) => c.sql.includes('FROM students'))!;
      expect(call.params[0]).toBe('user-1');
      expect(call.params[1]).toBe('client-1');
      expect(res.meta.available).toBe(true);
    });

    it('answers an honest empty for a teacher with no assigned-class students', async () => {
      const pool = mockPool();
      const { svc } = build(pool);
      const res: any = await svc.cardDeliveries(teacher);
      expect(res.data).toEqual([]);
      expect(res.meta.available).toBe(false);
    });
  });

  describe('verifyStudent', () => {
    const scoped = (sql: string) =>
      sql.includes('FROM students') && sql.includes('JOIN user_classes') && sql.includes('WHERE s.id = $1');
    const updatedRow = {
      id: STUDENT,
      full_name: 'PRIYANSHU SHAKYA',
      verified_at: '2026-12-28T10:00:00Z',
      verification_verdict: 'verified',
      verification_note: 'All fields match the birth certificate',
      verification_by: 'user-1',
    };

    it('records a verified verdict: sets verified_at + note + by, returns the saved row', async () => {
      const pool = mockPool([
        (sql) => (scoped(sql) ? { rows: [{ id: STUDENT, class_id: CLASS_A }] } : undefined),
        (sql) =>
          sql.includes('UPDATE students') && sql.includes('verification_verdict')
            ? { rows: [updatedRow] }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.verifyStudent(teacher, STUDENT, {
        verdict: 'verified',
        note: 'All fields match the birth certificate',
      });

      expect(res.data).toMatchObject(updatedRow);
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE students'))!;
      expect(upd.params[1]).toBe('verified');
      expect(upd.params[2]).toBe('All fields match the birth certificate');
      expect(upd.params[3]).toBe('user-1');
      expect(upd.params[4]).toBe('verified');
      expect(upd.params[5]).toBe('client-1');
    });

    it('records needs_fix without touching verified_at (student stays in the queue)', async () => {
      const pool = mockPool([
        (sql) => (scoped(sql) ? { rows: [{ id: STUDENT, class_id: CLASS_A }] } : undefined),
        (sql) => (sql.includes('UPDATE students') ? { rows: [{ ...updatedRow, verification_verdict: 'needs_fix', verified_at: null }] } : undefined),
      ]);
      const { svc } = build(pool);

      const res: any = await svc.verifyStudent(teacher, STUDENT, { verdict: 'needs_fix', note: 'DOB looks wrong' });
      expect(res.data.verification_verdict).toBe('needs_fix');
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE students'))!;
      expect(upd.params[1]).toBe('needs_fix');
      expect(upd.params[4]).toBe('needs_fix');
    });

    it('records a rejected verdict with a note', async () => {
      const pool = mockPool([
        (sql) => (scoped(sql) ? { rows: [{ id: STUDENT, class_id: CLASS_A }] } : undefined),
        (sql) => (sql.includes('UPDATE students') ? { rows: [{ ...updatedRow, verification_verdict: 'rejected', verified_at: null }] } : undefined),
      ]);
      const { svc } = build(pool);

      const res: any = await svc.verifyStudent(teacher, STUDENT, { verdict: 'rejected', note: 'Photo is blurry' });
      expect(res.data.verification_verdict).toBe('rejected');
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE students'))!;
      expect(upd.params[2]).toBe('Photo is blurry');
      expect(upd.params[4]).toBe('rejected');
    });

    it('defaults a MISSING verdict to verified (the app\\u2019s one-tap Verify sends an empty body, api.dart teacherVerifyStudent)', async () => {
      const pool = mockPool([
        (sql) => (scoped(sql) ? { rows: [{ id: STUDENT, class_id: CLASS_A }] } : undefined),
        (sql) =>
          sql.includes('UPDATE students') && sql.includes('verification_verdict')
            ? { rows: [{ ...updatedRow, verification_verdict: 'verified' }] }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.verifyStudent(teacher, STUDENT, {} as any);
      expect(res.data.verification_verdict).toBe('verified');
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE students'))!;
      expect(upd.params[1]).toBe('verified'); // verification_verdict column
      expect(upd.params[4]).toBe('verified'); // CASE WHEN $5 = 'verified' gate
      expect(upd.params[5]).toBe('client-1'); // tenant guard
    });

    it('still rejects an INVALID verdict with VALIDATION and writes nothing', async () => {
      const pool = mockPool();
      const { svc } = build(pool);
      await expect(svc.verifyStudent(teacher, STUDENT, { verdict: 'maybe' } as any)).rejects.toMatchObject({
        response: { code: 'VALIDATION' },
      });
      expect(pool.calls.length).toBe(0);
    });

    it('404s a student outside the caller\u2019s assigned classes before any write', async () => {
      const pool = mockPool(); // no rows -> scopedStudent 404s before any write
      const { svc } = build(pool);
      await expect(svc.verifyStudent(teacher, STUDENT_OTHER, { verdict: 'verified' })).rejects.toMatchObject({
        response: { code: 'STUDENT_NOT_FOUND' },
      });
      expect(pool.calls.some((c) => c.sql.includes('UPDATE students'))).toBe(false);
    });
  });
});
