import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ActivityQueryDto,
  AttendanceAlertsDto,
  CreateClientOrderDto,
  CreateClientRequestDto,
  FormSettingsDto,
  RequestsQueryDto,
} from './principal.dto';

/**
 * DTO validation locks (no DB). main.ts runs
 * `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })`,
 * so this spec proves:
 *   • the canonical payloads the mobile app sends are ACCEPTED,
 *   • bad input is REJECTED (bad qty, missing address, wrong payment method…),
 *   • a client-supplied money field cannot even enter the body
 *     (`forbidNonWhitelisted` → 400), i.e. the server is the only price source.
 */
const OPTS = { whitelist: true, forbidNonWhitelisted: true };

async function errorsOf(cls: any, payload: Record<string, unknown>) {
  return validate(plainToInstance(cls, payload), OPTS);
}

const ADDRESS = {
  name: 'Dr. Rajesh Khanna',
  line1: 'Green Valley Public School',
  line2: 'Block A, Sector 22',
  city: 'Noida',
  state: 'Uttar Pradesh',
  pin: '201301',
  phone: '98765 43210',
};

describe('Principal DTOs — validation', () => {
  describe('CreateClientRequestDto (row 35 newrequest)', () => {
    it('accepts the builder payload {items:[{product_id, qty}], note}', async () => {
      const errs = await errorsOf(CreateClientRequestDto, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        note: 'New admissions after proof round',
      });
      expect(errs).toHaveLength(0);
    });

    it('accepts the legacy flat pair {product, qty}', async () => {
      const errs = await errorsOf(CreateClientRequestDto, { product: 'PVC ID Card', qty: '200' });
      expect(errs).toHaveLength(0);
    });

    it('rejects an empty items array and a non-positive qty', async () => {
      expect(await errorsOf(CreateClientRequestDto, { items: [] })).not.toHaveLength(0);
      expect(
        await errorsOf(CreateClientRequestDto, { items: [{ product_id: 'pvc-200', qty: 0 }] }),
      ).not.toHaveLength(0);
      expect(
        await errorsOf(CreateClientRequestDto, { items: [{ product_id: 'pvc-200', qty: '200' }] }),
      ).not.toHaveLength(0);
    });

    it('rejects a client-supplied money field (server prices every line)', async () => {
      const errs = await errorsOf(CreateClientRequestDto, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        total: 1,
      });
      expect(errs.length).toBeGreaterThan(0);
      expect(JSON.stringify(errs)).toContain('total');
    });
  });

  describe('CreateClientOrderDto (row 39 checkout)', () => {
    it('accepts cart + prototype address + payment method', async () => {
      const errs = await errorsOf(CreateClientOrderDto, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        address: ADDRESS,
        paymentMethod: 'upi',
        note: 'Deliver to the front office',
      });
      expect(errs).toHaveLength(0);
    });

    it('rejects a missing address, a bad PIN and an unknown payment method', async () => {
      expect(
        await errorsOf(CreateClientOrderDto, { items: [{ product_id: 'pvc-200', qty: 200 }] }),
      ).not.toHaveLength(0);
      expect(
        await errorsOf(CreateClientOrderDto, {
          items: [{ product_id: 'pvc-200', qty: 200 }],
          address: { ...ADDRESS, pin: '20A301' },
        }),
      ).not.toHaveLength(0);
      expect(
        await errorsOf(CreateClientOrderDto, {
          items: [{ product_id: 'pvc-200', qty: 200 }],
          address: ADDRESS,
          paymentMethod: 'cheque',
        }),
      ).not.toHaveLength(0);
    });

    it('rejects an empty cart and a client-supplied total/amount', async () => {
      expect(await errorsOf(CreateClientOrderDto, { items: [], address: ADDRESS })).not.toHaveLength(0);
      const withTotal = await errorsOf(CreateClientOrderDto, {
        items: [{ product_id: 'pvc-200', qty: 200 }],
        address: ADDRESS,
        amount: 99,
      });
      expect(JSON.stringify(withTotal)).toContain('amount');
    });
  });

  describe('AttendanceAlertsDto / FormSettingsDto / queries', () => {
    it('accepts an alert settings object and rejects a non-object', async () => {
      expect(await errorsOf(AttendanceAlertsDto, { settings: { master: false } })).toHaveLength(0);
      expect(await errorsOf(AttendanceAlertsDto, { settings: 'on' })).not.toHaveLength(0);
      expect(await errorsOf(AttendanceAlertsDto, {})).not.toHaveLength(0);
    });

    it('accepts a form-settings object (legacy uuid route) and an entity write body', async () => {
      expect(
        await errorsOf(FormSettingsDto, { settings: { admn: 'auto', fields: {}, custom: {} } }),
      ).toHaveLength(0);
      expect(
        await errorsOf(FormSettingsDto, { settings: { fields: [{ key: 'admno', label: 'Admission Number' }] } }),
      ).toHaveLength(0);
      expect(await errorsOf(FormSettingsDto, {})).not.toHaveLength(0);
      expect(await errorsOf(FormSettingsDto, { settings: 'nope' })).not.toHaveLength(0);
    });

    it('clamps the activity limit and rejects an unknown status filter', async () => {
      expect(await errorsOf(ActivityQueryDto, { limit: 25 })).toHaveLength(0);
      expect(await errorsOf(ActivityQueryDto, { limit: 500 })).not.toHaveLength(0);
      expect(await errorsOf(RequestsQueryDto, { status: 'pending' })).toHaveLength(0);
      expect(await errorsOf(RequestsQueryDto, { status: 'whatever' })).not.toHaveLength(0);
    });
  });
});
