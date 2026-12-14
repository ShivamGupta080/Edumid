import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Pool } from 'pg';
import { DB_POOL } from '../../modules/db/db.module';
import { PERMISSION_KEY } from './permissions.decorator';
import { AuthedUser } from './auth.guard';
import { ABAC_KEY, AbacRequirement } from '../abac/abac.decorator';
import { AbacService } from '../abac/abac.service';

/**
 * Enforces the §9 permission key server-side (deny before touch). Resolves the
 * caller's role permissions from the DB (never trusts a client-supplied role).
 * BR-012: an admin cannot grant/exercise beyond its own permissions.
 *
 * OWNER RULING 2026-12-14 (D-46 class-1): an ACTIVE C88/C89 delegation can
 * satisfy the permission requirement for a role that does NOT hold it natively
 * (e.g. vice_principal after migration 0057 revoked proof.approve). This only
 * applies to routes that declare `@Abac({ delegated: <same key> })`; the native
 * 0057 revoke is NOT weakened, and the downstream AbacGuard + audit still run.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB_POOL) private readonly pool: Pool,
    private readonly abac: AbacService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<string | undefined>(PERMISSION_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    // No permission declared → route is auth-only (still authenticated by AuthGuard).
    if (!required) return true;

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthedUser | undefined;
    if (!user) throw new ForbiddenException({ code: 'NO_USER', message: 'Not authenticated' });

    // Super admin bypasses per-key checks (platform scope), still subject to scope guard.
    const roleRes = await this.pool.query('SELECT id, key FROM roles WHERE key = $1', [user.role]);
    const role = roleRes.rows[0];
    if (!role) throw new ForbiddenException({ code: 'NO_ROLE', message: 'Role not resolved' });
    if (role.key === 'super_admin') return true;

    const perm = await this.pool.query(
      `SELECT 1 FROM role_permissions rp
       JOIN permissions p ON p.id = rp.permission_id
       WHERE rp.role_id = $1 AND p.key = $2`,
      [role.id, required],
    );
    if (perm.rowCount === 0) {
      // OWNER RULING 2026-12-14 (D-46 class-1): delegation survives. A role that
      // does NOT hold the permission natively (e.g. VP after migration 0057
      // revoked proof.approve) may still exercise it via an ACTIVE, campus-matching
      // C88/C89 delegation — but ONLY on routes that declare @Abac({delegated})
      // for the SAME authority. Guard order unchanged (AuthGuard → Permissions →
      // Scope → Abac); the 0057 native revoke is NOT weakened; AbacGuard and the
      // downstream audit still apply.
      const abac = this.reflector.getAllAndOverride<AbacRequirement | undefined>(
        ABAC_KEY, [ctx.getHandler(), ctx.getClass()],
      );
      if (abac?.delegated === required) {
        const ok = await this.abac.hasDelegation(user.sub, required, this.resolveTargetCampus(req, user));
        if (ok) return true;
        throw new ForbiddenException({
          code: 'NOT_DELEGATED',
          message: `Requires delegation: ${required}`,
        });
      }
      throw new ForbiddenException({ code: 'FORBIDDEN', message: `Missing permission: ${required}` });
    }
    return true;
  }

  /** Target-campus resolution, identical to AbacGuard (body/query/params → caller). */
  private resolveTargetCampus(req: any, user: AuthedUser): string | null {
    return (
      (req.body?.client_id as string | undefined) ??
      (req.query?.client_id as string | undefined) ??
      (req.params?.clientId as string | undefined) ??
      (req.params?.client_id as string | undefined) ??
      (req.params?.id as string | undefined) ??
      user.client ??
      null
    );
  }
}
