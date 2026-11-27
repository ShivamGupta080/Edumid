'use client';

import { CARD_H, CARD_W } from '@/lib/api';
import type { CardPayload, FieldSpec, Student, TemplatePayload } from '@/lib/api';

/**
 * Renders the ID-card design (1050x675 coordinate space) as absolutely
 * positioned divs, scaled to fit its container. Used by the per-client ops
 * workspace, the design studio, and any preview surface. Pure presentational:
 * it never fetches or decides anything.
 */

interface NormalizedDesign {
  background: string;
  photo: { x: number; y: number; w: number; h: number };
  fields: FieldSpec[];
}

/** Flatten a (possibly wrapped) template/card payload into a safe design. */
export function normalizeDesign(payload: TemplatePayload | CardPayload | null | undefined): NormalizedDesign {
  const p = payload as any;
  const inner = p?.design ?? p ?? {};
  const photo = inner.photo ?? {};
  const fields = Array.isArray(inner.fields) ? inner.fields : [];
  return {
    background: typeof inner.background === 'string' ? inner.background : '#ffffff',
    photo: {
      x: Number(photo.x) || 0,
      y: Number(photo.y) || 0,
      w: Number(photo.w) || 220,
      h: Number(photo.h) || 280,
    },
    fields: fields.map((f: any) => ({
      key: f.key,
      label: f.label,
      field: f.field ?? f.key ?? '',
      x: Number(f.x) || 0,
      y: Number(f.y) || 0,
      w: f.w != null ? Number(f.w) : undefined,
      h: f.h != null ? Number(f.h) : undefined,
      font_size: f.font_size != null ? Number(f.font_size) : 24,
      color: typeof f.color === 'string' ? f.color : '#1A237E',
    })),
  };
}

function fieldValue(field: string, student: Partial<Student> | undefined): string {
  if (!student) return '';
  const v = (student as any)[field];
  return v == null ? '' : String(v);
}

/** Photo source from a card payload: base64 data URL first, then url, then none. */
export function photoSrc(payload: CardPayload | null | undefined): string | null {
  if (!payload) return null;
  const p = payload as any;
  if (p.photo_base64) {
    const mime = typeof p.photo_mime === 'string' && p.photo_mime ? p.photo_mime : 'image/jpeg';
    return `data:${mime};base64,${p.photo_base64}`;
  }
  if (typeof p.photo_url === 'string' && p.photo_url) return p.photo_url;
  if (typeof p.student?.photo_url === 'string' && p.student.photo_url) return p.student.photo_url;
  return null;
}

export default function CardPreview({
  payload,
  student,
  width = 1050,
  className = '',
}: {
  payload: TemplatePayload | CardPayload | null;
  student?: Partial<Student>;
  width?: number;
  className?: string;
}) {
  const design = normalizeDesign(payload);
  const scale = width / CARD_W;
  const h = Math.round(CARD_H * scale);

  return (
    <div
      className={`relative overflow-hidden rounded-md shadow ${className}`}
      style={{ width, height: h, backgroundColor: design.background }}
      data-card-width={CARD_W}
      data-card-height={CARD_H}
    >
      <div
        className="absolute overflow-hidden"
        style={{
          left: design.photo.x * scale,
          top: design.photo.y * scale,
          width: design.photo.w * scale,
          height: design.photo.h * scale,
        }}
      >
        {photoSrc(payload as CardPayload) ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photoSrc(payload as CardPayload)!}
            alt="student"
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-200 text-xs text-slate-500">
            photo
          </div>
        )}
      </div>

      {design.fields.map((f, i) => (
        <div
          key={f.key ?? `${f.field}-${i}`}
          className="absolute overflow-hidden whitespace-nowrap"
          style={{
            left: f.x * scale,
            top: f.y * scale,
            width: (f.w ?? 240) * scale,
            height: (f.h ?? 32) * scale,
            fontSize: (f.font_size ?? 24) * scale,
            lineHeight: `${(f.h ?? 32) * scale}px`,
            color: f.color,
          }}
        >
          {fieldValue(f.field, student)}
        </div>
      ))}

      {design.fields.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-400">
          No text fields in design
        </div>
      )}
    </div>
  );
}
