import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { SchoolDataService } from './school-data.service';
import { TransportService } from '../transport/transport.service';
import { CommerceService } from '../commerce/commerce.service';
import { FinanceService } from '../finance/finance.service';

/**
 * BW2 — Principal unblock wave (matrix §9 rows 3 · 23 · 31 · 32 · 36 · 37 · 38 · 40).
 *
 * Locks in, at the service level (mocked pool, no live DB — B4):
 *   1. CreateStudentDto persists the extended New Student form fields (profile
 *      jsonb) + customFields (students.custom_fields) and echoes them.
 *   2. GET /school/students/:id re-reads them; 403 for a non-roster role, 404
 *      for a malformed/foreign id (empty-not-leak).
 *   3. The roster projects religion/caste/subcaste/boarding/house/customFields.
 *   4. createRoleUser stores customFields under profile.customFields and
 *      roleUsers returns it.
 *   5. GET /transport/routes — school-authority only (teacher → 403), honest
 *      empty when no route label exists.
 *   6. GET /school/projects/:id/stages — derived stages, `not_available` where
 *      no source exists, 404 for a foreign id, 403 for a teacher.
 *   7. GET /client/orders KPI enrichment (totalAmount / units; eta honest null)
 *      and GET /client/quotes (supplier / units; validTill honest null).
 *   8. GET /client/invoices (dueDate honest null + linked orderNo).
 */

const UUID = '11111111-1111-4111-8111-111111111111';

function mockPool(handlers: Array<(sql: string, params: any[]) => any[] | undefined>) {
  const calls: { sql: string; params: any[] }[] = [];
  const run = async (sql: string, params: any[] = []) => {
    calls.push({ sql, params });
    for (const h of handlers) {
      const rows = h(sql, params);
      if (rows !== undefined) return { rows, rowCount: rows.length };
    }
    if (sql.includes('FROM roles WHERE key')) return { rows: [{ id: 'role-x' }], rowCount: 1 };
    if (sql.includes('SELECT user_id FROM students')) return { rows: [{ user_id: null }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  };
  const query = jest.fn(run);
  const connect = jest.fn(async () => ({
    query: jest.fn(async (sql: string, params: any[] = []) => {
      calls.push({ sql, params });
      const asObj = (v: any) => (typeof v === 'string' ? JSON.parse(v) : v);
      if (sql.includes('INSERT INTO users')) {
        // Two callers share this table: createRoleUser (profile at $7) and the
        // D-021 student-login provisioning (no profile param). Only the former
        // carries a JSONB profile.
        let profile: any = {};
        try { profile = asObj(params[6]); } catch { profile = {}; }
        if (!profile || typeof profile !== 'object' || Array.isArray(profile)) profile = {};
        return { rows: [{ id: 'u1', full_name: params[4], email: params[1], phone: params[2], status: 'active', profile }], rowCount: 1 };
      }
      return run(sql, params);
    }),
    release: jest.fn(),
  }));
  return { query, connect, calls } as any;
}

const principal = { sub: 'pr1', role: 'school_admin', vendor: null, client: 'c1' } as any;
const teacher = { sub: 't1', role: 'teacher', vendor: null, client: 'c1' } as any;
const student = { sub: 'st1', role: 'student', vendor: null, client: 'c1' } as any;

describe('BW2 school student form fields', () => {
  const FORM = {
    fullName: 'Riya Nair',
    dob: '12/03/2010',
    gender: 'Female',
    bloodGroup: 'O+',
    religion: 'Hindu',
    caste: 'General',
    subcaste: 'Nair',
    fatherName: 'Rajan Nair',
    fatherWhatsapp: '9876543210',
    motherName: 'Sunita Nair',
    motherMobile: '9876500001',
    motherWhatsapp: '9876500002',
    email: 'riya@school.example',
    address: '12 MG Road, Kochi',
    aadhaar: '123412341234',
    session: '2026-27',
    rfid: 'RFID-77',
    boarding: 'Day Scholar',
    transport: 'School Bus',
    house: 'Blue',
    busRoute: 'Route 5',
    busNo: 'KL-07-AB-1234',
    photo: 'asset-1',
    customFields: { bloodGroupCheck: 'done', housePref: 'Blue' },
  };

  function svc() {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT c.id FROM classes c') ? [] : undefined),
      (sql) => (sql.includes('SELECT owner_vendor_id FROM clients') ? [{ owner_vendor_id: null }] : undefined),
      (sql, params) => (sql.includes('INSERT INTO students')
        ? [{
            id: UUID, admission_no: params[1], full_name: params[2], roll_no: params[3],
            status: 'active', class_id: params[5], profile: JSON.parse(params[4]),
            custom_fields: JSON.parse(params[6]),
          }]
        : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveClient = jest.fn().mockResolvedValue('c1');
    (s as any).resolveWriteCampus = jest.fn().mockResolvedValue('c1');
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    return { s, pool };
  }

  it('persists every New Student field into profile and customFields, and echoes them', async () => {
    const { s, pool } = svc();
    const r: any = await s.createStudent(principal, FORM as any);
    expect(r.data.religion).toBe('Hindu');
    expect(r.data.caste).toBe('General');
    expect(r.data.subcaste).toBe('Nair');
    expect(r.data.fatherName).toBe('Rajan Nair');
    expect(r.data.fatherWhatsapp).toBe('9876543210');
    expect(r.data.motherMobile).toBe('9876500001');
    expect(r.data.email).toBe('riya@school.example');
    expect(r.data.address).toBe('12 MG Road, Kochi');
    expect(r.data.aadhaar).toBe('123412341234');
    expect(r.data.session).toBe('2026-27');
    expect(r.data.rfid).toBe('RFID-77');
    expect(r.data.boarding).toBe('Day Scholar');
    expect(r.data.transport).toBe('School Bus');
    expect(r.data.house).toBe('Blue');
    expect(r.data.busRoute).toBe('Route 5');
    expect(r.data.busNo).toBe('KL-07-AB-1234');
    expect(r.data.photo).toBe('asset-1');
    expect(r.data.customFields).toEqual({ bloodGroupCheck: 'done', housePref: 'Blue' });
    // DOB / parentMobile are login credentials — never echoed.
    expect(r.data.dob).toBeUndefined();
    expect(r.data.parentMobile).toBeUndefined();
    const ins = pool.calls.find((c: any) => c.sql.includes('INSERT INTO students'));
    expect(ins.sql).toContain('custom_fields');
    expect(JSON.parse(ins.params[4]).religion).toBe('Hindu');
  });

  it('drops blank custom fields instead of storing empty strings', async () => {
    const { s } = svc();
    const r: any = await s.createStudent(principal, { fullName: 'A', dob: '01/01/2010', customFields: { a: ' ', b: 'x' } } as any);
    expect(r.data.customFields).toEqual({ b: 'x' });
  });

  it('GET /school/students/:id returns the full record (same role gate)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students s') ? [{
        id: UUID, admission_no: 'ADM-1', full_name: 'Riya Nair', roll_no: 4, status: 'active',
        class_id: 'cls1', print_release_status: 'not_sent', created_at: '2026-12-18',
        class_name: '6-A',
        profile: { gender: 'Female', guardian: 'Rajan', bloodGroup: 'O+', religion: 'Hindu', caste: 'General', subcaste: 'Nair', fatherName: 'Rajan Nair', fatherWhatsapp: '9876543210', motherName: 'Sunita', motherMobile: '9876500001', motherWhatsapp: '9876500002', email: 'e@x', address: 'addr', aadhaar: '123412341234', session: '2026-27', rfid: 'R', boarding: 'Hostel', transport: 'Van', house: 'Red', busRoute: 'Route 5', busNo: 'KL-1', photo: 'p1', dob: '12/03/2010', parentMobile: '9999999999' },
        custom_fields: { housePref: 'Blue' },
      }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r: any = await s.getStudent(principal, UUID);
    expect(r.data.religion).toBe('Hindu');
    expect(r.data.fatherWhatsapp).toBe('9876543210');
    expect(r.data.motherWhatsapp).toBe('9876500002');
    expect(r.data.aadhaar).toBe('123412341234');
    expect(r.data.boarding).toBe('Hostel');
    expect(r.data.busNo).toBe('KL-1');
    expect(r.data.customFields).toEqual({ housePref: 'Blue' });
    expect(r.data.dob).toBeUndefined();
    expect(r.data.parentMobile).toBeUndefined();
  });

  it('GET /school/students/:id → 403 for a student caller, 404 for a foreign/malformed id', async () => {
    const s = new SchoolDataService(mockPool([]) as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    await expect(s.getStudent(student, UUID)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(s.getStudent(principal, 'not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
    await expect(s.getStudent(principal, UUID)).rejects.toMatchObject({ response: { code: 'STUDENT_NOT_FOUND' } });
  });

  it('the roster projects religion/caste/subcaste/boarding/house/customFields', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM students s') ? [{
        id: UUID, admission_no: 'ADM-1', full_name: 'Riya', roll_no: 1, status: 'active',
        class_id: null, class_name: null, print_release_status: 'not_sent',
        gender: 'Female', guardian: 'Rajan', blood_group: 'O+',
        religion: 'Hindu', caste: 'General', subcaste: 'Nair', boarding: 'Hostel', house: 'Blue',
        custom_fields: { k: 'v' }, photo_uploaded: false, proof_approved: false,
        delivered_to_school: false, school_receipt_confirmed: false,
      }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r: any = await s.students(principal);
    expect(r.data[0]).toMatchObject({ religion: 'Hindu', caste: 'General', subcaste: 'Nair', boarding: 'Hostel', house: 'Blue', customFields: { k: 'v' } });
  });

  it('PATCH merges customFields (never wipes the others)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT * FROM students') ? [{ id: UUID, client_id: 'c1', class_id: null, profile: { religion: 'Hindu' } }] : undefined),
      (sql) => (sql.includes('UPDATE students') ? [{ id: UUID, admission_no: 'A1', full_name: 'X', roll_no: 1, status: 'active', class_id: null, profile: { religion: 'Hindu' }, custom_fields: { a: '1', b: '2' } }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r: any = await s.updateStudent(principal, UUID, { customFields: { b: '2' } } as any);
    expect(r.data.customFields).toEqual({ a: '1', b: '2' });
    const upd = pool.calls.find((c: any) => c.sql.includes('UPDATE students'));
    expect(upd.sql).toContain('custom_fields ||');
  });
});

describe('BW2 createRoleUser / roleUsers customFields', () => {
  function svc() {
    const pool = mockPool([]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveWriteCampus = jest.fn().mockResolvedValue('c1');
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    return { s, pool };
  }

  it('stores teacher customFields under profile.customFields and returns them', async () => {
    const { s, pool } = svc();
    const r = await s.createRoleUser(principal, 'teacher', {
      fullName: 'T One', email: 't1@school.example', phone: '9876543210', password: 'Edumid@2026',
      designation: 'TGT', customFields: { house: 'Blue', empType: 'Contract' },
    } as any);
    expect(r.data.customFields).toEqual({ house: 'Blue', empType: 'Contract' });
    const ins = pool.calls.find((c: any) => c.sql.includes('INSERT INTO users'));
    expect((typeof ins.params[6] === 'string' ? JSON.parse(ins.params[6]) : ins.params[6]).customFields).toEqual({ house: 'Blue', empType: 'Contract' });
  });

  it('staff customFields round-trip and a blank value is dropped', async () => {
    const { s } = svc();
    const r = await s.createRoleUser(principal, 'staff', {
      fullName: 'S One', email: 's1@school.example', phone: '9876500000', password: 'Edumid@2026',
      customFields: { dept: 'Ops', note: '  ' },
    } as any);
    expect(r.data.customFields).toEqual({ dept: 'Ops' });
  });

  it('GET /school/teachers returns customFields from profile', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM users u') ? [{
        id: 'u1', full_name: 'T One', email: 't1@x', phone: '98765', status: 'active',
        profile: { designation: 'TGT', customFields: { house: 'Blue' } }, assigned_classes: ['6-A'],
      }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r = await s.roleUsers(principal, 'teacher');
    expect(r.data[0].customFields).toEqual({ house: 'Blue' });
    expect(r.data[0].designation).toBe('TGT');
  });
});

describe('BW2 GET /transport/routes', () => {
  const base = () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: 'c1' }] : undefined),
    ]);
    const s = new TransportService(pool as unknown as Pool);
    return { s, pool };
  };

  it('a teacher caller is refused with 403 NOT_AUTHORISED (no query)', async () => {
    const { s, pool } = base();
    await expect(s.routes(teacher)).rejects.toMatchObject({ status: 403, response: { code: 'NOT_AUTHORISED' } });
    expect(pool.query).not.toHaveBeenCalled();
  });

  it('returns the derived route list (name · vehicles · drivers · studentCount)', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: 'c1' }] : undefined),
      (sql) => (sql.includes('WITH labels AS') ? [{
        name: 'Route 5',
        vehicles: ['KL-07-AB-1234'],
        drivers: [{ id: 'd1', name: 'Ramesh', driverCode: 'DRV-1', mobile: '98765', vehicle: 'KL-07-AB-1234', status: 'Active', gpsEnabled: true }],
        student_count: 12,
      }] : undefined),
    ]);
    const s = new TransportService(pool as unknown as Pool);
    const r = await s.routes(principal);
    expect(r.meta).toMatchObject({ available: true, count: 1 });
    expect(r.data[0]).toMatchObject({ name: 'Route 5', code: null, vehicles: ['KL-07-AB-1234'], studentCount: 12 });
    expect(r.data[0].drivers[0].driverCode).toBe('DRV-1');
  });

  it('answers an honest empty (meta.reason) when no route label exists', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: 'c1' }] : undefined),
      (sql) => (sql.includes('WITH labels AS') ? [] : undefined),
    ]);
    const s = new TransportService(pool as unknown as Pool);
    const r = await s.routes(principal);
    expect(r.data).toEqual([]);
    expect(r.meta).toMatchObject({ available: true, count: 0, reason: 'no_routes' });
  });
});

describe('BW2 GET /school/projects/:id/stages', () => {
  it('a teacher caller is refused (403)', async () => {
    const s = new SchoolDataService(mockPool([]) as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    await expect(s.projectStages(teacher, UUID)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a malformed / foreign id is 404 PROJECT_NOT_FOUND', async () => {
    const s = new SchoolDataService(mockPool([]) as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    await expect(s.projectStages(principal, 'nope')).rejects.toMatchObject({ response: { code: 'PROJECT_NOT_FOUND' } });
    await expect(s.projectStages(principal, UUID)).rejects.toMatchObject({ status: 404 });
  });

  it('derives stages for a design template (templates.id) and binds the campus array first', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM projects p') && sql.includes('p.deleted_at IS NULL') ? [] : undefined),
      (sql) => (sql.includes('FROM templates t') ? [{ id: UUID, name: 'Master', product_kind: 'student_id', client_id: null, version_count: 2, latest_version: 2, updated_at: '2026-12-02' }] : undefined),
      (sql) => (sql.includes('FROM template_versions tv JOIN templates t') ? [{ id: 'tv2', version: 2, approved_at: '2026-12-02', created_at: '2026-12-02', template_name: 'Master' }] : undefined),
      (sql) => (sql.includes('FROM proofs pr') ? [] : undefined),
      (sql) => (sql.includes('FROM print_orders po') && sql.includes('p.name = $2') ? [] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r: any = await s.projectStages(principal, UUID);
    expect(r.data.kind).toBe('template');
    expect(r.data.isGlobal).toBe(true);
    expect(r.data.versionCount).toBe(2);
    const byKey = Object.fromEntries(r.data.stages.map((x: any) => [x.key, x]));
    expect(byKey.designs).toMatchObject({ status: 'done', count: 1, latest: 2 });
    // The template read binds campuses as $1 (uuid[]) and the id as $2 —
    // this was a live 500 ("cannot cast type uuid to uuid[]") before the fix.
    const tplCall = pool.calls.find((c: any) => c.sql.includes('FROM templates t'));
    expect(tplCall.params[0]).toEqual(['c1']);
    expect(tplCall.params[1]).toBe(UUID);
    expect(tplCall.sql).toContain('t.client_id = ANY($1::uuid[])');
    expect(tplCall.sql).toContain('t.id = $2');
  });

  it('derives real stages for a print project and marks allocation not_available', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM projects p') && sql.includes('p.deleted_at IS NULL') ? [{ id: UUID, name: 'ID Card 2026', product_kind: 'id_card', status: 'active', created_at: '2026-12-01', updated_at: '2026-12-02' }] : undefined),
      (sql) => (sql.includes('FROM project_design_instances pdi') && sql.includes('template_versions tv') && sql.includes('t.name AS template_name') ? [{ id: 'tv1', version: 3, approved_at: '2026-12-01', created_at: '2026-12-01', template_name: 'Master' }] : undefined),
      (sql) => (sql.includes('FROM project_design_instances WHERE project_id') ? [{ id: 'pdi1', status: 'proof_locked', source_revision: 3, instance_revision: 1, created_at: '2026-12-02', updated_at: '2026-12-03' }] : undefined),
      (sql) => (sql.includes('FROM project_field_mappings pfm') ? [{ status: 'mapped', n: 12 }] : undefined),
      (sql) => (sql.includes('FROM proofs pr') ? [{ id: 'pf1', version: 1, status: 'approved', created_at: '2026-12-03', updated_at: '2026-12-03', checksum_count: 2 }] : undefined),
      (sql) => (sql.includes('FROM print_orders po') && sql.includes('po.project_id = $1') ? [{ id: 'po1', order_no: 'PO1000001', status: 'released', version: 1, created_at: '2026-12-04', confirmed_at: '2026-12-04', released_at: '2026-12-05', job_id: 'j1', job_status: 'in_progress' }] : undefined),
      (sql) => (sql.includes('FROM production_stage_events') ? [{ stage: 'prepress', status: 'completed', created_at: '2026-12-05' }] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r = await s.projectStages(principal, UUID);
    expect(r.data.kind).toBe('project');
    const byKey = Object.fromEntries(r.data.stages.map((x: any) => [x.key, x]));
    expect(byKey.designs).toMatchObject({ status: 'done', count: 1, latest: 3 });
    expect(byKey.instances).toMatchObject({ status: 'done', count: 1 });
    expect(byKey.rules).toMatchObject({ status: 'done', mapped: 12 });
    expect(byKey.allocation.status).toBe('not_available');
    expect(byKey.allocation.reason).toBeTruthy();
    expect(byKey.proofs).toMatchObject({ status: 'done', count: 1 });
    expect(byKey.orders).toMatchObject({ status: 'done', count: 1 });
    expect(byKey.production).toMatchObject({ status: 'done', lastStage: 'prepress' });
    expect(r.meta).toMatchObject({ available: true, stagesAvailable: 8, stagesTotal: 9 });
    expect(r.data.history.length).toBeGreaterThan(0);
    expect(r.data.history[0]).toHaveProperty('at');
  });
});

describe('BW2 KPI enrichment', () => {
  it('GET /client/orders adds totalAmount + units, eta stays an honest null', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: 'c1' }] : undefined),
      (sql) => (sql.includes('FROM print_orders po') ? [{ id: 'po1', order_no: 'PO1', version: 1, status: 'confirmed', project_name: 'ID Card', product_kind: 'id_card', created_at: '2026-12-01', total_amount: '14000.00', currency: 'INR', units: 100 }] : undefined),
    ]);
    const s = new CommerceService(pool as unknown as Pool);
    const r = await s.orders(principal);
    expect(r.data[0]).toMatchObject({ totalAmount: '14000.00', currency: 'INR', units: 100, eta: null });
    expect(r.meta).toMatchObject({ etaAvailable: false });
  });

  it('GET /client/quotes adds supplier + units, validTill stays an honest null', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('SELECT id FROM clients') ? [{ id: 'c1' }] : undefined),
      (sql) => (sql.includes('FROM quotes q') ? [{ id: 'q1', version: 2, status: 'sent', total_amount: '7000.00', currency: 'INR', project_name: 'ID Card', product_kind: 'id_card', created_at: '2026-12-01', supplier_name: 'Main Vendor', supplier_code: 'mID1008', units: 50 }] : undefined),
    ]);
    const s = new CommerceService(pool as unknown as Pool);
    const r = await s.quotes(principal);
    expect(r.data[0]).toMatchObject({ supplierName: 'Main Vendor', supplierCode: 'mID1008', units: 50, validTill: null });
    expect(r.meta).toMatchObject({ validTillAvailable: false });
  });

  it('GET /client/invoices adds the linked orderNo, dueDate stays an honest null', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM invoices') ? [{ id: 'i1', invoice_no: 'INV1', kind: 'final', status: 'issued', amount: '7000.00', gst_amount: '0.00', currency: 'INR', issued_at: '2026-12-01', paid_amount: '0', project_id: 'p1', order_no: 'PO1000001' }] : undefined),
    ]);
    const s = new FinanceService(pool as unknown as Pool, {} as any, {} as any);
    const r = await s.listForClient(principal);
    expect(r.data[0]).toMatchObject({ invoice_no: 'INV1', orderNo: 'PO1000001', dueDate: null });
    expect(r.meta).toMatchObject({ dueDateAvailable: false });
  });
});

describe('SchoolDataService.proofs — Design Studio enrichment', () => {
  const principal = { sub: 'user-p', role: 'school_admin', client: 'c1', vendor: null } as any;

  it('adds designName from the project active selection; student fields stay an honest null', async () => {
    const pool = mockPool([
      (sql) => (sql.includes('FROM proofs p') ? [
        { id: 'pf1', status: 'sent', version: 3, created_at: '2026-12-20T00:00:00Z', design_name: 'Doraemon Fun' },
        { id: 'pf2', status: 'draft', version: 1, created_at: '2026-12-19T00:00:00Z', design_name: null },
      ] : undefined),
    ]);
    const s = new SchoolDataService(pool as unknown as Pool);
    (s as any).resolveReadCampuses = jest.fn().mockResolvedValue(['c1']);
    const r = await s.proofs(principal);
    expect(r.data).toHaveLength(2);
    expect(r.data[0]).toMatchObject({ id: 'pf1', status: 'sent', version: 3, designName: 'Doraemon Fun', studentId: null, studentName: null, admissionNo: null });
    // no active selection → designName honest null
    expect(r.data[1]).toMatchObject({ designName: null });
    // the SQL joins design_selections + templates (verified, not just shape)
    const proofCall = pool.calls.find((c: any) => c.sql.includes('FROM proofs p'));
    expect(proofCall.sql).toContain('LEFT JOIN design_selections ds');
    expect(proofCall.sql).toContain('LEFT JOIN templates t');
  });
});
