import { jwtAccessSecret, cardVerifySecret } from './app-secrets';

/**
 * M9 security fix — fail-fast secrets (no hardcoded fallback in production).
 * The audit found auth/guards/card-token fell back to a known
 * 'dev-only-...-secret' when the env var was unset (fail-open). These helpers
 * must THROW in production when the secret is unset, and only return the
 * dev-only fallback outside production.
 */
describe('app-secrets (M9 fail-fast)', () => {
  const real = { ...process.env };
  const PROD = 'production';
  const DEV = 'development';

  afterEach(() => {
    process.env = { ...real };
  });

  it('returns the env secret when JWT_ACCESS_SECRET is set (any env)', () => {
    process.env.NODE_ENV = PROD;
    process.env.JWT_ACCESS_SECRET = 'prod-secret-value';
    expect(jwtAccessSecret()).toBe('prod-secret-value');
  });

  it('returns CARD_VERIFY_SECRET over JWT_ACCESS_SECRET for the card token', () => {
    process.env.NODE_ENV = PROD;
    process.env.CARD_VERIFY_SECRET = 'card-secret-value';
    process.env.JWT_ACCESS_SECRET = 'jwt-secret-value';
    expect(cardVerifySecret()).toBe('card-secret-value');
  });

  it('falls back CARD_VERIFY_SECRET to JWT_ACCESS_SECRET when unset', () => {
    process.env.NODE_ENV = PROD;
    delete process.env.CARD_VERIFY_SECRET;
    process.env.JWT_ACCESS_SECRET = 'jwt-secret-value';
    expect(cardVerifySecret()).toBe('jwt-secret-value');
  });

  it('THROWS for jwtAccessSecret in production when JWT_ACCESS_SECRET is unset (was fail-open)', () => {
    process.env.NODE_ENV = PROD;
    delete process.env.JWT_ACCESS_SECRET;
    expect(() => jwtAccessSecret()).toThrow(/JWT_ACCESS_SECRET.*production/i);
  });

  it('THROWS for cardVerifySecret in production when both secrets are unset (was fail-open)', () => {
    process.env.NODE_ENV = PROD;
    delete process.env.CARD_VERIFY_SECRET;
    delete process.env.JWT_ACCESS_SECRET;
    expect(() => cardVerifySecret()).toThrow(/CARD_VERIFY_SECRET.*production/i);
  });

  it('returns the dev-only fallback OUTSIDE production when unset (dev/test must keep working)', () => {
    process.env.NODE_ENV = DEV;
    delete process.env.JWT_ACCESS_SECRET;
    delete process.env.CARD_VERIFY_SECRET;
    expect(jwtAccessSecret()).toBe('dev-only-access-secret-change-me');
    expect(cardVerifySecret()).toBe('dev-only-card-secret');
  });
});
