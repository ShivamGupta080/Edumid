import { CanActivate, ExecutionContext, Inject, Injectable, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Pool } from 'pg';
import { DB_POOL } from '../../modules/db/db.module';
import { SCOPE_KEY } from './permissions.decorator';
import { AuthedUser } from './auth.guard';

/**
 * Server-side tenant scoping (C59, C-1: app-layer PRIMARY; RLS second line).
 * Sets per-connection GUCs (app.vendor_id / app.client_id / app.is_platform) so
 * the RLS policies act as a second line, and rejects cross-tenant access when
 * the caller's scope cannot satisfy the route.
 */
@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(DB_POOL) private readonly pool: Pool,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const kind = this.reflector.getAllAndOverride<'vendor' | 'client' | 'platform' | undefined>(
      SCOPE_KEY, [ctx.getHandler(), ctx.getClass()],
    );
    if (!kind) return true; // no tenant scoping declared

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthedUser | undefined;
    if (!user) throw new ForbiddenException({ code: 'NO_USER', message: 'Not authenticated' });

    const isPlatform = user.role === 'super_admin';
    if (kind === 'platform') {
      if (!isPlatform) throw new ForbiddenException({ code: 'SCOPE', message: 'Platform scope required' });
      await this.setGucs(req, { isPlatform });
      return true;
    }

    // vendor/client scope: caller must have that tenant on the verified token.
    const tenantId = kind === 'vendor' ? user.vendor : user.client;
    if (!isPlatform && !tenantId) {
      // Empty-not-leak: caller has no tenant of this kind → deny (never another tenant's rows).
      throw new ForbiddenException({ code: 'SCOPE', message: 'No tenant scope' });
    }
    await this.setGucs(req, { vendorId: user.vendor, clientId: user.client, isPlatform });
    return true;
  }

  /**
   * Check out a dedicated client and SET the RLS GUCs for this request.
   * The handler uses req.dbClient for tenant-scoped queries (second-line RLS).
   */
  private async setGucs(
    req: any,
    g: { vendorId?: string | null; clientId?: string | null; isPlatform: boolean },
  ) {
    const client = await this.pool.connect();
    req.dbClient = client;
    req.releaseDbClient = () => client.release();
    await client.query("SELECT set_config('app.vendor_id', $1, true)", [g.vendorId ?? '']);
    await client.query("SELECT set_config('app.client_id', $1, true)", [g.clientId ?? '']);
    await client.query("SELECT set_config('app.is_platform', $1, true)", [g.isPlatform ? 'true' : 'false']);
  }
}
