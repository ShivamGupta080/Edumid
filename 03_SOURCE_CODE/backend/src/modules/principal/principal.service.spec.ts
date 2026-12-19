import { CatalogData, CatalogItem } from '../public/catalog';
import { PrincipalService } from './principal.service';

/**
 * Principal BW1 service guards (unit, no DB — the pool is mocked and dispatches
 * on the SQL fragment). Locks the rules that must never regress:
 *
 *   1. ROLE gate: a teacher / parent / vendor token is refused 403 BEFORE any
 *      query (deny-before-touch — the refusal never leaks a campus answer).
 *   2. CAMPUS scope: reads use the caller's campus SET (Owner/admin = all,
 *      Super Principal = its own user_campuses, single role = token campus);
 *      a write to a campus outside the set → 403 NOT_IN_CAMPUS_SCOPE.
 *   3. MONEY: the server prices every line from the shared catalogue; a
 *      client-supplied total is not even part of the DTO.
 *   4. Checkout writes the real chain (project → print_order 'draft' → checkout
 *      row) inside ONE transaction, plus an append-only audit row, and never
 *      claims a payment.
 *   5. Row-targeted form writes resolve 404 for a foreign/absent id.
 *   6. No fabrication: recognition + alert log answer an honest empty.
 */

type Row = Record<string, any>;

const CLIENT = '11111111-1111-1111-1111-111111111111';
const OTHER = '22222222-2222-2222-2222-222222222222';
const FORM = '33333333-3333-3333-3333-333333333333';

const CARD: CatalogItem = {
  id: 'pvc-200',
  sku: 'SKU-PVC-200',
  name: 'PVC ID Card',
  category: 'cards',
  status: 'Active',
  unit: 'per card',
  moq: 100,
  rate: { b2c: 12, portal: 11 },
  variants: [],
};
const DRAFT: CatalogItem = {
  id: 'draft-1',
  sku: 'SKU-DRAFT',
  name: 'Draft Template',
  category: 'cards',
  status: 'Draft',
  unit: 'per unit',
  moq: 1,
  rate: { b2c: 10 },
  variants: [],
};

function catalog(items: CatalogItem[] = [CARD, DRAFT]): CatalogData {
  return {
    ALL: items,
    PRINT: items,
    DIGITAL: [],
    byId: (id: string) => items.find((i) => i.id === id) ?? null,
    rateFor: (i: CatalogItem) => i.rate?.b2c ?? 0,
  };
}

/** Pool whose query + transaction client share ONE SQL-dispatch table. */
function mockPool(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>) {
  const dispatch = async (sql: string, params: any[] = []) => {
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    return { rows: [], rowCount: 0 };
  };
  const query = jest.fn(dispatch);
  const txQuery = jest.fn(dispatch);
  const release = jest.fn();
  const connect = jest.fn(async () => ({ query: txQuery, release }));
  return { pool: { query, connect } as any, query, txQuery, release, connect };
}

/** Campus resolution answers for the three caller shapes. */
function campusHandlers(opts: { spCampuses?: string[]; clients?: Row[] } = {}) {
  return (sql: string, params: any[]): Row[] | undefined => {
    if (sql.includes('FROM user_campuses')) {
      return (opts.spCampuses ?? []).map((id) => ({ client_id: id }));
    }
    if (sql.includes('FROM clients WHERE deleted_at IS NULL')) {
      return (opts.clients ?? [{ id: CLIENT }]).map((c) => ({ id: c.id ?? c }));
    }
    if (sql.includes('FROM clients WHERE id = $1')) {
      return params[0] ? [{ id: params[0] }] : [];
    }
    return undefined;
  };
}

const principal = { sub: 'pr1', role: 'school_admin', vendor: null, client: CLIENT } as any;
const teacher = { sub: 't1', role: 'teacher', vendor: null, client: CLIENT } as any;
const parent = { sub: 'pa1', role: 'parent', vendor: null, client: CLIENT } as any;
const vendorUser = { sub: 'v1', role: 'vendor_admin', vendor: 'v1', client: null } as any;
const sp = { sub: 'sp1', role: 'super_principal', vendor: null, client: null } as any;
const owner = { sub: 'own1', role: 'super_admin', vendor: null, client: null } as any;

const ADDRESS = {
  name: 'Dr. Rajesh Khanna',
  line1: 'Green Valley Public School',
  line2: 'Block A',
  city: 'Noida',
  state: 'Uttar Pradesh',
  pin: '201301',
  phone: '98765 43210',
};

function codeOf(p: Promise<unknown>): Promise<string> {
  return p.then(
    () => 'NO_THROW',
    (e: any) => e?.response?.code ?? e?.message ?? 'NO_CODE',
  );
}

describe('PrincipalService — BW1 school/principal surface', () => {
  function svc(handlers: Array<(sql: string, params: any[]) => Row[] | undefined>, items?: CatalogItem[]) {
    const m = mockPool(handlers);
    const service = new PrincipalService(m.pool, catalog(items));
    return { service, ...m };
  }

  // ── 1. ROLE GATE ────────────────────────────────────────────────────────
  describe('role gate (deny before touch)', () => {
    it.each([
      ['listRequests', (s: PrincipalService) => s.listRequests(teacher, {})],
      ['createRequest', (s: PrincipalService) => s.createRequest(teacher, { product: 'x', qty: '1' })],
      ['placeOrder', (s: PrincipalService) =>
        s.placeOrder(teacher, { items: [{ product_id: 'pvc-200', qty: 100 }], address: ADDRESS } as any)],
      ['getAttendanceAlerts', (s: PrincipalService) => s.getAttendanceAlerts(teacher)],
      ['saveAttendanceAlerts', (s: PrincipalService) => s.saveAttendanceAlerts(teacher, { settings: {} } as any)],
      ['attendanceAlertLog', (s: PrincipalService) => s.attendanceAlertLog(teacher)],
      ['activity', (s: PrincipalService) => s.activity(teacher, {})],
      ['recognition', (s: PrincipalService) => s.recognition(teacher)],
      ['getForms', (s: PrincipalService) => s.getForms(teacher)],
      ['saveForm', (s: PrincipalService) => s.saveForm(teacher, FORM, { settings: {} } as any)],
      ['saveFormEntity', (s: PrincipalService) => s.saveForm(teacher, 'students', { settings: [] } as any)],
    ])('%s refuses a teacher with 403 NOT_AUTHORISED and runs no query', async (_name, call) => {
      const { service, query } = svc([campusHandlers()]);
      await expect(codeOf(call(service))).resolves.toBe('NOT_AUTHORISED');
      expect(query).not.toHaveBeenCalled();
    });

    it('refuses a parent and a vendor token as well', async () => {
      const { service, query } = svc([campusHandlers()]);
      await expect(codeOf(service.activity(parent, {}))).resolves.toBe('NOT_AUTHORISED');
      await expect(codeOf(service.activity(vendorUser, {}))).resolves.toBe('NOT_AUTHORISED');
      expect(query).not.toHaveBeenCalled();
    });
  });

  // ── 2. CAMPUS SCOPE ─────────────────────────────────────────────────────
  describe('campus scope', () => {
    it('a school_admin reads ONLY its token campus', async () => {
      const { service, query } = svc([
        campusHandlers(),
        (sql, params) => (sql.includes('FROM client_order_requests') ? [] : undefined),
      ]);
      await service.listRequests(principal, {});
      const call: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('FROM client_order_requests'));
      expect(call[1][0]).toEqual([CLIENT]);
    });

    it('a super_principal reads the campuses in its OWN user_campuses set', async () => {
      const { service, query } = svc([
        campusHandlers({ spCampuses: [CLIENT, OTHER] }),
        (sql) => (sql.includes('FROM client_order_requests') ? [] : undefined),
      ]);
      await service.listRequests(sp, {});
      const call: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('FROM client_order_requests'));
      expect(call[1][0]).toEqual([CLIENT, OTHER]);
    });

    it('the Owner (super_admin) reads every live campus', async () => {
      const { service, query } = svc([
        campusHandlers({ clients: [{ id: CLIENT }, { id: OTHER }] }),
        (sql) => (sql.includes('FROM client_order_requests') ? [] : undefined),
      ]);
      await service.listRequests(owner, {});
      const call: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('FROM client_order_requests'));
      expect(call[1][0]).toEqual([CLIENT, OTHER]);
    });

    it('a super_principal with NO campus assignment reads NOTHING (empty, never a widen)', async () => {
      const { service, query } = svc([
        campusHandlers({ spCampuses: [] }),
        (sql) => (sql.includes('FROM client_order_requests') ? [] : undefined),
      ]);
      const res = await service.listRequests(sp, {});
      expect(res.data).toEqual([]);
      const call: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('FROM client_order_requests'));
      expect(call[1][0]).toEqual([]);
    });

    it('?campus= outside the allowed set → 403 NOT_IN_CAMPUS_SCOPE', async () => {
      const { service } = svc([campusHandlers(), (sql) => (sql.includes('FROM client_order_requests') ? [] : undefined)]);
      await expect(codeOf(service.listRequests(principal, { campus: OTHER }))).resolves.toBe('NOT_IN_CAMPUS_SCOPE');
    });

    it('a WRITE to a foreign campus → 403 and no transaction is opened', async () => {
      const { service, connect } = svc([campusHandlers()]);
      const res = await codeOf(
        service.placeOrder(principal, {
          items: [{ product_id: 'pvc-200', qty: 100 }],
          address: ADDRESS,
          campusId: OTHER,
        } as any),
      );
      expect(res).toBe('NOT_IN_CAMPUS_SCOPE');
      expect(connect).not.toHaveBeenCalled();
    });
  });

  // ── 3. REQUESTS (row 34 / 35) ───────────────────────────────────────────
  describe('POST /client/requests', () => {
    function requestPool() {
      return [
        campusHandlers(),
        (sql: string, params: any[]) =>
          sql.includes('nextval') ? [{ n: '1001' }] : undefined,
        (sql: string, params: any[]) =>
          sql.includes('INSERT INTO client_order_requests')
            ? [{
                id: 'req-1',
                request_no: params[1],
                status: 'pending',
                items: JSON.parse(params[2]),
                note: params[3],
                total_amount: params[4],
                currency: 'INR',
                created_at: '2026-12-18T00:00:00Z',
              }]
            : undefined,
      ];
    }

    it('prices the lines SERVER-side (12 × 200 = 2400) and stores pending', async () => {
      const { service, query } = svc(requestPool());
      const res = await service.createRequest(principal, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        note: 'New admissions',
      } as any);
      expect(res.data.requestNo).toBe('OR-1001');
      expect(res.data.status).toBe('pending');
      expect(res.data.totalAmount).toBe(2400);
      const ins: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO client_order_requests'));
      expect(ins[1][0]).toBe(CLIENT); // campus from the TOKEN, not the body
      expect(ins[1][4]).toBe(2400); // total computed, never client-supplied
      const audit: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO audit_events'));
      expect(audit[1][1]).toBe('client_order_request.created');
    });

    it('rejects an unknown product, a non-purchasable item and a below-MOQ qty', async () => {
      const { service } = svc(requestPool());
      await expect(
        codeOf(service.createRequest(principal, { items: [{ product_id: 'nope', qty: 100 }] } as any)),
      ).resolves.toBe('INVALID_ITEM');
      await expect(
        codeOf(service.createRequest(principal, { items: [{ product_id: 'draft-1', qty: 1 }] } as any)),
      ).resolves.toBe('NOT_PURCHASABLE');
      await expect(
        codeOf(service.createRequest(principal, { items: [{ product_id: 'pvc-200', qty: 50 }] } as any)),
      ).resolves.toBe('BELOW_MOQ');
    });

    it('rejects an empty payload', async () => {
      const { service } = svc(requestPool());
      await expect(codeOf(service.createRequest(principal, {} as any))).resolves.toBe('EMPTY_REQUEST');
    });

    it('stores the legacy flat pair unpriced (no rate invented)', async () => {
      const { service, query } = svc(requestPool());
      const res = await service.createRequest(principal, { product: 'PVC ID Card', qty: '200' } as any);
      expect(res.data.totalAmount).toBeNull();
      expect(res.meta.priced).toBe(false);
      const ins: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO client_order_requests'));
      expect(ins[1][4]).toBeNull();
    });
  });

  // ── 4. CHECKOUT (row 39) ────────────────────────────────────────────────
  describe('POST /client/orders', () => {
    function orderPool() {
      return [
        campusHandlers(),
        (sql: string) => (sql.includes('count(*)') ? [{ n: 3 }] : undefined),
        (sql: string, params: any[]) =>
          sql.includes('INSERT INTO projects')
            ? [{ id: 'proj-1' }]
            : sql.includes('INSERT INTO print_orders')
              ? [{ id: 'po-1', order_no: params[1], status: 'draft', created_at: '2026-12-18T00:00:00Z' }]
              : sql.includes('INSERT INTO client_order_checkouts')
                ? [{ id: 'co-1', order_no: params[3], status: 'draft', created_at: '2026-12-18T00:00:00Z' }]
                : undefined,
      ];
    }

    it('computes the total, writes project → print_order(draft) → checkout in ONE transaction + audit', async () => {
      const { service, txQuery, release } = svc(orderPool());
      const res = await service.placeOrder(principal, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        address: ADDRESS,
        paymentMethod: 'upi',
        note: 'Front office',
      } as any);

      expect(res.data.amount).toBe(2400);
      expect(res.data.subtotal).toBe(2400);
      expect(res.data.status).toBe('draft');
      expect(res.data.orderNo).toMatch(/^PO1000/);
      expect(res.data.payment.status).toBe('not_charged');
      expect(res.meta.charged).toBe(false);

      const sqls = txQuery.mock.calls.map((c: any[]) => String(c[0]));
      expect(sqls[0]).toBe('BEGIN');
      expect(sqls.some((s) => s.includes('INSERT INTO projects'))).toBe(true);
      const poInsert: any = txQuery.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO print_orders'));
      expect(poInsert[1][0]).toBe('proj-1');
      expect(poInsert[0]).toContain("'draft'");
      const coInsert: any = txQuery.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO client_order_checkouts'));
      expect(coInsert[1][0]).toBe(CLIENT); // campus from the token
      expect(coInsert[1][7]).toBe(2400); // server total
      expect(coInsert[1][6]).toBe('upi');
      const audit: any = txQuery.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO audit_events'));
      expect(audit[1][1]).toBe('client_order.placed');
      expect(sqls[sqls.length - 1]).toBe('COMMIT');
      expect(release).toHaveBeenCalled();
    });

    it('ignores a client-supplied amount (the server value wins)', async () => {
      const { service } = svc(orderPool());
      const res = await service.placeOrder(principal, {
        items: [{ product_id: 'pvc-200', qty: 100 }],
        address: ADDRESS,
        amount: 1,
        total: 1,
      } as any);
      expect(res.data.amount).toBe(1200);
    });

    it('rejects a below-MOQ cart before opening a transaction', async () => {
      const { service, connect } = svc(orderPool());
      await expect(
        codeOf(service.placeOrder(principal, { items: [{ product_id: 'pvc-200', qty: 10 }], address: ADDRESS } as any)),
      ).resolves.toBe('BELOW_MOQ');
      expect(connect).not.toHaveBeenCalled();
    });
  });

  // ── 5. ATTENDANCE ALERTS (row 10) ───────────────────────────────────────
  describe('attendance alerts', () => {
    it('GET with no saved row returns the documented defaults, marked configured:false', async () => {
      const { service } = svc([campusHandlers(), (sql) => (sql.includes('FROM attendance_alert_settings') ? [] : undefined)]);
      const res = await service.getAttendanceAlerts(principal);
      expect(res.data.configured).toBe(false);
      expect(res.data.settings.master).toBe(true);
      expect(res.data.settings.on as any).toEqual({ Present: false, Absent: true, Leave: true });
      expect(res.meta.defaulted).toBe(true);
    });

    it('GET merges a saved partial document over the defaults', async () => {
      const { service } = svc([
        campusHandlers(),
        (sql) =>
          sql.includes('FROM attendance_alert_settings')
            ? [{ client_id: CLIENT, settings: { master: false, smsTime: '18:30' }, updated_by: 'u1', updated_at: 'x' }]
            : undefined,
      ]);
      const res = await service.getAttendanceAlerts(principal);
      expect(res.data.configured).toBe(true);
      expect(res.data.settings.master).toBe(false);
      expect(res.data.settings.smsTime).toBe('18:30');
      expect(res.data.settings.smsDaily).toBe(true); // default preserved
    });

    it('PUT rejects an unknown key / a non-boolean / a bad time with 400 and writes nothing', async () => {
      const { service, query } = svc([campusHandlers()]);
      await expect(codeOf(service.saveAttendanceAlerts(principal, { settings: { nope: true } } as any))).resolves.toBe('INVALID_SETTINGS');
      await expect(codeOf(service.saveAttendanceAlerts(principal, { settings: { master: 'yes' } } as any))).resolves.toBe('INVALID_SETTINGS');
      await expect(codeOf(service.saveAttendanceAlerts(principal, { settings: { smsTime: '25:99' } } as any))).resolves.toBe('INVALID_SETTINGS');
      await expect(codeOf(service.saveAttendanceAlerts(principal, { settings: { on: { Present: 'x' } } } as any))).resolves.toBe('INVALID_SETTINGS');
      expect(query.mock.calls.some((c: any[]) => String(c[0]).includes('INSERT INTO attendance_alert_settings'))).toBe(false);
    });

    it('PUT normalises "5:00 PM" to 17:00 and audits the change', async () => {
      const { service, query } = svc([
        campusHandlers(),
        (sql, params) =>
          sql.includes('INSERT INTO attendance_alert_settings')
            ? [{ client_id: CLIENT, settings: JSON.parse(params[1]), updated_by: params[2], updated_at: 'x' }]
            : undefined,
      ]);
      const res = await service.saveAttendanceAlerts(principal, {
        settings: { master: true, smsTime: '5:00 PM', quietFrom: '9:00 PM', on: { Absent: false } },
      } as any);
      expect(res.data.settings.smsTime).toBe('17:00');
      expect(res.data.settings.quietFrom).toBe('21:00');
      expect((res.data.settings.on as any).Absent).toBe(false);
      const audit: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO audit_events'));
      expect(audit[1][1]).toBe('attendance_alerts.updated');
    });

    it('the send log is an honest empty (0 rows), never a sample send', async () => {
      const { service } = svc([campusHandlers(), (sql) => (sql.includes('FROM attendance_alert_log') ? [] : undefined)]);
      const res = await service.attendanceAlertLog(principal);
      expect(res.data).toEqual([]);
      expect(res.meta).toMatchObject({ count: 0, available: true });
    });
  });

  // ── 6. ACTIVITY (row 30) ────────────────────────────────────────────────
  describe('GET /school/activity', () => {
    it('filters on the caller campus set (all tenant label shapes) and maps actor + stats', async () => {
      const { service, query } = svc([
        campusHandlers(),
        (sql, params) =>
          sql.includes('FROM audit_events ae') && sql.includes('LEFT JOIN users')
            ? [{
                id: '9',
                action: 'attendance_alerts.updated',
                target: `attendance_alert_settings:${CLIENT}`,
                tenant: CLIENT,
                meta: { master: true },
                created_at: '2026-12-18T10:00:00Z',
                actor_id: 'pr1',
                actor_name: 'Dr. Rajesh Khanna',
                actor_email: 'principal@demo.edumid',
                actor_role: 'school_admin',
              }]
            : sql.includes('count(*) FILTER')
              ? [{ events: 1, sign_ins: 0, access_changes: 0 }]
              : undefined,
      ]);
      const res = await service.activity(principal, { limit: 25, action: 'attendance' });
      const call: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('LEFT JOIN users'));
      expect(call[1][0]).toEqual([CLIENT]);
      expect(call[1][1]).toEqual([`client:${CLIENT}`]);
      expect(call[1][2]).toBe('attendance%');
      expect(call[1][4]).toBe(25);
      expect(res.data[0].actor).toMatchObject({ id: 'pr1', role: 'school_admin' });
      expect(res.meta.stats).toMatchObject({ events: 1 });
    });

    it('is READ-ONLY — never inserts/updates the log', async () => {
      const { service, query } = svc([campusHandlers()]);
      await service.activity(principal, {});
      for (const c of query.mock.calls) {
        const sql = String(c[0]).toUpperCase();
        expect(sql).not.toMatch(/\bINSERT\b/);
        expect(sql).not.toMatch(/\bUPDATE\b/);
        expect(sql).not.toMatch(/\bDELETE\b/);
      }
    });
  });

  // ── 7. RECOGNITION (row 28) ─────────────────────────────────────────────
  describe('GET /school/recognition', () => {
    it('answers an explicit honest-empty while no source table exists', async () => {
      const { service } = svc([campusHandlers(), (sql) => (sql.includes('to_regclass') ? [{ t: null }] : undefined)]);
      const res = await service.recognition(principal);
      expect(res.data).toEqual([]);
      expect(res.meta).toMatchObject({ available: false, reason: 'recognition_not_tracked' });
    });

    it('serves real rows as soon as a school_recognitions table exists', async () => {
      const { service } = svc([
        campusHandlers(),
        (sql, params) =>
          sql.includes('to_regclass')
            ? [{ t: 'school_recognitions' }]
            : sql.includes('FROM school_recognitions')
              ? [{ id: 'r1', title: 'Campus Excellence', who: 'Batch of 2027', achievement: '100% board results', badge: null, created_at: 'x' }]
              : undefined,
      ]);
      const res = await service.recognition(principal);
      expect(res.meta.available).toBe(true);
      expect(res.data[0].title).toBe('Campus Excellence');
    });
  });

  // ── 8. FORM SETTINGS (row 19) ───────────────────────────────────────────
  describe('GET/PUT /school/forms/:id', () => {
    it('a garbage id is a clean 404 before any query', async () => {
      const { service, query } = svc([campusHandlers()]);
      await expect(codeOf(service.getForm(principal, 'w1'))).resolves.toBe('FORM_NOT_FOUND');
      await expect(codeOf(service.saveForm(principal, 'not-a-uuid', { settings: {} } as any))).resolves.toBe('FORM_NOT_FOUND');
      expect(query).not.toHaveBeenCalled();
    });

    it('a form id outside the caller campus set → 404 (isolation by not-found)', async () => {
      const { service } = svc([campusHandlers(), (sql) => (sql.includes('FROM form_settings') ? [] : undefined)]);
      await expect(codeOf(service.getForm(principal, FORM))).resolves.toBe('FORM_NOT_FOUND');
    });

    it('PUT scopes the UPDATE to the campus set and audits the save', async () => {
      const { service, query } = svc([
        campusHandlers(),
        (sql, params) =>
          sql.includes('UPDATE form_settings')
            ? [{ id: FORM, client_id: CLIENT, settings: JSON.parse(params[1]), updated_at: 'x' }]
            : undefined,
      ]);
      const res = await service.saveForm(principal, FORM, {
        settings: {
          admn: 'manual',
          fields: { student: [{ k: 'admno', label: 'Admission Number', on: true, req: true, lock: true }] },
          custom: { student: [] },
        },
      } as any);
      expect(res.data.settings.admn).toBe('manual');
      const upd: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('UPDATE form_settings'));
      expect(upd[1][0]).toBe(FORM);
      expect(upd[1][2]).toEqual([CLIENT]);
      const audit: any = query.mock.calls.find((c: any[]) => String(c[0]).includes('INSERT INTO audit_events'));
      expect(audit[1][1]).toBe('school.form_settings.updated');
    });

    it('PUT rejects an unknown top-level key / a bad admn / an unknown role tab', async () => {
      const { service } = svc([campusHandlers()]);
      await expect(codeOf(service.saveForm(principal, FORM, { settings: { hack: 1 } } as any))).resolves.toBe('INVALID_SETTINGS');
      await expect(codeOf(service.saveForm(principal, FORM, { settings: { admn: 'random' } } as any))).resolves.toBe('INVALID_SETTINGS');
      await expect(
        codeOf(service.saveForm(principal, FORM, { settings: { fields: { driver: [] } } } as any)),
      ).resolves.toBe('INVALID_SETTINGS');
    });
  });
});
