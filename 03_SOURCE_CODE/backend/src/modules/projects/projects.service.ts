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
