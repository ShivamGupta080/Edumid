import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/**
 * Vendor project create/edit (Phase B §3.1 — gap audit: "Main Vendor
 * project.create / project.edit — NO endpoint exists").
 *
 * A project always belongs to a client (school). The client must be OWNED by
 * the caller's verified `vendor` claim (owner_vendor_id asserted server-side,
 * never a body/query id) — a vendor can never create a project under a foreign
 * client, nor edit a project whose client it does not own (own-vendor scope,
 * empty-not-leak: foreign project id → 404). Tenant isolation (C59/C-1) is
 * preserved; this ADDS the missing vendor write surface, never weakening it.
 */
@Injectable()
export class ProjectsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** POST /projects — a vendor creates a project under a client it OWNS. */
  async create(user: AuthedUser, dto: CreateProjectDto) {
    if (!user?.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required to create a project' });
    }
    if (!dto.clientId || !dto.name) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'clientId and name are required' });
    }
    // D-65(a): the body `clientId` is a uuid FK. A malformed value used to flow
    // into `SELECT 1 FROM clients WHERE id = $1` → pg `22P02` → 500. Guard AFTER
    // the vendor 403 (authority outranks the 404 — no id-oracle) and BEFORE any
    // pg query; a well-formed-but-unowned uuid still reaches pg (no over-block).
    this.assertUuidId(dto.clientId, 'CLIENT_NOT_FOUND');
    if (!(await this.assertClientAccess(user, dto.clientId))) {
      throw new NotFoundException({ code: 'CLIENT_NOT_FOUND', message: 'clientId is not one of your clients' });
    }
    const r = await this.pool.query(
      `INSERT INTO projects (client_id, name, product_kind, status, created_by)
       VALUES ($1,$2,COALESCE($3,'id_card'),COALESCE($4,'active'),$5)
       RETURNING id, client_id, name, product_kind, status`,
      [dto.clientId, dto.name.trim(), dto.productKind ?? null, dto.status ?? null, user.sub],
    );
    return { data: r.rows[0] };
  }

  /** PATCH /projects/:id — a vendor edits a project whose client it OWNS. */
  async update(user: AuthedUser, projectId: string, dto: UpdateProjectDto) {
    if (!user?.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required to edit a project' });
    }
    // A garbage / non-UUID `:id` must 404 BEFORE it reaches `WHERE p.id = $1`;
    // a raw id raises pg `22P02 invalid input syntax for type uuid` → 500.
    // Mirrors tasks/reprint/complaints/deliveries `assertUuidId` (guard-first).
    // Tenant scoping + scope untouched — this only rejects malformed ids.
    this.assertUuidId(projectId, 'PROJECT_NOT_FOUND');
    const own = await this.pool.query(
      `SELECT p.id FROM projects p
         JOIN clients c ON c.id = p.client_id
        WHERE p.id = $1 AND c.owner_vendor_id = $2 AND p.deleted_at IS NULL`,
      [projectId, user.vendor],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'PROJECT_NOT_FOUND' });

    const sets: string[] = [];
    const values: unknown[] = [];
    if (dto.name !== undefined) { sets.push(`name = $${values.length + 1}`); values.push(dto.name.trim()); }
    if (dto.productKind !== undefined) { sets.push(`product_kind = $${values.length + 1}`); values.push(dto.productKind); }
    if (dto.status !== undefined) { sets.push(`status = $${values.length + 1}`); values.push(dto.status); }
    if (!sets.length) return { data: { id: projectId } };

    values.push(projectId, user.vendor);
    const r = await this.pool.query(
      `UPDATE projects p SET ${sets.join(', ')}, updated_at = now()
         FROM clients c
        WHERE p.id = $${values.length - 1} AND c.id = p.client_id AND c.owner_vendor_id = $${values.length}
          AND p.deleted_at IS NULL
        RETURNING p.id, p.client_id, p.name, p.product_kind, p.status`,
      values,
    );
    return { data: r.rows[0] };
  }

  /**
   * GET /projects — cross-campus READ for the platform Owner (super_admin) and
   * Super Principal (owner decision 2026-12-11, run 64; confirms 2026-12-09 #6).
   *   Owner (super_admin)          → all projects (platform scope).
   *   Super Principal (campus.read) → projects for ITS OWN campuses only
   *                                    (AbacService.campusesFor — user_campuses);
   *                                    never another institution (C22).
   * Every other role is denied by @RequirePermission('campus.read'). Honest
   * empty-not-leak: an SP with no campus assignment returns [] (never foreign rows).
   */
  async listProjects(user: AuthedUser) {
    const campuses = await this.campusesFor(user);
    const params: unknown[] = [];
    let clientFilter = '';
    if (campuses !== null) {
      // SP: bound to its own campuses. Empty set → honest empty (ANY('{}') matches nothing).
      params.push(campuses);
      clientFilter = ` AND p.client_id = ANY($1::uuid[])`;
    }
    const r = await this.pool.query(
      `SELECT p.id, p.client_id, c.name AS client_name, p.name, p.product_kind, p.status,
              p.created_at, p.updated_at
         FROM projects p
         LEFT JOIN clients c ON c.id = p.client_id
        WHERE p.deleted_at IS NULL${clientFilter}
        ORDER BY p.created_at DESC`,
      params,
    );
    return { data: r.rows };
  }

  /**
   * UUID-format guard (empty-not-leak convention — D-17). A garbage /
   * non-UUID `:id` must 404 BEFORE it reaches `WHERE p.id = $N`; a raw id
   * raises pg `22P02 invalid input syntax for type uuid` → HTTP 500.
   * Mirrors tasks/reprint/complaints/deliveries `assertUuidId` (guard-first).
   * Throws the caller's NOT_FOUND code. Tenant scoping + scope are untouched —
   * this only rejects malformed ids, never widens what a caller sees.
   */
  private assertUuidId(id: string, code: string): void {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /** SP readable campuses (user_campuses) — null = platform-wide (Owner). */
  private async campusesFor(user: AuthedUser): Promise<string[] | null> {
    if (user.role === 'super_admin') return null;
    const res = await this.pool.query(
      `SELECT client_id FROM user_campuses WHERE user_id = $1`,
      [user.sub],
    );
    if (res.rows.length) return res.rows.map((r) => r.client_id);
    if (user.client) return [user.client];
    return [];
  }

  private async assertClientAccess(user: AuthedUser, clientId: string): Promise<boolean> {
    const r = await this.pool.query(
      `SELECT 1 FROM clients WHERE id = $1 AND owner_vendor_id = $2 AND deleted_at IS NULL`,
      [clientId, user.vendor],
    );
    return r.rowCount === 1;
  }
}

export interface CreateProjectDto {
  clientId?: string;
  name?: string;
  productKind?: string;
  status?: string;
}

export interface UpdateProjectDto {
  name?: string;
  productKind?: string;
  status?: string;
}
