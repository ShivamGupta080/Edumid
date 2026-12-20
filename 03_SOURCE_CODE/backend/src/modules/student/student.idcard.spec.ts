import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { StudentService } from './student.service';

/**
 * Student ID-card SELF-SERVICE (own record only):
 *   GET  /student/id-card/payload   — the same payload the school card-payload
 *                                     serves (Form Settings show:true fields,
 *                                     hidden keys, missingRequired, design)
 *   GET  /student/id-card/events    — the student-scoped card stage history
 *   POST /student/id-card/reprint   — the prototype's "New reprint request"
 *
 * Pinned here: a student resolves ONLY their own record (a foreign id is 403,
 * before any lookup), a `show:false` Form Settings field never reaches the
 * payload (it is listed in `hidden`), the design comes from the project's ACTIVE
 * design_selection, the events read is tenant-bounded, and the reprint writes
 * the existing pipeline (reprint_requests + reprint_audit + card_events).
 *
 * Unit-only: pool mocked, no live DB.
 */
describe('StudentService — ID-card self-service (payload / events / reprint)', () => {
  const SID = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
  const OTHER = 'a43fe2be-e9d2-4973-b376-8eb790623437';
  const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
  const CLASS = 'c221f773-b58c-45c6-b880-085037bc0dd9';
  const PROJECT = 'f4718afe-46d2-42b8-952a-45903170ea6a';
  const DESIGN = 'af70760a-58b7-4e81-8256-8bc3fc8e48a4';
  const ORDER = '4f7f757f-e6c7-4272-b1fe-9af6239a9947';

  const studentUser = { sub: SID, role: 'student', client: CID } as any;

  let pool: { query: jest.Mock };
  let service: StudentService;
  let inserts: Array<{ sql: string; params: any[] }>;

  /** The school's saved Form Settings for the `student` tab: blood is OFF. */
  const settings = {
    admn: 'auto',
    fields: {
      student: [
        { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true, type: 'text', options: [] },
        { k: 'name', label: 'Full name', on: true, req: true, lock: false, type: 'text', options: [] },
        { k: 'cls', label: 'Class & section', on: true, req: true, lock: false, type: 'text', options: [] },
        { k: 'father', label: 'Father name', on: true, req: true, lock: false, type: 'text', options: [] },
        { k: 'blood', label: 'Blood group', on: false, req: false, lock: false, type: 'text', options: [] },
        { k: 'dob', label: 'Date of birth', on: true, req: false, lock: false, type: 'date', options: [] },
      ],
    },
    custom: { student: [], teacher: [], staff: [] },
  };

  function mockPool(opts: { own?: boolean; order?: boolean; blankFather?: boolean } = {}) {
    inserts = [];
    pool = {
      query: jest.fn().mockImplementation((sql: string, params: any[]) => {
        // own-record resolver (id OR user_id link)
        if (sql.includes('s.user_id = $1') && sql.includes('SELECT s.id, s.client_id, s.class_id')) {
          return Promise.resolve({
            rows: opts.own === false ? [] : [{ id: SID, client_id: CID, class_id: CLASS }],
          });
        }
        // the card-payload student row
        if (sql.includes('s.admission_no, s.roll_no, s.full_name, s.profile')) {
          return Promise.resolve({
            rows: [
              {
                id: SID,
                client_id: CID,
                admission_no: 'DEMOADM001',
                roll_no: '1',
                full_name: 'Aarav Sharma',
                profile: opts.blankFather
                  ? { dob: '2014-05-15', bloodGroup: 'B+' }
                  : { fatherName: 'Rakesh Sharma', dob: '2014-05-15', bloodGroup: 'B+' },
                custom_fields: {},
                class_name: 'Class 5-A',
                class_id: CLASS,
              },
            ],
          });
        }
        // Form Settings document
        if (sql.includes('FROM form_settings')) {
          return Promise.resolve({ rows: [{ id: 'fs1', settings, updated_at: '2026-12-20T00:00:00Z' }] });
        }
        // project ACTIVE design selection
        if (sql.includes('design_selections')) {
          return Promise.resolve({
            rows: [
              {
                design_id: DESIGN,
                design_name: 'Classic Blue',
                design_json: { background: '#315efb', accent: '#ffffff' },
              },
            ],
          });
        }
        // card history read
        if (sql.includes('FROM card_events ce')) {
          return Promise.resolve({
            rows: [
              { stage: 'data', status: 'done', note: null, created_at: '2026-12-19T10:00:00Z' },
              { stage: 'photo', status: 'done', note: null, created_at: '2026-12-19T11:00:00Z' },
            ],
          });
        }
        // originating print order for the student's class project
        if (sql.includes('JOIN print_orders po ON po.project_id')) {
          return Promise.resolve({ rows: opts.order === false ? [] : [{ order_id: ORDER, project_id: PROJECT }] });
        }
        // the class → project read
        if (sql.includes('SELECT c.project_id FROM students s')) {
          return Promise.resolve({ rows: [{ project_id: PROJECT }] });
        }
        if (sql.includes('INSERT INTO reprint_requests')) {
          inserts.push({ sql, params });
          return Promise.resolve({
            rows: [
              {
                id: 'rr-1',
                order_id: params[0],
                project_id: params[1],
                reason: params[3],
                quantity: params[4],
                status: 'pending',
                sub_reason: params[6],
                created_at: '2026-12-20T12:00:00Z',
              },
            ],
          });
        }
        if (sql.includes('INSERT INTO reprint_audit') || sql.includes('INSERT INTO card_events')) {
          inserts.push({ sql, params });
          return Promise.resolve({ rows: [], rowCount: 1 });
        }
        return Promise.resolve({ rows: [] });
      }),
    };
    service = new StudentService(pool as unknown as Pool);
  }

  // ── GET /student/id-card/payload ───────────────────────────────────────────

  it('payload: the student OWN record returns the Form Settings show:true fields + values', async () => {
    mockPool();
    const r: any = await service.cardPayload(studentUser);
    const d = r.data;
    // only show:true fields — blood is switched OFF in Form Settings
    expect(d.fields.map((f: any) => f.key)).toEqual(['admno', 'name', 'cls', 'father', 'dob']);
    expect(d.fields.map((f: any) => f.key)).not.toContain('blood');
    // the switched-off field is listed in hidden / hiddenKeys, never with a value
    expect(d.hiddenKeys).toEqual(['blood']);
    expect(d.hidden).toEqual([{ key: 'blood', label: 'Blood group' }]);
    expect(JSON.stringify(d.fields)).not.toContain('B+');
    // real values from the student row
    const byKey = Object.fromEntries(d.fields.map((f: any) => [f.key, f.value]));
    expect(byKey.admno).toBe('DEMOADM001');
    expect(byKey.name).toBe('Aarav Sharma');
    expect(byKey.cls).toBe('Class 5-A');
    expect(byKey.father).toBe('Rakesh Sharma');
    expect(byKey.dob).toBe('2014-05-15');
    // field shape is exactly the card-payload contract
    expect(Object.keys(d.fields[0]).sort()).toEqual(
      ['key', 'label', 'locked', 'options', 'required', 'type', 'value'].sort(),
    );
    expect(d.studentId).toBe(SID);
    expect(d.source).toBe('form_settings');
    // design comes from the project's ACTIVE selection
    expect(d.design).toEqual({
      designId: DESIGN,
      designName: 'Classic Blue',
      color: '#315efb',
      accent: '#ffffff',
    });
    // the tenant-bounded student read (client_id from the token, never a body id)
    const read = pool.query.mock.calls.find((c: any[]) => c[0].includes('s.admission_no, s.roll_no'));
    expect(read[1]).toEqual([SID, CID]);
  });

  it('payload: a blank required field is reported honestly (missingRequired + missingRequiredFields)', async () => {
    mockPool({ blankFather: true });
    const r: any = await service.cardPayload(studentUser);
    // the required `father` field has no value → named honestly, never filled in
    expect(r.data.missingRequired).toEqual(['father']);
    expect(r.data.missingRequiredFields).toEqual([{ key: 'father', label: 'Father name' }]);
    const father = r.data.fields.find((f: any) => f.key === 'father');
    expect(father.value).toBeNull();
  });

  it('payload: another student\'s id is 403 (no id oracle, the foreign id is never queried)', async () => {
    mockPool();
    await expect(service.cardPayload(studentUser, OTHER)).rejects.toBeInstanceOf(ForbiddenException);
    // the foreign id never reaches a WHERE clause (only the caller's own id does)
    const touchedForeign = pool.query.mock.calls.some((c: any[]) => JSON.stringify(c[1] ?? []).includes(OTHER));
    expect(touchedForeign).toBe(false);
  });

  it('payload: a non-student role is refused (403) before any query', async () => {
    mockPool();
    const teacher = { sub: 't-1', role: 'teacher', client: CID } as any;
    await expect(service.cardPayload(teacher)).rejects.toBeInstanceOf(ForbiddenException);
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('payload: an unlinked student user (no students row) is 404', async () => {
    mockPool({ own: false });
    await expect(service.cardPayload(studentUser)).rejects.toMatchObject({
      response: { code: 'STUDENT_NOT_FOUND' },
    });
  });

  // ── GET /student/id-card/events ────────────────────────────────────────────

  it('events: the OWN card history, tenant-bounded, staff identity withheld', async () => {
    mockPool();
    const r: any = await service.cardEvents(studentUser);
    expect(r.meta).toEqual({ count: 2 });
    expect(r.data.map((e: any) => e.stage)).toEqual(['data', 'photo']);
    // the same row keys the school card-events read returns
    expect(Object.keys(r.data[0]).sort()).toEqual(['actorId', 'actorName', 'at', 'note', 'stage', 'status'].sort());
    expect(r.data[0].actorId).toBeNull();
    expect(r.data[0].actorName).toBeNull();
    const read = pool.query.mock.calls.find((c: any[]) => c[0].includes('FROM card_events ce'));
    expect(read[1]).toEqual([SID, CID]); // own student + token client only
    expect(read[0]).toContain('ce.client_id = $2');
  });

  it('events: another student\'s id is 403', async () => {
    mockPool();
    await expect(service.cardEvents(studentUser, OTHER)).rejects.toBeInstanceOf(ForbiddenException);
  });

  // ── POST /student/id-card/reprint ──────────────────────────────────────────

  it('reprint: creates the request on the existing pipeline + the card event', async () => {
    mockPool();
    const r: any = await service.requestReprint(studentUser, { reason: 'Damaged card', quantity: 1, note: 'corner torn' });
    expect(r.data).toMatchObject({
      id: 'rr-1',
      status: 'pending',
      reason: 'lost_damaged',
      reasonText: 'Damaged card',
      quantity: 1,
      requestChannel: 'app',
      requesterRole: 'student',
      originalStudentId: SID,
    });
    const ins = inserts.find((i) => i.sql.includes('INSERT INTO reprint_requests'))!;
    // the originating order + project, the caller as requester, app channel
    expect(ins.params).toEqual([ORDER, PROJECT, SID, 'lost_damaged', 1, SID, 'corner torn']);
    expect(ins.sql).toContain("'pending','app'");
    expect(ins.sql).toContain('requester_role');
    // reprint audit row
    const audit = inserts.find((i) => i.sql.includes('INSERT INTO reprint_audit'));
    expect(audit).toBeTruthy();
    // card_events row: stage reprint / status reprint_requested
    const ev = inserts.find((i) => i.sql.includes('INSERT INTO card_events'))!;
    expect(ev.params).toEqual([SID, CID, 'reprint', 'reprint_requested', SID, 'Damaged card ×1', null]);
  });

  it('reprint: no print order yet → the request is still stored (order_id null, project kept)', async () => {
    mockPool({ order: false });
    const r: any = await service.requestReprint(studentUser, { reason: 'Lost card' });
    expect(r.data.orderId).toBeNull();
    expect(r.data.projectId).toBe(PROJECT);
    const ins = inserts.find((i) => i.sql.includes('INSERT INTO reprint_requests'))!;
    expect(ins.params[0]).toBeNull();
    expect(ins.params[1]).toBe(PROJECT);
  });

  it('reprint: a reason shorter than 5 characters is a 400 and writes nothing', async () => {
    mockPool();
    await expect(service.requestReprint(studentUser, { reason: 'ok' })).rejects.toBeInstanceOf(BadRequestException);
    expect(inserts).toHaveLength(0);
  });

  it('reprint: a quantity outside 1..5 is a 400 and writes nothing', async () => {
    mockPool();
    await expect(
      service.requestReprint(studentUser, { reason: 'Damaged card', quantity: 9 }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(inserts).toHaveLength(0);
  });

  it('reprint: a non-student role is refused before any write', async () => {
    mockPool();
    const parent = { sub: 'p-1', role: 'parent', client: CID } as any;
    await expect(service.requestReprint(parent, { reason: 'Damaged card' })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(inserts).toHaveLength(0);
  });
});
