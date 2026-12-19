import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { SchoolDataService } from './school-data.service';
import { CardEventsService } from './card-events.service';
import { StudentIdentityService } from '../student-identity/student-identity.service';
import { mintIdentityToken, tokenHash } from '../student-identity/card-token';

/**
 * PARENT-LINK SERVER-SIDE SAVE (migration 0070 `parent_links`).
 *
 * The PR5 tracker share sheet's "Editable Parent Profile Link" used to be
 * clipboard-only on the client. This spec pins the server contract of
 * PATCH /school/students/:id/parent-link and the reflection on the PUBLIC read
 * GET /public/parent-profile/:token:
 *
 *   happy path  → save {url,label,note} → public page shows label/note
 *   re-mint     → expiresInDays mints a NEW token + stores its hash
 *   validation  → bad url / bad label / empty body → 400 VALIDATION
 *   role        → teacher / staff / vendor_admin → 403 NOT_AUTHORISED
 *   isolation   → unknown / foreign / malformed student id → 404 STUDENT_NOT_FOUND
 *   lock        → locked profile → 409 PROFILE_LOCKED
 *   audit       → every save appends audit_events action='parent_link.saved'
 *
 * The pool below is a tiny in-memory `parent_links` store so the SAVE and the
 * PUBLIC READ are exercised against the SAME row (a real round-trip), with no
 * live DB.
 */

const SID = '62e0830b-7494-40aa-b05e-d17d1bf98d22';
const CID = 'db3e60e5-1a34-4012-bb45-04b5c81aca78';
const UID = '11111111-1111-4111-8111-111111111111';
const OTHER_SID = 'f1f1f1f1-1111-4111-8111-111111111111';

const principal = { sub: UID, role: 'school_admin', client: CID, vendor: null } as any;
const teacher = { sub: UID, role: 'teacher', client: CID, vendor: null } as any;
const staff = { sub: UID, role: 'staff', client: CID, vendor: null } as any;
const vendorAdmin = { sub: UID, role: 'vendor_admin', client: null, vendor: 'v1' } as any;

const STUDENT = {
  id: SID,
  client_id: CID,
  full_name: 'Aarav Sharma',
  profile: { parentMobile: '9990001111', fatherName: 'Rajesh' } as Record<string, unknown>,
  profile_locked_at: null as string | null,
};

interface LinkRow {
  token_hash: string | null;
  url: string | null;
  label: string | null;
  note: string | null;
  expires_at: string | null;
  updated_at: string;
  updated_by: string | null;
}

function state(opts: { student?: typeof STUDENT | null; link?: LinkRow | null } = {}) {
  return {
    student: opts.student === undefined ? { ...STUDENT } : opts.student,
    link: (opts.link ?? null) as LinkRow | null,
    calls: [] as { sql: string; params: any[] }[],
  };
}

/** Minimal pool: campus resolution + the students row + a live parent_links row. */
function pool(st: ReturnType<typeof state>) {
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    st.calls.push({ sql, params });
    if (sql.includes('FROM user_campuses')) return { rows: [{ client_id: CID }], rowCount: 1 };
    if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ id: CID }], rowCount: 1 };
    if (sql.includes('FROM users WHERE id')) return { rows: [{ client_id: CID }], rowCount: 1 };
    if (sql.includes('SELECT s.id, s.client_id, s.full_name, s.profile')) {
      // POST /school/students/:id/parent-link — the mint's student lookup.
      return { rows: st.student ? [st.student] : [], rowCount: st.student ? 1 : 0 };
    }
    if (sql.includes('SELECT id, client_id, full_name, profile, profile_locked_at')) {
      return { rows: st.student ? [st.student] : [], rowCount: st.student ? 1 : 0 };
    }
    if (sql.includes('INSERT INTO parent_links')) {
      const [, , hash, url, label, note, expiresAt, uid, hasLabel, hasNote] = params as any[];
      const cur: LinkRow = st.link ?? {
        token_hash: null, url: null, label: null, note: null,
        expires_at: null, updated_at: '', updated_by: null,
      };
      st.link = {
        token_hash: hash ?? cur.token_hash,
        url: url ?? cur.url,
        label: hasLabel ? label : cur.label,
        note: hasNote ? note : cur.note,
        expires_at: expiresAt ?? cur.expires_at,
        updated_at: '2026-12-19T12:00:00.000Z',
        updated_by: uid,
      };
      return {
        rows: [{
          student_id: params[0],
          url: st.link.url,
          label: st.link.label,
          note: st.link.note,
          expires_at: st.link.expires_at,
          updated_at: st.link.updated_at,
          updated_by: st.link.updated_by,
        }],
        rowCount: 1,
      };
    }
    if (sql.includes('INSERT INTO audit_events')) return { rows: [], rowCount: 1 };
    if (sql.includes('FROM parent_links')) {
      // ONE row per student — resolved by student_id (client_id is the 2nd param).
      const [sid] = params as any[];
      const hit = st.link && sid === SID ? st.link : null;
      return {
        rows: hit
          ? [{ token_hash: hit.token_hash, url: hit.url, label: hit.label, note: hit.note, updated_at: hit.updated_at }]
          : [],
        rowCount: hit ? 1 : 0,
      };
    }
    if (sql.includes('SELECT s.id, s.admission_no, s.full_name, s.profile')) {
      return {
        rows: [{
          id: SID, admission_no: 'DEMOADM001', full_name: 'Aarav Sharma',
          profile: { parentMobile: '9990001111', fatherName: 'Rajesh', motherName: 'Neha' },
          class_name: 'V-A', school_name: 'Demo Public School',
        }],
        rowCount: 1,
      };
    }
    if (sql.includes('FROM card_token_revocations')) return { rows: [], rowCount: 0 };
    return { rows: [], rowCount: 0 };
  });
  return { query } as any;
}

const cardEventsSpy = () =>
  ({ recordCardEvent: jest.fn().mockResolvedValue(undefined), recordMany: jest.fn() } as unknown as CardEventsService);

describe('parent-link save — PATCH /school/students/:id/parent-link + public reflection', () => {
  it('happy path: saves url/label/note and the PUBLIC page reflects them', async () => {
    const st = state();
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    const out: any = await svc.saveParentLink(principal, SID, {
      url: `https://edumid-production.up.railway.app/api/v1/public/parent-profile/${mintIdentityToken(SID, CID, 'parent', 86400)}`,
      label: 'Aarav — annual profile update',
      note: 'Please confirm the new address before 25 Dec.',
    });
    expect(out.data).toMatchObject({
      studentId: SID,
      label: 'Aarav — annual profile update',
      note: 'Please confirm the new address before 25 Dec.',
      updatedBy: UID,
    });
    expect(out.data.url).toContain('/api/v1/public/parent-profile/');
    // audited (append-only audit_events)
    const audit = st.calls.find((c) => c.sql.includes('INSERT INTO audit_events'));
    expect(audit?.params[1]).toBe('parent_link.saved');
    expect(audit?.params[2]).toBe(`student:${SID}`);
    // …and the public read (same row) shows the caption.
    const token = String(out.data.url).split('/').pop() as string;
    const pub: any = await new StudentIdentityService(pool(st), {} as any).getPublicParentProfile(token);
    expect(pub.data.label).toBe('Aarav — annual profile update');
    expect(pub.data.note).toBe('Please confirm the new address before 25 Dec.');
    expect(pub.data.link).toMatchObject({ label: 'Aarav — annual profile update', note: 'Please confirm the new address before 25 Dec.' });
    // parent PII projection is untouched
    expect(pub.data.parent.fatherMobile).toBe('9990001111');
    expect(pub.data).not.toHaveProperty('aadhaar');
  });

  it('expiresInDays re-mints a token, stores its hash and keeps the old label', async () => {
    const st = state({ link: { token_hash: 'old', url: '/api/v1/public/parent-profile/old', label: 'kept', note: null, expires_at: null, updated_at: '2026-12-01T00:00:00.000Z', updated_by: UID } });
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    const out: any = await svc.saveParentLink(principal, SID, { expiresInDays: 3 });
    expect(out.data.token).toMatch(/\./);
    expect(out.data.url).toBe(`/api/v1/public/parent-profile/${out.data.token}`);
    expect(new Date(out.data.expiresAt).getTime()).toBeGreaterThan(Date.now());
    expect(out.data.label).toBe('kept'); // label untouched when not sent
    expect(st.link?.token_hash).not.toBe('old');
    expect(String(st.link?.token_hash)).toHaveLength(64);
  });

  it('label-only save keeps the previously saved url', async () => {
    const st = state({ link: { token_hash: 'h', url: 'https://edumid.in/p/x', label: null, note: null, expires_at: null, updated_at: '', updated_by: UID } });
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    const out: any = await svc.saveParentLink(principal, SID, { label: 'New caption' });
    expect(out.data.url).toBe('https://edumid.in/p/x');
    expect(out.data.label).toBe('New caption');
  });

  it('invalid url / bad label / bad expiry / empty body → 400 VALIDATION', async () => {
    const svc = new SchoolDataService(pool(state()), cardEventsSpy());
    for (const body of [
      { url: 'not-a-url' },
      { url: 'http://evil.example.com/public/parent-profile/abcdefghijklmnopqrstuvwxyz' },
      { url: 'https://evil.example.com/public/parent-profile/abcdefghijklmnopqrstuvwxyz' },
      { url: 'https://edumid.in/public/parent-profile/short' },
      { url: 'https://user:pw@edumid.in/x' },
      { label: 'x'.repeat(121) },
      { note: 'x'.repeat(501) },
      { expiresInDays: 0 },
      { expiresInDays: 91 },
      {},
    ]) {
      await expect(svc.saveParentLink(principal, SID, body as any)).rejects.toMatchObject({
        response: { code: 'VALIDATION' },
      });
      await expect(svc.saveParentLink(principal, SID, body as any)).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('teacher / staff / vendor_admin → 403 NOT_AUTHORISED', async () => {
    const svc = new SchoolDataService(pool(state()), cardEventsSpy());
    for (const u of [teacher, staff, vendorAdmin]) {
      await expect(svc.saveParentLink(u, SID, { label: 'x' })).rejects.toBeInstanceOf(ForbiddenException);
    }
  });

  it('unknown / foreign / malformed student → 404 STUDENT_NOT_FOUND', async () => {
    const svc = new SchoolDataService(pool(state({ student: null })), cardEventsSpy());
    await expect(svc.saveParentLink(principal, OTHER_SID, { label: 'x' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(svc.saveParentLink(principal, 'not-a-uuid', { label: 'x' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('locked profile → 409 PROFILE_LOCKED (prototype string)', async () => {
    const st = state({ student: { ...STUDENT, profile_locked_at: '2026-12-18T00:00:00.000Z' } });
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    await expect(svc.saveParentLink(principal, SID, { label: 'x' })).rejects.toBeInstanceOf(ConflictException);
    await expect(svc.saveParentLink(principal, SID, { label: 'x' })).rejects.toMatchObject({
      response: { code: 'PROFILE_LOCKED', message: 'Prevent further edits once verified' },
    });
    expect(st.calls.some((c) => c.sql.includes('INSERT INTO parent_links'))).toBe(false);
  });

  it('re-mint without a parent contact → 409 PARENT_CONTACT_MISSING', async () => {
    const st = state({ student: { ...STUDENT, profile: {} as Record<string, unknown> } });
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    await expect(svc.saveParentLink(principal, SID, { expiresInDays: 7 })).rejects.toMatchObject({
      response: { code: 'PARENT_CONTACT_MISSING' },
    });
  });

  // ── live gap (lead's :3110 probe): POST mint → PATCH {label,note} only ──
  it('POST mint → PATCH {label,note} only → PUBLIC page shows the caption + stored url/expiry', async () => {
    const st = state();
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    const minted: any = await svc.parentLink(principal, SID, { expiresInDays: 7 });
    expect(minted.data.token).toMatch(/\./);
    // the mint itself binds the ONE parent_links row (token hash stored)
    expect(st.link?.token_hash).toHaveLength(64);

    const saved: any = await svc.saveParentLink(principal, SID, { label: 'Papa ka link', note: 'Demo note' });
    expect(saved.data.url).toBe(`/api/v1/public/parent-profile/${minted.data.token}`);
    expect(saved.data.expiresAt).toBeTruthy();
    expect(saved.data.label).toBe('Papa ka link');
    expect(saved.data.note).toBe('Demo note');

    const pub: any = await new StudentIdentityService(pool(st), {} as any).getPublicParentProfile(minted.data.token);
    expect(pub.data.label).toBe('Papa ka link');
    expect(pub.data.note).toBe('Demo note');
    expect(pub.data.link).toMatchObject({ label: 'Papa ka link', note: 'Demo note', url: saved.data.url });
  });

  it('label-only save on a never-minted record (token_hash NULL) still shows on the public page', async () => {
    const token = mintIdentityToken(SID, CID, 'parent', 86400);
    const st = state();
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    await svc.saveParentLink(principal, SID, { label: 'Caption only' });
    expect(st.link?.token_hash).toBeNull();
    const pub: any = await new StudentIdentityService(pool(st), {} as any).getPublicParentProfile(token);
    expect(pub.data.label).toBe('Caption only');
  });

  it('re-mint invalidates the PREVIOUS token on the public page; the new token keeps the caption', async () => {
    const oldToken = mintIdentityToken(SID, CID, 'parent', 86400);
    const st = state({
      link: {
        token_hash: tokenHash(oldToken),
        url: `/api/v1/public/parent-profile/${oldToken}`,
        label: 'kept',
        note: null,
        expires_at: null,
        updated_at: '2026-12-01T00:00:00.000Z',
        updated_by: UID,
      },
    });
    const svc = new SchoolDataService(pool(st), cardEventsSpy());
    const out: any = await svc.saveParentLink(principal, SID, { expiresInDays: 3 });
    const ident = new StudentIdentityService(pool(st), {} as any);
    expect(await ident.getPublicParentProfile(oldToken)).toBeNull();
    const fresh: any = await ident.getPublicParentProfile(out.data.token);
    expect(fresh.data.label).toBe('kept');
  });
});
