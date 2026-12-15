import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { IsIn, IsOptional, IsString } from 'class-validator';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';
import { verifyCardToken } from '../student-identity/card-token';

/**
 * Staff operations (PRS §15.3 "Staff" + §15.4) — dedicated staff endpoints,
 * NOT mapped through Teacher.
 *
 *  POST /api/staff/gate-scan           record an entry/exit scan (C16 audit)
 *  GET  /api/staff/bus-manifest/:routeId  route boarding checklist (read-only)
 *
 * NOTE (data layer): the PRS gate-scan / bus-route / boarding entities are not
 * migrated yet (no `attendance` / `gate_scans` tables in 04_DATABASE), so these
 * endpoints are STUBS over the existing `students` roster + `audit_events`:
 *   • gate-scan validates the scanned student is in the staff's own school and
 *     appends an audited scan event; it does NOT yet persist to a dedicated
 *     attendance table.
 *   • bus-manifest projects the roster for a route (class proxy) with a stub
 *     boarding_status; it withholds parent phone / address / DOB (C28/§15.4 —
 *     staff see identification + emergency fields only).
 */
export class GateScanDto {
  @IsOptional() @IsString() student_id?: string;
  @IsOptional() @IsString() qr_token?: string;
  @IsOptional() @IsIn(['in', 'out']) direction?: 'in' | 'out';
  @IsOptional() @IsString() gate?: string;
}

/**
 * D-75: the roles that may perform a STAFF-module operation (a gate scan, the
 * school wallet read, a route boarding manifest). TASK-1 (owner permission
 * spec, 2026-12-14) already used this set for gate scans; the two school-wide
 * READS below were left with only `@RequireScope('client')`, which every
 * client-scoped role satisfies — a `student` / `parent` / `teacher` token could
 * read the school's prepaid wallet balance and the whole 500-student roster.
 * One policy for the module, enforced server-side in one helper.
 */
const STAFF_OPERATION_ROLES = new Set(['staff', 'school_admin', 'super_principal', 'admin']);

@Injectable()
export class StaffService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * Role gate for every staff-module operation. Placed BEFORE any query so an
   * unauthorised caller cannot use the endpoint as an id/existence oracle.
   * `super_admin` (platform Owner) is allowed for oversight, matching TASK-1.
   */
  private assertStaffOperation(user: AuthedUser, action: string) {
    if (user && STAFF_OPERATION_ROLES.has(user.role)) return;
    if (user?.role === 'super_admin') return;
    throw new ForbiddenException({
      code: 'NOT_AUTHORISED',
      message: `Only staff or a school authority may ${action}`,
    });
  }

  /** The staff member's school. */
  private async assertClient(user: AuthedUser): Promise<string | null> {
    if (!user?.client) return null;
    const r = await this.pool.query(`SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`, [user.client]);
    return r.rows[0]?.id ?? null;
  }

  /**
   * GET /staff/me — the signed-in staff member's own profile (real `users`).
   * No distinct employee_id/designation/department columns exist on users yet,
   * so those are returned as honest nulls; fullName/email/phone/status/role are
   * the real values.
   */
  async me(user: AuthedUser) {
    const r = await this.pool.query(
      `SELECT id, full_name, email, phone, status, client_id, created_at
         FROM users WHERE id = $1`,
      [user.sub],
    );
    const u = r.rows[0];
    return {
      data: {
        id: u?.id ?? user.sub,
        fullName: u?.full_name ?? null,
        email: u?.email ?? null,
        phone: u?.phone ?? null,
        status: u?.status ?? null,
        role: user.role ?? null,
        clientId: u?.client_id ?? user.client ?? null,
        createdAt: u?.created_at ?? null,
        designation: null,
        employeeId: null,
        department: null,
      },
    };
  }

  /** GET /staff/wallet — the school's prepaid wallet (real `wallets` table). */
  async wallet(user: AuthedUser) {
    this.assertStaffOperation(user, 'read the school wallet (D-75)');
    const clientId = await this.assertClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT w.balance, w.updated_at,
              (SELECT COUNT(*) FROM wallet_ledgers l WHERE l.client_id = w.client_id)::int AS ledger_entries
         FROM wallets w WHERE w.client_id = $1`,
      [clientId],
    );
    const w = r.rows[0];
    if (!w) {
      return { data: null, meta: { available: false, reason: 'no-wallet-for-school' } };
    }
    return {
      data: { balance: Number(w.balance), updatedAt: w.updated_at, ledgerEntries: w.ledger_entries },
    };
  }

  /**
   * Resolve the scanned student from either an explicit id or a signed QR
   * verification token (same token minted by /api/student/id-card).
   */
  private async resolveStudent(clientId: string, dto: GateScanDto): Promise<string | null> {
    if (dto.student_id) {
      const r = await this.pool.query(
        `SELECT id FROM students WHERE id = $1 AND client_id = $2 AND deleted_at IS NULL`,
        [dto.student_id, clientId],
      );
      return r.rows[0]?.id ?? null;
    }
    if (dto.qr_token) {
      const payload = verifyCardToken(dto.qr_token);
      if (!payload || payload.cid !== clientId) return null;
      return payload.sid;
    }
    return null;
  }

  /** POST /api/staff/gate-scan — validate + audit an entry/exit scan. */
  async gateScan(user: AuthedUser, dto: GateScanDto, req?: any) {
    // TASK-1 role gate (owner permission spec, 2026-12-14): a gate scan is a
    // STAFF / school-authority operation. A Student / Parent / Teacher /
    // Coordinator / Driver caller is 403 (previously only @RequireScope('client')
    // + assertClient gated it — any client-scoped role could scan).
    if (!user || !STAFF_OPERATION_ROLES.has(user.role)) {
      if (user?.role !== 'super_admin') {
        throw new ForbiddenException({
          code: 'NOT_AUTHORISED',
          message: 'Only staff or a school authority may perform a gate scan (TASK-1)',
        });
      }
    }
    const clientId = await this.assertClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (!dto.student_id && !dto.qr_token) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'student_id or qr_token required' });
    }
    const direction = dto.direction === 'out' ? 'out' : 'in';
    const studentId = await this.resolveStudent(clientId, dto);
    if (!studentId) throw new NotFoundException({ code: 'STUDENT_NOT_FOUND' });

    const s = await this.pool.query(
      `SELECT id, admission_no, full_name, roll_no FROM students WHERE id = $1`,
      [studentId],
    );
    const student = s.rows[0];

    // Audited (C16) — gate scans are a security event.
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'staff.gate_scan',$2,$3,$4)`,
      [user.sub, `student:${studentId}`, `client:${clientId}`,
        JSON.stringify({ direction, gate: dto.gate ?? null, admission_no: student?.admission_no })],
    );

    // D-03 (owner-approved 2026-12-07): persist to the dedicated gate_scans table
    // so scans are queryable (PRS §15.3 row 1011). Append-only security event.
    await this.pool.query(
      `INSERT INTO gate_scans (student_id, client_id, actor_id, direction, gate, admission_no)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [studentId, clientId, user.sub, direction, dto.gate ?? null, student?.admission_no ?? null],
    );

    return {
      data: {
        accepted: true,
        direction,
        gate: dto.gate ?? null,
        student: {
          id: student.id,
          name: student.full_name,
          admission_no: student.admission_no,
          roll_no: student.roll_no,
        },
        scanned_at: new Date().toISOString(),
        persisted: true,
      },
    };
  }

  /**
   * GET /api/staff/bus-manifest/:routeId — route boarding checklist.
   * `routeId` is treated as a class id (route→class proxy) when it matches a
   * class in the staff's school; otherwise the whole school roster is returned.
   * Boarding status is a stub. C28: identification fields only.
   */
  async busManifest(user: AuthedUser, routeId: string) {
    this.assertStaffOperation(user, 'read a route boarding manifest (D-75)');
    const clientId = await this.assertClient(user);
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });

    // D-59: :routeId flows into `class_id = $2` (uuid column) below. A non-uuid
    // id reaches pg as 22P02 → HTTP 500. 404 before any query (empty-not-leak).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(routeId)) {
      throw new NotFoundException({ code: 'ROUTE_NOT_FOUND' });
    }

    // The `classes` table is project-scoped (no client_id column), so resolve
    // the route→class proxy only when the caller's own school actually has
    // students in that class — this keeps the manifest scoped to the staff's
    // school without ever reading another tenant's class row.
    const cls = await this.pool.query(
      `SELECT 1 FROM students WHERE client_id = $1 AND class_id = $2 AND deleted_at IS NULL LIMIT 1`,
      [clientId, routeId],
    );
    const isClass = cls.rows.length > 0;

    const values: unknown[] = [clientId];
    let sql = `SELECT id, admission_no, roll_no, full_name, class_id, status
                 FROM students
                WHERE client_id = $1 AND deleted_at IS NULL`;
    if (isClass) {
      values.push(routeId);
      sql += ` AND class_id = $2`;
    }
    sql += ` ORDER BY roll_no NULLS LAST, admission_no LIMIT 500`;
    const r = await this.pool.query(sql, values);

    return {
      data: {
        route_id: routeId,
        route_resolved_as: isClass ? 'class' : 'unresolved',
        client_id: clientId,
        // Stub boarding status — no bus/boarding table exists yet.
        boarding_status: 'pending',
        students: r.rows.map((s) => ({
          id: s.id,
          name: s.full_name,
          admission_no: s.admission_no,
          roll_no: s.roll_no,
          class_id: s.class_id,
          status: s.status,
          boarding_status: 'pending',
        })),
      },
    };
  }
}
