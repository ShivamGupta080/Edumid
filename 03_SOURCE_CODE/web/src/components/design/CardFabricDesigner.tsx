'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import * as fabric from 'fabric';
import { designToFabricObjects, fabricObjectsToDesign } from '@/lib/designCanvas';
import type { CardDesignState } from '@/lib/design';

/** Student fields a card template can bind to (matches design-studio defaults). */
const STUDENT_FIELDS = [
  { key: 'full_name', label: 'Full name' },
  { key: 'roll_no', label: 'Roll no' },
  { key: 'admission_no', label: 'Admission no' },
  { key: 'father_name', label: 'Father name' },
  { key: 'mother_name', label: 'Mother name' },
  { key: 'class', label: 'Class' },
  { key: 'dob', label: 'Date of birth' },
] as const;

const CARD_W = 1050;
const CARD_H = 675;

const FIELD_KEYS = ['x', 'y', 'w', 'h'] as const;

export default function CardFabricDesigner({
  design,
  onChange,
}: {
  design: CardDesignState;
  onChange: (d: CardDesignState) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<fabric.Canvas | null>(null);
  /** JSON of the design currently on the canvas — guards against re-applying our own edits. */
  const appliedRef = useRef<string>('');
  const pastRef = useRef<CardDesignState[]>([]);
  const futureRef = useRef<CardDesignState[]>([]);
  const [selectedField, setSelectedField] = useState<CardDesignState['fields'][number] | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  const applyState = useCallback((state: CardDesignState, notify: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    designToFabricObjects(canvas, state);
    appliedRef.current = JSON.stringify(state);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setSelectedField(null);
    if (notify) onChange(state);
  }, [onChange]);

  const pushHistory = useCallback((state: CardDesignState) => {
    pastRef.current = [...pastRef.current.slice(-49), state];
    futureRef.current = [];
    setCanUndo(true);
    setCanRedo(false);
  }, []);

  const readState = useCallback(() => {
    const canvas = canvasRef.current;
    return canvas ? fabricObjectsToDesign(canvas) : null;
  }, []);

  // Init canvas once.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const canvas = new fabric.Canvas('card-designer-canvas', {
      preserveObjectStacking: true,
      selection: true,
    });
    canvasRef.current = canvas;
    designToFabricObjects(canvas, design);
    appliedRef.current = JSON.stringify(design);

    const fit = () => {
      const cw = container.clientWidth;
      const ch = container.clientHeight;
      const scale = Math.min(cw / CARD_W, ch / CARD_H, 1);
      const dw = Math.round(CARD_W * scale);
      const dh = Math.round(CARD_H * scale);
      canvas.setDimensions({ width: dw, height: dh });
      canvas.setZoom(scale);
      canvas.requestRenderAll();
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(container);

    const syncSelected = () => {
      const sel = canvas.getActiveObject() as any;
      if (sel?.data?.type === 'field') {
        setSelectedField({
          field: sel.data.field,
          x: Math.round(sel.left ?? 0),
          y: Math.round(sel.top ?? 0),
          w: Math.round(sel.width ?? 240),
          h: Math.round(sel.height ?? 32),
          font_size: Math.round(sel.fontSize ?? 24),
          color: (sel.fill as string) ?? '#1A237E',
        });
      } else {
        setSelectedField(null);
      }
    };

    const onModified = () => {
      const state = readState();
      if (state) {
        const prev = appliedRef.current;
        pushHistory(JSON.parse(prev));
        appliedRef.current = JSON.stringify(state);
        onChange(state);
      }
    };

    canvas.on('object:modified', onModified);
    canvas.on('selection:created', syncSelected);
    canvas.on('selection:updated', syncSelected);
    canvas.on('selection:cleared', () => setSelectedField(null));

    return () => {
      ro.disconnect();
      canvas.dispose();
      canvasRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // External load: apply only when the design prop differs from what's on the canvas.
  useEffect(() => {
    const json = JSON.stringify(design);
    if (json !== appliedRef.current) {
      applyState(design, false);
    }
  }, [design, applyState]);

  const addField = (key: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = readState();
    if (state) pushHistory(state);
    const label = STUDENT_FIELDS.find((f) => f.key === key)?.label ?? key;
    const top = state && state.fields.length > 0 ? 100 + state.fields.length * 40 : 100;
    const t = new fabric.Textbox(label, {
      left: 320,
      top,
      width: 360,
      fontSize: 28,
      fill: '#1A237E',
      fontFamily: 'Inter, sans-serif',
    });
    (t as any).data = { type: 'field', field: key };
    canvas.add(t);
    canvas.setActiveObject(t);
    canvas.requestRenderAll();
    const s = readState();
    if (s) {
      appliedRef.current = JSON.stringify(s);
      onChange(s);
    }
  };

  const addPhotoBox = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = readState();
    if (state) pushHistory(state);
    const r = new fabric.Rect({
      left: 40, top: 60, width: 220, height: 280,
      fill: 'rgba(128,128,128,0.15)', stroke: '#9E9E9E', strokeWidth: 1,
    });
    (r as any).data = { type: 'photo' };
    canvas.add(r);
    canvas.setActiveObject(r);
    canvas.requestRenderAll();
    const s = readState();
    if (s) {
      appliedRef.current = JSON.stringify(s);
      onChange(s);
    }
  };

  const undo = () => {
    const canvas = canvasRef.current;
    if (!canvas || pastRef.current.length === 0) return;
    const prev = pastRef.current[pastRef.current.length - 1];
    pastRef.current = pastRef.current.slice(0, -1);
    const cur = readState();
    if (cur) futureRef.current = [...futureRef.current, cur];
    applyState(prev, true);
    setCanRedo(true);
    setCanUndo(pastRef.current.length > 0);
  };

  const redo = () => {
    const canvas = canvasRef.current;
    if (!canvas || futureRef.current.length === 0) return;
    const next = futureRef.current[futureRef.current.length - 1];
    futureRef.current = futureRef.current.slice(0, -1);
    const cur = readState();
    if (cur) pastRef.current = [...pastRef.current, cur];
    applyState(next, true);
    setCanUndo(true);
    setCanRedo(futureRef.current.length > 0);
  };

  const deleteSelected = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const obj = canvas.getActiveObject();
    if (!obj) return;
    const state = readState();
    if (state) pushHistory(state);
    canvas.remove(obj);
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    setSelectedField(null);
    const s = readState();
    if (s) {
      appliedRef.current = JSON.stringify(s);
      onChange(s);
    }
  };

  const updateSelectedField = (patch: Partial<NonNullable<typeof selectedField>>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const obj = canvas.getActiveObject() as any;
    if (!obj || obj?.data?.type !== 'field') return;
    const state = readState();
    if (state) pushHistory(state);
    if (patch.x != null) obj.left = patch.x;
    if (patch.y != null) obj.top = patch.y;
    if (patch.w != null) obj.width = patch.w;
    if (patch.h != null) obj.height = patch.h;
    if (patch.font_size != null) obj.fontSize = patch.font_size;
    if (patch.color != null) obj.fill = patch.color;
    obj.setCoords();
    canvas.requestRenderAll();
    const s = readState();
    if (s) {
      appliedRef.current = JSON.stringify(s);
      onChange(s);
      setSelectedField(s.fields.find((f) => f.field === obj?.data?.field) ?? null);
    }
  };

  const setBackground = (color: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const state = readState();
    if (state) pushHistory(state);
    canvas.backgroundColor = color;
    canvas.requestRenderAll();
    const s = readState();
    if (s) {
      appliedRef.current = JSON.stringify(s);
      onChange(s);
    }
  };

  const selected = selectedField;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
      {/* Toolbar / properties */}
      <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-700">Toolbar</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button onClick={undo} disabled={!canUndo} className="rounded border px-3 py-1.5 text-sm disabled:opacity-40">Undo</button>
            <button onClick={redo} disabled={!canRedo} className="rounded border px-3 py-1.5 text-sm disabled:opacity-40">Redo</button>
            <button onClick={deleteSelected} className="rounded border border-red-200 px-3 py-1.5 text-sm text-red-600">Delete</button>
          </div>
        </div>

        <div>
          <label className="block text-sm text-slate-700">
            Background color
            <input
              type="color"
              className="ml-2 h-8 w-12 cursor-pointer border"
              value={design.background}
              onChange={(e) => setBackground(e.target.value)}
            />
          </label>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700">Add field</label>
          <select
            className="mt-1 w-full rounded border px-2 py-2 text-sm"
            value=""
            onChange={(e) => { if (e.target.value) addField(e.target.value); }}
          >
            <option value="">Select a field…</option>
            {STUDENT_FIELDS.map((f) => (
              <option key={f.key} value={f.key}>{f.label}</option>
            ))}
          </select>
        </div>

        <button onClick={addPhotoBox} className="w-full rounded border px-3 py-2 text-sm">
          Add photo box
        </button>

        {selected && (
          <div className="rounded border border-slate-200 p-3">
            <h3 className="text-sm font-semibold text-slate-700">Field: {selected.field}</h3>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {FIELD_KEYS.map((k) => (
                <label key={k} className="block">
                  <span className="text-xs uppercase text-slate-500">{k}</span>
                  <input
                    type="number"
                    className="mt-1 w-full rounded border px-2 py-1 text-sm"
                    value={selected[k]}
                    onChange={(e) => updateSelectedField({ [k]: Number(e.target.value) || 0 })}
                  />
                </label>
              ))}
              <label className="block">
                <span className="text-xs uppercase text-slate-500">Font size</span>
                <input
                  type="number"
                  className="mt-1 w-full rounded border px-2 py-1 text-sm"
                  value={selected.font_size}
                  onChange={(e) => updateSelectedField({ font_size: Number(e.target.value) || 24 })}
                />
              </label>
              <label className="block">
                <span className="text-xs uppercase text-slate-500">Color</span>
                <input
                  type="color"
                  className="mt-1 h-8 w-full cursor-pointer border"
                  value={selected.color}
                  onChange={(e) => updateSelectedField({ color: e.target.value })}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Drag / resize directly on the card. Coordinates are in the 1050×675 card space.
            </p>
          </div>
        )}
      </div>

      {/* Canvas */}
      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-700">Card canvas</h3>
        <div ref={containerRef} className="mt-2 h-[480px] w-full overflow-hidden">
          <canvas id="card-designer-canvas" />
        </div>
      </div>
    </div>
  );
}
