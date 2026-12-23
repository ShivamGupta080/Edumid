import { describe, it, expect } from 'vitest';
import { normalizeIndianMobile, maskMobile, IN_MOBILE, APPLICATION_ID } from './signup-spec';

describe('normalizeIndianMobile — never mangles a raw 10-digit number', () => {
  it('keeps a raw 10-digit number that starts with 91', () => {
    expect(normalizeIndianMobile('9123456789')).toBe('9123456789');
  });

  it('keeps other raw 10-digit numbers unchanged', () => {
    expect(normalizeIndianMobile('9876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('6000000000')).toBe('6000000000');
    expect(normalizeIndianMobile('7999999999')).toBe('7999999999');
  });

  it('keeps a 10-digit number that happens to start with 0-free digits spaced out', () => {
    expect(normalizeIndianMobile('98765 43210')).toBe('9876543210');
    expect(normalizeIndianMobile('98765-43210')).toBe('9876543210');
  });
});

describe('normalizeIndianMobile — strips country code / trunk prefix only when present', () => {
  it('strips 91 from a 12-digit +91 number', () => {
    expect(normalizeIndianMobile('919876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('+91 98765 43210')).toBe('9876543210');
    expect(normalizeIndianMobile('+919876543210')).toBe('9876543210');
  });

  it('strips a leading 0 from an 11-digit number', () => {
    expect(normalizeIndianMobile('09876543210')).toBe('9876543210');
    expect(normalizeIndianMobile('0 98765 43210')).toBe('9876543210');
  });

  it('leaves anything else as plain digits instead of truncating it', () => {
    expect(normalizeIndianMobile('')).toBe('');
    expect(normalizeIndianMobile('12345')).toBe('12345');
  });
});

describe('normalizeIndianMobile — output of valid input still passes IN_MOBILE', () => {
  it.each(['9123456789', '919876543210', '+91 91234 56789', '09123456789'])(
    '%s -> a valid 10-digit Indian mobile',
    (raw) => {
      const out = normalizeIndianMobile(raw);
      expect(out).toHaveLength(10);
      expect(IN_MOBILE.test(out)).toBe(true);
    },
  );
});

describe('maskMobile — unchanged for valid input', () => {
  it('masks a raw 10-digit number without touching the digits', () => {
    expect(maskMobile('9876543210')).toBe('+91 98XXXXXX10');
  });

  it('masks a 10-digit number starting with 91 (regression: was truncated to 8 digits)', () => {
    expect(maskMobile('9123456789')).toBe('+91 91XXXXXX89');
  });

  it('masks +91 and 0-prefixed input identically to the bare 10 digits', () => {
    expect(maskMobile('+919876543210')).toBe(maskMobile('9876543210'));
    expect(maskMobile('09876543210')).toBe(maskMobile('9876543210'));
  });

  it('returns non-10-digit input verbatim', () => {
    expect(maskMobile('12345')).toBe('12345');
  });
});

/**
 * Regression: APPLICATION_ID must use the backend's Crockford Base32 alphabet
 * '0123456789ABCDEFGHJKMNPQRSTVWXYZ' (backend/src/modules/auth/spec.constants.ts:70,
 * generateApplicationId at identifier.ts:77). The old class [A-Z2-7] rejected the
 * digits 0/1/8/9 and accepted the look-alikes I/L/O/U — so real generated IDs and
 * every demo ID on the tracking page were refused.
 */
describe('APPLICATION_ID — Crockford Base32 alphabet matches the backend', () => {
  it('accepts a real Crockford ID containing the digits 0 and 9', () => {
    expect(APPLICATION_ID.test('VA-2612-0K9W7X')).toBe(true);
  });

  it('accepts every character of the Crockford alphabet (digits 0/1/8/9, letters A-H J K M N P-T V-Z)', () => {
    // 32-char alphabet split across 6 slots — each slot exercises different chars.
    expect(APPLICATION_ID.test('VA-2612-012389')).toBe(true);
    expect(APPLICATION_ID.test('VA-2612-ABCDEF')).toBe(true);
    expect(APPLICATION_ID.test('VA-2612-GHJKMN')).toBe(true);
    expect(APPLICATION_ID.test('VA-2612-PQRSTV')).toBe(true);
    expect(APPLICATION_ID.test('VA-2612-WXYZ01')).toBe(true);
  });

  it('rejects the forbidden look-alike letters I, L, O, U', () => {
    expect(APPLICATION_ID.test('VA-2612-ILOU23')).toBe(false);
    expect(APPLICATION_ID.test('VA-2612-III123')).toBe(false);
    expect(APPLICATION_ID.test('VA-2612-0000O0')).toBe(false);
  });

  it.each(['VA-2601-8F3K2M', 'VA-2603-4T7Q9P', 'VA-2603-2M5N8R', 'VA-2603-9C1D4E'])(
    'accepts the demo ID %s shown on /signup/status',
    (id) => {
      expect(APPLICATION_ID.test(id)).toBe(true);
    },
  );

  it('rejects wrong length', () => {
    expect(APPLICATION_ID.test('VA-2612-0K9W7')).toBe(false);
    expect(APPLICATION_ID.test('VA-2612-0K9W7XQ')).toBe(false);
    expect(APPLICATION_ID.test('VA-261-0K9W7X')).toBe(false);
  });

  it('rejects a wrong prefix', () => {
    expect(APPLICATION_ID.test('VB-2612-0K9W7X')).toBe(false);
    expect(APPLICATION_ID.test('XA-2612-0K9W7X')).toBe(false);
    expect(APPLICATION_ID.test('va-2612-0K9W7X')).toBe(false); // page uppercases first
  });
});
