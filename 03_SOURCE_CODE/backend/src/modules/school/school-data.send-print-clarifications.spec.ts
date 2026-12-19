import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';
import { CardEventsService } from './card-events.service';

/**
 * SEND-TO-PRINT VALIDATION + CLARIFICATIONS (owner rules 2026-12-20).
 *
 * Rule 1 — "form setting me jo bhi field required marked hai — teacher ya koi
 * staff us incomplete record ko print par nahi bhej sakta."
 * Rule 2 — "principal, vice principal, co-ordinator bhej sakte hain, par har
 * blank required field ke liye clarification dena hoga."
 * Rule 3 — the PR5 roster needs `isReprinted` / `reprintCount`.
 *
 * Pinned here:
 *   non-authority + missing required  → 400 REQUIRED_FIELDS_MISSING (no bypass,
 *                                       even with clarifications supplied)
 *   authority + missing required      → 400 CLARIFICATION_REQUIRED
 *   authority + all clarifications    → 200, rows persisted in
 *                                       card_print_clarifications, echoed in the
 *                                       send_print card event, visible in
 *                                       GET .../tracking and .../card-payload
 *   complete record                   → 200 with no clarifications needed
 *   bad clarification body            → 400 VALIDATION
 *   role / tenant                     → vendor role 403, foreign student 404
 *   roster                            → isReprinted + reprintCount from real
 *                                       card_events / reprint_requests
 *
 * The pool below is a tiny in-memory store so the WRITE and the READS are
 * exercised against the SAME rows (a real round-trip), with no live DB.
 */

const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
const SID = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
const SID2 = '9a1a2b3c-4d5e-4f60-8a9b-0c1d2e3f4a5b';
const UID = '11111111-1111-4111-8111-111111111111';
const CLASS = '22222222-2222-4222-8222-222222222222';

const principal = { sub: UID, role: 'school_admin', client: CID, vendor: null } as any;
const vicePrincipal = { sub: UID, role: 'vice_principal', client: CID, vendor: null } as any;
const coordinator = { sub: UID, role: 'school_coordinator', client: CID, vendor: null } as any;
const owner = { sub: UID, role: 'super_admin', client: CID, vendor: null } as any;
const teacher = { sub: UID, role: 'teacher', client: CID, vendor: null } as any;
const staff = { sub: UID, role: 'staff', client: CID, vendor: null } as any;
const vendorAdmin = { sub: UID, role: 'vendor_admin', client: null, vendor: 'v1' } as any;

/** Form Settings `students` document: admno/name/cls/pphone + father + dob required. */
const SETTINGS = {
  admn: 'auto',
  fields: {
    student: [
      { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true },
      { k: 'name', label: 'Full name', on: true, req: true },
      { k: 'cls', label: 'Class & section', on: true, req: true },
      { k: 'pphone', label: 'Parent phone', on: true, req: true },
      { k: 'gender', label: 'Gender', on: true, req: false },
      { k: 'dob', label: 'Date of birth', on: true, req: true },
      { k: 'father', label: 'Father name', on: true, req: true },
    ],
  },
  custom: { student: [] },
};

/** Complete record: every required field has a value. */
const COMPLETE = {
  id: SID,
  client_id: CID,
  class_id: CLASS,
  class_name: 'Class 5-A',
  admission_no: 'ADM-001',
  full_name: 'Aarav Sharma',
  roll_no: '12',
  profile: { parentMobile: '9990001111', dob: '2015-04-01', fatherName: 'Rajesh Sharma' },
  custom_fields: {},
};

/** Incomplete record: father + dob blank (null / whitespace), the rest filled. */
const INCOMPLETE = {
  ...COMPLETE,
  id: SID2,
  profile: { parentMobile: '9990002222', dob: '   ', fatherName: '' },
};

function state() {
  return {
    students: [COMPLETE, INCOMPLETE],
    clarifications: [] as any[],
    cardEvents: [] as any[],
    audit: [] as any[],
    updates: [] as any[],
    reprintRequests: [] as any[],
    calls: [] as { sql: string; params: any[] }[],
  };
}

function pool(st: ReturnType<typeof state>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    st.calls.push({ sql, params });
    // campus / tenant resolution
    if (sql.includes('FROM user_campuses')) return { rows: [{ client_id: CID }], rowCount: 1 };
    if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: CID }], rowCount: 1 };
    if (sql.includes('FROM user_classes')) return { rows: [{ ok: 1 }], rowCount: 1 };
    if (sql.includes('FROM form_settings')) {
      return { rows: [{ id: 'fs-1', settings: SETTINGS, updated_at: '2026-12-20T00:00:00Z' }], rowCount: 1 };
    }
    // roster list (owner rule 3) — derives isReprinted from the SAME event store
    if (sql.includes('AS reprint_count')) {
      const rows = st.students.map((s) => {
        const n = st.cardEvents.filter(
          (e) => e.student_id === s.id && ['reprint', 'correction'].includes(e.stage),
        ).length;
        const requested = st.reprintRequests.some((r) => r.original_student_id === s.id);
        return {
          id: s.id,
          admission_no: s.admission_no,
          full_name: s.full_name,
          roll_no: s.roll_no,
          status: 'active',
          class_id: s.class_id,
          class_name: s.class_name,
          print_release_status: 'sent',
          user_id: null,
          profile_locked_at: null,
          gender: 'male',
          guardian: '',
          blood_group: '',
          religion: null,
          caste: null,
          subcaste: null,
          boarding: null,
          house: null,
          custom_fields: {},
          photo_uploaded: false,
          proof_approved: false,
          delivered_to_school: false,
          school_receipt_confirmed: false,
          reprint_count: n,
          is_reprinted: n > 0 || requested,
        };
      });
      return { rows, rowCount: rows.length };
    }
    // tracking summary row
    if (sql.includes('s.sent_for_printing_at')) {
      const s = st.students.find((x) => x.id === params[params.length - 1]);
      return {
        rows: s
          ? [{
              id: s.id,
              admission_no: s.admission_no,
              full_name: s.full_name,
              roll_no: s.roll_no,
              status: 'active',
              class_id: s.class_id,
              class_name: s.class_name,
              project_id: null,
              project_name: null,
              print_release_status: 'sent',
              sent_for_printing_at: '2026-12-20T00:00:00Z',
              created_at: '2026-12-01T00:00:00Z',
              verified_at: null,
              photo_uploaded: false,
              delivered_to_school: false,
              school_receipt_confirmed: false,
            }]
          : [],
        rowCount: s ? 1 : 0,
      };
    }
    // send-print student lookup
    if (sql.includes('FROM students s') && sql.includes('s.admission_no') && sql.includes('s.profile')) {
      const s = st.students.find((x) => x.id === params[0]);
      return { rows: s ? [s] : [], rowCount: s ? 1 : 0 };
    }
    if (sql.includes('UPDATE students SET print_release_status')) {
      st.updates.push({ sql, params });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO audit_events')) {
      st.audit.push({ params });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO card_print_clarifications')) {
      st.clarifications.push({
        client_id: params[0],
        student_id: params[1],
        field_key: params[2],
        field_label: params[3],
        reason: params[4],
        actor_user_id: params[5],
        actor_role: params[6],
      });
      return { rows: [], rowCount: 1 };
    }
    if (sql.includes('INSERT INTO card_events')) {
      st.cardEvents.push({
        student_id: params[0],
        client_id: params[1],
        stage: params[2],
        status: params[3],
        actor_id: params[4],
        note: params[5],
        meta: params[6] ? JSON.parse(params[6]) : null,
      });
      return { rows: [], rowCount: 1 };
    }
    // persisted clarifications read (tracking / card-payload)
    if (sql.includes('FROM card_print_clarifications c')) {
      const rows = st.clarifications
        .filter((c) => c.student_id === params[0])
        .map((c) => ({
          field_key: c.field_key,
          field_label: c.field_label,
          reason: c.reason,
          actor_role: c.actor_role,
          actor_name: 'Demo Principal',
          created_at: '2026-12-20T10:00:00Z',
        }));
      return { rows, rowCount: rows.length };
    }
    // card-payload student lookup
    if (sql.includes('s.custom_fields, c.name AS class_name')) {
      const s = st.students.find((x) => x.id === params[0]);
      return { rows: s ? [s] : [], rowCount: s ? 1 : 0 };
    }
    // reprint_audit join (tracking)
    if (sql.includes('FROM reprint_audit ra')) {
      const rows = st.reprintRequests
        .filter((r) => r.original_student_id === params[0])
        .map(() => ({ action: 'approved', actor_id: UID, from_status: 'pending', to_status: 'approved', detail: 'reprint', created_at: '2026-12-19T00:00:00Z' }));
      return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

function svc(st: ReturnType<typeof state>) {
  const p = pool(st);
  const cardEvents = new CardEventsService(p);
  return new SchoolDataService(p, cardEvents);
}

describe('POST /school/students/:id/send-print — owner rules 1+2 (2026-12-20)', () => {
  it('NON-authority (teacher) with missing required fields → 400 REQUIRED_FIELDS_MISSING, nothing written', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.sendForPrinting(teacher, SID2, {}).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse()).toMatchObject({
      code: 'REQUIRED_FIELDS_MISSING',
      fields: [
        { key: 'dob', label: 'Date of birth' },
        { key: 'father', label: 'Father name' },
      ],
    });
    expect(st.clarifications).toHaveLength(0);
    expect(st.updates).toHaveLength(0);
    expect(st.cardEvents).toHaveLength(0);
  });

  it('NON-authority (teacher) cannot bypass with clarifications → still 400 REQUIRED_FIELDS_MISSING', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s
      .sendForPrinting(teacher, SID2, {
        clarifications: [
          { fieldKey: 'father', reason: 'divorce case, not printed' },
          { fieldKey: 'dob', reason: 'not provided by parents' },
        ],
      })
      .catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().code).toBe('REQUIRED_FIELDS_MISSING');
    expect(st.clarifications).toHaveLength(0);
    expect(st.updates).toHaveLength(0);
  });

  it('NON-authority (staff) with missing required fields → 400 REQUIRED_FIELDS_MISSING', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.sendForPrinting(staff, SID2, {}).catch((e) => e);
    expect(err.getResponse().code).toBe('REQUIRED_FIELDS_MISSING');
    expect(st.updates).toHaveLength(0);
  });

  it('authority (principal) without clarifications → 400 CLARIFICATION_REQUIRED, nothing written', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.sendForPrinting(principal, SID2, {}).catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getStatus()).toBe(400);
    expect(err.getResponse()).toMatchObject({
      code: 'CLARIFICATION_REQUIRED',
      fields: [
        { key: 'dob', label: 'Date of birth' },
        { key: 'father', label: 'Father name' },
      ],
    });
    expect(st.clarifications).toHaveLength(0);
    expect(st.updates).toHaveLength(0);
  });

  it('authority with ONE of two clarifications → 400 CLARIFICATION_REQUIRED naming only the unanswered field', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s
      .sendForPrinting(principal, SID2, { clarifications: [{ fieldKey: 'father', reason: 'divorce case' }] })
      .catch((e) => e);
    expect(err.getResponse().code).toBe('CLARIFICATION_REQUIRED');
    expect(err.getResponse().fields).toEqual([{ key: 'dob', label: 'Date of birth' }]);
    expect(st.clarifications).toHaveLength(0);
  });

  it('authority with every clarification → 200, rows persisted + card event metadata + tracking read', async () => {
    const st = state();
    const s = svc(st);
    const res: any = await s.sendForPrinting(principal, SID2, {
      clarifications: [
        { fieldKey: 'father', reason: 'father name not printed because divorce case' },
        { fieldKey: 'dob', reason: 'dob not printed, not provided by parents' },
      ],
    });
    expect(res.data).toMatchObject({ id: SID2, print_release_status: 'sent' });
    expect(res.data.missingRequired.map((f: any) => f.key)).toEqual(['dob', 'father']);
    expect(res.data.clarifications).toEqual([
      { fieldKey: 'dob', label: 'Date of birth', reason: 'dob not printed, not provided by parents' },
      { fieldKey: 'father', label: 'Father name', reason: 'father name not printed because divorce case' },
    ]);
    // persisted
    expect(st.clarifications).toHaveLength(2);
    expect(st.clarifications[0]).toMatchObject({
      client_id: CID, student_id: SID2, field_key: 'dob', field_label: 'Date of birth', actor_role: 'school_admin',
    });
    // released + audited + card event with metadata
    expect(st.updates).toHaveLength(1);
    expect(st.audit).toHaveLength(1);
    const ev = st.cardEvents.find((e) => e.stage === 'send_print');
    expect(ev).toMatchObject({ student_id: SID2, status: 'sent', actor_id: UID });
    expect(ev.meta.clarifications).toHaveLength(2);
    // read side
    const tr: any = await s.studentTracking(principal, SID2);
    expect(tr.data.clarifications).toHaveLength(2);
    expect(tr.data.clarifications[1]).toMatchObject({ fieldKey: 'father', label: 'Father name', reason: 'father name not printed because divorce case', actor: 'Demo Principal' });
    const cp: any = await s.cardPayload(principal, SID2);
    expect(cp.data.clarifications.map((c: any) => c.fieldKey)).toEqual(['dob', 'father']);
  });

  it('vice_principal and school_coordinator are authority too', async () => {
    for (const who of [vicePrincipal, coordinator, owner]) {
      const st = state();
      const s = svc(st);
      const res: any = await s.sendForPrinting(who, SID2, {
        clarifications: [
          { fieldKey: 'father', reason: 'divorce case, father not printed' },
          { fieldKey: 'dob', reason: 'not provided by parents' },
        ],
      });
      expect(res.data.print_release_status).toBe('sent');
      expect(st.clarifications).toHaveLength(2);
    }
  });

  it('complete record → 200 with no clarifications needed and none persisted', async () => {
    const st = state();
    const s = svc(st);
    const res: any = await s.sendForPrinting(principal, SID, {});
    expect(res.data).toMatchObject({ id: SID, print_release_status: 'sent', missingRequired: [], clarifications: [] });
    expect(st.clarifications).toHaveLength(0);
    expect(st.cardEvents.find((e) => e.stage === 'send_print').note).toBe('sent for printing');
  });

  it('complete record → teacher may also send (rule 1 only blocks incomplete records)', async () => {
    const st = state();
    const s = svc(st);
    const res: any = await s.sendForPrinting(teacher, SID, {});
    expect(res.data.print_release_status).toBe('sent');
  });

  it('a whitespace-only value counts as blank', async () => {
    const st = state();
    st.students[1].profile = { parentMobile: '9990002222', dob: '2015-01-01', fatherName: '   ' };
    const s = svc(st);
    const err: any = await s.sendForPrinting(principal, SID2, {}).catch((e) => e);
    expect(err.getResponse().code).toBe('CLARIFICATION_REQUIRED');
    expect(err.getResponse().fields).toEqual([{ key: 'father', label: 'Father name' }]);
  });

  it('bad clarification body → 400 VALIDATION (reason < 3 chars, > 500 chars, missing fieldKey)', async () => {
    const cases: any[] = [
      [{ fieldKey: 'father', reason: 'ok' }, { fieldKey: 'dob', reason: 'not provided' }],
      [{ fieldKey: 'father', reason: 'x'.repeat(501) }, { fieldKey: 'dob', reason: 'not provided' }],
      [{ reason: 'no key' }, { fieldKey: 'dob', reason: 'not provided' }],
      'not-an-array',
    ];
    for (const clarifications of cases) {
      const st = state();
      const s = svc(st);
      const err: any = await s.sendForPrinting(principal, SID2, { clarifications } as any).catch((e) => e);
      expect(err).toBeInstanceOf(BadRequestException);
      expect(err.getResponse().code).toBe('VALIDATION');
      expect(st.clarifications).toHaveLength(0);
    }
  });

  it('role outside the send-print set → 403 NOT_PERMITTED', async () => {
    const st = state();
    const s = svc(st);
    // a vendor token carries a client claim here, so the ROLE gate is what rejects it
    const err: any = await s.sendForPrinting({ ...vendorAdmin, client: CID }, SID, {}).catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse().code).toBe('NOT_PERMITTED');
  });

  it('foreign / unknown student → 404 STUDENT_NOT_FOUND', async () => {
    const st = state();
    const s = svc(st);
    const err: any = await s.sendForPrinting(principal, 'f1f1f1f1-1111-4111-8111-111111111111', {}).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect(err.getResponse().code).toBe('STUDENT_NOT_FOUND');
  });
});

describe('GET /school/students — owner rule 3 (isReprinted / reprintCount)', () => {
  it('isReprinted is true for a student with a reprint event or request, false otherwise', async () => {
    const st = state();
    const s = svc(st);
    let list: any = await s.students(principal);
    expect(list.data.map((r: any) => ({ id: r.id, isReprinted: r.isReprinted, reprintCount: r.reprintCount }))).toEqual([
      { id: SID, isReprinted: false, reprintCount: 0 },
      { id: SID2, isReprinted: false, reprintCount: 0 },
    ]);

    st.cardEvents.push({ student_id: SID2, client_id: CID, stage: 'reprint', status: 'raised', actor_id: UID, note: null, meta: null });
    st.cardEvents.push({ student_id: SID2, client_id: CID, stage: 'correction', status: 'done', actor_id: UID, note: null, meta: null });
    list = await s.students(principal);
    const row = list.data.find((r: any) => r.id === SID2);
    expect(row).toMatchObject({ isReprinted: true, reprintCount: 2 });

    st.reprintRequests.push({ original_student_id: SID });
    list = await s.students(principal);
    expect(list.data.find((r: any) => r.id === SID)).toMatchObject({ isReprinted: true, reprintCount: 0 });
  });
});
