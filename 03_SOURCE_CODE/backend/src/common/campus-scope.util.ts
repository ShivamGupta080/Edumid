import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Pool } from 'pg';
import { AuthedUser } from './guards/auth.guard';

/**
 * Shared campus-scope helpers for school-role (client-scoped) routes.
 *
 * These mirror the PROVEN implementation in
 * `modules/school/school-data.service.ts` (P1-6 §20.12 owner decision #6) so a
 * new module does not re-derive the multi-campus rules — and does not have to
 * reach into that service's private methods:
 *
 *  - `super_admin` / `admin`  → EVERY live campus (platform-wide).
 *  - `super_principal`        → its OWN `user_campuses` set. Empty set → reads
 *                               nothing (empty-not-leak); never a platform widen.
 *  - any other client role    → exactly its verified token campus.
 *
 * A WRITE resolves through `resolveWriteCampus`, which validates the requested
 * target against the allowed set (403 NOT_IN_CAMPUS_SCOPE) and falls back to the
 * first allowed campus when the caller omits it.
 *
 * Why a plain function taking the pool instead of injecting another service: the
 * capability is a stateless lookup that already has the pool at hand, so this
 * adds it with ZERO constructor/D.I. ripple across existing specs.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guard a caller-supplied id BEFORE it reaches a `WHERE id = $N` uuid column
 * (a garbage string otherwise raises pg 22P02 → HTTP 500). Call it AFTER any
 * role/authority gate so a refused caller gets the 403, never an id oracle.
 */
export function assertUuidId(id: string, code: string): void {
  if (!UUID_RE.test(String(id ?? ''))) {
    throw new NotFoundException({ code });
  }
}

/** Roles that see EVERY campus (Owner + internal admin). */
export function isPlatformWide(user: AuthedUser): boolean {
  return user?.role === 'super_admin' || user?.role === 'admin';
}

/** Resolve the campus set a READ may touch. Never null — an empty set reads nothing. */
export async function resolveReadCampuses(pool: Pool, user: AuthedUser): Promise<string[]> {
  if (isPlatformWide(user)) {
    const r = await pool.query(`SELECT id FROM clients WHERE deleted_at IS NULL`);
    return r.rows.map((x: any) => x.id as string);
  }
  if (user?.role === 'super_principal') {
    const r = await pool.query(
      `SELECT client_id FROM user_campuses WHERE user_id = $1`,
      [user.sub],
    );
    return r.rows.map((x: any) => x.client_id as string);
  }
  if (!user?.client) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
  const r = await pool.query(
    `SELECT id FROM clients WHERE id = $1 AND deleted_at IS NULL`,
    [user.client],
  );
  const id = r.rows[0]?.id ?? null;
  if (!id) throw new NotFoundException({ code: 'NO_CLIENT_SCOPE' });
  return [id];
}

/** Resolve the single campus a WRITE lands on, validated against the allowed set. */
export async function resolveWriteCampus(
  pool: Pool,
  user: AuthedUser,
  campusId?: string | null,
): Promise<string> {
  const allowed = await resolveReadCampuses(pool, user);
  if (allowed.length === 0) {
    throw new ForbiddenException({
      code: 'NO_CAMPUS_SCOPE',
      message: 'You have no campus access to write into',
    });
  }
  if (isPlatformWide(user) || user.role === 'super_principal') {
    const target = campusId ?? allowed[0];
    if (!allowed.includes(target)) {
      throw new ForbiddenException({
        code: 'NOT_IN_CAMPUS_SCOPE',
        message: 'Campus outside your assigned scope',
      });
    }
    return target;
  }
  const single = allowed[0];
  if (campusId && campusId !== single) {
    throw new ForbiddenException({
      code: 'NOT_IN_CAMPUS_SCOPE',
      message: 'Campus outside your assigned scope',
    });
  }
  return single;
}

/** `AND client_id = ANY($N::uuid[])` — an empty array matches nothing. */
export function campusFilter(campuses: string[], paramIndex = 1): string {
  return ` AND client_id = ANY($${paramIndex}::uuid[])`;
}
