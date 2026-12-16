import * as fabric from 'fabric';
import type { CardDesignState } from './design';

/**
 * Maps CardDesignState <-> fabric objects on a 1050x675 logical canvas.
 * Each object carries a runtime `data` tag ({ type: 'photo' | 'field', field? })
 * so fabricObjectsToDesign can reconstruct the state. We never serialize these
 * objects through fabric's toJSON/loadFromJSON (persistence goes through
 * TemplatePayload via design.ts), so the `data` tag is runtime-only.
 */

export function designToFabricObjects(canvas: fabric.Canvas, state: CardDesignState): void {
  canvas.clear();
  canvas.backgroundColor = state.background;
  canvas.requestRenderAll();

  const photo = new fabric.Rect({
    left: state.photo.x,
    top: state.photo.y,
    width: state.photo.w,
    height: state.photo.h,
    fill: 'rgba(128,128,128,0.15)',
    stroke: '#9E9E9E',
    strokeWidth: 1,
    selectable: true,
  });
  (photo as any).data = { type: 'photo' };
  canvas.add(photo);

  for (const f of state.fields) {
    const t = new fabric.Textbox(f.field, {
      left: f.x,
      top: f.y,
      width: f.w ?? 240,
      fontSize: f.font_size ?? 24,
      fill: f.color ?? '#1A237E',
      fontFamily: 'Inter, sans-serif',
    });
    (t as any).data = { type: 'field', field: f.field };
    canvas.add(t);
  }
  canvas.requestRenderAll();
}

export function fabricObjectsToDesign(canvas: fabric.Canvas): CardDesignState {
  let photo = { x: 40, y: 60, w: 220, h: 280 };
  const fields: CardDesignState['fields'] = [];
  for (const o of canvas.getObjects()) {
    const d = (o as any).data;
    if (d?.type === 'photo') {
      photo = {
        x: Math.round(o.left ?? 0),
        y: Math.round(o.top ?? 0),
        w: Math.round((o as any).width ?? 220),
        h: Math.round((o as any).height ?? 280),
      };
    } else if (d?.type === 'field') {
      fields.push({
        field: d.field ?? '',
        x: Math.round(o.left ?? 0),
        y: Math.round(o.top ?? 0),
        w: Math.round((o as any).width ?? 240),
        h: Math.round((o as any).height ?? 32),
        font_size: Math.round((o as any).fontSize ?? 24),
        color: ((o as any).fill as string) ?? '#1A237E',
      });
    }
  }
  return {
    background: ((canvas.backgroundColor as string) ?? '#ffffff'),
    photo,
    fields,
  };
}
