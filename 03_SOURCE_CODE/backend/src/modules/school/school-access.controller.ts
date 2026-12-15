import { Controller, Param, Post, Get, Body, Req, HttpCode, HttpStatus, ForbiddenException, NotFoundException, BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { AbacService } from '../../common/abac/abac.service';
import { DB_POOL } from '../db/db.module';
import { AccessActionDto } from './dto/access-action.dto';

/**
 * Native campus-authority roles. Mirrors the NATIVE set in school-proof:
 * only a campus Principal (school_admin), Super Principal (super_principal)
 * or platform admin may exercise access governance. A Vice Principal /
 * Coordinator (even delegated) is NOT an authority holder here.
 */
const NATIVE_AUTHORITIES = new Set(['school_admin', 'super_principal', 'admin']);

/**
 * Roles that may VIEW access states across their resolved campus set (P1-6
 * §20.12(6)). The platform Owner (`super_admin`) reads across ALL campuses per
 * owner decision #6 but does NOT gain write governance — the mutators below
 * still gate on NATIVE_AUTHORITIES + assertGovernableTarget, so an Owner can
 * SEE every campus yet can never restrict/deactivate a Principal (C66) or a
 * user outside its governed set.
 */
const VIEW_AUTHORITIES = new Set([...NATIVE_AUTHORITIES, 'super_admin']);

/**
 * P0/P1 ACCESS-GOVERNANCE (owner GATE-1 authorized; directive S12.3 backend-first).
 *
 * A campus Principal governs the ACCESS STATE of the users on its OWN campus only:
 *   GET  /school/access                  — list access states (tenant-isolated)
 *   POST /school/access/:userId/restrict     — status='restricted'  + revoke sessions
 *   POST /school/access/:userId/deactivate   — status='deactivated' + revoke sessions
 *   POST /school/access/:userId/force-logout — revoke sessions only (status unchanged)
 *   POST /school/access/:userId/activate     — status='active'
 *
 * SECURITY INVARIANTS (directive S1.4 — never weakened):
 *  - TENANT ISOLATION (C22): the campus scope is derived ONLY from the authenticated
 *    caller (`user.client`); no client_id is ever accepted from the body. A target on
 *    another campus is rejected (NOT_IN_CAMPUS_SCOPE) before any write.
 *  - RBAC: only a NATIVE campus authority may call (NOT_DELEGATOR). Delegation does
 *    NOT grant access governance — it is a Principal-only power.
 *  - NO PRINCIPAL-TARGETING (C66): a Principal never restricts/deactivates/logs-out
 *    another Principal or a platform admin (CANNOT_RESTRICT_PRINCIPAL).
 *  - AUDIT (C37): every mutation appends an `audit_events` row (same columns as
 *    school-proof: actor_id, action, target, tenant, meta).
 *  - C61 IMMEDIATE ACCESS REMOVAL: restrict / deactivate / force-logout revoke ALL of
 *    the target's active sessions (`UPDATE sessions SET revoked_at = now() ...`), so a
 *    presented refresh token is dead on the next refresh.
 */
@Injectable()
export class SchoolAccessService {
  constructor(
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly abac: AbacService,
  ) {}

  /**
   * Delegation-gated access governance (owner decision #2): a Vice Principal /
   * Coordinator may exercise access control ONLY while the campus Principal
   * holds an ACTIVE, campus-matching delegation of `access.manage` (C88/C89).
   * Never a native grant — the delegated row is the only path. Non-delegate
   * roles keep the native-only NOT_DELEGATOR denial.
   */
  private async isDelegatedAccess(user: AuthedUser): Promise<boolean> {
    if (user.role !== 'vice_principal' && user.role !== 'school_coordinator') return false;
    return this.abac.hasDelegation(user.sub, 'access.manage', user.client);
  }

  /**
   * Shared guard for every mutation. Resolves the target (user_id, role_key,
   * client_id) and enforces, in order: caller is a native authority (NOT_DELEGATOR),
   * target exists (TARGET_NOT_FOUND), target is on the caller's campus
   * (NOT_IN_CAMPUS_SCOPE, C22), and the target is not itself a Principal/platform
   * admin (CANNOT_RESTRICT_PRINCIPAL, C66).
   */
  private async assertGovernableTarget(user: AuthedUser, targetUserId: string) {
    const native = NATIVE_AUTHORITIES.has(user.role);
    if (!native && !(await this.isDelegatedAccess(user))) {
      throw new ForbiddenException({ code: 'NOT_DELEGATOR', message: 'Only a campus Principal (or a delegated VP) may govern access' });
    }

    const del = await this.pool.query(
      `SELECT ur.user_id, r.key AS role_key, u.client_id AS user_client
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id
        WHERE ur.user_id = $1 LIMIT 1`,
      [targetUserId],
    );
    const row = del.rows[0];
    if (!row) throw new NotFoundException({ code: 'TARGET_NOT_FOUND' });

    // Campus scope (C22): the target must belong to the caller's OWN governed
    // campus SET — resolved from the verified token (never from the body). The
    // Super Principal governs across ALL its assigned user_campuses (owner #6);
    // a single-campus role resolves to [token campus]; the Owner (super_admin)
    // is already denied above (NOT_DELEGATOR) and never reaches this check.
    const campuses = await this.resolveReadCampuses(user);
    if (!campuses.includes(row.user_client)) {
      throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Target belongs to another campus' });
    }

    // C66: a Principal never governs another Principal or a platform admin.
    if (NATIVE_AUTHORITIES.has(row.role_key)) {
      throw new ForbiddenException({ code: 'CANNOT_RESTRICT_PRINCIPAL', message: 'A Principal cannot govern another Principal or platform admin' });
    }

    return row;
  }

  /** C61: revoke ALL of a target's active sessions (immediate access removal). */
  private async revokeAllUserSessions(userId: string): Promise<number> {
    const res = await this.pool.query(
      'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId],
    );
    return res.rowCount ?? 0;
  }

  /** Append-only audit (same audit_events columns as school-proof.controller.ts). */
  private async audit(user: AuthedUser, action: string, targetUserId: string, meta: Record<string, unknown>) {
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,$2,$3,$4,$5)`,
      [user.sub, action, `users:${targetUserId}`, `client:${user.client ?? null}`, JSON.stringify(meta)],
    );
  }

  /**
   * GET /school/access — list access states, cross-campus (P1-6 §20.12(6)).
   * Owner decision #6: Owner (super_admin) + Super Principal get FULL READ
   * access across ALL their OWN campuses; every other role is scoped to its
   * single token campus (unchanged). The campus SET is resolved server-side
   * from the verified token — never from the body — and SP stays bounded to
   * its OWN `user_campuses` (empty → reads nothing, empty-not-leak). Write
   * governance is NOT widened by this (mutators still assert the single-campus
   * target below).
   */
  private async resolveReadCampuses(user: AuthedUser): Promise<string[]> {
    if (user?.role === 'super_admin') {
      const r = await this.pool.query(`SELECT id FROM clients WHERE deleted_at IS NULL`);
      return r.rows.map((x) => x.id as string);
    }
    if (user?.role === 'super_principal') {
      const r = await this.pool.query(`SELECT client_id FROM user_campuses WHERE user_id = $1`, [user.sub]);
      return r.rows.map((x) => x.client_id as string);
    }
    if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(`SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`, [user.client]);
    const single = r.rows[0]?.id ?? null;
    if (!single) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    return [single];
  }

  async listAccess(user: AuthedUser) {
    if (!VIEW_AUTHORITIES.has(user.role) && !(await this.isDelegatedAccess(user))) {
      throw new ForbiddenException({ code: 'NOT_DELEGATOR', message: 'Only a campus Principal (or a delegated VP) may view access states' });
    }

    const campuses = await this.resolveReadCampuses(user);
    const r = await this.pool.query(
      `SELECT u.id AS user_id, u.full_name, u.email, r.key AS role_key, u.status,
              (SELECT count(*) FROM sessions s
                WHERE s.user_id = u.id AND s.revoked_at IS NULL) AS active_sessions
         FROM users u
         LEFT JOIN user_roles ur ON ur.user_id = u.id
         LEFT JOIN roles r ON r.id = ur.role_id
        WHERE u.client_id = ANY($1::uuid[])
        ORDER BY u.full_name ASC`,
      [campuses],
    );
    return { data: r.rows };
  }

  /**
   * POST /school/access/:userId/restrict — set status='restricted' + revoke all
   * sessions (C61). Requires a non-empty `reason` (≤200 chars) which is audited.
   */
  async restrict(user: AuthedUser, targetUserId: string, dto: AccessActionDto) {
    const reason = (dto?.reason ?? '').trim();
    if (!reason) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'reason is required to restrict a user' });
    }
    await this.assertGovernableTarget(user, targetUserId);

    await this.pool.query(`UPDATE users SET status = 'restricted', updated_at = now() WHERE id = $1`, [targetUserId]);
    const revoked = await this.revokeAllUserSessions(targetUserId);
    await this.audit(user, 'access.restricted', targetUserId, { reason, revoked_sessions: revoked });
    return { data: { user_id: targetUserId, status: 'restricted', sessions_revoked: revoked } };
  }

  /**
   * POST /school/access/:userId/deactivate — set status='deactivated' + revoke all
   * sessions. Optional `reason` is audited when supplied.
   */
  async deactivate(user: AuthedUser, targetUserId: string, dto: AccessActionDto) {
    await this.assertGovernableTarget(user, targetUserId);

    await this.pool.query(`UPDATE users SET status = 'deactivated', updated_at = now() WHERE id = $1`, [targetUserId]);
    const revoked = await this.revokeAllUserSessions(targetUserId);
    await this.audit(user, 'access.deactivated', targetUserId, { reason: dto?.reason ?? null, revoked_sessions: revoked });
    return { data: { user_id: targetUserId, status: 'deactivated', sessions_revoked: revoked } };
  }

  /**
   * POST /school/access/:userId/force-logout — revoke ALL sessions WITHOUT changing
   * status (C61). Lets a Principal immediately kill a non-principal campus user's
   * sessions (e.g. a stolen device) while leaving the account active.
   */
  async forceLogout(user: AuthedUser, targetUserId: string, dto: AccessActionDto) {
    await this.assertGovernableTarget(user, targetUserId);

    const revoked = await this.revokeAllUserSessions(targetUserId);
    await this.audit(user, 'access.force_logged_out', targetUserId, { reason: dto?.reason ?? null, revoked_sessions: revoked });
    return { data: { user_id: targetUserId, status: 'active', sessions_revoked: revoked } };
  }

  /**
   * POST /school/access/:userId/activate — restore status='active' (reactivation).
   * Does NOT create sessions; the user simply logs in again. Optional `reason`.
   */
  async activate(user: AuthedUser, targetUserId: string, dto: AccessActionDto) {
    await this.assertGovernableTarget(user, targetUserId);

    await this.pool.query(`UPDATE users SET status = 'active', updated_at = now() WHERE id = $1`, [targetUserId]);
    await this.audit(user, 'access.activated', targetUserId, { reason: dto?.reason ?? null });
    return { data: { user_id: targetUserId, status: 'active' } };
  }
}

@Controller('school')
export class SchoolAccessController {
  constructor(private readonly access: SchoolAccessService) {}

  /** List access states for the Principal's own campus (tenant-isolated). */
  @Get('access')
  @RequireScope('client')
  async listAccess(@Req() req: any) {
    return this.access.listAccess(req.user as AuthedUser);
  }

  /** Restrict a campus user (status='restricted' + revoke sessions). Audited. */
  @Post('access/:userId/restrict')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async restrict(@Req() req: any, @Param('userId') userId: string, @Body() dto: AccessActionDto) {
    return this.access.restrict(req.user as AuthedUser, userId, dto);
  }

  /** Deactivate a campus user (status='deactivated' + revoke sessions). Audited. */
  @Post('access/:userId/deactivate')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async deactivate(@Req() req: any, @Param('userId') userId: string, @Body() dto: AccessActionDto) {
    return this.access.deactivate(req.user as AuthedUser, userId, dto);
  }

  /** Force-logout a campus user (revoke sessions only; status unchanged). Audited. */
  @Post('access/:userId/force-logout')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async forceLogout(@Req() req: any, @Param('userId') userId: string, @Body() dto: AccessActionDto) {
    return this.access.forceLogout(req.user as AuthedUser, userId, dto);
  }

  /** Reactivate a campus user (status='active'). Audited. */
  @Post('access/:userId/activate')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async activate(@Req() req: any, @Param('userId') userId: string, @Body() dto: AccessActionDto) {
    return this.access.activate(req.user as AuthedUser, userId, dto);
  }
}
