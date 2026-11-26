import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import { RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Minimal tenant-scoped resource (M1): lists clients belonging to the caller's
 * vendor. Demonstrates empty-not-leak: a vendor never sees another vendor's
 * clients, and a caller with no vendor scope gets an empty list (not a leak).
 * App-layer filter is PRIMARY; RLS GUCs (set by ScopeGuard) are second line.
 */
@Controller('clients')
export class ClientsController {
  @Get()
  @RequireScope('vendor')
  async list(@Req() req: any) {
    const user = req.user as AuthedUser | undefined;
    if (!user) throw new UnauthorizedException();
    // Prefer the scoped RLS client; fall back to the pool with an explicit filter.
    const exec = req.dbClient ?? req.app?.get?.('DB_POOL');
    const q = {
      text: 'SELECT id, school_code, name FROM clients WHERE owner_vendor_id = $1 AND deleted_at IS NULL',
      values: [user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    };
    const res = exec ? await exec.query(q.text, q.values) : { rows: [] };
    return { data: res.rows };
  }
}
