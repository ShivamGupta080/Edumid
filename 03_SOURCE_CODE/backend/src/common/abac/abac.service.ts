import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../../modules/db/db.module';
import { AuthedUser } from '../guards/auth.guard';

/**
 * ABAC (attribute-based access control) resolution.
 *
 * The role answers "what kind of user is this?" (RBAC, PermissionsGuard).
 * ABAC answers "what is THIS user allowed to act on, given their attributes?":
 *   - campus set  → which school/campus tenants the user may touch (ADR-004:
 *     Super Principal spans many campuses; VP/Coordinator/Principal are
 *     campus-scoped to their own).
 *   - class set   → which classes a Teacher/Coordinator may act on (C28).
 *   - delegation  → which Principal authorities have been delegated to a VP /
 *     Coordinator (C36/C88), scoped to a campus and revocable.
 *
 * Everything is resolved from SERVER relationships (never client body/headers)
 * at request time, so a stale token can never carry more access than the DB
 * currently grants. Revoking a delegation or reassigning a campus takes effect
 * on the very next request.
 */
@Injectable()
export class AbacService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** Campuses (client ids) the user may act on. super_principal = all its campuses. */
  async campusesFor(user: AuthedUser): Promise<string[]> {
    // Multi-campus assignment is authoritative when present: a campus-owner super
    // principal keeps a primary client_id AND a user_campuses set — prefer the full
    // set (owner decision 2026-12-11 run 64: SP sees ALL its own campuses). This
    // feeds both RBAC scoping and the `edumid.campus` RLS GUC. Cross-institution
    // stays denied because the set only ever holds ASSIGNED campuses (C22 intact).
    const res = await this.pool.query(
      `SELECT client_id FROM user_campuses WHERE user_id = $1`,
      [user.sub],
    );
    if (res.rows.length > 0) return res.rows.map((r) => r.client_id as string);
    if (user.client) return [user.client];
    // Super Principal/admin with no explicit campus rows and no client → platform
    // scope, not an empty campus set.
    if (user.role === 'super_principal' || user.role === 'admin' || user.role === 'super_admin') {
      return [];
    }
    return [];
  }

  /** Classes the user may act on. Empty for roles not class-scoped. */
  async classesFor(user: AuthedUser): Promise<string[]> {
    const res = await this.pool.query(
      `SELECT class_id FROM user_classes WHERE user_id = $1`,
      [user.sub],
    );
    return res.rows.map((r) => r.class_id as string);
  }

  /**
   * Whether a delegation grants `authority` to the delegate on a campus.
   * A VP/Coordinator only exercises a delegated authority when an ACTIVE,
   * campus-matching delegation row exists (C88/C89: delegated, audited).
   *
   * R-2 HARDENING (condition #2/#6/#7): the row must ALSO be un-expired
   * (`expires_at` NULL or in the future) AND the DELEGATOR (principal_id) must
   * STILL natively hold the authority's permission key — a stale delegation
   * cannot outlive the delegator's own permission loss.
   */
  async hasDelegation(
    delegateId: string,
    authority: string,
    clientId?: string | null,
  ): Promise<boolean> {
    const res = await this.pool.query(
      `SELECT 1 FROM delegations d
        WHERE d.delegate_id = $1 AND d.authority = $2 AND d.is_active = TRUE AND d.revoked_at IS NULL
          AND (d.expires_at IS NULL OR d.expires_at > now())
          AND ($3::uuid IS NULL OR d.client_id = $3::uuid OR d.client_id IS NULL)
          AND EXISTS (
            SELECT 1 FROM roles ro
              JOIN user_roles ur ON ur.role_id = ro.id
              JOIN role_permissions rp ON rp.role_id = ro.id
              JOIN permissions p ON p.id = rp.permission_id
             WHERE ur.user_id = d.principal_id AND p.key = d.authority
          )
        LIMIT 1`,
      [delegateId, authority, clientId ?? null],
    );
    return res.rowCount !== 0;
  }

  /** Whether `actorId` may see the target campus at all (cross-tenant deny). */
  async canAccessCampus(user: AuthedUser, clientId: string): Promise<boolean> {
    if (user.role === 'super_admin') return true;
    // Vendor-side roles have no campus (client) tenant — their client access is
    // governed by the vendor→client ownership relationship (assertClient +
    // ScopeGuard vendor scope), NOT by campus assignment. Campus ABAC only gates
    // school-side roles that carry a campus tenant.
    const CAMPUS_GATED = new Set([
      'super_principal', 'vice_principal', 'school_coordinator', 'school_admin', 'admin',
    ]);
    if (!CAMPUS_GATED.has(user.role)) return true;

    const campuses = await this.campusesFor(user);
    if (user.role === 'super_principal' || user.role === 'admin') {
      // If explicit campuses are assigned, restrict to them; else platform oversight.
      if (campuses.length === 0) return true;
      return campuses.includes(clientId);
    }
    return campuses.includes(clientId);
  }
}
