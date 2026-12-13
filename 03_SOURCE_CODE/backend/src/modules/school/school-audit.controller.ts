import { Controller, Get, Query, Req, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { AuthedUser } from '../../common/guards/auth.guard';
import { DB_POOL } from '../db/db.module';
import { AbacService } from '../../common/abac/abac.service';

/**
 * Phase 1 (§20.11) P1-1 — CROSS-CAMPUS AUDIT-LOG READ (READ-ONLY).
 *
 * A general, append-only audit trail already exists: `audit_events` (migration
 * 0001, hardened append-only in 0006). Each row snapshots its tenant scope in
 * the `tenant` column as a label (`client:<uuid>` for school/campus actions,
 * `vendor:<id>` for vendor actions). This endpoint SURFACES that existing log
 * across campuses for oversight roles. It NEVER writes, logs, or mutates.
 *
 * RBAC gate (deny-before-touch, server-resolved from the verified token):
 *   ONLY `super_admin` (platform Owner) and `super_principal` may call.
 *   Any other role → 403 NOT_PERMITTED.
 *
 * Same-institution guard (ABAC, never frontend-only):
 *   - super_admin  → platform-wide (may read any campus, or all).
 *   - super_principal → restricted to the campuses in ITS OWN `user_campuses`
 *     set (AbacService.campusesFor). A campus outside that set → 403
 *     NOT_IN_CAMPUS_SCOPE. When the SP has no explicit campus rows, the result
 *     is EMPTY (empty-not-leak) rather than widening to platform scope — this
 *     read never widens beyond an explicit assignment.
 *
 * Rows are filtered to the caller's allowed campuses by matching the
 * `tenant` label against `client:<allowed-campus>`, so a SP can never read
 * another institution's audit trail even indirectly.
 */

/** Roles permitted to read the cross-campus audit log. */
const AUDIT_READ_ROLES = new Set(['super_admin', 'super_principal']);

@Injectable()
export class SchoolAuditService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly abac: AbacService,
  ) {}

  /**
   * Resolve the campuses the caller may read audit rows for.
   *  - super_admin     → null (platform-wide; no campus restriction).
   *  - super_principal → its own user_campuses set (possibly empty → reads nothing).
   *  - anything else   → throws 403 NOT_PERMITTED.
   */
  private async resolveReadableCampuses(user: AuthedUser): Promise<string[] | null> {
    if (!AUDIT_READ_ROLES.has(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_PERMITTED',
        message: 'Only the Owner (super_admin) or a Super Principal may read the cross-campus audit log',
      });
    }
    if (user.role === 'super_admin') return null; // platform-wide
    const campuses = await this.abac.campusesFor(user);
    return campuses; // SP: exactly its own assigned campuses (may be empty)
  }

  /**
   * GET /school/audit/cross-campus?campus=<clientId>&limit=&action=
   * Read-only listing of audit_events scoped to the caller's allowed campuses.
   */
  async crossCampus(
    user: AuthedUser,
    opts: { campus?: string; limit?: number; action?: string },
  ) {
    const allowed = await this.resolveReadableCampuses(user);

    // Optional single-campus drill-down: still must be within the allowed set.
    if (opts.campus) {
      if (allowed !== null && !allowed.includes(opts.campus)) {
        throw new ForbiddenException({
          code: 'NOT_IN_CAMPUS_SCOPE',
          message: 'Campus outside your assigned scope',
        });
      }
      // Super Principal: also enforce the per-campus ABAC guard explicitly.
      if (user.role === 'super_principal') {
        const ok = await this.abac.canAccessCampus(user, opts.campus);
        if (!ok) {
          throw new ForbiddenException({
            code: 'NOT_IN_CAMPUS_SCOPE',
            message: 'Campus outside your assigned scope',
          });
        }
      }
    }

    const limit = Math.min(Math.max(Number(opts.limit) || 100, 1), 500);
    const params: any[] = [];
    const where: string[] = [];

    // Campus scoping: restrict to `client:<campus>` labels the caller may read.
    // super_admin (allowed === null) with no campus filter → platform-wide.
    if (opts.campus) {
      params.push(`client:${opts.campus}`);
      where.push(`tenant = $${params.length}`);
    } else if (allowed !== null) {
      if (allowed.length === 0) {
        // Empty-not-leak: a SP with no campus assignment reads nothing.
        return { data: [], count: 0, campuses: [] };
      }
      params.push(allowed.map((c) => `client:${c}`));
      where.push(`tenant = ANY($${params.length})`);
    }

    if (opts.action) {
      params.push(opts.action);
      where.push(`action = $${params.length}`);
    }

    params.push(limit);
    const limIdx = params.length;

    const sql = `
      SELECT id, actor_id, action, target, tenant, meta, request_id, created_at
        FROM audit_events
        ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
       ORDER BY created_at DESC
       LIMIT $${limIdx}`;

    const res = await this.pool.query(sql, params);
    return {
      data: res.rows,
      count: res.rowCount ?? 0,
      campuses: allowed === null ? null : allowed,
    };
  }
}

@Controller('school')
export class SchoolAuditController {
  constructor(private readonly audit: SchoolAuditService) {}

  /**
   * GET /school/audit/cross-campus — READ-ONLY cross-campus audit trail for the
   * Owner (super_admin, platform-wide) and Super Principal (own campuses only).
   * Strictly read-only: no insert/update/delete path exists here.
   *
   * NOTE: deliberately NO @RequireScope — the global ScopeGuard's 'platform'
   * scope would reject super_principal (it treats only super_admin as platform).
   * Role + campus scoping is enforced in SchoolAuditService (RBAC gate +
   * AbacService.campusesFor/canAccessCampus), never frontend-only.
   */
  @Get('audit/cross-campus')
  async crossCampus(
    @Req() req: any,
    @Query('campus') campus?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
  ) {
    return this.audit.crossCampus(req.user as AuthedUser, {
      campus: campus || undefined,
      limit: limit ? Number(limit) : undefined,
      action: action || undefined,
    });
  }
}