import { describe, it, expect } from 'vitest';
import { routeAfterLogin, loginErrorState, loginErrorText } from './login';
import { normalizeLogin } from './api';
import type { LoginResult } from './api';

const base = (over: Partial<LoginResult> = {}): LoginResult => ({
  accessToken: 't',
  role: 'vendor_admin',
  memberships: [],
  contextRequired: false,
  mfaRequired: false,
  ...over,
});

describe('routeAfterLogin — vendor kind first', () => {
  it('sub_vendor -> /sub-vendor even when the role map would say /vendor', () => {
    expect(routeAfterLogin(base({ vendorKind: 'sub_vendor' }))).toBe('/sub-vendor');
  });
  it('main_vendor -> /vendor even with several memberships (no /select-context)', () => {
    expect(
      routeAfterLogin(
        base({
          vendorKind: 'main_vendor',
          contextRequired: true,
          memberships: [
            { id: '1', role: 'vendor_admin', contextType: 'vendor' },
            { id: '2', role: 'vendor_staff', contextType: 'vendor' },
          ],
        }),
      ),
    ).toBe('/vendor');
  });
  it('null vendorKind falls back to the role map unchanged', () => {
    expect(routeAfterLogin(base({ vendorKind: null, role: 'school_admin' }))).toBe('/principal');
    expect(routeAfterLogin(base({ vendorKind: null, role: 'vendor_admin' }))).toBe('/vendor');
  });
  it('non-vendor multi-membership still goes to /select-context', () => {
    expect(
      routeAfterLogin(
        base({
          role: 'school_admin',
          contextRequired: true,
          memberships: [
            { id: '1', role: 'school_admin', contextType: 'school' },
            { id: '2', role: 'teacher', contextType: 'school' },
          ],
        }),
      ),
    ).toBe('/select-context');
  });
});

describe('vendor error codes surface as a normal login error', () => {
  it('VENDOR_CODE_MISMATCH -> invalid + a vendor-code message', () => {
    const err = Object.assign(new Error('bad code'), { code: 'VENDOR_CODE_MISMATCH', status: 403 });
    const state = loginErrorState(err);
    expect(state).toBe('invalid');
    expect(loginErrorText(state, err)).toMatch(/Vendor Code/);
  });
  it('NOT_A_VENDOR -> invalid + a not-a-vendor message', () => {
    const err = Object.assign(new Error('nope'), { code: 'NOT_A_VENDOR', status: 403 });
    const state = loginErrorState(err);
    expect(state).toBe('invalid');
    expect(loginErrorText(state, err)).toMatch(/not a vendor account/);
  });
  it('unknown 403 stays the generic invalid text (no account enumeration)', () => {
    const err = Object.assign(new Error('x'), { code: 'SOMETHING', status: 403 });
    expect(loginErrorText(loginErrorState(err), err)).toBe('Invalid login credentials. Please try again.');
  });
});

describe('normalizeLogin carries the vendor fields', () => {
  it('flat shape', () => {
    const r = normalizeLogin({ accessToken: 'a', role: 'vendor_admin', vendorKind: 'sub_vendor', vendorCode: 'SV1001' });
    expect(r.vendorKind).toBe('sub_vendor');
    expect(r.vendorCode).toBe('SV1001');
  });
  it('envelope shape', () => {
    const r = normalizeLogin({ data: { accessToken: 'a', role: 'vendor_admin', vendorKind: 'main_vendor', vendorCode: 'mID1008' } });
    expect(r.vendorKind).toBe('main_vendor');
    expect(r.vendorCode).toBe('mID1008');
  });
  it('absent vendor fields normalise to null', () => {
    const r = normalizeLogin({ accessToken: 'a', role: 'school_admin' });
    expect(r.vendorKind).toBeNull();
    expect(r.vendorCode).toBeNull();
  });
});
