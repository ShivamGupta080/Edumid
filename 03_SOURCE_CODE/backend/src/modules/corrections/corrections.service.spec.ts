import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { CorrectionsService } from './corrections.service';

/**
 * Corrections module specs (Type-2 reprint source; owner ruling D6=A + design,
 * docs/reprint §2.4 + DB/API spec §3.3). Mock the pg pool and assert on the SQL +
 * params the service issues (same style as reprint/commission specs).
 *
 * Coverage:
 *  • Raise — a student/parent/teacher raises a correction against an on-record
 *    field (old_value shown, new_value filled, evidence attached); the token is
 *    the requester, never a body field; client scope enforced (empty-not-leak).
 *  • Teacher review+approve — CLASS-SCOPED (C24): only a teacher assigned to the
 *    student's class may approve; a non-assigned teacher is denied.
 *  • Final sign-off — ANY of {Principal, VP, Super Principal, Coordinator}, NO
 *    threshold; a teacher cannot sign off; requires teacher approval first.
 *  • Update (C7/C36) — the requester or the reviewing teacher may revise the
 *    corrected data / a revised proof while the request is open.
 *  • Reject — the reviewing teacher rejects with a reason.
 */
describe('CorrectionsService', () => {
  type Handler = (sql: string, params: any[]) => { rows?: any[]; rowCount?: number } | undefined;

  function mockPool(handlers: Handler[] = []) {
    const calls: { sql: string; params: any[] }[] = [];
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      for (const h of handlers) {
        const r = h(sql, params);
        if (r) return { rows: r.rows ?? [], rowCount: r.rowCount ?? (r.rows ? r.rows.length : 0) };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query, calls };
  }

  const principal = { sub: 'user-p', role: 'school_admin', vendor: null, client: 'client-1' };
  const vp = { sub: 'user-vp', role: 'vice_principal', vendor: null, client: 'client-1' };
  const superPrincipal = { sub: 'user-sp', role: 'super_principal', vendor: null, client: 'client-1' };
  const coordinator = { sub: 'user-co', role: 'school_coordinator', vendor: null, client: 'client-1' };
  const teacher = { sub: 'user-t', role: 'teacher', vendor: null, client: 'client-1' };
  const parent = { sub: 'user-parent', role: 'parent', vendor: null, client: 'client-1' };

  /** Load the student (raise) — client/class/project context + on-record name. */
  function studentHandler(opts: { clientId?: string; classId?: string; projectId?: string; name?: string } = {}) {
    return (sql: string) =>
      sql.includes('FROM students s') && sql.includes('JOIN classes') && sql.includes('WHERE s.id =')
        ? {
            rows: [
              {
                id: 'student-1',
                class_id: opts.classId ?? 'class-1',
                project_id: opts.projectId ?? 'project-1',
                client_id: opts.clientId ?? 'client-1',
                full_name: opts.name ?? 'Aarav Sharma',
              },
            ],
          }
        : undefined;
  }

  /** Load a correction row (scoped by the caller's client). */
  function correctionHandler(opts: { status?: string; clientId?: string; teacherId?: string | null; signedOffBy?: string | null; raisedBy?: string; faultParty?: string | null } = {}) {
    return (sql: string) =>
      sql.includes('FROM correction_requests cc') && sql.includes('WHERE cc.id =')
        ? {
            rows: [
              {
                id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012',
                student_id: 'student-1',
                class_id: 'class-1',
                client_id: opts.clientId ?? 'client-1',
                field: 'full_name',
                old_value: 'Aarav Sharma',
                new_value: 'Aarav S Sharma',
                status: opts.status ?? 'pending',
                teacher_id: opts.teacherId ?? null,
                signed_off_by: opts.signedOffBy ?? null,
                raised_by: opts.raisedBy ?? 'user-parent',
                fault_party: opts.faultParty ?? null,
              },
            ],
          }
        : undefined;
  }

  // ── raise ──

  it('raise creates a correction from a client-scoped token: on-record old_value, correct new_value, evidence, pending', async () => {
    const pool = mockPool([
      studentHandler(),
      (sql: string, params: any[]) =>
        sql.includes('INTO correction_requests')
          ? {
              rows: [
                {
                  id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', student_id: 'student-1', class_id: 'class-1', project_id: 'project-1',
                  client_id: 'client-1', field: 'full_name', old_value: params[2], new_value: params[3],
                  evidence_ref: params[4], raised_by: params[5], raised_by_role: params[6],
                  status: 'pending', teacher_id: null, signed_off_by: null,
                },
              ],
            }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.raise(parent, {
      student_id: 'student-1',
      field: 'full_name',
      old_value: 'Aarav Sharma',
      new_value: 'Aarav S Sharma',
      evidence_ref: 'evidence/123.png',
      raised_by_role: 'parent',
    });
    expect(res.data.status).toBe('pending');
    expect(res.data.raised_by).toBe('user-parent'); // requester = VERIFIED token
    expect(res.data.old_value).toBe('Aarav Sharma');
    expect(res.data.new_value).toBe('Aarav S Sharma');
    const ins = pool.calls.find((c) => c.sql.includes('INTO correction_requests'))!;
    expect(ins.params).toContain('client-1'); // client scope stamped server-side
    expect(ins.params).toContain('class-1');
    const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
    expect(audit?.params?.[1]).toBe('create');
  });

  it('raise is denied when the student belongs to another school (empty-not-leak)', async () => {
    const pool = mockPool([studentHandler({ clientId: 'client-OTHER' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(
      svc.raise(principal, { student_id: 'student-1', field: 'full_name', new_value: 'X', raised_by_role: 'parent' }),
    ).rejects.toThrow(NotFoundException);
  });

  // ── item 3: Student/Parent token reachability (do NOT assume 403) ──

  it('a STUDENT can raise a correction (D8 self-service channel — owner default ON); requester is the verified token', async () => {
    const student = { sub: 'user-stu', role: 'student', vendor: null, client: 'client-1' };
    const pool = mockPool([
      studentHandler(),
      (sql: string, params: any[]) =>
        sql.includes('INTO correction_requests')
          ? {
              rows: [
                {
                  id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', student_id: 'student-1', class_id: 'class-1', project_id: 'project-1',
                  client_id: 'client-1', field: 'full_name', old_value: params[2], new_value: params[3],
                  evidence_ref: params[4], raised_by: params[5], raised_by_role: params[6],
                  status: 'pending', teacher_id: null, signed_off_by: null,
                },
              ],
            }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.raise(student as any, {
      student_id: 'student-1',
      field: 'full_name',
      new_value: 'Aarav S Sharma',
      raised_by_role: 'student',
    });
    expect(res.data.status).toBe('pending');
    expect(res.data.raised_by).toBe('user-stu');
  });

  it('Student/Parent cannot teacherApprove or signOff a correction (C24 teacher review + principal sign-off only)', async () => {
    for (const u of [
      { sub: 'user-stu', role: 'student', vendor: null, client: 'client-1' },
      { sub: 'user-parent', role: 'parent', vendor: null, client: 'client-1' },
    ]) {
      const svc = new CorrectionsService(mockPool([]) as any);
      await expect(
        svc.teacherApprove(u as any, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { note: 'x' }),
      ).rejects.toMatchObject({ response: { code: 'TEACHER_APPROVE_NOT_PERMITTED' } });
      await expect(svc.signOff(u as any, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(ForbiddenException);
    }
  });

  // ── teacher review+approve (class-scoped, C24) ──

  it('a teacher assigned to the class approves a pending correction → teacher_approved', async () => {
    const pool = mockPool([
      correctionHandler(),
      (sql: string) => (sql.includes('FROM user_classes') ? { rows: [{ user_id: 'user-t', class_id: 'class-1' }] } : undefined),
      (sql: string, params: any[]) =>
        sql.includes('UPDATE correction_requests') && sql.includes("status = 'teacher_approved'")
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'teacher_approved', teacher_id: params[0], teacher_approved_at: new Date() }] }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.teacherApprove(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { note: 'verified' });
    expect(res.data.status).toBe('teacher_approved');
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE correction_requests'))!;
    expect(upd.params[0]).toBe('user-t'); // reviewer = VERIFIED token
    const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
    expect(audit?.params?.[1]).toBe('teacher.approve');
  });

  it('a teacher NOT assigned to the class cannot approve (C24 class scope)', async () => {
    const pool = mockPool([
      correctionHandler(),
      (sql: string) => (sql.includes('FROM user_classes') ? { rows: [] } : undefined),
    ]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.teacherApprove(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { note: 'x' })).rejects.toThrow(ForbiddenException);
  });

  it('a non-teacher cannot teacher-approve', async () => {
    const pool = mockPool();
    const svc = new CorrectionsService(pool as any);
    await expect(svc.teacherApprove(principal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { note: 'x' })).rejects.toThrow(ForbiddenException);
  });

  // ── Flow B teacher-fault escalation (D1 §20.1 / D9 §20.9) ──

  it('a teacher CANNOT teacher-approve a correction whose fault is the teacher’s (D1: a teacher never approves their own fault)', async () => {
    const pool = mockPool([correctionHandler({ status: 'pending', faultParty: 'teacher' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.teacherApprove(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { note: 'self-approve' })).rejects.toThrow(ForbiddenException);
    // No teacher.approve is written — the correction is NOT approved by the at-fault teacher.
    expect(pool.calls.some((c) => c.sql.includes('UPDATE correction_requests'))).toBe(false);
  });

  it('a teacher-fault correction ESCALATES to a higher authority: Principal/Super Principal signs off directly from pending (D1/D9)', async () => {
    for (const approver of [principal, superPrincipal]) {
      const pool = mockPool([
        correctionHandler({ status: 'pending', faultParty: 'teacher' }),
        (sql: string, params: any[]) =>
          sql.includes('UPDATE correction_requests') && sql.includes("status = 'signed_off'")
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'signed_off', signed_off_by: params[0], signed_off_at: new Date() }] }
            : undefined,
      ]);
      const svc = new CorrectionsService(pool as any);
      const res = await svc.signOff(approver, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');
      expect(res.data.status).toBe('signed_off');
      expect(res.data.signed_off_by).toBe(approver.sub);
      const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
      expect(audit?.params?.[1]).toBe('sign_off');
    }
  });

  it('VP and Coordinator can NO LONGER sign off (TASK-1: they approve teacher-fault corrections only, never final proof sign-off)', async () => {
    for (const approver of [vp, coordinator]) {
      const pool = mockPool([correctionHandler({ status: 'pending', faultParty: 'teacher' })]);
      const svc = new CorrectionsService(pool as any);
      await expect(svc.signOff(approver, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(ForbiddenException);
    }
  });

  it('a teacher still cannot sign off a teacher-fault correction (escalation is to a HIGHER authority only)', async () => {
    const pool = mockPool([correctionHandler({ status: 'pending', faultParty: 'teacher' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.signOff(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(ForbiddenException);
  });

  it('sign-off rejects a garbage (non-UUID) id with 404 CORRECTION_NOT_FOUND BEFORE any pg query (D1/D-08 class: garbage must 404, never 500)', async () => {
    const garbageId = 'not-a-uuid';
    const pool = mockPool([
      // Simulate Postgres: WHERE cc.id = 'not-a-uuid' throws invalid input syntax for type uuid.
      (sql: string, params: any[]) => {
        if (params?.some((p) => p === garbageId)) {
          throw new Error(`invalid input syntax for type uuid: "${garbageId}"`);
        }
        return undefined;
      },
    ]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.signOff(principal, garbageId)).rejects.toThrow(NotFoundException);
    await expect(svc.signOff(principal, garbageId)).rejects.toMatchObject({ response: { code: 'CORRECTION_NOT_FOUND' } });
    // The guard fires before the SQL — pg never sees the garbage id.
    expect(pool.calls.filter((c) => c.params?.includes(garbageId))).toHaveLength(0);
  });

  it('raise records the teacher-fault attribution (fault_party) supplied by the requester', async () => {
    const pool = mockPool([
      studentHandler(),
      (sql: string, params: any[]) =>
        sql.includes('INTO correction_requests')
          ? {
              rows: [
                {
                  id: '8d0e77b2-2c3d-4f4e-8b5c-6d7e8f9a0123', student_id: 'student-1', class_id: 'class-1', project_id: 'project-1',
                  client_id: 'client-1', field: 'full_name', old_value: params[2], new_value: params[3],
                  raised_by: params[5], raised_by_role: 'teacher', fault_party: params[11], status: 'pending',
                },
              ],
            }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.raise(teacher, {
      student_id: 'student-1', field: 'full_name', new_value: 'Aarav S Sharma',
      raised_by_role: 'teacher', fault_party: 'teacher',
    });
    expect(res.data.fault_party).toBe('teacher');
    const ins = pool.calls.find((c) => c.sql.includes('INTO correction_requests'))!;
    expect(ins.params).toContain('teacher'); // fault_party stamped for escalation
  });

  // ── final sign-off (any of the set, no threshold) ──

  it('ANY of {Principal, Super Principal} signs off (no threshold); VP/Coordinator are NOT approvers (TASK-1)', async () => {
    for (const approver of [principal, superPrincipal]) {
      const pool = mockPool([
        correctionHandler({ status: 'teacher_approved', teacherId: 'user-t' }),
        (sql: string, params: any[]) =>
          sql.includes('UPDATE correction_requests') && sql.includes("status = 'signed_off'")
            ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'signed_off', signed_off_by: params[0], signed_off_at: new Date() }] }
            : undefined,
      ]);
      const svc = new CorrectionsService(pool as any);
      const res = await svc.signOff(approver, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012');
      expect(res.data.status).toBe('signed_off');
      const upd = pool.calls.find((c) => c.sql.includes('UPDATE correction_requests'))!;
      expect(upd.params[0]).toBe(approver.sub);
      const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
      expect(audit?.params?.[1]).toBe('sign_off');
    }
  });

  it('a teacher cannot sign off (final approver set excludes teacher)', async () => {
    const pool = mockPool([correctionHandler({ status: 'teacher_approved', teacherId: 'user-t' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.signOff(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(ForbiddenException);
  });

  it('sign-off requires teacher approval first (two-step)', async () => {
    const pool = mockPool([correctionHandler({ status: 'pending' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.signOff(principal, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012')).rejects.toThrow(BadRequestException);
  });

  // ── update (C7/C36 revised proof) ──

  it('the requester or the reviewing teacher may revise the corrected data / a revised proof while open (C7/C36)', async () => {
    const pool = mockPool([
      correctionHandler({ status: 'teacher_approved', teacherId: 'user-t', raisedBy: 'user-parent' }),
      (sql: string, params: any[]) =>
        sql.includes('UPDATE correction_requests') && sql.includes('new_value =')
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'teacher_approved', new_value: params[0], evidence_ref: params[1] }] }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.update(parent, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { new_value: 'Aarav S Sharma', evidence_ref: 'evidence/revised.png' });
    expect(res.data.new_value).toBe('Aarav S Sharma');
    const upd = pool.calls.find((c) => c.sql.includes('UPDATE correction_requests'))!;
    expect(upd.params[1]).toBe('evidence/revised.png');
    const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
    expect(audit?.params?.[1]).toBe('update');
  });

  // ── reject ──

  it('the reviewing teacher rejects with a reason → rejected', async () => {
    const pool = mockPool([
      correctionHandler({ status: 'pending' }),
      (sql: string, params: any[]) =>
        sql.includes('UPDATE correction_requests') && sql.includes("status = 'rejected'")
          ? { rows: [{ id: '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', status: 'rejected', reject_reason: params[0] }] }
          : undefined,
    ]);
    const svc = new CorrectionsService(pool as any);
    const res = await svc.reject(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { reject_reason: 'no evidence' });
    expect(res.data.status).toBe('rejected');
    const audit = pool.calls.find((c) => c.sql.includes('INTO correction_audit'));
    expect(audit?.params?.[1]).toBe('reject');
  });

  it('a rejection requires a reason', async () => {
    const pool = mockPool([correctionHandler({ status: 'pending' })]);
    const svc = new CorrectionsService(pool as any);
    await expect(svc.reject(teacher, '7c9e66a1-1b2d-4e3f-9a4b-5c6d7e8f9012', { reject_reason: '' })).rejects.toThrow(BadRequestException);
  });
});
