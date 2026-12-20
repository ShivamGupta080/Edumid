import { ForbiddenException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';

/**
 * OWNER AUDIT 2026-12-20 — P0-1 (security): `GET /school/students/:id/card-payload`
 * and `.../card-events` served the FULL Form Settings payload (parent phone,
 * mother mobile, address, Aadhaar) to a TEACHER for a student in ANOTHER class.
 * A class teacher is limited to the classes in their own `user_classes`
 * (matrix §6); the school-office roles stay school-wide.
 *
 * Pins:
 *  • teacher + own-class student      → 200 with the real field values;
 *  • teacher + other-class student    → 403 CLASS_SCOPE (no PII leak);
 *  • principal + any class            → 200 (school-wide authority);
 *  • the class gate also covers card-events (same per-student history).
 */
describe('card-payload / card-events teacher class-scope (P0-1)', () => {
  const CID = '11111111-1111-4111-8111-111111111111';
  const UID = '44444444-4444-4444-8444-444444444444';
  const SID_A = '22222222-2222-4222-8222-222222222222'; // Class 10-A (teacher's own)
  const SID_B = '33333333-3333-4333-8333-333333333333'; // Class 10-B (other class)
  const CLS_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const CLS_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  const teacher = { sub: UID, role: 'teacher', vendor: null, client: CID } as any;
  const principal = { sub: UID, role: 'school_admin', vendor: null, client: CID } as any;

  function mockPool() {
    const query = jest.fn(async (sql: string, params: any[] = []) => {
      // card-payload student lookup (the full row incl. the class).
      if (sql.includes('FROM students s')) {
        const id = params[0];
        const classId = id === SID_A ? CLS_A : CLS_B;
        return {
          rows: [{
            id,
            client_id: CID,
            admission_no: id === SID_A ? 'DEMOADM001' : 'DEMOADM004',
            full_name: id === SID_A ? 'Aarav Sharma' : 'Anaya Rao',
            roll_no: '1',
            profile: { parentMobile: '9876500004', motherMobile: '9876500005', address: '12 MG Road' },
            custom_fields: {},
            class_name: id === SID_A ? 'Class 10-A' : 'Class 10-B',
            class_id: classId,
          }],
          rowCount: 1,
        };
      }
      // card-events student lookup.
      if (sql.includes('FROM students WHERE id = $1')) {
        const id = params[0];
        return { rows: [{ id, class_id: id === SID_A ? CLS_A : CLS_B }], rowCount: 1 };
      }
      // the teacher's own class assignment.
      if (sql.includes('FROM user_classes')) {
        return params[1] === CLS_A ? { rows: [{ '?column?': 1 }], rowCount: 1 } : { rows: [], rowCount: 0 };
      }
      if (sql.includes('FROM card_events')) return { rows: [], rowCount: 0 };
      if (sql.includes('FROM card_print_clarifications')) return { rows: [], rowCount: 0 };
      return { rows: [], rowCount: 0 };
    });
    return { query, pool: { query, connect: jest.fn() } as any };
  }

  function svc() {
    const m = mockPool();
    const s = new SchoolDataService(m.pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue([CID]);
    // The Form Settings payload is exercised by its own suite; here it must
    // simply carry the PII the class gate protects.
    (s as any).formSettings = {
      buildStudentCardPayload: jest.fn().mockResolvedValue({
        fields: [{ key: 'pphone', label: 'Parent Phone', value: '9876500004' }],
      }),
    };
    return { s, m };
  }

  const codeOf = async (p: Promise<unknown>): Promise<string> => {
    try {
      await p;
      return 'NO_THROW';
    } catch (e: any) {
      return e?.response?.code ?? e?.message ?? '';
    }
  };

  it('teacher + own class → 200 with the real field values', async () => {
    const { s } = svc();
    const out: any = await s.cardPayload(teacher, SID_A);
    expect(out.data.fields[0]).toMatchObject({ key: 'pphone', value: '9876500004' });
  });

  it('teacher + another class → 403 CLASS_SCOPE and NO payload query result', async () => {
    const { s, m } = svc();
    await expect(s.cardPayload(teacher, SID_B)).rejects.toBeInstanceOf(ForbiddenException);
    expect(await codeOf(s.cardPayload(teacher, SID_B))).toBe('CLASS_SCOPE');
    // The student row was read (to resolve its class) but the payload was never
    // built for it — the Form Settings service is not called on the 403 path.
    expect((s as any).formSettings.buildStudentCardPayload).not.toHaveBeenCalled();
    expect(m.query).toHaveBeenCalled();
  });

  it('principal + another class → 200 (school-wide authority unchanged)', async () => {
    const { s } = svc();
    const out: any = await s.cardPayload(principal, SID_B);
    expect(out.data.fields[0].value).toBe('9876500004');
  });

  it('card-events: teacher own class → 200, other class → 403 CLASS_SCOPE', async () => {
    const { s } = svc();
    const own: any = await s.listCardEvents(teacher, SID_A);
    expect(own.data).toEqual([]);
    expect(await codeOf(s.listCardEvents(teacher, SID_B))).toBe('CLASS_SCOPE');
  });

  it('card-events: principal reads any class (school-wide)', async () => {
    const { s } = svc();
    const out: any = await s.listCardEvents(principal, SID_B);
    expect(out.meta.count).toBe(0);
  });
});
