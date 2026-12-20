import { vendorScopeValid } from './vendor-scope.util';

/**
 * OWNER AUDIT 2026-12-20 — P0-2 (security): `POST /auth/login` minted a token
 * for a vendor-scoped account with `vendorCode=WRONG` and with NO code at all
 * (the enforcement only ran on `/auth/login/identifier`). PRS §13.4 lists the
 * vendor code as part of the credential for Main Vendor / Sub Vendor / vendor
 * admin / vendor staff.
 *
 * Pins the shared rule used by BOTH login paths:
 *  • wrong code            → false (→ 401 AUTH_INVALID);
 *  • missing code          → false (the code is part of the credential);
 *  • correct code          → true (case-insensitive: mID1008 ≡ mid1008);
 *  • non-vendor role       → true even with a bogus code (ignored, never a
 *                            credential for a school/platform account);
 *  • vendor role, no vendor link → true (nothing to match);
 *  • unknown vendor row    → false.
 */
describe('vendorScopeValid (PRS §13.4 vendor authenticator)', () => {
  const VID = '99999999-9999-4999-8999-999999999999';
  const user = (vendorId: string | null) => ({ id: 'u1', owner_vendor_id: vendorId });

  function pool(vendorRole: boolean, vendorCode: string | null = 'mID1008') {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes('user_roles')) {
        return { rows: vendorRole ? [{ '?column?': 1 }] : [], rowCount: vendorRole ? 1 : 0 };
      }
      if (sql.includes('FROM vendors')) {
        return { rows: vendorCode === null ? [] : [{ vendor_code: vendorCode }], rowCount: vendorCode === null ? 0 : 1 };
      }
      return { rows: [], rowCount: 0 };
    });
    return { query } as any;
  }

  it('vendor role + wrong code → false', async () => {
    expect(await vendorScopeValid(pool(true), user(VID), 'WRONG')).toBe(false);
  });

  it('vendor role + MISSING code → false (the code is part of the credential)', async () => {
    expect(await vendorScopeValid(pool(true), user(VID))).toBe(false);
    expect(await vendorScopeValid(pool(true), user(VID), '   ')).toBe(false);
  });

  it('vendor role + correct code (any case) → true', async () => {
    expect(await vendorScopeValid(pool(true), user(VID), 'mID1008')).toBe(true);
    expect(await vendorScopeValid(pool(true), user(VID), 'mid1008')).toBe(true);
    expect(await vendorScopeValid(pool(true), user(VID), ' mID1008 ')).toBe(true);
  });

  it('NON-vendor role ignores a supplied code (never a credential for school accounts)', async () => {
    expect(await vendorScopeValid(pool(false), user(VID), 'WRONG')).toBe(true);
    expect(await vendorScopeValid(pool(false), user(VID))).toBe(true);
  });

  it('vendor role with no vendor link → no-op', async () => {
    expect(await vendorScopeValid(pool(true), user(null), 'WRONG')).toBe(true);
  });

  it('vendor role + a deleted/unknown vendor row → false', async () => {
    expect(await vendorScopeValid(pool(true, null), user(VID), 'mID1008')).toBe(false);
  });
});
