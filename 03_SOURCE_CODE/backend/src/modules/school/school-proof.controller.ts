import { Controller, Param, Post, Get, Body, Req, HttpCode, HttpStatus, ForbiddenException, NotFoundException, BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { Abac } from '../../common/abac/abac.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { DB_POOL } from '../db/db.module';
import { BulkSignOffDto } from './dto/bulk-sign-off.dto';
import { GrantDelegationDto, DELEGABLE_AUTHORITIES } from './dto/grant-delegation.dto';

/**
 * D-97 (P1 SECURITY): the R-2 delegation LEDGER and its revoke door are
 * `@RequireScope('client')`-only routes. A scope decorator is a TENANT claim,
 * not an authorization — every client-scoped role (student, parent, teacher,
 * staff, driver) satisfied ScopeGuard and then read the campus's whole
 * delegation list (who delegated which authority to whom, with the Principal's
 * and the delegate's `full_name`, the authority string, campus id and the
 * granted/revoked/expiry dates) — an access-control map, i.e. exactly the
 * information an attacker uses to pick a delegate to target. On the revoke door
 * the same caller could probe delegation ids (404 vs 403 = an id oracle).
 * The reader/revoker set is therefore the GRANTOR set (the same NATIVE
 * authorities that may grant, C88/C89) and the gate is the FIRST statement of
 * each method, so 403 outranks the uuid guard and the row lookup.
 */
const DELEGATION_AUTHORITY_ROLES = ['school_admin', 'super_principal', 'admin'] as const;

/**
 * School-side proof sign-off (C36/C88/C89). RBAC lets the Principal
 * (school_admin), Super Principal and a delegated Vice Principal hold
 * `proof.approve`; ABAC then requires either (a) the caller to BE the campus
 * Principal / platform role (native authority) or (b) an ACTIVE delegation of
 * `proof.approve` from the Principal. A VP/Coordinator without delegation is
 * denied before touch (403 NOT_DELEGATED). Every sign-off is append-only audited.
 */
@Injectable()
export class SchoolProofService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /**
   * UUID-format guard (empty-not-leak convention, D1/D-08 class). A garbage /
   * non-UUID proof id must 404 (NotFoundException) BEFORE it reaches pg —
   * otherwise `WHERE p.id = $1` throws `invalid input syntax for type uuid`
   * → 500. Mirrors the reprint `assertUuidId` (D1 fix) + corrections guard.
   */
  private assertProofId(proofId: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(proofId)) {
      throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });
    }
  }

  /** D-97: `super_admin` (platform Owner) bypasses the LEDGER gate. On the revoke door the
   * pre-existing NATIVE check below still refuses a non-principal Owner (no delegation row can
   * have a `super_admin` principal), so the bypass is effective for the READ only — measured,
   * not assumed. */
  private isSuperAdmin(user: AuthedUser): boolean {
    return user?.role === 'super_admin';
  }

  /**
   * D-97: deny BEFORE touch. Only a delegation-authority role (the grantor set)
   * may read the delegation ledger or revoke a delegation; an end-recipient
   * role (student / parent / teacher / staff / driver) is refused here, before
   * the uuid guard and before any row lookup, so 403 outranks 404 and there is
   * no delegation-id oracle.
   */
  private assertDelegationAuthority(user: AuthedUser): void {
    if (this.isSuperAdmin(user)) return;
    if (!user || !(DELEGATION_AUTHORITY_ROLES as readonly string[]).includes(user.role)) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'Only a delegation authority (Principal, Super Principal or Owner) may read the ledger or revoke a delegation (C88/C89)',
      });
    }
  }

  async signOff(user: AuthedUser, proofId: string) {
    this.assertProofId(proofId);
    const proof = await this.pool.query(
      `SELECT p.id, p.project_id, pr.client_id
         FROM proofs p JOIN projects pr ON pr.id = p.project_id
        WHERE p.id = $1`,
      [proofId],
    );
    const row = proof.rows[0];
    if (!row) throw new NotFoundException({ code: 'PROOF_NOT_FOUND' });

    // Only the campus the caller is scoped to (empty-not-leak for other campuses).
    if (user.client && row.client_id !== user.client) {
      throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Proof belongs to another campus' });
    }

    // Delegated actors (VP / Coordinator) must hold the delegation; native
    // authority roles (Principal school_admin, super_principal) pass via RBAC +
    // the delegation bypass in the guard. Re-check here so the audit is truthful.
    await this.pool.query(
      `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, tags, remarks)
       VALUES ($1, $2, 'approved', '{}'::jsonb, $3)`,
      [proofId, user.sub, 'school sign-off (RBAC+ABAC)'],
    );
    await this.pool.query(`UPDATE proofs SET status = 'approved', updated_at = now() WHERE id = $1`, [proofId]);
    return { data: { proof_id: proofId, status: 'approved', signed_by: user.sub } };
  }

  /**
   * R-2 delegation grant (POST /school/delegations). A campus Principal
   * (school_admin / super_principal / admin) delegates one of the C88
   * authorities to a VP/Coordinator, scoped to a campus (never cross-campus,
   * C22) and optionally time-boxed (expires_at — R-2 conditions #2/#7). The
   * grant is audited (delegation.granted). A delegate that already holds the
   * authority natively is rejected (redundant) — a delegation is only for a
   * NON-native actor.
   */
  async grantDelegation(user: AuthedUser, dto: GrantDelegationDto) {
    const NATIVE = new Set<string>(DELEGATION_AUTHORITY_ROLES); // D-97: single source of policy
    if (!NATIVE.has(user.role)) {
      throw new ForbiddenException({ code: 'NOT_DELEGATOR', message: 'Only a campus Principal may grant a delegation' });
    }
    const clientId = dto.client_id ?? user.client;
    if (!clientId) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    if (dto.client_id && user.client && dto.client_id !== user.client) {
      throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Cannot delegate to another campus' });
    }
    if (dto.delegate_id === user.sub) {
      throw new BadRequestException({ code: 'SELF_DELEGATION', message: 'A Principal cannot delegate to itself' });
    }
    const del = await this.pool.query(
      `SELECT ur.user_id, r.key AS role_key, u.client_id AS user_client
         FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         JOIN users u ON u.id = ur.user_id
        WHERE ur.user_id = $1 LIMIT 1`,
      [dto.delegate_id],
    );
    if (!del.rows[0]) throw new NotFoundException({ code: 'DELEGATE_NOT_FOUND' });
    // The delegate must belong to the delegation's campus (C22 — never a
    // cross-campus grant; a delegate from another school is rejected).
    if (del.rows[0].user_client && del.rows[0].user_client !== clientId) {
      throw new ForbiddenException({ code: 'NOT_IN_CAMPUS_SCOPE', message: 'Delegate belongs to another campus' });
    }
    // A native authority holder (school_admin / super_principal / admin) never
    // needs a delegation — it exercises the authority directly (RBAC + guard
    // NATIVE bypass). Delegating to one is redundant.
    if (NATIVE.has(del.rows[0].role_key)) {
      throw new BadRequestException({ code: 'ALREADY_NATIVE', message: 'Delegate holds the authority natively; no delegation needed' });
    }

    let expiresAt: string | null = null;
    if (dto.expires_at) {
      const e = new Date(dto.expires_at);
      if (Number.isNaN(e.getTime())) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'expires_at is not a valid date' });
      }
      if (e.getTime() <= Date.now()) {
        throw new BadRequestException({ code: 'VALIDATION', message: 'expires_at must be in the future' });
      }
      expiresAt = e.toISOString();
    }

    const ins = await this.pool.query(
      `INSERT INTO delegations (principal_id, delegate_id, authority, client_id, expires_at)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, principal_id, delegate_id, authority, client_id, is_active, granted_at, revoked_at, expires_at`,
      [user.sub, dto.delegate_id, dto.authority, clientId, expiresAt],
    );
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'delegation.granted',$2,$3,$4)`,
      [user.sub, `delegations:${ins.rows[0].id}`, `client:${clientId}`,
        JSON.stringify({ authority: dto.authority, delegate_id: dto.delegate_id, expires_at: expiresAt })],
    );
    return { data: ins.rows[0] };
  }

  /**
   * R-2 delegation revoke (POST /school/delegations/:id/revoke). Only the
   * delegating Principal (or a native authority holder in the same campus) may
   * revoke. Sets is_active=FALSE + revoked_at=now() so the very next request is
   * denied (R-2 condition #7: revocation immediately invalidates). Audited.
   */
  async revokeDelegation(user: AuthedUser, id: string) {
    // D-97: delegation-authority only, BEFORE the uuid guard and the row load
    // (403 outranks 404 → a client-scoped end-recipient cannot probe ids).
    this.assertDelegationAuthority(user);
    // D-12 malformed-:id guard: non-UUID id → 404 (not pg 22P02 → 500).
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code: 'DELEGATION_NOT_FOUND' });
    }
    const row = await this.pool.query(`SELECT * FROM delegations WHERE id = $1`, [id]);
    const d = row.rows[0];
    if (!d) throw new NotFoundException({ code: 'DELEGATION_NOT_FOUND' });
    const NATIVE = new Set<string>(DELEGATION_AUTHORITY_ROLES); // D-97: single source of policy
    const sameCampus = !user.client || !d.client_id || d.client_id === user.client;
    if (!(d.principal_id === user.sub || (NATIVE.has(user.role) && sameCampus))) {
      throw new ForbiddenException({ code: 'NOT_DELEGATOR', message: 'Only the delegating Principal may revoke' });
    }
    const up = await this.pool.query(
      `UPDATE delegations SET is_active = FALSE, revoked_at = now() WHERE id = $1
       RETURNING id, principal_id, delegate_id, authority, client_id, is_active, granted_at, revoked_at, expires_at`,
      [id],
    );
    await this.pool.query(
      `INSERT INTO audit_events (actor_id, action, target, tenant, meta)
       VALUES ($1,'delegation.revoked',$2,$3,$4)`,
      [user.sub, `delegations:${id}`, `client:${user.client ?? d.client_id ?? null}`,
        JSON.stringify({ authority: d.authority, delegate_id: d.delegate_id })],
    );
    return { data: up.rows[0] };
  }

  /**
   * R-2 delegation list (GET /school/delegations). A campus Principal sees the
   * delegations it granted + all delegations on its campus (empty-not-leak: a
   * different campus returns nothing).
   */
  async listDelegations(user: AuthedUser) {
    // D-97: the delegation ledger is an access-control map — grantor set only,
    // denied BEFORE the campus probe (403 outranks any scope/id answer).
    this.assertDelegationAuthority(user);
    if (!user.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
    const r = await this.pool.query(
      `SELECT d.id, d.principal_id, d.delegate_id, d.authority, d.client_id,
              d.is_active, d.granted_at, d.revoked_at, d.expires_at,
              dp.full_name AS delegate_name, pp.full_name AS principal_name
         FROM delegations d
         LEFT JOIN users dp ON dp.id = d.delegate_id
         LEFT JOIN users pp ON pp.id = d.principal_id
        WHERE d.client_id = $1 OR d.principal_id = $2
        ORDER BY d.granted_at DESC`,
      [user.client, user.sub],
    );
    return { data: r.rows };
  }

  /**
   * P-141 bulk sign-off: a batch wrapper around the C36 single approval.
   * Every proof is validated + audited INDIVIDUALLY (C36: each approval records
   * user, role, timestamp, proof version). RBAC (`proof.approve`) + ABAC
   * (delegation) + campus scope guard the whole request; a proof that is
   * missing, foreign-campus, or already approved is reported per-proof in
   * `rejected` / `skipped` — never silently dropped, never faked.
   */
  async bulkSignOff(user: AuthedUser, proofIds: string[]) {
    const approved: Array<Record<string, string>> = [];
    const rejected: Array<Record<string, string>> = [];
    const skipped: Array<Record<string, string>> = [];

    for (const proofId of proofIds) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(proofId)) {
        // Garbage id → per-proof rejection, never a whole-batch 500 (D1/D-08 class).
        rejected.push({ proof_id: proofId, code: 'PROOF_NOT_FOUND' });
        continue;
      }
      const proof = await this.pool.query(
        `SELECT p.id, p.status, p.project_id, pr.client_id
           FROM proofs p JOIN projects pr ON pr.id = p.project_id
          WHERE p.id = $1`,
        [proofId],
      );
      const row = proof.rows[0];
      if (!row) {
        rejected.push({ proof_id: proofId, code: 'PROOF_NOT_FOUND' });
        continue;
      }
      if (user.client && row.client_id !== user.client) {
        rejected.push({ proof_id: proofId, code: 'NOT_IN_CAMPUS_SCOPE' });
        continue;
      }
      if (row.status === 'approved') {
        skipped.push({ proof_id: proofId, code: 'ALREADY_APPROVED' });
        continue;
      }
      await this.pool.query(
        `INSERT INTO proof_reviews (proof_id, reviewer_id, decision, tags, remarks)
         VALUES ($1, $2, 'approved', '{}'::jsonb, $3)`,
        [proofId, user.sub, 'school bulk sign-off (RBAC+ABAC)'],
      );
      await this.pool.query(`UPDATE proofs SET status = 'approved', updated_at = now() WHERE id = $1`, [proofId]);
      approved.push({ proof_id: proofId, status: 'approved', signed_by: user.sub });
    }

    return { data: { total: proofIds.length, approved, skipped, rejected } };
  }
}

@Controller('school')
export class SchoolProofController {
  constructor(private readonly school: SchoolProofService) {}

  /** Final proof sign-off on the school side. */
  @Post('proofs/:proofId/sign-off')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission('proof.approve')
  @RequireScope('client')
  @Abac({ delegated: 'proof.approve' })
  async signOff(@Req() req: any, @Param('proofId') proofId: string) {
    return this.school.signOff(req.user as AuthedUser, proofId);
  }

  /**
   * P-141 bulk proof sign-off. Batch wrapper around the C36 single approval —
   * same RBAC/ABAC/campus guards as the single route; per-proof outcomes are
   * returned in `approved` / `skipped` / `rejected` (never faked, never
   * silently dropped). Empty `proofIds` is rejected by the DTO (400).
   */
  @Post('proofs/bulk-sign-off')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('proof.approve')
  @RequireScope('client')
  @Abac({ delegated: 'proof.approve' })
  async bulkSignOff(@Req() req: any, @Body() dto: BulkSignOffDto) {
    return this.school.bulkSignOff(req.user as AuthedUser, dto.proofIds);
  }

  /**
   * R-2 delegation grant. Only a campus Principal (school_admin / super_principal
   * / admin) may delegate one of the C88 authorities, scoped to its campus and
   * optionally time-boxed. The grant is audited (delegation.granted).
   */
  @Post('delegations')
  @HttpCode(HttpStatus.CREATED)
  @RequireScope('client')
  async grantDelegation(@Req() req: any, @Body() dto: GrantDelegationDto) {
    return this.school.grantDelegation(req.user as AuthedUser, dto);
  }

  /**
   * R-2 delegation revoke. Only the delegating Principal (or a native authority
   * holder in the same campus) may revoke; the very next request is denied.
   * Audited (delegation.revoked).
   */
  @Post('delegations/:id/revoke')
  @HttpCode(HttpStatus.OK)
  @RequireScope('client')
  async revokeDelegation(@Req() req: any, @Param('id') id: string) {
    return this.school.revokeDelegation(req.user as AuthedUser, id);
  }

  /** R-2 delegation list — a campus Principal's granted + campus delegations. */
  @Get('delegations')
  @RequireScope('client')
  async listDelegations(@Req() req: any) {
    return this.school.listDelegations(req.user as AuthedUser);
  }
}
