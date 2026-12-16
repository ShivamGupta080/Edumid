import type { FieldSpec, TemplatePayload } from './api';

export interface CardDesignState {
  background: string;
  photo: { x: number; y: number; w: number; h: number };
  fields: FieldSpec[];
}

export function defaultDesign(): CardDesignState {
  return {
    background: '#ffffff',
    photo: { x: 40, y: 60, w: 220, h: 280 },
    fields: [
      { field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' },
      { field: 'roll_no', x: 320, y: 160, w: 260, h: 30, font_size: 24, color: '#37474F' },
      { field: 'admission_no', x: 320, y: 200, w: 260, h: 30, font_size: 24, color: '#37474F' },
    ],
  };
}

export function payloadToDesign(payload: TemplatePayload | null | undefined): CardDesignState {
  if (payload == null) return defaultDesign();
  const inner = (payload as any).design ?? payload ?? {};
  const photo = inner.photo ?? {};
  return {
    background: typeof inner.background === 'string' ? inner.background : '#ffffff',
    photo: {
      x: Number(photo.x) || 0,
      y: Number(photo.y) || 0,
      w: Number(photo.w) || 220,
      h: Number(photo.h) || 280,
    },
    fields: Array.isArray(inner.fields)
      ? inner.fields.map((f: any) => ({
          field: f.field ?? f.key ?? '',
          x: Number(f.x) || 0,
          y: Number(f.y) || 0,
          w: f.w != null ? Number(f.w) : 240,
          h: f.h != null ? Number(f.h) : 32,
          font_size: f.font_size != null ? Number(f.font_size) : 24,
          color: typeof f.color === 'string' ? f.color : '#1A237E',
        }))
      : [],
  };
}

export function designToPayload(state: CardDesignState): TemplatePayload {
  return {
    background: state.background,
    photo: { x: state.photo.x, y: state.photo.y, w: state.photo.w, h: state.photo.h },
    fields: state.fields.map((f) => ({
      field: f.field,
      x: f.x,
      y: f.y,
      w: f.w,
      h: f.h,
      font_size: f.font_size,
      color: f.color,
    })),
  };
}
