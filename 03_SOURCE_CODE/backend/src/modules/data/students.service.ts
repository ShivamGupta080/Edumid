import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { provisionStudentLogin, nextAdmissionNo, dobToPassword } from '../../common/student-login.util';

/**
 * M3 (Project & Data) — student roster. Tenant isolation is PRIMARY in the app
 * layer: every query joins clients.owner_vendor_id (or servicing) to the
 * caller's vendor, so a vendor can never read/write another tenant's students
 * even if it guesses IDs. This service is the VENDOR console's roster writer —
 * the school-side doors are the `school/*` and `student/*` modules. RLS GUCs are
 * set by ScopeGuard on its own connection, so they are NOT a second line for
 * these pool queries; the vendor-side gate below is the only one.
 */
@Injectable()
export class StudentsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * D-94: same discriminator as D-93/D-91. `ScopeGuard` resolves
   * `@RequireScope('vendor')` from `users.owner_vendor_id`, and every
   * D-021-provisioned school account (students included) carries the school's
   * owner_vendor_id as that claim — so scope alone let a STUDENT token list,
   * create, patch and soft-delete its school's roster. The roster service is
   * vendor-console-only, so a caller that also carries a CLIENT claim is
   * school-side and is refused before any query. Checked FIRST in every entry
   * point, ahead of the vendor early-return, so the guard never depends on the
   * order the scope guard happened to run in.
   */
  private assertVendorSide(user: AuthedUser): void {
    if (user?.role === 'super_admin') return;
    if (user?.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'The roster write API is vendor-side only; school accounts use the school endpoints',
      });
    }
  }

  private scopedClientFilter(user: AuthedUser): { sql: string; values: unknown[] } {
    // A vendor sees clients it owns OR services (C53 visibility, not ownership).
    return {
      sql: `client_id IN (SELECT id FROM clients WHERE owner_vendor_id = $1 OR servicing_vendor_id = $1)`,
      values: [user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    };
  }

  async list(user: AuthedUser, clientId: string, classId?: string) {
    this.assertVendorSide(user); // D-94: before the vendor early-return
    if (!user?.vendor) return { data: [] }; // no vendor scope → empty, never a leak
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    if (classId) this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const scope = this.scopedClientFilter(user);
    const values: unknown[] = [scope.values[0], clientId];
    let sql = `SELECT s.id, s.admission_no, s.roll_no, s.full_name, s.class_id, s.status,
                      s.profile, s.custom_fields
               FROM students s
               WHERE s.deleted_at IS NULL AND ${scope.sql.replace('client_id', 's.client_id')}
                 AND s.client_id = $2`;
    if (classId) {
      values.push(classId);
      sql += ` AND s.class_id = $${values.length}`;
    }
    sql += ' ORDER BY s.class_id NULLS LAST, s.roll_no NULLS LAST, s.admission_no';
    const res = await this.pool.query(sql, values);
    return { data: res.rows };
  }

  async create(user: AuthedUser, clientId: string, dto: CreateStudentDto) {
    this.assertVendorSide(user); // D-94
    if (!user?.vendor) throw new ForbiddenException();
    // D-69: reject a wrong-shaped body at the edge (400) instead of letting it
    // reach pg as 22P02 / throw a TypeError from `.trim()` → 500.
    this.assertStudentBody(dto, true);
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    // D-66: `''` is falsy but NOT nullish, so the old truthiness gate skipped
    // the guard while `dto.class_id ?? null` still bound the empty string into
    // the uuid column (pg 22P02 → 500). Presence-based: undefined/null = "no
    // class"; every other value must be a well-formed uuid.
    const classId = dto.class_id ?? null;
    if (classId !== null) this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    // Enforce the client belongs to the caller's vendor before insert (server-side tenancy).
    const owned = await this.assertClientAccess(user, clientId);
    if (!owned) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });
    // D-63: `students.class_id` REFERENCES classes(id) — a well-formed but absent
    // class (or one belonging to another tenant's project) crashed the INSERT with
    // pg 23503 → 500. Resolve it under the client first; this also closes the
    // cross-tenant class linkage a valid foreign uuid used to allow.
    if (classId !== null) await this.assertClassInClient(classId, clientId);
    // §D-021: DOB may ride in the DTO or the caller-supplied profile; it is the
    // login-password basis and is required.
    const dob = dto.dob ?? (dto.profile as Record<string, unknown> | undefined)?.dob as string | undefined;
    const parentMobile =
      dto.parent_mobile ??
      (dto.profile as Record<string, unknown> | undefined)?.parentMobile as string | undefined ??
      (dto.profile as Record<string, unknown> | undefined)?.parent_mobile as string | undefined;
    if (!dto.full_name || !dob) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'full_name and dob are required (D-021 login)' });
    }
    try {
      dobToPassword(dob);
    } catch {
      throw new BadRequestException({ code: 'VALIDATION', message: 'dob must be a valid date (DDMMYYYY or ISO)' });
    }
    // §D-021: admission is manual OR auto-generated (ADM-<maxNumeric+1>, unique per client).
    const admissionNo = dto.admission_no && dto.admission_no.trim()
      ? dto.admission_no.trim()
      : await nextAdmissionNo(this.pool, clientId);
    const sql = `INSERT INTO students (client_id, class_id, admission_no, roll_no, full_name, profile, custom_fields)
                 VALUES ($1,$2,$3,$4,$5,$6,$7)
                 RETURNING id, admission_no, full_name, class_id, status`;
    const res = await this.pool.query(sql, [
      clientId,
      classId,
      admissionNo,
      dto.roll_no ?? null,
      dto.full_name,
      JSON.stringify(dto.profile ?? {}),
      JSON.stringify(dto.custom_fields ?? {}),
    ]);
    // §D-021: provision the login account (id = students.id, password = DDMMYYYY).
    const cl = await this.pool.query(`SELECT owner_vendor_id FROM clients WHERE id = $1`, [clientId]);
    await provisionStudentLogin(this.pool, {
      studentId: res.rows[0].id,
      clientId,
      fullName: dto.full_name,
      dob,
      phone: parentMobile ?? null,
      ownerVendorId: cl.rows[0]?.owner_vendor_id ?? null,
      createdBy: user.sub,
    });
    return { data: res.rows[0] };
  }

  async update(user: AuthedUser, studentId: string, dto: UpdateStudentDto) {
    this.assertVendorSide(user); // D-94
    if (!user?.vendor) throw new ForbiddenException();
    this.assertStudentBody(dto, false);
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    // D-66: presence-based (undefined/null = "no class"); `''` used to slip past
    // the truthiness gate and then be written into the uuid column (22P02 → 500).
    const classId = dto.class_id ?? null;
    if (classId !== null) this.assertUuidId(classId, 'CLASS_NOT_FOUND');
    const row = await this.getScoped(user, studentId);
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });
    // D-63: same FK/existence rule on update — a class must resolve under THIS
    // student's client, or pg 23503 → 500 (and a foreign class could be linked).
    if (classId !== null) await this.assertClassInClient(classId, row.client_id as string);
    const sets: string[] = [];
    const values: unknown[] = [];
    // D-61b: the DTOs are bare interfaces, so the global ValidationPipe never
    // whitelists them — write ONLY the keys UpdateStudentDto declares. Otherwise
    // any body key is interpolated into the UPDATE: a garbage `photo_asset_id`
    // hits pg 22P02 → 500, and `client_id` becomes a cross-tenant mass assignment.
    const UPDATABLE = new Set(['roll_no', 'full_name', 'class_id', 'status', 'profile', 'custom_fields']);
    for (const [k, v] of Object.entries(dto)) {
      if (v === undefined || !UPDATABLE.has(k)) continue;
      // D-66: bind the NORMALISED class id (the guard above validated it) rather
      // than the raw DTO value, so the guard and the bind can never disagree.
      const bound = k === 'class_id' ? classId : v;
      sets.push(`${k} = $${values.length + 1}`);
      values.push(typeof bound === 'object' && bound !== null ? JSON.stringify(bound) : bound);
    }
    if (!sets.length) return { data: row };
    values.push(studentId);
    const sql = `UPDATE students SET ${sets.join(', ')}, updated_at = now()
                 WHERE id = $${values.length} AND deleted_at IS NULL
                 RETURNING id, admission_no, full_name, class_id, status`;
    const res = await this.pool.query(sql, values);
    return { data: res.rows[0] };
  }

  /**
   * Soft delete (C6) — never hard DELETE the student row; student data,
   * attendance and order history are kept. But per C6/C33/C40 the student's
   * profile photo and ALL its derivatives (processed, thumbnails, AI outputs,
   * temp/cached copies) are PERMANENTLY erased — files + storage index rows —
   * so a deleted photo can never return through restore or sync.
   */
  async softDelete(user: AuthedUser, studentId: string, req?: any) {
    this.assertVendorSide(user); // D-94
    if (!user?.vendor) throw new ForbiddenException();
    this.assertUuidId(studentId, 'STUDENT_NOT_FOUND');
    const row = await this.getScoped(user, studentId);
    if (!row) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    // C6/C40: erase the photo + all derivatives BEFORE clearing the reference.
    const erased = await this.eraseStudentPhotos(studentId, row.admission_no);

    await this.pool.query(`UPDATE students SET deleted_at = now(), updated_at = now() WHERE id = $1`, [studentId]);

    // C6: all deletions audited.
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'student.soft_deleted',$2,$3,$4)`,
      [user.sub, `student:${studentId}`, `client:${row.client_id}`,
       JSON.stringify({ photos_erased: erased, admission_no: row.admission_no })],
    );
    void req;
    return { deleted: true, photos_erased: erased };
  }

  /**
   * C40: permanently delete every photo asset for a student — the active
   * profile photo plus all processed derivatives, AI outputs, temp files and
   * thumbnails — and remove their storage-index rows. Physical files under
   * uploads/ are unlinked; remote/object-store keys are only de-indexed here
   * (object lifecycle deletion is the storage layer's job). Returns the count.
   */
  private async eraseStudentPhotos(studentId: string, admissionNo: string | null): Promise<number> {
    const assets = await this.pool.query(
      `SELECT id, original_url, processed_url, thumbnail_url, temp_paths
       FROM photo_assets
       WHERE match_key = $1 OR id IN (SELECT photo_asset_id FROM students WHERE id = $2 AND photo_asset_id IS NOT NULL)`,
      [admissionNo ?? studentId, studentId],
    );
    if (!assets.rows.length) return 0;

    for (const a of assets.rows) {
      // Unlink any local uploads/ file (never a path traversal — resolve under cwd).
      const pathsToDelete = [
        a.original_url,
        a.processed_url,
        a.thumbnail_url,
        ...(Array.isArray(a.temp_paths) ? a.temp_paths : []),
      ];
      for (const p of pathsToDelete) {
        if (typeof p !== 'string' || !p.startsWith('uploads/')) continue; // object-store key → storage layer
        try {
          const abs = path.resolve(process.cwd(), p);
          if (fs.existsSync(abs)) fs.unlinkSync(abs);
        } catch { /* best-effort; DB row removal is authoritative (C40) */ }
      }
      // Remove the storage-index row — a deleted photo must never resurface.
      await this.pool.query('DELETE FROM photo_assets WHERE id = $1', [a.id]);
    }
    // Drop the reference on the student (row is being soft-deleted anyway).
    await this.pool.query('UPDATE students SET photo_asset_id = NULL WHERE id = $1', [studentId]);
    return assets.rows.length;
  }

  /** Roster count per class for a client (import/validation views). */
  async rosterCounts(user: AuthedUser, clientId: string) {
    this.assertVendorSide(user); // D-94
    if (!user?.vendor) return { data: [] };
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    const scope = this.scopedClientFilter(user);
    const sql = `SELECT c.id AS class_id, c.name AS class_name, COUNT(s.id) AS student_count
                 FROM classes c
                 JOIN projects p ON p.id = c.project_id
                 LEFT JOIN students s ON s.class_id = c.id AND s.deleted_at IS NULL
                 WHERE c.deleted_at IS NULL AND p.client_id = $2 AND p.deleted_at IS NULL
                   AND ${scope.sql.replace('client_id', 'p.client_id')}
                 GROUP BY c.id, c.name ORDER BY c.name`;
    const res = await this.pool.query(sql, [scope.values[0], clientId]);
    return { data: res.rows };
  }

  /** Returns the student row only if it belongs to a client the caller can access. */
  private async getScoped(user: AuthedUser, studentId: string) {
    const scope = this.scopedClientFilter(user);
    const sql = `SELECT s.* FROM students s
                 WHERE s.id = $2 AND s.deleted_at IS NULL AND ${scope.sql.replace('client_id', 's.client_id')}`;
    const res = await this.pool.query(sql, [scope.values[0], studentId]);
    return res.rows[0] ?? null;
  }

  private async assertClientAccess(user: AuthedUser, clientId: string) {
    const sql = `SELECT 1 FROM clients WHERE id = $1 AND (owner_vendor_id = $2 OR servicing_vendor_id = $2)`;
    const res = await this.pool.query(sql, [clientId, user.vendor]);
    return res.rowCount === 1;
  }

  /**
   * D-69: these DTOs are bare interfaces, so the global ValidationPipe never
   * type-checks them. `dto.admission_no.trim()` on a non-string threw a
   * TypeError (→ 500), and `roll_no` is int4, so `''`/`'abc'`/`1.5` reached pg
   * as 22P02 (→ 500). Reject the SHAPE at the edge instead — 400, before any
   * query, so the guard and the bind can never disagree again.
   */
  private assertStudentBody(dto: { full_name?: unknown; admission_no?: unknown; roll_no?: unknown }, requireName: boolean): void {
    const hasName = dto.full_name !== undefined && dto.full_name !== null;
    if ((requireName && !hasName) || (hasName && (typeof dto.full_name !== 'string' || dto.full_name.trim() === ''))) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'full_name must be a non-empty string' });
    }
    if (dto.admission_no !== undefined && dto.admission_no !== null && typeof dto.admission_no !== 'string') {
      throw new BadRequestException({ code: 'VALIDATION', message: 'admission_no must be a string' });
    }
    if (dto.roll_no !== undefined && dto.roll_no !== null && !Number.isInteger(dto.roll_no)) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'roll_no must be an integer' });
    }
  }

  /**
   * D-61 (malformed-id guard class): `clients.id`, `students.id` and
   * `students.class_id` are uuid columns — a raw non-UUID path/query/body id
   * would reach pg as `22P02 invalid input syntax for type uuid` → HTTP 500.
   * Reject it as the entity's own 404 BEFORE any query. Placement: after the
   * `!user.vendor` gate (no-scope keeps its empty/403 answer, no id-oracle).
   */
  private assertUuidId(id: string, code: string): void {
    // D-66 review: `RegExp.test` coerces its argument, so a NON-STRING body value
    // (e.g. ['<uuid>']) passed this guard and node-pg then serialised it to
    // `{"<uuid>"}` → pg 22P02 → 500. Type-strict, so the guard and the bind agree.
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (typeof id !== 'string' || !uuidRe.test(id)) throw new NotFoundException({ code });
  }

  /**
   * D-63: `classes` scopes to a tenant through `projects.client_id` (classes has
   * no client_id of its own). A class id that is absent, soft-deleted, or belongs
   * to another client's project must be a 404 CLASS_NOT_FOUND rather than a pg
   * 23503 FK crash (500) or a cross-tenant link.
   */
  private async assertClassInClient(classId: string, clientId: string): Promise<void> {
    const res = await this.pool.query(
      `SELECT 1 FROM classes c JOIN projects p ON p.id = c.project_id
        WHERE c.id = $1 AND p.client_id = $2 AND c.deleted_at IS NULL`,
      [classId, clientId],
    );
    if (res.rowCount !== 1) throw new NotFoundException({ code: 'CLASS_NOT_FOUND' });
  }
}

export interface CreateStudentDto {
  admission_no?: string;
  roll_no?: number;
  full_name?: string;
  class_id?: string | null;
  profile?: Record<string, unknown>;
  custom_fields?: Record<string, unknown>;
  /** Date of birth — required (D-021: derives the student login password). */
  dob?: string;
  /** Registered parent/student mobile — accepted as an alternate login password. */
  parent_mobile?: string;
}
export interface UpdateStudentDto {
  roll_no?: number;
  full_name?: string;
  class_id?: string | null;
  status?: string;
  profile?: Record<string, unknown>;
  custom_fields?: Record<string, unknown>;
}
