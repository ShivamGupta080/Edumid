import { FormSettingsService } from './form-settings.service';
import {
  DEFAULT_FIELDS,
  applyFormFilter,
  entityFromSlug,
  normalizeEntityDoc,
  validateEntityDocWrite,
} from './form-settings.constants';

/**
 * FORM SETTINGS — single source of truth (owner ruling 2026-12-19).
 *
 * Locks the contract every other surface depends on:
 *   1. Per-entity documents (students | teachers | staff) with the canonical
 *      field shape `key,label,type,show,required,locked,options`; a missing
 *      entity (staff) is filled from the prototype defaults, never left empty.
 *   2. TENANT isolation — school A's document can never be read or written by
 *      school B (the write is scoped to the caller's client id).
 *   3. Snapshot filter — a `show:false` field never reaches the design / print /
 *      production payload; a shown `required:true` field without a value is an
 *      honest 400 VALIDATION listing the field; a locked field turned off is a
 *      409 FIELD_LOCKED naming the key.
 *   4. Card payload — only `show:true` fields, values from the student row,
 *      hidden keys listed without their values.
 */

type Row = Record<string, any>;
const A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';

/** In-memory form_settings store keyed by client id (real SQL dispatch). */
function storePool(initial: Record<string, Row> = {}) {
  const rows: Record<string, Row> = { ...initial };
  const query = jest.fn(async (sql: string, params: any[] = []) => {
    if (sql.includes('FROM form_settings WHERE client_id')) {
      const r = rows[params[0]];
      return { rows: r ? [{ id: r.id, settings: r.settings, updated_at: r.updated_at }] : [], rowCount: r ? 1 : 0 };
    }
    if (sql.includes('INSERT INTO form_settings')) {
      const clientId = params[0];
      const settings = JSON.parse(params[1]);
      const prev = rows[clientId];
      rows[clientId] = { id: prev?.id ?? `form-${clientId}`, settings, updated_at: '2026-12-19T00:00:00Z' };
      return { rows: [{ settings, updated_at: rows[clientId].updated_at }], rowCount: 1 };
    }
    return { rows: [], rowCount: 0 };
  });
  return { pool: { query } as any, query, rows };
}

const demoDoc = {
  id: 'form-a',
  settings: {
    admn: 'auto',
    fields: {
      student: [
        { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true },
        { k: 'name', label: 'Full name', on: true, req: true },
        { k: 'email', label: 'Email', on: false, req: false },
      ],
      teacher: [{ k: 'empid', label: 'Employee ID', on: true, req: true, lock: true }],
      // staff intentionally absent → defaults must fill it
    },
    custom: { student: [{ id: 'cf_1', label: 'Section', type: 'Text', on: true, req: true, options: [] }] },
  },
  updated_at: '2026-12-18T10:00:00Z',
};

describe('FormSettingsService — single source of truth', () => {
  // ── 1. per-entity document shape ──────────────────────────────────────────
  it('students/teachers/staff each resolve to their own document; staff is filled from defaults', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);

    const students = await svc.entityDoc(A, 'students');
    expect(students.doc.entity).toBe('students');
    expect(students.doc.tab).toBe('student');
    const admno = students.doc.fields.find((f) => f.key === 'admno')!;
    expect(admno).toEqual({ key: 'admno', label: 'Admission Number', type: 'text', show: true, required: true, locked: true, options: [] });
    expect(students.doc.fields.find((f) => f.key === 'email')!.show).toBe(false);
    // the school's SAVED list is the form (3 fields here, not the whole prototype set)
    expect(students.doc.fields.map((f) => f.key)).toEqual(['admno', 'name', 'email']);
    expect(students.doc.custom.map((c) => c.label)).toEqual(['Section']);

    const teachers = await svc.entityDoc(A, 'teachers');
    expect(teachers.doc.fields.find((f) => f.key === 'empid')!.locked).toBe(true);

    const staff = await svc.entityDoc(A, 'staff');
    expect(staff.doc.fields.map((f) => f.key)).toEqual(DEFAULT_FIELDS.staff.map((f) => f.key));
    expect(staff.doc.fields.find((f) => f.key === 'staffid')!.required).toBe(true);
  });

  it('a school with NO form_settings row still gets the prototype defaults (never an empty form)', async () => {
    const { pool } = storePool({});
    const svc = new FormSettingsService(pool);
    const staff = await svc.entityDoc(A, 'staff');
    expect(staff.updatedAt).toBeNull();
    expect(staff.doc.fields.length).toBe(DEFAULT_FIELDS.staff.length);
    expect(staff.doc.admissionMode).toBe('auto');
  });

  it('all three entities load from ONE row in one call', async () => {
    const { pool, query } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const all = await svc.allEntityDocs(A);
    expect(Object.keys(all)).toEqual(['students', 'teachers', 'staff']);
    expect(query).toHaveBeenCalledTimes(1);
  });

  // ── 2. tenant isolation ───────────────────────────────────────────────────
  it('school B reads ITS own document — school A’s row is never returned', async () => {
    const { pool } = storePool({
      [A]: demoDoc,
      [B]: {
        id: 'form-b',
        settings: { admn: 'manual', fields: { student: [{ k: 'admno', label: 'B admission', on: true, req: true, lock: true }] } },
        updated_at: '2026-12-19T01:00:00Z',
      },
    });
    const svc = new FormSettingsService(pool);
    const b = await svc.entityDoc(B, 'students');
    expect(b.settings.admn).toBe('manual');
    expect(b.doc.fields.find((f) => f.key === 'admno')!.label).toBe('B admission');
    const a = await svc.entityDoc(A, 'students');
    expect(a.settings.admn).toBe('auto');
  });

  it('a write for school A never touches school B’s row', async () => {
    const { pool, rows } = storePool({ [A]: demoDoc, [B]: { id: 'form-b', settings: {}, updated_at: 'x' } });
    const svc = new FormSettingsService(pool);
    await svc.saveEntityDoc(A, 'students', {
      fields: [{ key: 'admno', label: 'Admission Number', show: true, required: true, locked: true }],
    });
    expect(rows[A].settings.fields.student[0].k).toBe('admno');
    expect(rows[B].settings).toEqual({});
  });

  // ── 3. save + lock ────────────────────────────────────────────────────────
  it('save keeps the compact stored shape and the other entities untouched', async () => {
    const { pool, rows } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const saved = await svc.saveEntityDoc(A, 'students', {
      fields: [
        { key: 'admno', label: 'Admission Number', show: true, required: true, locked: true },
        { key: 'name', label: 'Full name', show: true, required: true },
        { key: 'email', label: 'Email', show: false },
      ],
      custom: [{ id: 'cf_1', label: 'Section', type: 'Text', show: true, required: true }],
    });
    expect(saved.doc.fields.find((f) => f.key === 'email')!.show).toBe(false);
    const disk = rows[A].settings;
    expect(disk.fields.student.find((f: any) => f.k === 'email').on).toBe(false);
    expect(disk.fields.teacher).toEqual(demoDoc.settings.fields.teacher); // untouched
    expect(disk.admn).toBe('auto'); // preserved
  });

  it('locked field turned OFF or removed → 409 FIELD_LOCKED with the field key', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    await expect(
      svc.saveEntityDoc(A, 'students', {
        fields: [
          { key: 'admno', label: 'Admission Number', show: false, required: true, locked: true },
          { key: 'name', label: 'Full name', show: true, required: true },
        ],
      }),
    ).rejects.toMatchObject({ response: { code: 'FIELD_LOCKED', field: 'admno' } });
    await expect(
      svc.saveEntityDoc(A, 'students', {
        fields: [{ key: 'name', label: 'Full name', show: true, required: true }],
      }),
    ).rejects.toMatchObject({ response: { code: 'FIELD_LOCKED', field: 'admno' } });
  });

  it('malformed field writes are 400 INVALID_SETTINGS (missing key / bad flag / bad type)', () => {
    const existing = normalizeEntityDoc(demoDoc.settings, 'students');
    const code = (fn: () => unknown) => {
      try { fn(); return 'NO_THROW'; } catch (e: any) { return e?.response?.code ?? 'NO_CODE'; }
    };
    expect(code(() => validateEntityDocWrite('students', existing, { fields: [{ label: 'x' }] }))).toBe('INVALID_SETTINGS');
    expect(code(() => validateEntityDocWrite('students', existing, { fields: [{ key: 'admno', label: 'a', show: 'yes' }] }))).toBe('INVALID_SETTINGS');
    expect(code(() => validateEntityDocWrite('students', existing, { fields: [{ key: 'admno', label: 'a', type: 'nope' }] }))).toBe('INVALID_SETTINGS');
    expect(code(() => validateEntityDocWrite('students', existing, 'nope'))).toBe('INVALID_SETTINGS');
  });

  // ── 4. snapshot + payload filter ──────────────────────────────────────────
  it('snapshot freezes the school’s current document (show/required/locked set)', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const snap: any = await svc.snapshot(A, 'students');
    expect(snap.source).toBe('form_settings');
    expect(snap.entity).toBe('students');
    expect(snap.visible).toContain('admno');
    expect(snap.visible).not.toContain('email'); // show:false
    expect(snap.fields.find((f: any) => f.key === 'admno').locked).toBe(true);
  });

  it('show:false fields are REMOVED from the design/print/production payload', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const out = await svc.filterPayload(A, 'students', {
      admno: 'ADM-1', name: 'Aarav', email: 'a@x.com', cf_1: 'A',
    });
    expect(out.payload).toEqual({ admno: 'ADM-1', name: 'Aarav' });
    expect(out.payload.email).toBeUndefined();
    expect(out.dropped).toContain('email');
    expect(out.source).toBe('form_settings');
  });

  it('a shown required field without a value → 400 VALIDATION listing the field', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    await expect(svc.filterPayload(A, 'students', { admno: 'ADM-1' })).rejects.toMatchObject({
      response: { code: 'VALIDATION', missing: ['name'], entity: 'students' },
    });
  });

  it('the instance SNAPSHOT decides, not the live document (a later edit cannot change a proof)', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const snap = await svc.snapshot(A, 'students');
    // School later switches `email` ON in the live document…
    await svc.saveEntityDoc(A, 'students', {
      fields: [
        { key: 'admno', label: 'Admission Number', show: true, required: true, locked: true },
        { key: 'name', label: 'Full name', show: true, required: true },
        { key: 'email', label: 'Email', show: true },
      ],
    });
    // …but the existing instance still prints with its own snapshot (email stays off).
    const out = await svc.filterPayload(A, 'students', { admno: 'ADM-1', name: 'Aarav', email: 'a@x.com' }, snap);
    expect(out.payload.email).toBeUndefined();
    expect(out.source).toBe('snapshot');
  });

  it('required:false + missing value → field simply absent (no 400)', () => {
    const doc = normalizeEntityDoc({ fields: { student: [{ k: 'admno', label: 'Admission Number', on: true, req: false }] } }, 'students');
    const out = applyFormFilter(doc, { admno: '' });
    expect(out.missingRequired).toEqual([]);
    expect(out.fields.find((f) => f.key === 'admno')).toBeUndefined();
  });

  // ── 5. card payload ───────────────────────────────────────────────────────
  it('card payload carries ONLY show:true fields with real values; hidden keys carry no value', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const payload = await svc.buildStudentCardPayload(A, {
      id: 's1',
      admission_no: 'ADM-7',
      full_name: 'Aarav Sharma',
      roll_no: '3',
      class_name: '7-A',
      profile: { gender: 'Male', bloodGroup: 'O+', email: 'secret@x.com', parentMobile: '9999999999' },
      custom_fields: { cf_1: 'A' },
    });
    expect(payload.entity).toBe('students');
    expect(payload.fields.map((f) => f.key)).toEqual(['admno', 'name']);
    expect(payload.fields.find((f) => f.key === 'admno')!.value).toBe('ADM-7');
    expect(payload.fields.find((f) => f.key === 'name')!.value).toBe('Aarav Sharma');
    // a field NOT in the school's saved list never appears (the list IS the form)
    expect(payload.fields.some((f) => f.key === 'pphone')).toBe(false);
    // `email` is switched OFF in Form Settings → absent + listed without a value
    expect(payload.fields.some((f) => f.key === 'email')).toBe(false);
    expect(payload.hidden).toContainEqual({ key: 'email', label: 'Email' });
    expect(payload.custom.find((c) => c.id === 'cf_1')!.value).toBe('A');
    expect(payload.missingRequired).toEqual([]);
  });

  it('father falls back to profile.guardian (and father_wa to guardianPhone); rollNo maps the roll_no column', async () => {
    const { pool } = storePool({
      [A]: {
        id: 'form-a',
        settings: {
          admn: 'manual',
          fields: {
            student: [
              { k: 'admno', label: 'Admission Number', on: true, req: true, lock: true },
              { k: 'rollNo', label: 'Roll No', on: true, req: false },
              { k: 'father', label: 'Father name', on: true, req: false },
              { k: 'father_wa', label: 'Father WhatsApp', on: true, req: false },
              { k: 'mother', label: 'Mother name', on: true, req: false },
            ],
            teacher: [],
          },
          custom: { student: [] },
        },
        updated_at: '2026-12-18T10:00:00Z',
      },
    });
    const svc = new FormSettingsService(pool);
    const payload = await svc.buildStudentCardPayload(A, {
      id: 's3',
      admission_no: 'ADM-9',
      full_name: 'Aarav Sharma',
      roll_no: '17',
      class_name: '7-A',
      // No fatherName/fatherWhatsapp — the profile stores the guardian only.
      profile: { guardian: 'Nilesh Sharma', guardianPhone: '9876500000' },
      custom_fields: {},
    });
    expect(payload.fields.find((f) => f.key === 'rollNo')!.value).toBe('17');
    expect(payload.fields.find((f) => f.key === 'father')!.value).toBe('Nilesh Sharma');
    expect(payload.fields.find((f) => f.key === 'father_wa')!.value).toBe('9876500000');
    // mother still honest null (no motherName / no guardian fallback)
    expect(payload.fields.find((f) => f.key === 'mother')!.value).toBeNull();
  });

  it('a required field with no stored value is reported honestly in missingRequired', async () => {
    const { pool } = storePool({ [A]: demoDoc });
    const svc = new FormSettingsService(pool);
    const payload = await svc.buildStudentCardPayload(A, {
      id: 's2', admission_no: 'ADM-8', full_name: null, roll_no: null,
      class_name: null, profile: {}, custom_fields: {},
    });
    expect(payload.missingRequired).toContain('name');
    expect(payload.fields.find((f) => f.key === 'name')!.value).toBeNull();
  });

  // ── 6. slug helper ────────────────────────────────────────────────────────
  it('entity slugs are exactly students | teachers | staff (anything else is not an entity)', () => {
    expect(entityFromSlug('students')).toBe('students');
    expect(entityFromSlug('Teachers')).toBe('teachers');
    expect(entityFromSlug('staff')).toBe('staff');
    expect(entityFromSlug('student')).toBeNull();
    expect(entityFromSlug('33333333-3333-3333-3333-333333333333')).toBeNull();
  });
});
