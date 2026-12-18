import { ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';

/** Vendor identity attached to a login response (null for non-vendor accounts). */
export interface VendorIdentity {
  vendorKind: string | null;
  vendorCode: string | null;
}

/**
 * §D-021 vendor authenticator, shared by every login entry point.
 *
 * Resolves the account's vendor identity (kind + code) for the login response,
 * and — when the client supplied a `vendorCode` — asserts that it matches the
 * account's own vendor:
 *   • account has no vendor          → 403 NOT_A_VENDOR
 *   • code differs (case-insensitive) → 403 VENDOR_CODE_MISMATCH
 * Both errors are raised ONLY after the password + status checks pass, so a
 * wrong code is never an account-existence oracle for an unauthenticated caller.
 * No token is minted by the caller when this throws.
 */
export async function assertVendorCode(
  pool: Pool,
  ownerVendorId: string | null,
  vendorCode?: string,
): Promise<VendorIdentity> {
  const identity = await resolveVendorIdentity(pool, ownerVendorId);
  const supplied = vendorCode?.trim();
  if (!supplied) return identity; // OPTIONAL: omitting it keeps today's behaviour
  if (!ownerVendorId) {
    throw new ForbiddenException({
      code: 'NOT_A_VENDOR',
      message: 'This account is not linked to a vendor.',
    });
  }
  if (
    !identity.vendorCode ||
    identity.vendorCode.trim().toUpperCase() !== supplied.toUpperCase()
  ) {
    throw new ForbiddenException({
      code: 'VENDOR_CODE_MISMATCH',
      message: 'The vendor code does not match this account.',
    });
  }
  return identity;
}

/** Read `vendors.kind` + `vendors.vendor_code` for an owner vendor (null-safe). */
export async function resolveVendorIdentity(
  pool: Pool,
  ownerVendorId: string | null,
): Promise<VendorIdentity> {
  if (!ownerVendorId) return { vendorKind: null, vendorCode: null };
  const res = await pool.query(
    'SELECT kind, vendor_code FROM vendors WHERE id = $1 AND deleted_at IS NULL',
    [ownerVendorId],
  );
  const row = res.rows[0];
  return {
    vendorKind: row?.kind ?? null,
    vendorCode: row?.vendor_code ?? null,
  };
}
