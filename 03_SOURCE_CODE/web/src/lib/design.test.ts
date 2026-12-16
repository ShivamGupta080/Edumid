import { describe, it, expect } from 'vitest';
import { payloadToDesign, designToPayload, defaultDesign } from './design';
import type { TemplatePayload } from './api';

describe('payloadToDesign', () => {
  it('seeds a default design for null/undefined payload', () => {
    expect(payloadToDesign(null)).toEqual(defaultDesign());
    expect(payloadToDesign(undefined)).toEqual(defaultDesign());
  });

  it('reads background, photo and fields from a payload', () => {
    const p: TemplatePayload = {
      background: '#112233',
      photo: { x: 10, y: 20, w: 200, h: 260 },
      fields: [{ field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' }],
    };
    const d = payloadToDesign(p);
    expect(d.background).toBe('#112233');
    expect(d.photo).toEqual({ x: 10, y: 20, w: 200, h: 260 });
    expect(d.fields[0].field).toBe('full_name');
  });

  it('applies safe defaults to sparse field values', () => {
    const d = payloadToDesign({
      background: '#fff',
      photo: { x: 0, y: 0, w: 0, h: 0 },
      fields: [{ field: 'roll_no' } as any],
    });
    expect(d.fields[0].w).toBe(240);
    expect(d.fields[0].h).toBe(32);
    expect(d.fields[0].font_size).toBe(24);
    expect(d.fields[0].color).toBe('#1A237E');
  });
});

describe('designToPayload', () => {
  it('round-trips a design through payloadToDesign', () => {
    const d = {
      background: '#fff',
      photo: { x: 40, y: 60, w: 220, h: 280 },
      fields: [{ field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' }],
    };
    const rt = payloadToDesign(designToPayload(d));
    expect(rt).toEqual(d);
  });

  it('keeps the field key (data-field) across the round trip', () => {
    const d = defaultDesign();
    d.fields = [{ field: 'admission_no', x: 1, y: 2, w: 100, h: 20, font_size: 18, color: '#333' }];
    expect(payloadToDesign(designToPayload(d)).fields[0].field).toBe('admission_no');
  });
});
