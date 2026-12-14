import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { createHash } from 'crypto';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { provisionStudentLogin, nextAdmissionNo, dobToPassword } from '../../common/student-login.util';

/**
 * M3 — bulk student import with mapping + validation + duplicate detection.
 * Accepts rows (from CSV/JSON parsed client-side or a parsed file), applies a
 * mapping profile, validates each row, detects duplicates (in-batch + against
 * existing live students), inserts valid rows, and records an import_batches
 * row with counts + per-row errors (error file). Idempotent via idempotency_key.
 */
@Injectable()
export class ImportsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  async importStudents(user: AuthedUser, clientId: string, dto: ImportDto) {
    if (!user?.vendor) throw new ForbiddenException();
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (!(await this.assertClient(user, clientId))) {
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    }
    const rows = dto.rows ?? [];
    if (!rows.length) throw new BadRequestException({ code: 'EMPTY', message: 'No rows to import' });

    const fileHash = this.hashRows(rows);
    if (dto.idempotency_key) {
      const prior = await this.pool.query(
        `SELECT id, status, total_rows, valid_rows, error_rows FROM import_batches WHERE idempotency_key = $1`,
        [dto.idempotency_key],
      );
      if (prior.rows.length) return { data: prior.rows[0], duplicate: true };
    }

    const errors: { row: number; errors: string[] }[] = [];
    const valid: Record<string, unknown>[] = [];
    const seenAdmission = new Set<string>();

    for (let i = 0; i < rows.length; i++) {
      const mapped = this.applyMapping(rows[i], dto.mapping);
      const rowErrors = this.validate(mapped);
      // duplicate detection: in-batch + DB
      const adm = mapped.admission_no == null ? '' : String(mapped.admission_no);
      if (adm) {
        if (seenAdmission.has(adm)) rowErrors.push(`duplicate admission_no in batch: ${adm}`);
        else seenAdmission.add(adm);
      }
      if (!rowErrors.length && adm) {
        const exists = await this.pool.query(
          `SELECT 1 FROM students WHERE client_id = $1 AND admission_no = $2 AND deleted_at IS NULL`,
          [clientId, adm],
        );
        if (exists.rowCount) rowErrors.push(`admission_no already exists: ${adm}`);
      }
      if (rowErrors.length) errors.push({ row: i + 1, errors: rowErrors });
      else valid.push(mapped);
    }

    // insert valid rows (class_id resolved from class name if mapping provides)
    let inserted = 0;
    const cl = await this.pool.query(`SELECT owner_vendor_id FROM clients WHERE id = $1`, [clientId]);
    for (const v of valid) {
      const classId = await this.resolveClassId(clientId, v.__class as string | undefined);
      // §D-021: DOB (required) + mobile ride in `profile`; admission auto-gen when omitted.
      const dob = v.dob == null ? (v.profile as Record<string, unknown> | undefined)?.dob : v.dob;
      const parentMobile =
        (v.parent_mobile as string | undefined) ??
        (v.parentMobile as string | undefined) ??
        (v.profile as Record<string, unknown> | undefined)?.parentMobile as string | undefined ??
        (v.profile as Record<string, unknown> | undefined)?.parent_mobile as string | undefined;
      const profile = {
        ...((v.profile as Record<string, unknown>) ?? {}),
        ...(dob !== undefined ? { dob: String(dob) } : {}),
        ...(parentMobile !== undefined ? { parentMobile } : {}),
      };
      const admissionNo = v.admission_no == null || String(v.admission_no).trim() === ''
        ? await nextAdmissionNo(this.pool, clientId)
        : String(v.admission_no).trim();
      const r = await this.pool.query(
        `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile, custom_fields)
         VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [clientId, classId, admissionNo, v.roll_no ?? null, v.full_name,
         JSON.stringify(profile), JSON.stringify(v.custom_fields ?? {})],
      );
      // §D-021: provision the login account (id = students.id, password = DDMMYYYY).
      await provisionStudentLogin(this.pool, {
        studentId: r.rows[0].id,
        clientId,
        fullName: String(v.full_name),
        dob: String(dob),
        phone: parentMobile ?? null,
        ownerVendorId: cl.rows[0]?.owner_vendor_id ?? null,
        createdBy: user.sub,
      });
      inserted++;
    }

    const total = rows.length;
    const errorCount = errors.length;
    const res = await this.pool.query(
      `INSERT INTO import_batches (client_id, file_hash, mapping_profile, total_rows, valid_rows, error_rows,
                                   error_file, idempotency_key, status, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'completed',$9) RETURNING id, total_rows, valid_rows, error_rows, status`,
      [clientId, fileHash, JSON.stringify(dto.mapping ?? {}),
       total, inserted, errorCount,
       errors.length ? JSON.stringify(errors) : null,
       dto.idempotency_key ?? null, user.sub],
    );
    return {
      data: res.rows[0],
      errors: errors.slice(0, 100), // error file (first 100 for response)
    };
  }

  async listBatches(user: AuthedUser, clientId: string) {
    if (!user?.vendor) return { data: [] };
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (!(await this.assertClient(user, clientId))) return { data: [] };
    const res = await this.pool.query(
      `SELECT id, file_hash, total_rows, valid_rows, error_rows, status, created_at
       FROM import_batches WHERE client_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [clientId],
    );
    return { data: res.rows };
  }

  /** Apply mapping profile: map source column names → canonical fields. */
  private applyMapping(row: Record<string, unknown>, mapping?: Record<string, string>) {
    if (!mapping) return row as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [srcKey, value] of Object.entries(row)) {
      const canonical = mapping[srcKey] ?? srcKey;
      out[canonical] = value;
    }
    return out;
  }

  /** Validate a canonical student row. Returns list of errors (empty = valid). */
  private validate(r: Record<string, unknown>): string[] {
    const errs: string[] = [];
    const name = r.full_name == null ? '' : String(r.full_name);
    if (name.trim() === '') errs.push('full_name is required');
    // §D-021: admission_no is OPTIONAL (auto-generated ADM-<n> when omitted);
    // DOB is REQUIRED — it derives the student login password.
    const dob = r.dob == null ? (r.profile as Record<string, unknown> | undefined)?.dob : r.dob;
    if (dob == null || String(dob).trim() === '') {
      errs.push('dob is required (D-021 login)');
    } else {
      try {
        dobToPassword(String(dob));
      } catch {
        errs.push('dob must be a valid date (DDMMYYYY or ISO)');
      }
    }
    if (r.roll_no !== undefined && r.roll_no !== null && r.roll_no !== '' &&
        !Number.isInteger(Number(r.roll_no))) errs.push('roll_no must be an integer');
    return errs;
  }

  private async resolveClassId(clientId: string, className?: string): Promise<string | null> {
    if (!className) return null;
    const res = await this.pool.query(
      `SELECT c.id FROM classes c JOIN projects p ON p.id = c.project_id
       WHERE p.client_id = $1 AND c.name = $2 AND c.deleted_at IS NULL LIMIT 1`,
      [clientId, className],
    );
    return res.rows[0]?.id ?? null;
  }

  private hashRows(rows: Record<string, unknown>[]): string {
    return createHash('sha256').update(JSON.stringify(rows)).digest('hex');
  }

  private async assertClient(user: AuthedUser, clientId: string) {
    const res = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`,
      [clientId, user.vendor],
    );
    return res.rowCount === 1;
  }

  /**
   * D-61 (malformed-id guard class): `clients.id` is uuid — a raw non-UUID
   * clientId would reach pg as `22P02` → HTTP 500. Reject as CLIENT_NOT_FOUND
   * BEFORE any query, after the `!user.vendor` gate.
   */
  private assertUuidId(id: string, code: string): void {
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRe.test(id)) throw new NotFoundException({ code });
  }
}

export interface ImportDto {
  rows?: Record<string, unknown>[];
  mapping?: Record<string, string>; // source column → canonical field
  idempotency_key?: string;
}
