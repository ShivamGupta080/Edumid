import { BadRequestException, NotImplementedException } from '@nestjs/common';
import { TeacherService } from './teacher.service';

/**
 * Teacher dashboard / notices / attendance specs — mock the pg pool and assert
 * on the SQL + the delegated write path (same style as attendance.service.spec).
 * No live DB: these tests prove scoping and honest gaps, not data.
 */
describe('TeacherService (home · notices · attendance · marks)', () => {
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
  const CLASS_A = 'aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa';
  const CLASS_B = 'bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb';

  function build(pool: any, bulkMark: jest.Mock = jest.fn(async () => ({ data: { marked: 1 } }))) {
    const notif = { list: jest.fn(async () => ({ data: { unread: 2, notifications: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }, { id: 'n4' }] } })) };
    const attendance = { bulkMark };
    const formSettings = { entityDoc: jest.fn(async () => ({ doc: { entity: 'students', tab: 'student', admissionMode: 'auto', fields: [], custom: [] }, updatedAt: null })) };
    const svc = new TeacherService(pool as any, notif as any, attendance as any, formSettings as any);
    return { svc, notif, attendance, bulkMark };
  }

  describe('home', () => {
    it('composes real aggregates over the assigned classes and keeps the deadline honest', async () => {
      const { svc } = build(mockPool());
      jest.spyOn(svc, 'profile').mockResolvedValue({ data: { fullName: 'Priya Nair' } } as any);
      jest.spyOn(svc, 'classes').mockResolvedValue({
        data: [
          { id: CLASS_A, total: 2, attendance: 'Pending' },
          { id: CLASS_B, total: 1, attendance: 'Completed' },
        ],
      } as any);
      jest.spyOn(svc, 'reports').mockResolvedValue({
        data: { studentsInScope: 3, missingPhotos: 1, unverified: 2, proofsPending: 1, correctionsPending: 4 },
      } as any);
      jest.spyOn(svc, 'timetable').mockResolvedValue({ data: [] } as any);
      jest.spyOn(svc, 'notifications').mockResolvedValue({
        data: { unread: 7, notifications: [{ id: 'n1' }, { id: 'n2' }, { id: 'n3' }, { id: 'n4' }] },
      } as any);

      const res: any = await svc.home(teacher);

      expect(res.data.teacher.fullName).toBe('Priya Nair');
      // 1 of 2 classes marked today → 50%, 1 pending.
      expect(res.data.dayProgress).toEqual({ done: 1, total: 2, pct: 50, attendancePending: 1 });
      expect(res.data.stats.assignedStudents).toBe(3);
      expect(res.data.stats.attendancePending).toBe(1);
      expect(res.data.stats.correctionRequests).toBe(4);
      expect(res.data.stats.projectDeadlineDays).toBeNull();
      expect(res.data.notifications).toHaveLength(3); // prototype shows the top 3
      expect(res.meta.unread).toBe(7);
      expect(res.meta.timetableReason).toBe('no-timetable-rows');
      expect(res.meta.deadlineReason).toBe('no-deadline-table');
    });

    it('reports no assigned classes honestly instead of a fake dashboard', async () => {
      const { svc } = build(mockPool());
      jest.spyOn(svc, 'profile').mockResolvedValue({ data: {} } as any);
      jest.spyOn(svc, 'classes').mockResolvedValue({ data: [] } as any);
      jest.spyOn(svc, 'reports').mockResolvedValue({ data: { studentsInScope: 0 } } as any);
      jest.spyOn(svc, 'timetable').mockResolvedValue({ data: [] } as any);
      jest.spyOn(svc, 'notifications').mockResolvedValue({ data: { unread: 0, notifications: [] } } as any);

      const res: any = await svc.home(teacher);
      expect(res.meta.available).toBe(false);
      expect(res.data.dayProgress.pct).toBe(0);
      expect(res.data.classes).toEqual([]);
    });
  });

  describe('notices', () => {
    it('reads the own-school broadcast only (client-scoped, no per-class target columns)', async () => {
      const pool = mockPool([
        (sql) => (sql.includes('FROM user_classes') ? { rows: [{ class_id: CLASS_A }, { class_id: CLASS_B }] } : undefined),
        (sql) =>
          sql.includes('FROM notices')
            ? { rows: [{ id: 'nt1', title: 'Annual Day', body: 'b', created_at: '2026-12-20T09:00:00Z' }] }
            : undefined,
      ]);
      const { svc } = build(pool);

      const res: any = await svc.notices(teacher);

      const noticesCall = pool.calls.find((c) => c.sql.includes('FROM notices'))!;
      // The `notices` table has NO target_scope/target_ids columns — the query
      // must be the real-schema own-school broadcast, never the 500-causing
      // per-class overlap that referenced missing columns.
      expect(noticesCall.sql).not.toContain('target_scope');
      expect(noticesCall.sql).toContain('n.client_id = $1');
      expect(noticesCall.sql).toContain('n.deleted_at IS NULL');
      expect(noticesCall.params[0]).toBe('client-1');
      expect(noticesCall.params.length).toBe(1);
      expect(res.data[0].title).toBe('Annual Day');
      expect(res.data[0].targetScope).toBe('full_school');
      expect(res.data[0].targetIds).toEqual([]);
    });
  });

  describe('markAttendance', () => {
    it("maps the prototype's P/Lt codes onto stored states and delegates to bulkMark", async () => {
      const { svc, bulkMark } = build(mockPool());
      const res: any = await svc.markAttendance(teacher, {
        class_id: CLASS_A,
        date: '2026-12-22',
        attendance: { 'student-1': 'P', 'student-2': 'Lt' },
      });

      const dto = bulkMark.mock.calls[0][1];
      expect(dto.class_id).toBe(CLASS_A);
      expect(dto.att_date).toBe('2026-12-22');
      expect(dto.marks).toEqual([
        { student_id: 'student-1', status: 'present' },
        { student_id: 'student-2', status: 'late' },
      ]);
      expect(res.data.marked).toBe(1);
    });

    it('also accepts the canonical marks[] payload', async () => {
      const { svc, bulkMark } = build(mockPool());
      await svc.markAttendance(teacher, {
        class_id: CLASS_A,
        att_date: '2026-12-22',
        marks: [{ student_id: 'student-9', status: 'absent' }],
      });
      expect(bulkMark.mock.calls[0][1].marks).toEqual([{ student_id: 'student-9', status: 'absent' }]);
    });

    it("rejects the prototype's Leave instead of storing it as late/absent", async () => {
      const { svc, bulkMark } = build(mockPool());
      await expect(
        svc.markAttendance(teacher, { class_id: CLASS_A, date: '2026-12-22', attendance: { 'student-1': 'L' } }),
      ).rejects.toMatchObject({ response: { code: 'ATTENDANCE_STATUS_UNSUPPORTED' } });
      expect(bulkMark).not.toHaveBeenCalled();
    });

    it('validates class_id, date and a non-empty map before any write', async () => {
      const { svc, bulkMark } = build(mockPool());
      await expect(svc.markAttendance(teacher, { date: '2026-12-22', attendance: { s: 'P' } })).rejects.toThrow(
        BadRequestException,
      );
      await expect(
        svc.markAttendance(teacher, { class_id: CLASS_A, date: '22-12-2026', attendance: { s: 'P' } }),
      ).rejects.toThrow(BadRequestException);
      await expect(svc.markAttendance(teacher, { class_id: CLASS_A, date: '2026-12-22', attendance: {} })).rejects.toThrow(
        BadRequestException,
      );
      expect(bulkMark).not.toHaveBeenCalled();
    });

    it('propagates the C16 assignment rejection from bulkMark (no class check bypass)', async () => {
      const bulkMark = jest.fn(async () => {
        throw new BadRequestException({ code: 'CLASS_NOT_ASSIGNED' });
      });
      const { svc } = build(mockPool(), bulkMark as any);
      await expect(
        svc.markAttendance(teacher, { class_id: CLASS_B, date: '2026-12-22', attendance: { s: 'P' } }),
      ).rejects.toMatchObject({ response: { code: 'CLASS_NOT_ASSIGNED' } });
    });
  });

  describe('marks', () => {
    it('answers 501 with a reason — no marks table exists, nothing is written', async () => {
      const { svc } = build(mockPool());
      await expect(
        svc.saveMarks(teacher, { student_id: 'student-1', subject: 'Maths', marks: 90, max_marks: 100 }),
      ).rejects.toBeInstanceOf(NotImplementedException);
    });
  });

  describe('wards', () => {
    it('is the class-scoped roster, named for the teacher app', async () => {
      const { svc } = build(mockPool());
      jest.spyOn(svc, 'students').mockResolvedValue({ data: [{ id: 's1' }] } as any);
      const res: any = await svc.wards(teacher);
      expect(res.data).toEqual([{ id: 's1' }]);
      expect(res.meta.aliasOf).toBe('/teacher/students');
      expect(res.meta.available).toBe(true);
    });
  });
});
