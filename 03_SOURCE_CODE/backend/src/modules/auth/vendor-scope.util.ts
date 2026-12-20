import { Pool } from 'pg';

/**
 * PRS §13.4 login matrix — "Main Vendor, Sub Vendor, vendor staff | Email or
 * mobile + password + **vendor code**". These are the roles whose credential
 * includes the vendor code; every other role ignores a supplied code (it is not
 * a credential for them).
 *
 * NOTE the discriminator is the ROLE, not `users.owner_vendor_id`: every
 * D-021-provisioned SCHOOL account also carries the school's owner_vendor_id
 * (ScopeGuard resolves the vendor claim from it), so keying on that column
 * would demand a vendor code from the Principal as well.
 */
export const VENDOR_LOGIN_ROLES = ['main_vendor', 'sub_vendor', 'vendor_admin', 'vendor_staff'] as const;

/** True when the account holds at least one vendor-side login role. */
async function holdsVendorRole(pool: Pool, userId: string): Promise<boolean> {
  const r = await pool.query(
    `SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
      WHERE ur.user_id = $1 AND r.key = ANY($2::text[])
      LIMIT 1`,
    [userId, VENDOR_LOGIN_ROLES],
  );
  return (r.rowCount ?? 0) > 0;
}

/**
 * §D-021 / PRS §13.4 vendor authenticator.
 *
 * A vendor-role account (`main_vendor` / `sub_vendor` / `vendor_admin` /
 * `vendor_staff`) that is linked to a vendor (`owner_vendor_id`) MUST present
 * its Vendor Code, and it must UPPER-match `vendors.vendor_code` (case
 * insensitive — codes are typed by humans, `mID1008` ≡ `mid1008`).
 *
 * Non-vendor roles: a supplied code is IGNORED (never treated as a credential,
 * so a Principal sending a random code still logs in). A vendor-role account
 * with no vendor link has nothing to match — no-op.
 *
 * A mismatch is indistinguishable from a wrong password (no vendor-code
 * oracle, D-021-A §8.2): the caller always answers a generic AUTH_INVALID.
 */
export async function vendorScopeValid(
  pool: Pool,
  user: { id: string; owner_vendor_id: string | null },
  vendorCode?: string,
): Promise<boolean> {
  if (!user?.owner_vendor_id) return true;
  if (!(await holdsVendorRole(pool, user.id))) return true;
  const code = String(vendorCode ?? '').trim();
  // PRS §13.4: the code is part of the credential — missing is a failure.
  if (!code) return false;
  const v = await pool.query(
    `SELECT vendor_code FROM vendors WHERE id = $1 AND deleted_at IS NULL`,
    [user.owner_vendor_id],
  );
  const expected = v.rows[0]?.vendor_code;
  if (!expected || String(expected).trim().toUpperCase() !== code.toUpperCase()) return false;
  return true;
}
