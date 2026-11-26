import { CanActivate, ExecutionContext, ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Pool } from 'pg';
import { DB_POOL } from '../../modules/db/db.module';
import { PERMISSION_KEY } from './permissions.decorator';
import { AuthedUser } from './auth.guard';

/**
 * Enforces the §9 permission key server-side (deny before touch). Resolves the
 * caller's role permissions from the DB (never trusts a client-supplied role).
 * BR-012: an admin cannot grant/exercise beyond its own permissions.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB_POOL) private readonly pool: Pool,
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
      throw new ForbiddenException({ code: 'FORBIDDEN', message: `Missing permission: ${required}` });
    }
    return true;
  }
}
