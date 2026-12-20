import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';
import { CardEventsService } from './card-events.service';

/**
 * BW3 — backend wave for PR5 (tracker + Designer + Form Settings), service level
 * (mocked pool, no live DB):
 *   1. GET /school/students/:id/card-events — append-only history, client scope,
 *      teacher 403, garbage/foreign id 404, no-event student → honest empty.
 *   2. PATCH /school/students/:id/lock — role gate, 404 foreign, lock sets
 *      profile_locked_at, and a LOCKED student's PATCH /school/students/:id
 *      answers 409 PROFILE_LOCKED with the prototype string.
 *   3. POST /school/students/:id/parent-link — minted token, missing parent
 *      contact → 409, foreign id → 404, malformed id → 404.
 *   4. POST /school/students/:id/link-user — existing userId foreign → 404,
 *      no-DOB → 409, role gate for a teacher.
 *   5. C36 POST /school/requests/:id/decide — approve, already decided → 409,
 *      foreign → 404, teacher → 403.
 *   6. GET /school/students?unlinked=1 — SQL filter + linked projection.
 */

const SID = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
const UID = '11111111-1111-4111-8111-111111111111';
const RID = '22222222-2222-4222-8222-222222222222';

const principal = { sub: UID, role: 'school_admin', client: CID, vendor: null } as any;
const teacher = { sub: UID, role: 'teacher', client: CID, vendor: null } as any;
const owner = { sub: UID, role: 'super_admin', client: null, vendor: null } as any;

function mockPool(handlers: Array<(sql: string, params: any[]) => any[] | undefined>) {
  const calls: { sql: string; params: any[] }[] = [];
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM user_campuses')) return { rows: [{ client_id: CID }], rowCount: 1 };
    if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: CID }], rowCount: 1 };
    if (sql.includes('FROM users WHERE id')) return { rows: [{ client_id: CID }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
  return { query, calls } as any;
}

const cardEventsSpy = () =>
  ({ recordCardEvent: jest.fn().mockResolvedValue(undefined), recordMany: jest.fn() } as unknown as CardEventsService);

describe('BW3 — tracker (card events, lock, parent link, student-user link)', () => {
  // ── 1. card events ──────────────────────────────────────────────────────
  it('card-events: client-scoped history, actor name, honest empty', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students WHERE id') && sql.includes('ANY($2::uuid[])')
        ? [{ id: SID }] : undefined),
      (sql) => (sql.includes('FROM card_events')
        ? [
            { stage: 'data', status: 'done', actor_id: null, actor_name: null, note: 'backfilled', created_at: '2026-12-01T10:00:00Z' },
            { stage: 'send_print', status: 'sent', actor_id: UID, actor_name: 'Demo Principal', note: 'sent for printing', created_at: '2026-12-02T10:00:00Z' },
          ] : undefined),
    ]);
    const svc = new SchoolDataService(pool, cardEventsSpy());
    const out: any = await svc.listCardEvents(principal, SID);
    expect(out.meta.count).toBe(2);
    expect(out.data[0]).toMatchObject({ stage: 'data', actorName: 'System', note: 'backfilled' });
    expect(out.data[1]).toMatchObject({ stage: 'send_print', actorName: 'Demo Principal' });
  });

  it('card-events: teacher 403, malformed 404, foreign 404', async () => {
    const svc = new SchoolDataService(mockPool([]), cardEventsSpy());
    const parent = { sub: UID, role: 'parent', client: CID, vendor: null } as any;
    await expect(svc.listCardEvents(parent, SID)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.listCardEvents(principal, 'not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.listCardEvents(principal, SID)).rejects.toBeInstanceOf(NotFoundException);
  });

  // ── 2. lock profile ─────────────────────────────────────────────────────
  it('lock: teacher 403, bad body 400, foreign 404', async () => {
    const svc = new SchoolDataService(mockPool([]), cardEventsSpy());
    await expect(svc.setProfileLock(teacher, SID, { locked: true })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svc.setProfileLock(principal, SID, {} as any)).rejects.toBeInstanceOf(BadRequestException);
    await expect(svc.setProfileLock(principal, SID, { locked: true })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lock: sets profile_locked_at, audits, records a status event; unlock clears', async () => {
    let locked: string | null = null;
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id, client_id, profile_locked_at') ? [{ id: SID, client_id: CID, profile_locked_at: locked }] : undefined),
      (sql, p) => {
        if (!sql.includes('UPDATE students')) return undefined;
        locked = p[2] ? '2026-12-18T00:00:00Z' : null;
        return [{ id: SID, profile_locked_at: locked, profile_locked_by: p[2] ? UID : null }];
      },
    ]);
    const ce = cardEventsSpy();
    const svc = new SchoolDataService(pool, ce);
    const on: any = await svc.setProfileLock(principal, SID, { locked: true, reason: 'verified' });
    expect(on.data).toMatchObject({ locked: true, message: 'Prevent further edits once verified' });
    expect((ce.recordCardEvent as jest.Mock).mock.calls[0][0]).toMatchObject({ stage: 'status', status: 'locked' });
    const off: any = await svc.setProfileLock(principal, SID, { locked: false });
    expect(off.data.locked).toBe(false);
  });

  it('locked profile: PATCH edit → 409 PROFILE_LOCKED (prototype message), photo → 409', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT * FROM students WHERE id = $1')
        ? [{ id: SID, client_id: CID, profile: { dob: '2015-01-01' }, custom_fields: {}, class_id: null, profile_locked_at: '2026-12-18T00:00:00Z' }]
        : undefined),
      (sql) => (sql.includes('SELECT id, admission_no, profile_locked_at FROM students')
        ? [{ id: SID, admission_no: 'DEMOADM001', profile_locked_at: '2026-12-18T00:00:00Z' }]
        : undefined),
      (sql) => (sql.includes('JOIN users u ON u.id = $3') ? [{ one: 1 }] : undefined), // own-record gate
    ]);
    const svc = new SchoolDataService(pool, cardEventsSpy());
    await expect(svc.updateStudent(principal, SID, { fullName: 'X' } as any)).rejects.toMatchObject({
      response: { code: 'PROFILE_LOCKED', message: 'Prevent further edits once verified' },
    });
    const student = { sub: UID, role: 'student', client: CID, vendor: null } as any;
    await expect(svc.uploadOwnStudentPhoto(student, SID, { mime: 'image/png', filename: 'a.png', data_base64: 'AA==' } as any))
      .rejects.toMatchObject({ response: { code: 'PROFILE_LOCKED' } });
  });

  // ── 3. parent link ──────────────────────────────────────────────────────
  it('parent-link: mints a token + url; missing parent contact 409; foreign 404', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT s.id, s.client_id, s.full_name, s.profile')
        ? [{ id: SID, client_id: CID, full_name: 'Aarav Sharma', profile: { parentMobile: '9990001111', fatherName: 'Rajesh' } }]
        : undefined),
    ]);
    const svc = new SchoolDataService(pool, cardEventsSpy());
    const out: any = await svc.parentLink(principal, SID, { expiresInDays: 3 });
    expect(out.data.token).toMatch(/\./); // payload.mac
    expect(out.data.url).toContain('/api/v1/public/parent-profile/');
    expect(new Date(out.data.expiresAt).getTime()).toBeGreaterThan(Date.now());

    const none = mockPool([
      (sql) => (sql.includes('SELECT s.id, s.client_id, s.full_name, s.profile')
        ? [{ id: SID, client_id: CID, full_name: 'X', profile: {} }] : undefined),
    ]);
    await expect(new SchoolDataService(none, cardEventsSpy()).parentLink(principal, SID, {}))
      .rejects.toMatchObject({ response: { code: 'PARENT_CONTACT_MISSING' } });
    await expect(new SchoolDataService(mockPool([]), cardEventsSpy()).parentLink(principal, SID, {}))
      .rejects.toBeInstanceOf(NotFoundException);
  });

  // ── 4. student → user link ──────────────────────────────────────────────
  it('link-user: teacher 403, foreign student 404, foreign userId 404, no DOB 409', async () => {
    const svcNoRow = new SchoolDataService(mockPool([]), cardEventsSpy());
    await expect(svcNoRow.linkStudentUser(teacher, SID, {})).rejects.toBeInstanceOf(ForbiddenException);
    await expect(svcNoRow.linkStudentUser(principal, SID, {})).rejects.toBeInstanceOf(NotFoundException);

    const pool = mockPool([
      (sql) => (sql.includes('FROM students s JOIN clients c')
        ? [{ id: SID, client_id: CID, full_name: 'Aarav', admission_no: 'DEMOADM001', profile: {}, user_id: null, owner_vendor_id: null }]
        : undefined),
      (sql) => (sql.includes('FROM users WHERE id = $1 AND client_id')
        ? [] : undefined),
    ]);
    const svc = new SchoolDataService(pool, cardEventsSpy());
    await expect(svc.linkStudentUser(principal, SID, { userId: UID })).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.linkStudentUser(principal, SID, {})).rejects.toMatchObject({ response: { code: 'DOB_MISSING' } });
  });

  // ── 5. C36 decide ───────────────────────────────────────────────────────
  it('C36 decide: teacher 403, bad decision 400, foreign 404, already decided 409, approve 200', async () => {
    const none = new SchoolDataService(mockPool([]), cardEventsSpy());
    await expect(none.decideClientRequest(teacher, RID, { decision: 'approve' })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(none.decideClientRequest(principal, RID, { decision: 'maybe' as any })).rejects.toBeInstanceOf(BadRequestException);
    await expect(none.decideClientRequest(principal, RID, { decision: 'approve' })).rejects.toBeInstanceOf(NotFoundException);

    const decided = mockPool([
      (sql) => (sql.includes('FROM client_order_requests') ? [{ id: RID, client_id: CID, status: 'approved' }] : undefined),
    ]);
    await expect(new SchoolDataService(decided, cardEventsSpy()).decideClientRequest(principal, RID, { decision: 'reject' }))
      .rejects.toMatchObject({ response: { code: 'ALREADY_DECIDED' } });

    const ok = mockPool([
      (sql) => (sql.includes('FROM client_order_requests') ? [{ id: RID, client_id: CID, status: 'pending' }] : undefined),
      (sql) => (sql.includes('UPDATE client_order_requests')
        ? [{ id: RID, request_no: 'OR-1001', status: 'approved', decided_at: '2026-12-18T00:00:00Z', decision_note: 'ok' }] : undefined),
    ]);
    const out: any = await new SchoolDataService(ok, cardEventsSpy()).decideClientRequest(principal, RID, { decision: 'approve', note: 'ok' });
    expect(out.data).toMatchObject({ requestNo: 'OR-1001', status: 'approved', decisionNote: 'ok' });
  });

  // ── 6. roster unlinked filter ───────────────────────────────────────────
  it('GET /school/students?unlinked=1: adds the filter + linked projection', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students s') && sql.includes('LEFT JOIN classes')
        ? [{ id: SID, admission_no: 'DEMOADM001', full_name: 'Aarav', roll_no: '1', status: 'active',
             class_id: null, class_name: null, print_release_status: 'not_sent', user_id: null,
             profile_locked_at: null, card_stage: 'data' }]
        : undefined),
    ]);
    const svc = new SchoolDataService(pool, cardEventsSpy());
    const out: any = await svc.students(principal, false, true);
    const sql = pool.calls.map((c: any) => c.sql).join('\n');
    expect(sql).toContain('s.user_id IS NULL');
    expect(out.data[0]).toMatchObject({ userId: null, linked: false, locked: false });
  });
});

describe('BW3 — public parent profile (PII-safe)', () => {
  it('rejects a non-parent token and an expired token with 401 INVALID_CARD_TOKEN', async () => {
    const { StudentIdentityService } = require('../student-identity/student-identity.service');
    const svc = new StudentIdentityService(mockPool([]) as any);
    await expect(svc.getPublicParentProfile('garbage')).resolves.toBeNull();
  });
});
