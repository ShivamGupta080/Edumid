import { VendorFormSettingsController } from './vendor-form-settings.controller';
import { PROTOTYPE_FORM_FIELDS, PROTOTYPE_FORM_HINTS, VendorFormSettingsService } from './vendor-form-settings.service';

/**
 * Vendor-side Form settings (sub-vendor console screen 10) — mock-pool unit
 * spec (ported with the endpoint from D:/EDUMID clients/form-settings.spec.ts).
 * No live DB: the pool is a fake whose replies are driven by per-test SQL
 * handlers, so every assertion is on the SQL + params the service really issues
 * and on the HTTP shape it really returns.
 *
 * Contract under test (prototype = truth):
 *   - right role → 200, the prototype's 11 rows, locked admission number
 *   - wrong role → 403 (school-side caller AND vendor-less caller), no query
 *   - no token   → 401
 *   - foreign client → 404 (BR-004 empty-not-leak)
 *   - save/reset/delete → a REAL upsert into form_settings, doc echoed back
 */
describe('Vendor form settings — vendor console screen 10', () => {
  const CLIENT = 'c1a2b3c4-0001-4000-8000-000000000001';
  const VENDOR = 'a1b2c3d4-0001-4000-8000-000000000001';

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

  const CLIENT_SQL = (sql: string) =>
    sql.includes('FROM clients') && sql.includes('owner_vendor_id = $2 OR servicing_vendor_id = $2');
  const READ_SQL = (sql: string) => sql.includes('FROM form_settings') && sql.includes('AS doc');
  const WRITE_SQL = (sql: string) => sql.includes('INSERT INTO form_settings') && sql.includes('ON CONFLICT (client_id)');

  const clientRow = { rows: [{ id: CLIENT, name: 'Greenfield Public School', school_code: 'GPS100' }] };

  /** Builds the controller on a real service with a fake pool. */
  function build(opts: { stored?: unknown; access?: boolean } = {}) {
    const pool = mockPool([
      (sql) => (CLIENT_SQL(sql) ? (opts.access === false ? { rows: [] } : clientRow) : undefined),
      (sql) => (READ_SQL(sql) ? { rows: [{ doc: opts.stored ?? null, updated_at: new Date('2026-12-01T10:00:00Z') }] } : undefined),
      (sql, params) =>
        WRITE_SQL(sql)
          ? { rows: [{ doc: JSON.parse(String(params[1])), updated_at: new Date('2026-12-02T10:00:00Z') }] }
          : undefined,
    ]);
    const service = new VendorFormSettingsService(pool as any);
    return { c: new VendorFormSettingsController(service), pool };
  }

  const vendorUser = { sub: 'u1', role: 'vendor_admin', vendor: VENDOR, client: null } as any;
  const staffUser = { sub: 'u2', role: 'vendor_staff', vendor: VENDOR, client: null } as any;
  const schoolUser = { sub: 'p1', role: 'school_admin', vendor: VENDOR, client: CLIENT } as any;
  const noVendorUser = { sub: 'u3', role: 'field_executive', vendor: null, client: null } as any;

  const protoFieldKeys = PROTOTYPE_FORM_FIELDS.map((f) => f.key);

  // ── GET ──────────────────────────────────────────────────────────────────
  describe('GET /clients/:clientId/form-settings', () => {
    it('200 — right role: serves the prototype field set (11 rows) when nothing is stored', async () => {
      const { c } = build();
      const res: any = await c.get({ user: vendorUser } as any, CLIENT);
      expect(res.data.source).toBe('prototype-defaults');
      expect(res.data.fields).toHaveLength(11);
      expect(res.data.fields.map((f: any) => f.key)).toEqual(protoFieldKeys);
      expect(res.data.counts).toEqual({ total: 11, shown: 10, required: 7, custom: 2 });
      expect(res.data.clientName).toBe('Greenfield Public School');
      expect(res.meta.storage).toBe('form_settings.settings.fields.student');
    });

    it('locked prototype row: admission number is always shown + required, never teacher-editable', async () => {
      const { c } = build();
      const res: any = await c.get({ user: vendorUser } as any, CLIENT);
      expect(res.data.fields.find((f: any) => f.key === 'admissionNo')).toMatchObject({
        show: true, required: true, locked: true, teacherEditable: false,
      });
      expect(res.data.fields.find((f: any) => f.key === 'aadhaar')).toMatchObject({
        show: false, required: false, teacherEditable: false, sensitive: true,
      });
    });

    it("hint text is the prototype's own sub-line (screen 10) and NULL where it shows none", async () => {
      const { c } = build();
      const res: any = await c.get({ user: vendorUser } as any, CLIENT);
      const hints = Object.fromEntries(res.data.fields.map((f: any) => [f.key, f.hint]));
      expect(hints).toEqual({
        admissionNo: 'Unique in the school',
        name: null,
        classSection: null,
        rollNo: null,
        dob: null,
        bloodGroup: null,
        parentMobile: null,
        address: null,
        aadhaar: 'Never shown to teachers or staff',
        house: 'Dropdown · Tagore, Raman, Bose, Kalam',
        busRoute: 'Text · shown on the card back',
      });
      expect(hints).toEqual(PROTOTYPE_FORM_HINTS);
      const flat = JSON.stringify(res.data.fields);
      expect(flat).not.toContain('key ');
      expect(flat).not.toContain('Full legal name');
      expect(flat).not.toContain('e.g. 7-B');
    });

    it('a stored custom field saved with hint null gets the prototype hint shape on READ', async () => {
      const stored = [
        ...PROTOTYPE_FORM_FIELDS.map((f, i) => ({ ...f, order: i })),
        { key: 'busStop', label: 'Bus stop', type: 'text', show: true, required: false, locked: false, teacherEditable: true, custom: true, sensitive: false, hint: null, options: [], order: 11 },
        { key: 'stream', label: 'Stream', type: 'dropdown', show: true, required: false, locked: false, teacherEditable: true, custom: true, sensitive: false, hint: null, options: ['Science', 'Commerce'], order: 12 },
      ];
      const { c } = build({ stored });
      const res: any = await c.get({ user: vendorUser } as any, CLIENT);
      const byKey = Object.fromEntries(res.data.fields.map((f: any) => [f.key, f]));
      expect(byKey.busStop.hint).toBe('Text · added by you');
      expect(byKey.stream.hint).toBe('Dropdown · Science, Commerce');
      expect(byKey.house.hint).toBe('Dropdown · Tagore, Raman, Bose, Kalam');
    });

    it('200 — vendor_staff can read; SQL scopes to owner OR servicing and binds only the vendor claim', async () => {
      const { c, pool } = build();
      const res: any = await c.get({ user: staffUser } as any, CLIENT);
      expect(res.data.fields).toHaveLength(11);
      const access = pool.calls.find((x) => CLIENT_SQL(x.sql))!;
      expect(access.params).toEqual([CLIENT, VENDOR]);
    });

    it('serves a STORED doc verbatim (source=stored) instead of the defaults', async () => {
      const stored = [
        { key: 'admissionNo', label: 'Admission number', type: 'text', show: true, required: true, locked: true, teacherEditable: false, custom: false, sensitive: false, hint: null, options: [], order: 0 },
        { key: 'name', label: 'Student name', type: 'text', show: true, required: true, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [], order: 1 },
      ];
      const { c } = build({ stored });
      const res: any = await c.get({ user: vendorUser } as any, CLIENT);
      expect(res.data.source).toBe('stored');
      expect(res.data.fields.map((f: any) => f.key)).toEqual(['admissionNo', 'name']);
      expect(res.data.counts).toEqual({ total: 2, shown: 2, required: 2, custom: 0 });
      expect(res.meta.reason).toBeUndefined();
    });

    it('403 — wrong role (school-side caller carrying a client claim), no query at all', async () => {
      const { c, pool } = build();
      await expect(c.get({ user: schoolUser } as any, CLIENT)).rejects.toMatchObject({
        response: { code: 'NOT_AUTHORISED' },
      });
      expect(pool.calls).toHaveLength(0);
    });

    it('403 — caller with no vendor claim', async () => {
      const { c, pool } = build();
      await expect(c.get({ user: noVendorUser } as any, CLIENT)).rejects.toMatchObject({
        response: { code: 'NO_VENDOR_SCOPE' },
      });
      expect(pool.calls).toHaveLength(0);
    });

    it('401 — no token', async () => {
      const { c, pool } = build();
      await expect(c.get({} as any, CLIENT)).rejects.toBeDefined();
      expect(pool.calls).toHaveLength(0);
    });

    it('404 — foreign client (BR-004: not owned, not serviced)', async () => {
      const { c } = build({ access: false });
      await expect(c.get({ user: vendorUser } as any, CLIENT)).rejects.toMatchObject({
        response: { code: 'CLIENT_NOT_FOUND' },
      });
    });

    it('404 — malformed clientId never reaches pg', async () => {
      const { c, pool } = build();
      await expect(c.get({ user: vendorUser } as any, 'not-a-uuid')).rejects.toMatchObject({
        response: { code: 'CLIENT_NOT_FOUND' },
      });
      expect(pool.calls).toHaveLength(0);
    });

    it('super_admin is platform-wide (client claim allowed), still scoped to its vendor claim', async () => {
      const { c } = build();
      const res: any = await c.get({ user: { ...vendorUser, role: 'super_admin', client: CLIENT } } as any, CLIENT);
      expect(res.data.fields).toHaveLength(11);
    });
  });

  // ── PATCH ────────────────────────────────────────────────────────────────
  describe('PATCH /clients/:clientId/form-settings', () => {
    const body = (over: any[] = []) => [...PROTOTYPE_FORM_FIELDS.map((f) => ({ key: f.key })), ...over] as any;
    /** The controller takes the SaveFormSettingsDto envelope, not a bare array. */
    const dto = (over: any[] = []) => ({ fields: body(over) }) as any;

    it('200 — right role: real upsert, doc echoed, order assigned from the array', async () => {
      const { c, pool } = build();
      const res: any = await c.save({ user: vendorUser } as any, CLIENT, dto());
      expect(res.data.source).toBe('stored');
      expect(res.data.fields).toHaveLength(11);
      expect(res.data.fields[0]).toMatchObject({ key: 'admissionNo', order: 0 });
      const write = pool.calls.find((x) => WRITE_SQL(x.sql))!;
      expect(write.params[0]).toBe(CLIENT);
      expect(JSON.parse(String(write.params[1]))).toHaveLength(11);
      expect(write.sql).toContain("jsonb_build_object('student'");
      expect(write.sql).toContain("'fields'");
      expect(res.meta.persisted).toBe(true);
    });

    it('adds a custom field (text) with show/required/teacherEditable applied', async () => {
      const { c } = build();
      const res: any = await c.save({ user: vendorUser } as any, CLIENT, dto([
        { key: 'busStop', label: 'Bus stop', type: 'text', show: true, required: true, teacherEditable: false },
      ]));
      const cf = res.data.fields.find((f: any) => f.key === 'busStop');
      expect(cf).toMatchObject({
        label: 'Bus stop', type: 'text', show: true, required: true, teacherEditable: false, custom: true, order: 11,
      });
      expect(res.data.counts).toEqual({ total: 12, shown: 11, required: 8, custom: 3 });
    });

    it('prototype rule: Show OFF clears Required', async () => {
      const { c } = build();
      const res: any = await c.save({ user: vendorUser } as any, CLIENT, {
        fields: body().map((f: any) => (f.key === 'address' ? { ...f, show: false, required: true } : f)),
      } as any);
      expect(res.data.fields.find((f: any) => f.key === 'address')).toMatchObject({ show: false, required: false });
    });

    it('locked admission number cannot be hidden/required-off (prototype "Protected")', async () => {
      const { c } = build();
      const res: any = await c.save({ user: vendorUser } as any, CLIENT, {
        fields: body().map((f: any) => (f.key === 'admissionNo' ? { ...f, show: false, required: false, teacherEditable: true } : f)),
      } as any);
      expect(res.data.fields.find((f: any) => f.key === 'admissionNo')).toMatchObject({
        show: true, required: true, teacherEditable: false, locked: true,
      });
    });

    it('omitted flags fall back to the CURRENT doc (a partial body cannot re-show a hidden field)', async () => {
      const stored = [
        { key: 'admissionNo', label: 'Admission number', type: 'text', show: true, required: true, locked: true, teacherEditable: false, custom: false, sensitive: false, hint: null, options: [], order: 0 },
        { key: 'name', label: 'Student name', type: 'text', show: false, required: false, locked: false, teacherEditable: true, custom: false, sensitive: false, hint: null, options: [], order: 1 },
      ];
      const { c } = build({ stored });
      const res: any = await c.save({ user: vendorUser } as any, CLIENT, { fields: [{ key: 'admissionNo' }, { key: 'name' }] } as any);
      expect(res.data.fields.find((f: any) => f.key === 'name')).toMatchObject({ show: false, required: false });
    });

    it('400 — duplicate field key', async () => {
      const { c, pool } = build();
      await expect(
        c.save({ user: vendorUser } as any, CLIENT, { fields: [{ key: 'name' }, { key: 'name' }] } as any),
      ).rejects.toMatchObject({ response: { code: 'DUPLICATE_FIELD_KEY' } });
      expect(pool.calls.some((x) => WRITE_SQL(x.sql))).toBe(false);
    });

    it('400 — dropdown custom field without options', async () => {
      const { c } = build();
      await expect(
        c.save({ user: vendorUser } as any, CLIENT, { fields: [{ key: 'stream', label: 'Stream', type: 'dropdown' }] } as any),
      ).rejects.toMatchObject({ response: { code: 'DROPDOWN_OPTIONS_REQUIRED' } });
    });

    it('400 — unknown type', async () => {
      const { c } = build();
      await expect(
        c.save({ user: vendorUser } as any, CLIENT, { fields: [{ key: 'x', type: 'video' }] } as any),
      ).rejects.toMatchObject({ response: { code: 'VALIDATION' } });
    });

    it('400 — empty list (the screen always sends its rows)', async () => {
      const { c } = build();
      await expect(c.save({ user: vendorUser } as any, CLIENT, { fields: [] } as any)).rejects.toMatchObject({
        response: { code: 'VALIDATION' },
      });
    });

    it('403 — wrong role, and NOTHING is written', async () => {
      const { c, pool } = build();
      await expect(c.save({ user: schoolUser } as any, CLIENT, dto())).rejects.toMatchObject({
        response: { code: 'NOT_AUTHORISED' },
      });
      expect(pool.calls).toHaveLength(0);
    });

    it('401 — no token', async () => {
      const { c, pool } = build();
      await expect(c.save({} as any, CLIENT, dto())).rejects.toBeDefined();
      expect(pool.calls).toHaveLength(0);
    });
  });

  // ── DELETE custom field ──────────────────────────────────────────────────
  describe('DELETE /clients/:clientId/form-settings/custom/:fieldId', () => {
    it('200 — removes a stored custom field and persists the remaining list', async () => {
      const stored = PROTOTYPE_FORM_FIELDS.map((f, i) => ({ ...f, order: i }));
      const { c, pool } = build({ stored });
      const res: any = await c.removeCustom({ user: vendorUser } as any, CLIENT, 'house');
      expect(res.data.removed).toEqual({ key: 'house', label: 'House' });
      expect(res.data.fields.map((f: any) => f.key)).not.toContain('house');
      expect(res.data.fields).toHaveLength(10);
      expect(res.data.fields[9]).toMatchObject({ key: 'busRoute', order: 9 });
      expect(pool.calls.some((x) => WRITE_SQL(x.sql))).toBe(true);
    });

    it('200 — with nothing stored yet the prototype defaults are materialised minus that field', async () => {
      const { c } = build();
      const res: any = await c.removeCustom({ user: vendorUser } as any, CLIENT, 'busRoute');
      expect(res.data.fields).toHaveLength(10);
      expect(res.data.fields.map((f: any) => f.key)).not.toContain('busRoute');
    });

    it('409 — a fixed prototype column is not deletable (switch Show off instead)', async () => {
      const { c, pool } = build();
      await expect(c.removeCustom({ user: vendorUser } as any, CLIENT, 'dob')).rejects.toMatchObject({
        response: { code: 'NOT_A_CUSTOM_FIELD' },
      });
      expect(pool.calls.some((x) => WRITE_SQL(x.sql))).toBe(false);
    });

    it('404 — unknown field key', async () => {
      const { c } = build();
      await expect(c.removeCustom({ user: vendorUser } as any, CLIENT, 'nope')).rejects.toMatchObject({
        response: { code: 'FIELD_NOT_FOUND' },
      });
    });

    it('403 — wrong role / 401 — no token', async () => {
      const a = build();
      await expect(a.c.removeCustom({ user: schoolUser } as any, CLIENT, 'house')).rejects.toMatchObject({
        response: { code: 'NOT_AUTHORISED' },
      });
      expect(a.pool.calls).toHaveLength(0);
      const b = build();
      await expect(b.c.removeCustom({} as any, CLIENT, 'house')).rejects.toBeDefined();
      expect(b.pool.calls).toHaveLength(0);
    });
  });

  // ── POST reset ───────────────────────────────────────────────────────────
  describe('POST /clients/:clientId/form-settings/reset', () => {
    it('200 — restores the prototype default field set (real upsert)', async () => {
      const stored = [{ key: 'name', label: 'N', type: 'text', show: false, required: false, locked: false, teacherEditable: false, custom: false, sensitive: false, hint: null, options: [], order: 0 }];
      const { c, pool } = build({ stored });
      const res: any = await c.reset({ user: vendorUser } as any, CLIENT);
      expect(res.data.fields.map((f: any) => f.key)).toEqual(protoFieldKeys);
      expect(res.data.fields[0]).toMatchObject({ key: 'admissionNo', locked: true, show: true, required: true });
      expect(res.meta.persisted).toBe(true);
      expect(res.meta.reason).toMatch(/prototype default field set/);
      expect(pool.calls.some((x) => WRITE_SQL(x.sql))).toBe(true);
    });

    it('403 — wrong role / 401 — no token, nothing written', async () => {
      const a = build();
      await expect(a.c.reset({ user: schoolUser } as any, CLIENT)).rejects.toMatchObject({
        response: { code: 'NOT_AUTHORISED' },
      });
      expect(a.pool.calls).toHaveLength(0);
      const b = build();
      await expect(b.c.reset({} as any, CLIENT)).rejects.toBeDefined();
      expect(b.pool.calls).toHaveLength(0);
    });
  });
});
