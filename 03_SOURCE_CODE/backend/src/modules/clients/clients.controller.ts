import { Body, Controller, Get, Param, Patch, Post, Req, UnauthorizedException } from '@nestjs/common';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { ClientsService, CreateClientDto, UpdateClientDto } from './clients.service';

/**
 * Vendor-scoped client (school) resource (M1 + Phase B §3.1).
 *   GET  /clients        — list the caller's own vendor clients (empty-not-leak).
 *   POST /clients        — vendor creates a client it OWNS (owner_vendor_id
 *                          asserted server-side from the verified `vendor` claim).
 *   PATCH /clients/:id   — vendor edits a client it OWNS (own-vendor scope).
 * App-layer filter is PRIMARY; RLS GUCs (set by ScopeGuard) are second line.
 * Tenant isolation (C59/C-1): a vendor never sees/edits another vendor's clients.
 */
@Controller('clients')
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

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

  /** GET /clients/all — platform Owner (super_admin) school-selection list.
   * Returns every school (id, school_code, name) for the Owner's school
   * picker. RLS is bypassed by `app.is_platform` (C1: platform Owner owns
   * all schools). Non-super_admin callers are rejected by RequireScope. */
  @Get('all')
  @RequireScope('platform')
  async listAll(@Req() req: any) {
    const user = req.user as AuthedUser | undefined;
    if (!user) throw new UnauthorizedException();
    const exec = req.dbClient ?? req.app?.get?.('DB_POOL');
    const q = {
      text: 'SELECT id, school_code, name FROM clients WHERE deleted_at IS NULL ORDER BY name',
      values: [] as unknown[],
    };
    const res = exec ? await exec.query(q.text, q.values) : { rows: [] };
    return { data: res.rows };
  }

  /** POST /clients — vendor creates a client it OWNS (Phase B §3.1). */
  @Post()
  @RequireScope('vendor')
  @RequirePermission('client.create')
  async create(@Req() req: any, @Body() dto: CreateClientDto) {
    return this.clients.create(req.user as AuthedUser, dto);
  }

  /** PATCH /clients/:id — vendor edits a client it OWNS (Phase B §3.1). */
  @Patch(':id')
  @RequireScope('vendor')
  @RequirePermission('client.edit')
  async update(@Req() req: any, @Param('id') id: string, @Body() dto: UpdateClientDto) {
    return this.clients.update(req.user as AuthedUser, id, dto);
  }
}
