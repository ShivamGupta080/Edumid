import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, Req, UnauthorizedException } from '@nestjs/common';
import { RequirePermission, RequireScope } from '../../common/guards/permissions.decorator';
import { AuthedUser } from '../../common/guards/auth.guard';
import { ClientsService, CreateClientDto, UpdateClientDto } from './clients.service';

/**
 * Vendor-scoped client (school) resource (M1 + Phase B §3.1).
 *   GET  /clients        — list the caller's own vendor clients (empty-not-leak).
 *   POST /clients        — vendor creates a client it OWNS (owner_vendor_id
 *                          asserted server-side from the verified `vendor` claim).
 *   PATCH /clients/:id   — vendor edits a client it OWNS (own-vendor scope).
 * App-layer filter is PRIMARY. When `req.dbClient` (the ScopeGuard's RLS-scoped
 * connection) is present the RLS GUCs apply as a second line; the pool fallback
 * has no GUCs, so the explicit owner_vendor_id filter is the only line there.
 * D-94: a caller carrying a `client` claim (school-side) is refused on the list
 * — its `vendor` claim is the school's owner_vendor_id, so scope alone would
 * have let a student token enumerate the school.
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
    // D-94: the vendor client list is vendor-side only. `@RequireScope('vendor')`
    // is satisfied by any D-021 school account (its `vendor` claim IS the
    // school's owner_vendor_id), so a student token used to enumerate the school
    // through this list. A caller carrying a client claim is school-side.
    if (user.role !== 'super_admin' && user.client) {
      throw new ForbiddenException({
        code: 'NOT_AUTHORISED',
        message: 'The vendor client list is vendor-side only; school accounts use the school endpoints',
      });
    }
    // Prefer the scoped RLS client; fall back to the pool with an explicit filter.
    // C53: a vendor sees clients it OWNS or SERVICES. The servicing vendor is a
    // first-class viewer (same visibility the students/photos/docs-wallet
    // modules already apply), so the explicit filter is owner OR servicing.
    // NOTE: the RLS policy `clients_vendor_scope` is still owner-only; widening
    // it needs a migration (reported, not applied here).
    const exec = req.dbClient ?? req.app?.get?.('DB_POOL');
    const q = {
      text: `SELECT id, school_code, name,
                    (owner_vendor_id = $1) AS owns,
                    (owner_vendor_id <> $1 AND servicing_vendor_id = $1) AS servicing
               FROM clients
              WHERE (owner_vendor_id = $1 OR servicing_vendor_id = $1)
                AND deleted_at IS NULL`,
      values: [user.vendor ?? '00000000-0000-0000-0000-000000000000'],
    };
    const res = exec ? await exec.query(q.text, q.values) : { rows: [] };
    return {
      data: res.rows.map((r: any) => ({
        id: r.id,
        school_code: r.school_code,
        name: r.name,
        owns: r.owns === true,
        servicing: r.servicing === true,
      })),
    };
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
