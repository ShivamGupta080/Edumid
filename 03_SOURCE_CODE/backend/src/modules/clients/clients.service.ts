import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { DB_POOL } from '../db/db.module';
import { AuthedUser } from '../../common/guards/auth.guard';

/** Postgres unique-violation → 409 (school_code). */
function isUniqueViolation(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23505';
}

/**
 * Vendor client create/edit (Phase B §3.1 — gap audit: "Main Vendor
 * client.create / client.edit — NO endpoint exists").
 *
 * owner_vendor_id is ALWAYS the caller's verified `vendor` claim (never a
 * body-supplied id) — a vendor can only ever create clients it OWNS, and only
 * edit clients where owner_vendor_id = its own vendor (own-vendor scope,
 * empty-not-leak: a foreign/other-vendor client id → 404, never another
 * tenant's row). This is the vendor-side counterpart of the client-scoped
 * school routes; tenant isolation (C59/C-1) is preserved, never weakened.
 */
@Injectable()
export class ClientsService {
  constructor(@Inject(DB_POOL) private readonly pool: Pool) {}

  /** POST /clients — a vendor creates a school (client) it owns. */
  async create(user: AuthedUser, dto: CreateClientDto) {
    if (!user?.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required to create a client' });
    }
    if (!dto.schoolCode || !dto.name) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'schoolCode and name are required' });
    }
    const code = dto.schoolCode.trim().toUpperCase(); // MR-7/C22: normalized
    try {
      const r = await this.pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status, created_by)
         VALUES ($1,$2,$3,COALESCE($4,$3),COALESCE($5,'active'),$6)
         RETURNING id, school_code, name, status`,
        [code, dto.name.trim(), user.vendor, dto.servicingVendorId ?? null, dto.status ?? null, user.sub],
      );
      return { data: r.rows[0] };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({ code: 'SCHOOL_CODE_TAKEN', message: 'schoolCode already exists' });
      }
      throw err;
    }
  }

  /** PATCH /clients/:id — a vendor edits a client it OWNS (owner_vendor_id asserted). */
  async update(user: AuthedUser, clientId: string, dto: UpdateClientDto) {
    if (!user?.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required to edit a client' });
    }
    const own = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND owner_vendor_id = $2 AND deleted_at IS NULL`,
      [clientId, user.vendor],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });

    const sets: string[] = [];
    const values: unknown[] = [];
    if (dto.name !== undefined) { sets.push(`name = $${values.length + 1}`); values.push(dto.name.trim()); }
    if (dto.status !== undefined) { sets.push(`status = $${values.length + 1}`); values.push(dto.status); }
    if (dto.servicingVendorId !== undefined) { sets.push(`servicing_vendor_id = $${values.length + 1}`); values.push(dto.servicingVendorId); }
    if (!sets.length) return { data: { id: clientId } };

    values.push(clientId);
    const r = await this.pool.query(
      `UPDATE clients SET ${sets.join(', ')}, updated_at = now()
        WHERE id = $${values.length} AND owner_vendor_id = $${values.length + 1} AND deleted_at IS NULL
        RETURNING id, school_code, name, status`,
      [...values, user.vendor],
    );
    return { data: r.rows[0] };
  }
}

export interface CreateClientDto {
  schoolCode?: string;
  name?: string;
  status?: string;
  servicingVendorId?: string;
}

export interface UpdateClientDto {
  name?: string;
  status?: string;
  servicingVendorId?: string;
}
