import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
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
    // D-70(b) belt-and-braces: the ValidationPipe already rejects non-strings,
    // but the service must not 500 (TypeError / pg 22P02) if called directly.
    if (typeof dto.schoolCode !== 'string' || typeof dto.name !== 'string' || (dto.status !== undefined && typeof dto.status !== 'string')) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'schoolCode, name and status must be strings' });
    }
    const code = dto.schoolCode.trim().toUpperCase(); // MR-7/C22: normalized
    // D-66: `clients.servicing_vendor_id` is a uuid column; `''` is not nullish,
    // so `?? null` left the empty string to reach the column (22P02 → 500).
    const servicingVendorId = dto.servicingVendorId ?? null;
    if (servicingVendorId !== null) {
      this.assertUuidId(servicingVendorId, 'VENDOR_NOT_FOUND');
      await this.assertVendorExists(servicingVendorId);
    }
    try {
      // D-71: this INSERT reused ONE param in two differently-typed contexts
      // (`owner_vendor_id` = $3 AND `COALESCE($4,$3)`), so pg deduced $3 as
      // both uuid and text → `inconsistent types deduced for parameter $3` →
      // HTTP 500 on EVERY well-formed create (the mock-pool unit spec never
      // executed the SQL, so it stayed invisible). One param per placeholder,
      // with the servicing-vendor default resolved in JS.
      const servicing = servicingVendorId ?? user.vendor;
      const r = await this.pool.query(
        `INSERT INTO clients (school_code, name, owner_vendor_id, servicing_vendor_id, status, created_by)
         VALUES ($1,$2,$3,$4,COALESCE($5,'active'),$6)
         RETURNING id, school_code, name, status`,
        [code, dto.name.trim(), user.vendor, servicing, dto.status ?? null, user.sub],
      );
      return { data: r.rows[0] };
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException({ code: 'SCHOOL_CODE_TAKEN', message: 'schoolCode already exists' });
      }
      // Belt-and-braces behind the DTO: a value that still overflows a varchar
      // (22001) or carries a NUL byte (22P05) is a CLIENT error, not a 500.
      const c = (err as { code?: string }).code;
      if (c === '22001' || c === '22P05') {
        throw new BadRequestException({ code: 'VALIDATION', message: 'value is too long or contains invalid characters' });
      }
      throw err;
    }
  }

  /** PATCH /clients/:id — a vendor edits a client it OWNS (owner_vendor_id asserted). */
  async update(user: AuthedUser, clientId: string, dto: UpdateClientDto) {
    if (!user?.vendor) {
      throw new ForbiddenException({ code: 'NO_VENDOR_SCOPE', message: 'Vendor scope required to edit a client' });
    }
    // Malformed-id class (D-49; mirrors tasks/reprint/complaints/deliveries/
    // projects `assertUuidId`): `clients.id` is a uuid column, so a garbage
    // `:id` would reach pg as 22P02 → HTTP 500. Guard AFTER the role gate
    // (403 outranks 404 → no id-oracle) and BEFORE any query → 404.
    this.assertUuidId(clientId, 'CLIENT_NOT_FOUND');
    const own = await this.pool.query(
      `SELECT id FROM clients WHERE id = $1 AND owner_vendor_id = $2 AND deleted_at IS NULL`,
      [clientId, user.vendor],
    );
    if (!own.rows.length) throw new NotFoundException({ code: 'CLIENT_NOT_FOUND' });

    // D-66: same falsy-id trap — presence is `!== undefined` here, so `''`
    // reached the uuid column. `null` still clears the servicing vendor; any
    // other value must be a well-formed uuid. Guarded after the ownership 404
    // so the tenant gate keeps precedence (no id-oracle).
    if (dto.servicingVendorId !== undefined && dto.servicingVendorId !== null) {
      this.assertUuidId(dto.servicingVendorId, 'VENDOR_NOT_FOUND');
      await this.assertVendorExists(dto.servicingVendorId);
    }

    // D-70(b) belt-and-braces: the pipe rejects a null/non-string name|status,
    // but the service must not 500 (TypeError on .trim() / pg 23502 on a NULL
    // status) if called directly.
    if ((dto.name !== undefined && typeof dto.name !== 'string') || (dto.status !== undefined && typeof dto.status !== 'string')) {
      throw new BadRequestException({ code: 'VALIDATION', message: 'name and status must be strings' });
    }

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

  /**
   * Malformed-id guard (D-49) — byte-identical regex to the house
   * tasks/reprint/complaints/deliveries/projects guards. Throws the caller's
   * NOT_FOUND code before any query, so a garbage id is a clean 404 (empty-not-
   * leak) instead of pg `22P02 invalid input syntax for type uuid` → 500.
   * Scope/tenant checks are untouched — this only rejects malformed ids.
   */
  private assertUuidId(id: string, code: string): void {
    // D-66 review: `RegExp.test` coerces its argument, so a NON-STRING body value
    // (e.g. ['<uuid>']) passed this guard and node-pg then serialised it to
    // `{"<uuid>"}` → pg 22P02 → 500. Type-strict, so the guard and the bind agree.
    if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      throw new NotFoundException({ code });
    }
  }

  /**
   * D-66 review (existence-not-format, D-63 rule): `clients.servicing_vendor_id`
   * REFERENCES vendors(id), so a well-formed but ABSENT vendor uuid crashed the
   * write with pg 23503 → 500 while `''` answered 404. Resolve it before binding.
   */
  private async assertVendorExists(vendorId: string): Promise<void> {
    const r = await this.pool.query(`SELECT 1 FROM vendors WHERE id = $1 AND deleted_at IS NULL`, [vendorId]);
    if (r.rowCount !== 1) throw new NotFoundException({ code: 'VENDOR_NOT_FOUND' });
  }
}

/**
 * D-70(b): these were BARE INTERFACES, so the global ValidationPipe
 * (`whitelist: true, forbidNonWhitelisted: true`) had no runtime metatype and
 * never validated or whitelisted the body — a NON-STRING `schoolCode`/`name`
 * reached `dto.name.trim()` and threw a TypeError → HTTP 500, and an undeclared
 * key was silently ignored. As classes, every field is declared and type-checked
 * at the edge → 400.
 *
 * `servicingVendorId` deliberately carries `@IsString()` and NOT `@IsUUID()`:
 * the module's empty-not-leak contract answers a falsy/malformed id with
 * `404 VENDOR_NOT_FOUND` from the service guard (D-66), so a `@IsUUID()` here
 * would pre-empt that with a 400 and change recorded behaviour. The DTO only
 * rejects NON-STRINGS (the TypeError/22P02 class); the uuid format check stays
 * in the service.
 */
export class CreateClientDto {
  // Normalise BEFORE the length check: `'ß'.repeat(24)` is 24 chars but 48
  // after toUpperCase(), so a naive @MaxLength passed it and pg 22001 → 500.
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsOptional()
  @IsString()
  @MaxLength(24) // clients.school_code is varchar(24) → a longer code was pg 22001 → 500
  schoolCode?: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(200) // clients.name is varchar(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20) // clients.status is varchar(20)
  status?: string;

  @IsOptional()
  @IsString()
  servicingVendorId?: string | null;
}

export class UpdateClientDto {
  // @ValidateIf, not @IsOptional: @IsOptional also skips NULL, and a null
  // `name` reached `dto.name.trim()` (TypeError 500) while a null `status`
  // bound NULL into a NOT NULL column (23502 500).
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @MaxLength(200)
  name?: string;

  @ValidateIf((_o, v) => v !== undefined)
  @IsString()
  @MaxLength(20)
  status?: string;

  // Only this one may be null — null CLEARS the servicing vendor (D-66).
  @IsOptional()
  @IsString()
  servicingVendorId?: string | null;
}
