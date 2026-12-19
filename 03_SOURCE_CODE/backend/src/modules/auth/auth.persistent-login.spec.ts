import * as argon2 from 'argon2';
import { FlowsService } from './flows.service';

/**
 * BW3 item 6 — C61 persistentLogin is no longer a no-op.
 * `persistentLogin:true` stores the session row with `sessions.persistent = TRUE`
 * and gives the refresh token the school persistent-login window (365 d) instead
 * of the default refresh TTL (14 d); the response reports the real lifetime.
 * `false`/omitted keeps today's behaviour (same field, honest false).
 */
describe('BW3 — persistentLogin has a real effect (identifier login)', () => {
  const PASS = 'EdumidDemo@123';
  const sessions: { sql: string; params: any[] }[] = [];
  let hash: string;

  beforeAll(async () => {
    hash = await argon2.hash(PASS);
  });

  const pool = {
    query: jest.fn(async (sql: string, params: any[] = []) => {
      if (sql.includes('FROM login_attempts')) return { rows: [], rowCount: 0 };
      if (sql.includes('FROM users') && sql.includes('WHERE')) {
        return {
          rows: [{
            id: 'u1', password_hash: hash, status: 'active', phone: null,
            owner_vendor_id: null, client_id: 'c1',
          }],
          rowCount: 1,
        };
      }
      if (sql.includes('FROM clients WHERE id = $1')) return { rows: [{ school_code: 'DEMO100' }], rowCount: 1 };
      if (sql.includes('FROM mfa_enrollments')) return { rows: [], rowCount: 0 };
      if (sql.includes('INSERT INTO sessions')) { sessions.push({ sql, params }); return { rows: [], rowCount: 1 }; }
      return { rows: [], rowCount: 0 };
    }),
  } as any;

  const sessionConfig = {
    accessTtlSeconds: () => 900,
    refreshTtlSeconds: () => 14 * 24 * 60 * 60,
    schoolPersistentLoginDays: () => 365,
  } as any;
  const jwt = { signAsync: jest.fn(async () => 'access-token') } as any;
  const flowsCfg = { resolveRole: jest.fn(async () => 'school_admin') } as any;
  const otp = {} as any;

  let svc: FlowsService;
  beforeEach(() => {
    sessions.length = 0;
    jest.clearAllMocks();
    svc = new FlowsService(pool, jwt, sessionConfig, flowsCfg, otp);
    // The identifier lookup is exercised elsewhere; pin it to the principal row.
    (svc as any).lookupByIdentifier = async () => ({
      kind: 'email',
      row: { id: 'u1', password_hash: hash, status: 'active', phone: null, owner_vendor_id: null, client_id: 'c1' },
    });
    (svc as any).resolveRole = async () => 'school_admin';
  });

  it('persistentLogin:true → sessions.persistent TRUE + 365-day refresh TTL', async () => {
    const out: any = await svc.loginWithIdentifier('principal@demo.edumid', PASS, { ip: '127.0.0.1' }, 'DEMO100', undefined, undefined, true);
    expect(out.mfaRequired).toBe(false);
    expect(out.persistentLogin).toBe(true);
    expect(out.refreshExpiresIn).toBe(365 * 24 * 60 * 60);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].params[6]).toBe(true);
    expect(sessions[0].params[3]).toBe(String(365 * 24 * 60 * 60));
  });

  it('persistentLogin omitted → FALSE flag + default 14-day TTL', async () => {
    const out: any = await svc.loginWithIdentifier('principal@demo.edumid', PASS, { ip: '127.0.0.1' }, 'DEMO100');
    expect(out.persistentLogin).toBe(false);
    expect(out.refreshExpiresIn).toBe(14 * 24 * 60 * 60);
    expect(sessions[0].params[6]).toBe(false);
  });
});
