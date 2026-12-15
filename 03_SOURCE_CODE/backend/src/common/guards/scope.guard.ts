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
    const rawKind = this.reflector.getAllAndOverride<
      'vendor' | 'client' | 'platform' | 'campus' | Array<'vendor' | 'client' | 'platform' | 'campus'> | undefined
    >(SCOPE_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!rawKind) return true; // no tenant scoping declared
    const kinds = Array.isArray(rawKind) ? rawKind : [rawKind];

    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthedUser | undefined;
    if (!user) throw new ForbiddenException({ code: 'NO_USER', message: 'Not authenticated' });

    const isPlatform = user.role === 'super_admin';
    // ANY-of: pass if the caller satisfies at least one declared kind (or is the platform Owner).
    const satisfied = kinds.some((kind) => {
      if (kind === 'platform') return isPlatform;
      if (isPlatform) return true;
      const tenantId = kind === 'vendor' ? user.vendor : user.client;
      return !!tenantId;
    });
    if (!satisfied) {
      throw new ForbiddenException({ code: 'SCOPE', message: 'No tenant scope' });
    }
    // Platform Owner (super_admin, C1: one platform Primary Owner owning all
    // schools) may scope into a SPECIFIC school via a `client_id` request
    // param (query/body/params). The override is written into user.client so
    // the whole request — service resolveClient/campusFilter, per-key guards,
    // and the RLS GUC below — scopes to the selected school. Regular users
    // NEVER override their own scope (their JWT claim stays authoritative).
    const requestedClientId =
      (req.query?.client_id as string | undefined) ??
      (req.body?.client_id as string | undefined) ??
      (req.params?.client_id as string | undefined);
    if (
      isPlatform &&
      typeof requestedClientId === 'string' &&
      requestedClientId.length > 0
    ) {
      user.client = requestedClientId;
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
