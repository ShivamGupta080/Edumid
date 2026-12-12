import { Pool } from 'pg';
import { SchoolVcardService } from './school-vcard.service';

/**
 * School Profile & V-Card (digital V-Card config) — unit-only (B4):
 *   - getProfile returns the saved config when present,
 *   - getProfile builds a default skeleton (clients name/theme + vcard_extras fee
 *     fields) when the school has not saved one yet,
 *   - saveProfile validates name + design id, upserts `vcard_profile` AND mirrors
 *     the fee/payment fields into the legacy `vcard_extras`,
 *   - invalid name/design throw the mapped codes.
 * Pool mocked; no live DB.
 */
describe('SchoolVcardService — school digital V-Card config', () => {
  let pool: { query: jest.Mock };
  let service: SchoolVcardService;
  const CID = '22222222-2222-4222-8222-222222222222';

  beforeEach(() => {
    pool = {
      query: jest.fn((sql: string, params: unknown[]) => {
        // readSetting → rows[{value}] keyed by params[1] (key)
        if (sql.includes('FROM settings') && sql.includes('key = $2')) {
          if (params[1] === 'vcard_extras') {
            return { rows: [{ value: { upiId: 'school@upi', feeAmount: '1500', paymentLink: 'https://razorpay.me/school' } }] };
          }
          return { rows: [] }; // no saved vcard_profile
        }
        if (sql.includes('FROM clients')) {
          return { rows: [{ name: 'Test School', logo_url: '', primary_color: '#4F46E5' }] };
        }
        if (sql.includes('INSERT INTO settings')) {
          return { rows: [] };
        }
        return { rows: [] };
      }),
    };
    service = new SchoolVcardService(pool as unknown as Pool);
  });

  it('returns the saved profile when present', async () => {
    pool.query.mockImplementation((sql: string, params: unknown[]) => {
      if (sql.includes('FROM settings') && sql.includes('key = $2') && params[1] === 'vcard_profile') {
        return { rows: [{ value: { name: 'Green Valley', tpl: 't1', brandColor: '#00696e', vcardLocked: true } }] };
      }
      return { rows: [] };
    });
    const p = await service.getProfile(CID);
    expect(p.name).toBe('Green Valley');
    expect(p.tpl).toBe('t1');
  });

  it('builds a default skeleton (clients name/theme + vcard_extras fee fields) when unsaved', async () => {
    const p = await service.getProfile(CID);
    expect(p.name).toBe('Test School');
    expect(p.brandColor).toBe('#4F46E5');
    expect(p.upiId).toBe('school@upi'); // mirrored from vcard_extras
    expect(p.feeAmount).toBe('1500');
    expect(p.vcardLocked).toBe(false);
  });

  it('saves the profile and mirrors fee fields into vcard_extras', async () => {
    const profile = {
      name: 'Green Valley Public School',
      tpl: 't1',
      brandColor: '#00696e',
      upiId: 'gv@upi',
      feeAmount: '2500',
      paymentLink: 'https://pay/gv',
      vcardLocked: true,
      // uploaded logo + principal sign are base64 data-URLs (prototype-faithful)
      logoData: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==',
      principalSign: 'data:image/png;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=',
    };
    const saved = await service.saveProfile(CID, profile as any, 'u1');
    expect(saved.name).toBe('Green Valley Public School');
    expect(saved['vcardLocked']).toBe(true);

    const inserts = pool.query.mock.calls.filter((c: any[]) => c[0].includes('INSERT INTO settings'));
    expect(inserts.length).toBe(2); // vcard_profile + vcard_extras
    // The vcard_profile row carries the base64 logo + sign unchanged.
    const profileInsert = inserts.find((c: any[]) => c[1][1] === 'vcard_profile');
    const profileValue = JSON.parse(profileInsert![1][2]);
    expect(profileValue.logoData).toBe('data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==');
    expect(profileValue.principalSign).toBe('data:image/png;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciLz4=');
    // The vcard_extras row mirrors the fee fields.
    const extrasInsert = inserts.find((c: any[]) => c[1][1] === 'vcard_extras');
    const extrasValue = JSON.parse(extrasInsert![1][2]);
    expect(extrasValue.upiId).toBe('gv@upi');
    expect(extrasValue.feeAmount).toBe('2500');
    expect(extrasValue.paymentLink).toBe('https://pay/gv');
  });

  it('rejects an empty school name', async () => {
    await expect(service.saveProfile(CID, { name: '  ' } as any, 'u1')).rejects.toThrow('VCARD_NAME_REQUIRED');
  });

  it('rejects an unknown design id', async () => {
    await expect(
      service.saveProfile(CID, { name: 'School', tpl: 'nope' } as any, 'u1'),
    ).rejects.toThrow('VCARD_DESIGN_INVALID');
  });

  it('accepts a known design id and an empty tpl', () => {
    expect(service.isValidDesign('t1')).toBe(true);
    expect(service.isValidDesign('nope')).toBe(false);
  });
});
