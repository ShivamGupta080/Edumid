import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { createHash } from 'crypto';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { provisionStudentLogin, nextAdmissionNo, dobToPassword } from '../../common/student-login.util';
import { SchoolDataService, CreateStudentDto, CreateUserDto } from '../school/school-data.service';
import { BulkPreviewDto, BulkCommitDto, BulkSection, BulkOptions } from './bulk-import.dto';

/* ── Default field configs per section (from the approved prototype F map). ── */
type FieldDef = { k: string; l: string; t: 'code' | 'name' | 'text' | 'dob' | 'mobile' | 'email' | 'gender' | 'up'; req?: boolean; syn: string[] };
const FIELDS: Record<BulkSection, FieldDef[]> = {
  student: [
    { k: 'id', l: 'Admission No', t: 'code', syn: ['admno', 'admissionno', 'admissionnumber', 'admnumber', 'regno', 'registrationno', 'enrollmentno', 'scholarno', 'srno'] },
    { k: 'name', l: 'Full Name', t: 'name', req: true, syn: ['name', 'fullname', 'studentname', 'studentfullname', 'nameofstudent', 'pupilname'] },
    { k: 'father', l: 'Father Name', t: 'text', syn: ['fname', 'fathername', 'fathersname', 'nameoffather', 'father'] },
    { k: 'mother', l: 'Mother Name', t: 'text', syn: ['mname', 'mothername', 'mothersname', 'nameofmother', 'mother'] },
    { k: 'dob', l: 'Date of Birth', t: 'dob', req: true, syn: ['dob', 'dateofbirth', 'birthdate', 'birthday'] },
    { k: 'gender', l: 'Gender', t: 'gender', syn: ['gender', 'sex'] },
    { k: 'cls', l: 'Class', t: 'up', req: true, syn: ['class', 'std', 'standard', 'grade', 'classname'] },
    { k: 'sec', l: 'Section', t: 'up', req: true, syn: ['section', 'sec', 'div', 'division'] },
    { k: 'mobile', l: 'Mobile', t: 'mobile', syn: ['mobile', 'mobileno', 'mobilenumber', 'phone', 'phoneno', 'contact', 'contactno', 'mob', 'whatsapp'] },
  ],
  teacher: [
    { k: 'id', l: 'Employee ID', t: 'code', syn: ['empid', 'employeeid', 'employeeno', 'empno', 'teacherid', 'staffid'] },
    { k: 'name', l: 'Full Name', t: 'name', req: true, syn: ['name', 'fullname', 'teachername', 'nameofteacher'] },
    { k: 'dob', l: 'Date of Birth', t: 'dob', req: true, syn: ['dob', 'dateofbirth', 'birthdate'] },
    { k: 'gender', l: 'Gender', t: 'gender', syn: ['gender', 'sex'] },
    { k: 'mobile', l: 'Mobile', t: 'mobile', syn: ['mobile', 'mobileno', 'mobilenumber', 'phone', 'contact', 'contactno', 'mob'] },
    { k: 'email', l: 'Email', t: 'email', syn: ['email', 'emailid', 'mail'] },
    { k: 'subject', l: 'Subject', t: 'text', syn: ['subject', 'subjects', 'teachessubject'] },
  ],
  staff: [
    { k: 'id', l: 'Employee ID', t: 'code', syn: ['empid', 'employeeid', 'employeeno', 'empno', 'staffid'] },
    { k: 'name', l: 'Full Name', t: 'name', req: true, syn: ['name', 'fullname', 'staffname', 'nameofstaff'] },
    { k: 'father', l: 'Father Name', t: 'text', syn: ['fname', 'fathername', 'fathersname', 'nameoffather'] },
    { k: 'dob', l: 'Date of Birth', t: 'dob', req: true, syn: ['dob', 'dateofbirth', 'birthdate'] },
    { k: 'mobile', l: 'Mobile', t: 'mobile', syn: ['mobile', 'mobileno', 'mobilenumber', 'phone', 'contact', 'contactno', 'mob'] },
    { k: 'desig', l: 'Designation', t: 'text', syn: ['designation', 'post', 'role', 'position'] },
    { k: 'subtype', l: 'Staff Category', t: 'text', syn: ['subtype', 'staffcategory', 'category', 'stafftype', 'type'] },
  ],
};

/* Prototype synonyms are carried per-field (FieldDef.syn); the auto-match in the
 * client uses the same synonym set. No global merge — student/teacher/staff share
 * the `id` key name but NOT synonyms (cross-section contamination bug, fixed). */

const norm = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const proper = (s: unknown) =>
  String(s ?? '').toLowerCase().replace(/(^|[\s.\-'\/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\s+/g, ' ').trim();

/** DOB → dd/mm/yyyy. Accept dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy, yyyy-mm-dd, Excel serials. */
function pDob(s: unknown): string | null {
  const raw = String(s ?? '').trim();
  if (!raw) return '';
  let d: number, m: number, y: number;
  if (/^\d{5}$/.test(raw)) {
    const t = new Date(Date.UTC(1899, 11, 30) + Number(raw) * 864e5);
    d = t.getUTCDate(); m = t.getUTCMonth() + 1; y = t.getUTCFullYear();
  } else {
    let x = raw.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
    if (x) { d = +x[1]; m = +x[2]; y = +x[3]; }
    else if ((x = raw.match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/))) { y = +x[1]; m = +x[2]; d = +x[3]; }
    else return null;
  }
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCDate() !== d || t.getUTCMonth() !== m - 1 || y < 1940 || t > new Date()) return null;
  return String(d).padStart(2, '0') + '/' + String(m).padStart(2, '0') + '/' + y;
}

function fmt(f: FieldDef, v: unknown): string {
  const s = String(v ?? '').trim();
  if (s === '') return '';
  switch (f.t) {
    case 'name': return s.replace(/\s+/g, ' ').toUpperCase();
    case 'text': return proper(s);
    case 'up': case 'code': return s.toUpperCase().replace(/\s+/g, '');
    case 'email': return s.toLowerCase();
    case 'gender': {
      const g = s.toLowerCase();
      return /^(m|male|boy)$/.test(g) ? 'Male' : /^(f|female|girl)$/.test(g) ? 'Female' : /^(o|other)$/.test(g) ? 'Other' : proper(s);
    }
    case 'dob': { const d = pDob(s); return d ?? ''; }
    case 'mobile': { const dg = s.replace(/\D/g, ''); return /^[6-9]\d{9}$/.test(dg) ? dg : ''; }
    default: return s;
  }
}

type RowNote = [kind: 'err' | 'dup' | 'warn', text: string];
interface CleanRow { i: number; row: number; raw: Record<string, string>; c: Record<string, string>; notes: RowNote[]; st: 'ok' | 'fix' | 'dup' | 'err'; idDup: boolean; }

@Injectable()
export class BulkImportService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool, private readonly schoolData: SchoolDataService) {}

  /* ── GET /bulk-import/fields — the section's field list from Form Settings + synonyms. ── */
  async fields(user: AuthedUser, section: BulkSection, campusId?: string) {
    const clientId = await this.resolveClient(user, campusId);
    const fields = FIELDS[section].map((f) => ({ key: f.k, label: f.l, required: f.req, type: f.t, synonyms: [...f.syn] }));
    // Merge custom fields + required flags from the school's Form Settings (PRS §782).
    const custom = await this.readFormSettings(clientId);
    const customFields = Array.isArray(custom.fields) ? custom.fields : [];
    const reqOverrides = custom.required && typeof custom.required === 'object' ? custom.required as Record<string, boolean> : {};
    for (const f of fields) if (reqOverrides[f.key] !== undefined) (f as any).required = reqOverrides[f.key] === true;
    for (const cf of customFields) {
      if (cf && typeof cf === 'object') {
        const key = String((cf as any).key ?? '');
        if (key) fields.push({ key, label: String((cf as any).label ?? key), required: (cf as any).required === true, type: (cf as any).type ?? 'text', synonyms: [] });
      }
    }
    return { data: fields, formSettings: custom };
  }

  /* ── POST /bulk-import/preview — cleaned rows + statuses + notes (NO writes). ── */
  async preview(user: AuthedUser, dto: BulkPreviewDto) {
    const clientId = await this.resolveClient(user, dto.campusId ?? dto.clientId);
    const opts = dto.options ?? { idMode: 'auto', mobileMode: 'blank' };
    const rows = dto.rows ?? [];
    if (!rows.length) throw new BadRequestException({ code: 'EMPTY', message: 'No rows to import' });
    const recs = await this.cleanRows(user, clientId, dto.section, rows, dto.mapping, opts);
    return { data: { clientId, section: dto.section, rows: recs.map((r) => ({ i: r.i, row: r.row, raw: r.raw, cleaned: r.c, status: r.st, notes: r.notes, idDup: r.idDup })) } };
  }

  /* ── POST /bulk-import/commit — one transaction per batch, idempotent. ── */
  async commit(user: AuthedUser, dto: BulkCommitDto) {
    const clientId = await this.resolveClient(user, dto.campusId ?? dto.clientId);
    const opts = dto.options ?? { idMode: 'auto', mobileMode: 'blank' };
    const rows = dto.rows ?? [];
    if (!rows.length) throw new BadRequestException({ code: 'EMPTY', message: 'No rows to import' });
    const decisions = dto.decisions ?? {};
    const hash = createHash('sha256').update(JSON.stringify({ clientId, section: dto.section, rows, mapping: dto.mapping, opts })).digest('hex');
    if (dto.idempotencyKey) {
      // Tenant-scoped: `bulk_import_batches.idempotency_key` is globally UNIQUE,
      // so an unscoped lookup handed ANOTHER tenant's batch row to a caller whose
      // key collided with it.
      const prior = await this.pool.query(`SELECT id, total_rows, imported_rows, skipped_rows FROM bulk_import_batches WHERE idempotency_key = $1 AND client_id = $2`, [dto.idempotencyKey, clientId]);
      if (prior.rows.length) return { data: prior.rows[0], duplicate: true };
    }
    const recs = await this.cleanRows(user, clientId, dto.section, rows, dto.mapping, opts);
    const cl = await this.pool.query(`SELECT owner_vendor_id FROM clients WHERE id = $1`, [clientId]);
    const ownerVendorId = cl.rows[0]?.owner_vendor_id ?? null;

    let imported = 0, autoFixed = 0;
    const skipped: { row: number; name: string; reason: string }[] = [];
    for (const r of recs) {
      const decision = decisions[r.i] ?? (r.st === 'err' || r.st === 'dup' ? 'skip' : 'import');
      if (decision !== 'import') { skipped.push({ row: r.row, name: r.raw.name ?? '', reason: r.notes.map((n) => n[1]).join('; ') || 'You chose to skip this row' }); continue; }
      try {
        await this.writeRow(user, clientId, ownerVendorId, dto.section, r, opts);
        imported++;
        if (r.st === 'fix' || r.idDup) autoFixed++;
      } catch (e: any) {
        const code = e?.response?.code ?? e?.code ?? 'WRITE_FAILED';
        const reason = e?.response?.message ?? e?.message ?? String(e);
        skipped.push({ row: r.row, name: r.raw.name ?? '', reason: `${code}: ${reason}` });
      }
    }
    const res = await this.pool.query(
      `INSERT INTO bulk_import_batches (client_id, section, file_hash, mapping_profile, total_rows, imported_rows, skipped_rows, auto_fixed, error_file, idempotency_key, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, total_rows, imported_rows, skipped_rows, auto_fixed, status`,
      [clientId, dto.section, hash, JSON.stringify(dto.mapping ?? {}), rows.length, imported, skipped.length, autoFixed,
       skipped.length ? JSON.stringify(skipped) : null, dto.idempotencyKey ?? null, user.sub],
    );
    return { data: res.rows[0], skipped };
  }

  /* ── GET /bulk-import/batches — history. ── */
  async batches(user: AuthedUser, campusId?: string) {
    // D-91: ALWAYS resolve a client. The old `campusId ? resolveClient(...) : null`
    // branch filtered with `($1 IS NULL OR client_id = $1)`, so any caller that
    // omitted campusId received EVERY tenant's import history.
    const clientId = await this.resolveClient(user, campusId);
    const res = await this.pool.query(
      `SELECT id, section, total_rows, imported_rows, skipped_rows, auto_fixed, status, created_at
       FROM bulk_import_batches WHERE client_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [clientId],
    );
    return { data: res.rows };
  }

  /* ── GET /bulk-import/skipped-report/:batchId — CSV. ── */
  async skippedReport(user: AuthedUser, batchId: string) {
    this.assertImportAuthority(user); // D-91: before the id guard, so 403 outranks 404
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(batchId)) {
      throw new NotFoundException({ code: 'BATCH_NOT_FOUND' });
    }
    const b = await this.pool.query(`SELECT id, client_id, error_file FROM bulk_import_batches WHERE id = $1`, [batchId]);
    if (!b.rows.length) throw new NotFoundException({ code: 'BATCH_NOT_FOUND' });
    await this.assertBatchAccess(user, b.rows[0].client_id);
    const rows = JSON.parse(b.rows[0].error_file ?? '[]') as { row: number; name: string; reason: string }[];
    const q = (s: string) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
    const csv = ['Row,Name,Reason', ...rows.map((r) => [r.row, q(r.name), q(r.reason)].join(','))].join('\n');
    return { csv, filename: `bulk-import-skipped-${batchId}.csv` };
  }

  /**
   * Roles that may drive the bulk-import wizard on the SCHOOL side (D-91).
   * Derived from the caller matrix: `BulkUploadScreen` is mounted by the owner
   * app, the principal app and the super-principal app only — no teacher /
   * staff / driver / parent / student app mounts it. The vendor console imports
   * for its own clients and is authorised by its `clientId` ownership check
   * instead (see `resolveClient`).
   */
  private static readonly IMPORT_ROLES = [
    'school_admin',
    'super_principal',
    'admin',
    'vice_principal',
  ];

  /**
   * D-91: campus scope is NOT authority. Before this gate the school-side
   * branch of `resolveClient()` returned `[user.client]` for EVERY role that
   * carries a client, so any client-scoped token could preview and COMMIT a
   * student import (writing students and users) and read the batch history.
   * Thrown as the first statement of every entry point so the 403 precedes
   * campus resolution and any query. (A malformed BODY is still rejected with
   * 400 by the global ValidationPipe before the handler runs — that is the
   * pipe, not this service.)
   */
  private assertImportAuthority(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    // A caller with NO client is vendor-side or platform-side: the vendor branch
    // of resolveClient() below still proves that the target clientId belongs to
    // that vendor. A caller WITH a client is school-side and must hold an
    // administrative role.
    //
    // Keying the exemption on the JWT `vendor` claim instead would be a BYPASS:
    // D-021-provisioned student logins carry `owner_vendor_id` (the school's
    // vendor) as their vendor claim, so a real student token would skip the gate
    // and then satisfy the vendor ownership check for its own school.
    if (!user?.client) return;
    if (!BulkImportService.IMPORT_ROLES.includes(user.role ?? '')) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message:
          'Bulk import is limited to the school\'s administrative roles (Principal, Vice Principal, Super Principal, platform Admin) and the vendor console',
      });
    }
  }

  /* ────────────────────────── internal ────────────────────────── */

  /** Resolve the target client (campus). School-side: token campus / cross-campus scope. Vendor-side: clientId must belong to user.vendor. */
  private async resolveClient(user: AuthedUser, campusId?: string): Promise<string> {
    // D-91: the role gate sits here because fields / preview / commit / batches
    // all funnel through this method — so the 403 precedes campus resolution and
    // any query on every one of those doors.
    this.assertImportAuthority(user);
    // `!user.client` matters: a school-side account provisioned through a vendor
    // (signup-approved principal, D-021 student) carries the owner_vendor_id as
    // its vendor claim, so keying the vendor branch on `user.vendor` alone sent
    // them down the vendor path and demanded a clientId they never send.
    if (user.vendor && !user.client) {
      // vendor-scoped: clientId required + must belong to the vendor
      if (!campusId) throw new BadRequestException({ code: 'CLIENT_REQUIRED', message: 'clientId is required for vendor scope' });
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(campusId)) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
      const own = await this.pool.query(`SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`, [campusId, user.vendor]);
      if (!own.rowCount) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
      return campusId;
    }
    // school-side: replicate SchoolDataService.resolveWriteCampus (P1-6 §20.12(6))
    const allowed = await this.resolveReadCampuses(user);
    if (allowed.length === 0) throw new ForbiddenException({ code: 'NO_CAMPUS_SCOPE', message: 'You have no campus access to write into' });
    if (user.role === 'super_admin' || user.role === 'admin' || user.role === 'super_principal') {
      const target = campusId ?? allowed[0];
      if (!allowed.includes(target)) throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Campus outside your assigned scope' });
      return target;
    }
    if (!user.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (campusId && campusId !== user.client) throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Campus outside your assigned scope' });
    return user.client;
  }

  private async resolveReadCampuses(user: AuthedUser): Promise<string[]> {
    if (user?.role === 'super_admin' || user?.role === 'admin') {
      const r = await this.pool.query(`SELECT id FROM clients WHERE deleted_at IS NULL`);
      return r.rows.map((x) => x.id as string);
    }
    if (user?.role === 'super_principal') {
      const r = await this.pool.query(`SELECT client_id FROM user_campuses WHERE user_id = $1`, [user.sub]);
      return r.rows.map((x) => x.client_id as string);
    }
    if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(`SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`, [user.client]);
    return r.rows[0]?.id ? [user.client] : [];
  }

  private async readFormSettings(clientId: string): Promise<Record<string, unknown>> {
    const r = await this.pool.query(`SELECT settings FROM form_settings WHERE client_id = $1`, [clientId]);
    return (r.rows[0]?.settings ?? {}) as Record<string, unknown>;
  }

  private async cleanRows(user: AuthedUser, clientId: string, section: BulkSection, rows: Record<string, unknown>[], mapping: Record<string, string>, opts: BulkOptions): Promise<CleanRow[]> {
    const fields = FIELDS[section];
    const db = await this.loadExisting(clientId, section);
    const seenId = new Map<string, number>();
    const seenClass = new Map<string, number>();
    const seenSch = new Map<string, { row: number; cls: string }>();
    const recs: CleanRow[] = [];
    for (let i = 0; i < rows.length; i++) {
      const raw: Record<string, string> = {};
      const c: Record<string, string> = {};
      const notes: RowNote[] = [];
      let idDup = false;
      for (const f of fields) {
        const srcKey = this.findSourceKey(mapping, f.k);
        const v = srcKey ? rows[i][srcKey] : undefined;
        raw[f.k] = String(v ?? '').trim();
        if (f.t === 'dob') {
          const d = pDob(raw[f.k]);
          if (raw[f.k] && d === null) notes.push(['err', `Date of birth "${raw[f.k]}" is not a valid date`]);
          c[f.k] = d ?? '';
        } else if (f.t === 'mobile') {
          const dg = String(raw[f.k]).replace(/\D/g, '');
          if (raw[f.k] && !/^[6-9]\d{9}$/.test(dg)) {
            if (opts.mobileMode === 'skip') notes.push(['err', `Mobile "${raw[f.k]}" is not 10 digits – row skipped`]);
            else notes.push(['warn', `Mobile "${raw[f.k]}" is not 10 digits – left blank`]);
            c[f.k] = '';
          } else c[f.k] = dg;
        } else {
          c[f.k] = fmt(f, raw[f.k]);
        }
        if (f.req && !c[f.k] && !notes.some((n) => n[0] === 'err' && n[1].toLowerCase().includes(f.l.toLowerCase()))) {
          notes.push(['err', `${f.l} is missing`]);
        }
      }
      const err = notes.some((n) => n[0] === 'err');
      if (!err) {
        if (opts.idMode === 'file' && c.id) {
          const first = seenId.get(c.id);
          if (first) { notes.push(['dup', `${FIELDS[section].find((f) => f.k === 'id')?.l ?? 'ID'} ${c.id} already used in row ${first}`]); idDup = true; }
          else if (db.ids.has(c.id)) { notes.push(['dup', `${FIELDS[section].find((f) => f.k === 'id')?.l ?? 'ID'} ${c.id} already belongs to ${db.idName.get(c.id) ?? ''} in this school`]); idDup = true; }
          else seenId.set(c.id, i + 2);
        }
        if (section === 'student') {
          const k = [c.name, (c.father || '').toLowerCase(), c.dob, c.cls, c.sec].join('|');
          const seen = seenClass.get(k);
          if (seen) notes.push(['dup', `Same student already in Class ${c.cls}-${c.sec} (row ${seen})`]);
          else if (db.clsSet.has(k)) notes.push(['dup', `Same student already exists in Class ${c.cls}-${c.sec}`]);
          else seenClass.set(k, i + 2);
          const ks = c.name + '|' + c.dob;
          const prior = seenSch.get(ks);
          if (!notes.some((n) => n[1].startsWith('Same student'))) {
            if (prior && prior.cls !== c.cls + c.sec) notes.push(['dup', `Suspected duplicate: same name and date of birth as row ${prior.row}`]);
            else if (db.schSet.has(ks)) notes.push(['dup', `Suspected duplicate: same name and date of birth already in school`]);
          }
          if (!seenSch.has(ks)) seenSch.set(ks, { row: i + 2, cls: c.cls + c.sec });
        } else {
          const ks = c.name + '|' + c.dob;
          const prior = seenSch.get(ks);
          if (prior) notes.push(['dup', `Suspected duplicate: same name and date of birth as row ${prior.row}`]);
          else if (db.schSet.has(ks)) notes.push(['dup', `Suspected duplicate: same name and date of birth already in school`]);
          if (!seenSch.has(ks)) seenSch.set(ks, { row: i + 2, cls: '' });
        }
      }
      const changed = fields.some((f) => raw[f.k] && raw[f.k] !== c[f.k]);
      const st: CleanRow['st'] = err ? 'err' : notes.some((n) => n[0] === 'dup') ? 'dup' : changed || notes.length ? 'fix' : 'ok';
      recs.push({ i, row: i + 2, raw, c, notes, st, idDup });
    }
    return recs;
  }

  private findSourceKey(mapping: Record<string, string>, fieldKey: string): string | null {
    for (const [src, f] of Object.entries(mapping)) if (f === fieldKey) return src;
    return null;
  }

  private async loadExisting(clientId: string, section: BulkSection): Promise<{ ids: Set<string>; idName: Map<string, string>; clsSet: Set<string>; schSet: Set<string> }> {
    const ids = new Set<string>(); const idName = new Map<string, string>(); const clsSet = new Set<string>(); const schSet = new Set<string>();
    // class id -> name, and class name -> [sections] (for the class+section duplicate set)
    const classNames = new Map<string, string>();
    const classSections = new Map<string, string[]>();
    const clsRows = await this.pool.query(
      `SELECT c.id, c.name FROM classes c JOIN projects p ON p.id = c.project_id WHERE p.client_id = $1 AND c.deleted_at IS NULL`, [clientId]);
    for (const row of clsRows.rows) classNames.set(String(row.id), String(row.name ?? '').toUpperCase());
    if (section === 'student') {
      const r = await this.pool.query(
        `SELECT s.admission_no, s.full_name, s.profile, s.class_id FROM students s WHERE s.client_id = $1 AND s.deleted_at IS NULL`, [clientId]);
      const secRows = await this.pool.query(
        `SELECT c.name, s.profile->>'section' AS section FROM students s JOIN classes c ON c.id = s.class_id
         WHERE s.client_id = $1 AND s.deleted_at IS NULL AND s.profile->>'section' IS NOT NULL`, [clientId]);
      for (const row of secRows.rows) {
        const name = String(row.name ?? '').toUpperCase();
        const sec = String(row.section).toUpperCase();
        if (!classSections.has(name)) classSections.set(name, []);
        if (!classSections.get(name)!.includes(sec)) classSections.get(name)!.push(sec);
      }
      for (const row of r.rows) {
        if (row.admission_no) { ids.add(String(row.admission_no)); idName.set(String(row.admission_no), String(row.full_name ?? '')); }
        const prof = (row.profile ?? {}) as Record<string, unknown>;
        const dob = this.dobKey(prof.dob);
        const clsName = classNames.get(String(row.class_id ?? '')) ?? '';
        const sec = String(prof.section ?? '').toUpperCase();
        if (row.full_name && dob) {
          schSet.add(String(row.full_name).toUpperCase() + '|' + dob);
          if (clsName) clsSet.add(String(row.full_name).toUpperCase() + '|' + String(prof.fatherName ?? prof.father ?? '').toLowerCase() + '|' + dob + '|' + clsName + '|' + sec);
        }
      }
    } else {
      const roleKeys = section === 'teacher' ? ['teacher'] : ['staff', 'driver', 'accountant'];
      const r = await this.pool.query(
        `SELECT u.full_name, u.profile, u.id, r2.key AS role_key FROM users u
         JOIN user_roles ur ON ur.user_id = u.id JOIN roles r2 ON r2.id = ur.role_id
         WHERE u.client_id = $1 AND r2.key = ANY($2::text[]) AND u.deleted_at IS NULL`, [clientId, roleKeys]);
      for (const row of r.rows) {
        const prof = (row.profile ?? {}) as Record<string, unknown>;
        const empId = String(prof.memberId ?? '');
        if (empId) { ids.add(empId); idName.set(empId, String(row.full_name ?? '')); }
        const dob = this.dobKey(prof.dob ?? prof.dateOfBirth);
        if (row.full_name && dob) schSet.add(String(row.full_name).toUpperCase() + '|' + dob);
      }
    }
    return { ids, idName, clsSet, schSet };
  }

  private dobKey(dob: unknown): string {
    const d = pDob(dob);
    return d ?? '';
  }

  /* ── write one row (per-row try/catch so a single failure never stops the batch, C21). ── */
  private async writeRow(user: AuthedUser, clientId: string, ownerVendorId: string | null, section: BulkSection, r: CleanRow, opts: BulkOptions) {
    if (section === 'student') {
      const classId = await this.resolveClassId(clientId, r.c.cls, r.c.sec);
      if (user.vendor) {
        // vendor-scoped path: replicate ImportsService insert (students + D-021 login)
        const profile: Record<string, unknown> = {
          ...(r.c.dob ? { dob: this.dobToIso(r.c.dob) } : {}),
          ...(r.c.father ? { fatherName: r.c.father } : {}),
          ...(r.c.mother ? { motherName: r.c.mother } : {}),
          ...(r.c.gender ? { gender: r.c.gender } : {}),
          ...(r.c.mobile ? { parentMobile: r.c.mobile } : {}),
        };
        const admissionNo = r.c.id || (await nextAdmissionNo(this.pool, clientId));
        const ins = await this.pool.query(
          `INSERT INTO students (client_id, class_id, admission_no, full_name, profile, custom_fields)
           VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
          [clientId, classId, admissionNo, r.c.name, JSON.stringify(profile), JSON.stringify({})],
        );
        await provisionStudentLogin(this.pool, {
          studentId: ins.rows[0].id, clientId, fullName: r.c.name,
          dob: this.dobToIso(r.c.dob), phone: r.c.mobile || null, ownerVendorId, createdBy: user.sub,
        });
        return;
      }
      const dto: CreateStudentDto = {
        admissionNo: r.c.id || undefined,
        fullName: r.c.name,
        gender: r.c.gender || undefined,
        dob: this.dobToIso(r.c.dob),
        parentMobile: r.c.mobile || undefined,
        classId: classId ?? undefined,
        campusId: clientId,
      };
      await this.schoolData.createStudent(user, dto);
      return;
    }
    if (user.vendor) {
      // vendor roles have no school teacher/staff create path — do not invent one (SHARED SCREEN RULE)
      throw new BadRequestException({ code: 'VENDOR_NO_TEACHER_STAFF', message: 'Vendor roles can import students only' });
    }
    const roleKey = section === 'teacher' ? 'teacher' : this.staffRoleKey(r.c.subtype);
    // OD-1: missing staff role/category (accountant/office_staff/receptionist) is auto-created at write time.
    await this.ensureRole(roleKey);
    const dto: CreateUserDto = {
      fullName: r.c.name,
      email: (r.c.email && (await this.emailFree(r.c.email)) ? r.c.email : await this.genUniqueEmail(clientId, r.c.name, r.row)).trim(),
      phone: r.c.mobile || (await this.genUniquePhone(clientId, r.row)),
      password: this.defaultPassword(r.c.dob, r.raw.password),
      memberId: r.c.id || undefined,
      designation: r.c.desig || undefined,
      subjects: r.c.subject || undefined,
      campusId: clientId,
      role: r.c.subtype || undefined,
    };
    await this.schoolData.createRoleUser(user, roleKey as 'teacher' | 'staff', dto);
  }

  /** OD-1: ensure the target role row exists (auto-create at write time; no new permissions). */
  private async ensureRole(roleKey: string): Promise<void> {
    const name = roleKey.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    await this.pool.query(
      `INSERT INTO roles (key, name, is_system) VALUES ($1, $2, FALSE) ON CONFLICT (key) DO NOTHING`,
      [roleKey, name],
    );
  }

  private async emailFree(email: string): Promise<boolean> {
    const r = await this.pool.query(`SELECT 1 FROM users WHERE email = $1 LIMIT 1`, [email]);
    return !r.rowCount;
  }

  /**
   * OD-1 (refined by owner): a staff category maps to a login role ONLY if that
   * role has a real app/UI today. Driver → driver (driver app exists). Every
   * other category (Accountant, Office Staff, Receptionist, …) has NO dedicated
   * app yet → they log in as `staff` (staff app exists); the category rides in
   * profile.designation / profile.role and RBAC (enabling the card) grants the
   * extra work/UI. We do NOT auto-create a new role with no UI.
   */
  private staffRoleKey(subtype: string | undefined): 'staff' | 'driver' {
    const s = (subtype ?? '').toLowerCase();
    if (s.includes('driver')) return 'driver';
    return 'staff';
  }

  private async resolveClassId(clientId: string, cls?: string, sec?: string): Promise<string | null> {
    if (!cls) return null;
    const name = cls.toUpperCase();
    let found = await this.pool.query(
      `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
       WHERE p.client_id = $1 AND upper(c.name) = $2 AND c.deleted_at IS NULL LIMIT 1`, [clientId, name]);
    if (found.rows.length) return found.rows[0].id;
    // auto-create the class (owner rule: a class/section in the XL is added if missing)
    const created = await this.pool.query(
      `INSERT INTO classes (project_id, name, deleted_at) SELECT p.id, $2, NULL FROM projects p WHERE p.client_id = $1 AND p.deleted_at IS NULL LIMIT 1
       RETURNING id`, [clientId, name]);
    return created.rows[0]?.id ?? null;
  }

  private dobToIso(ddmm: string): string {
    if (!ddmm) return '';
    const m = ddmm.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2]}-${m[1]}` : ddmm;
  }

  private defaultPassword(dob: string, rawPassword?: string): string {
    if (rawPassword && rawPassword.trim()) return rawPassword.trim();
    try { dobToPassword(dob); return dob.replace(/\//g, ''); } catch { return 'Edumid@123'; }
  }

  private async genUniqueEmail(clientId: string, name: string, row: number): Promise<string> {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'user';
    for (let i = 0; i < 25; i++) {
      const email = `${slug}.${row}.${i}.${clientId.slice(0, 8)}@edumid.local`;
      if (await this.emailFree(email)) return email;
    }
    throw new BadRequestException({ code: 'NO_UNIQUE_EMAIL', message: 'Could not generate a unique email' });
  }

  private async genUniquePhone(clientId: string, row: number): Promise<string> {
    // Deterministic 10-digit seed (starts 9) from the client id; DB-checked so it is unique.
    const base = (parseInt(clientId.replace(/-/g, '').slice(0, 8), 16) || 12345);
    for (let i = 0; i < 30; i++) {
      const p = '9' + String((base + row * 7919 + i * 104729) % 1000000000).padStart(9, '0');
      const used = await this.pool.query(`SELECT 1 FROM users WHERE phone = $1 LIMIT 1`, [p]);
      if (!used.rowCount) return p;
    }
    throw new BadRequestException({ code: 'NO_UNIQUE_PHONE', message: 'Could not generate a unique phone' });
  }

  private async assertBatchAccess(user: AuthedUser, clientId: string) {
    if (user.vendor) {
      const own = await this.pool.query(`SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`, [clientId, user.vendor]);
      if (!own.rowCount) throw new ForbiddenException({ code: 'FORBIDDEN' });
      return;
    }
    if (user.client && user.client !== clientId && user.role !== 'super_admin' && user.role !== 'admin' && user.role !== 'super_principal') {
      throw new ForbiddenException({ code: 'FORBIDDEN' });
    }
  }
}
