# Fabric.js Card Designer — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Fabric.js canvas ID-card template designer to the EdumID web console, upgrading the existing `/design-studio` page with direct drag/move/resize editing while keeping the `TemplatePayload` contract unchanged.

**Architecture:** A thin `CardFabricDesigner` client component owns a `fabric.Canvas` (1050×675 logical space). A pure, unit-tested conversion layer (`src/lib/design.ts`) translates between the existing `TemplatePayload` and a plain `CardDesignState`; a fabric-aware sync layer (`src/lib/designCanvas.ts`) maps `CardDesignState` ⇄ fabric objects. The `/design-studio` page keeps its client picker + `api.getTemplate`/`api.saveTemplate` calls and swaps the number-input panel for the canvas.

**Tech Stack:** Next.js 14 (App Router, React 18), `fabric@7` (only new runtime dep), `vitest` (only new dev dep, for the pure conversion layer), Tailwind/M3 console classes.

**Spec:** `docs/superpowers/specs/2026-12-16-fabric-card-designer-design.md`

## Global Constraints

- Only new runtime dependency: `fabric@7`. NO MUI / Radix / shadcn.
- Card coordinate space is fixed: `CARD_W`=1050, `CARD_H`=675 (from `@/lib/api`).
- `TemplatePayload` shape is UNCHANGED: `{ background: string; photo: {x,y,w,h}; fields: FieldSpec[]; qr? }`. Field key must survive a save/load round-trip.
- Fabric touches `window` — the designer must be client-only (`'use client'` + `dynamic(..., { ssr: false })`).
- Styling uses the console's existing Tailwind/M3 classes; no new theme tokens.
- No backend changes; persistence stays on `GET/PUT /clients/:id/template` via `api.getTemplate`/`api.saveTemplate`.

## Review Focus

1. **Null/404 template** — loading a client with no saved template must seed a sensible default design (existing design-studio behavior) and not crash.
2. **Sparse/zeroed payload fields** — a payload with missing `w`/`h`/`font_size`/`color`/`field` must produce safe defaults (`w` 240, `h` 32, `font_size` 24, `color` #1A237E), matching `CardPreview.normalizeDesign`.
3. **Round-trip fidelity** — `payloadToDesign(designToPayload(d))` must preserve field keys and geometry; the `TemplatePayload` the page saves must be byte-compatible with what `CardPreview` already consumes.
4. **SSR/`window`** — a server render of `/design-studio` must not touch `fabric`; `next build` must pass with the designer imported dynamically.
5. **Save guard** — Save must be disabled when no client is selected or not signed in (existing behavior preserved).

---

### Task 1: Add fabric@7 and vitest, verify build

**Files:**
- Modify: `03_SOURCE_CODE/web/package.json` (add `fabric`, dev `vitest`, `test` script)
- Create: `03_SOURCE_CODE/web/vitest.config.ts`

**Interfaces:**
- Produces: a working `pnpm build` and `pnpm test` (vitest) harness for later tasks.

- [ ] **Step 1: Add dependencies and test script**

```bash
cd 03_SOURCE_CODE/web
pnpm add fabric
pnpm add -D vitest
```

Add to `package.json` scripts: `"test": "vitest run"`.

- [ ] **Step 2: Create vitest config**

`vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config';
export default defineConfig({ test: { environment: 'node', include: ['src/**/*.test.ts'] } });
```

- [ ] **Step 3: Verify build and harness**

Run: `pnpm build`
Expected: `next build` completes with no type errors.

Run: `pnpm test`
Expected: vitest reports "No test files found" (harness works, no tests yet).

- [ ] **Step 4: Commit**

```bash
git add package.json pnpm-lock.yaml vitest.config.ts
git commit -m "feat(web): add fabric@7 and vitest harness for card designer"
```

---

### Task 2: Pure conversion layer `src/lib/design.ts` (TDD)

**Files:**
- Create: `03_SOURCE_CODE/web/src/lib/design.ts`
- Test: `03_SOURCE_CODE/web/src/lib/design.test.ts`

**Interfaces:**
- Consumes: `TemplatePayload`, `FieldSpec` from `@/lib/api`.
- Produces:
  - `interface CardDesignState { background: string; photo: { x:number; y:number; w:number; h:number }; fields: FieldSpec[] }`
  - `function defaultDesign(): CardDesignState`
  - `function payloadToDesign(payload: TemplatePayload | null | undefined): CardDesignState`
  - `function designToPayload(state: CardDesignState): TemplatePayload`

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, it, expect } from 'vitest';
import { payloadToDesign, designToPayload, defaultDesign } from './design';
import type { TemplatePayload } from './api';

describe('payloadToDesign', () => {
  it('seeds a default design for null/undefined payload', () => {
    expect(payloadToDesign(null)).toEqual(defaultDesign());
    expect(payloadToDesign(undefined)).toEqual(defaultDesign());
  });
  it('reads background, photo and fields from a payload', () => {
    const p: TemplatePayload = { background: '#112233', photo: { x: 10, y: 20, w: 200, h: 260 }, fields: [{ field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' }] };
    const d = payloadToDesign(p);
    expect(d.background).toBe('#112233');
    expect(d.photo).toEqual({ x: 10, y: 20, w: 200, h: 260 });
    expect(d.fields[0].field).toBe('full_name');
  });
  it('applies safe defaults to sparse field values', () => {
    const d = payloadToDesign({ background: '#fff', photo: { x: 0, y: 0, w: 0, h: 0 }, fields: [{ field: 'roll_no' } as any] });
    expect(d.fields[0].w).toBe(240);
    expect(d.fields[0].h).toBe(32);
    expect(d.fields[0].font_size).toBe(24);
    expect(d.fields[0].color).toBe('#1A237E');
  });
});

describe('designToPayload', () => {
  it('round-trips a design through payloadToDesign', () => {
    const d = { background: '#fff', photo: { x: 40, y: 60, w: 220, h: 280 }, fields: [{ field: 'full_name', x: 320, y: 100, w: 420, h: 40, font_size: 34, color: '#1A237E' }] };
    const rt = payloadToDesign(designToPayload(d));
    expect(rt).toEqual(d);
  });
  it('keeps the field key (data-field) across the round trip', () => {
    const d = defaultDesign();
    d.fields = [{ field: 'admission_no', x: 1, y: 2, w: 100, h: 20, font_size: 18, color: '#333' }];
    expect(payloadToDesign(designToPayload(d)).fields[0].field).toBe('admission_no');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test`
Expected: FAIL — module `./design` not found / functions undefined.

- [ ] **Step 3: Implement `src/lib/design.ts`**

```ts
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
  const inner = (payload as any)?.design ?? payload ?? {};
  const photo = inner.photo ?? {};
  return {
    background: typeof inner.background === 'string' ? inner.background : '#ffffff',
    photo: {
      x: Number(photo.x) || 0, y: Number(photo.y) || 0,
      w: Number(photo.w) || 220, h: Number(photo.h) || 280,
    },
    fields: Array.isArray(inner.fields)
      ? inner.fields.map((f: any) => ({
          field: f.field ?? f.key ?? '',
          x: Number(f.x) || 0, y: Number(f.y) || 0,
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
      field: f.field, x: f.x, y: f.y, w: f.w, h: f.h, font_size: f.font_size, color: f.color,
    })),
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test`
Expected: PASS (all 5 assertions).

- [ ] **Step 5: Commit**

```bash
git add src/lib/design.ts src/lib/design.test.ts
git commit -m "feat(web): pure card-design payload conversion layer"
```

---

### Task 3: Fabric canvas sync + `CardFabricDesigner` component

**Files:**
- Create: `03_SOURCE_CODE/web/src/lib/designCanvas.ts`
- Create: `03_SOURCE_CODE/web/src/components/design/CardFabricDesigner.tsx`

**Interfaces:**
- Consumes: `CardDesignState`, `defaultDesign`, `designToPayload`, `payloadToDesign` from `@/lib/design`; `TemplatePayload`, `FieldSpec` from `@/lib/api`.
- Produces:
  - `designCanvas.ts`: `designToFabricObjects(canvas: fabric.Canvas, state: CardDesignState): void`, `fabricObjectsToDesign(canvas: fabric.Canvas): CardDesignState`, plus `snapshot(canvas): string` / `restore(canvas, json)` for undo/redo.
  - `CardFabricDesigner` props: `{ design: CardDesignState; onChange: (d: CardDesignState) => void }`.
- Note: `src/lib/designCanvas.ts` imports `fabric`; it is NOT unit-tested (needs canvas). Verified via Task 3/4 build + browser.

- [ ] **Step 1: Implement `src/lib/designCanvas.ts`**

```ts
import * as fabric from 'fabric';
import type { CardDesignState } from './design';

export function designToFabricObjects(canvas: fabric.Canvas, state: CardDesignState): void {
  canvas.clear();
  canvas.backgroundColor = state.background;
  // photo box: fabric.Rect with data-type='photo'
  const photo = new fabric.Rect({ left: state.photo.x, top: state.photo.y, width: state.photo.w, height: state.photo.h,
    fill: 'rgba(128,128,128,0.15)', stroke: '#9E9E9E', strokeWidth: 1, selectable: true, data: { type: 'photo' } });
  canvas.add(photo);
  // fields: fabric.Textbox with data-type='field', data-field=key
  for (const f of state.fields) {
    const t = new fabric.Textbox(f.field, { left: f.x, top: f.y, width: f.w ?? 240, fontSize: f.font_size ?? 24,
      fill: f.color ?? '#1A237E', data: { type: 'field', field: f.field } });
    canvas.add(t);
  }
  canvas.requestRenderAll();
}

export function fabricObjectsToDesign(canvas: fabric.Canvas): CardDesignState {
  const objs = canvas.getObjects();
  let photo = { x: 40, y: 60, w: 220, h: 280 };
  const fields: any[] = [];
  for (const o of objs) {
    const d = (o as any).data;
    if (d?.type === 'photo') photo = { x: Math.round(o.left ?? 0), y: Math.round(o.top ?? 0), w: Math.round((o as any).width ?? 220), h: Math.round((o as any).height ?? 280) };
    else if (d?.type === 'field') fields.push({ field: d.field, x: Math.round(o.left ?? 0), y: Math.round(o.top ?? 0), w: Math.round((o as any).width ?? 240), h: Math.round((o as any).height ?? 32), font_size: Math.round((o as any).fontSize ?? 24), color: (o as any).fill ?? '#1A237E' });
  }
  return { background: (canvas.backgroundColor as any) ?? '#ffffff', photo, fields };
}

export function snapshot(canvas: fabric.Canvas): string { return JSON.stringify(canvas.toJSON()); }
export function restore(canvas: fabric.Canvas, json: string): void { canvas.loadFromJSON(JSON.parse(json), () => canvas.requestRenderAll()); }
```

- [ ] **Step 2: Implement `src/components/design/CardFabricDesigner.tsx`**

Client component. Uses a `useRef<fabric.Canvas>`, `useEffect` to init the canvas at 1050×675 scaled to fit (CSS transform wrapper keeps logical coordinates), and:
- toolbar (M3 classes): background color picker, "Add field" dropdown (full_name, roll_no, admission_no, father_name, mother_name, dob), "Add photo box", undo, redo, delete-selected
- selection properties (when a field is selected): x/y/w/h/font_size/color/bold/italic/align
- on `object:modified` → `fabricObjectsToDesign` → `onChange`; undo/redo = capped stack of `snapshot`/`restore`
- initial `useEffect` on `design` → `designToFabricObjects` when the payload changes externally (e.g. load)
- exports default; the page imports it via `dynamic(import('@/components/design/CardFabricDesigner'), { ssr: false })`.

- [ ] **Step 3: Verify typecheck + client-only import**

Run: `pnpm build`
Expected: `next build` passes (no SSR/fabric errors), and the component is bundled as client (`'use client'` + dynamic ssr:false).

- [ ] **Step 4: Commit**

```bash
git add src/lib/designCanvas.ts src/components/design/CardFabricDesigner.tsx
git commit -m "feat(web): fabric canvas card designer component"
```

---

### Task 4: Upgrade `/design-studio` page to use the canvas designer

**Files:**
- Modify: `03_SOURCE_CODE/web/src/app/design-studio/page.tsx` (keep client picker + load/save; replace number-input panel with `CardFabricDesigner`)

**Interfaces:**
- Consumes: `CardFabricDesigner`, `payloadToDesign`/`designToPayload`/`defaultDesign`, existing `api.getTemplate`/`api.saveTemplate`, `CardPreview`, `getToken`.

- [ ] **Step 1: Wire the designer into the page**

- Import `dynamic`; `const CardFabricDesigner = dynamic(() => import('@/components/design/CardFabricDesigner'), { ssr: false })`.
- Replace the "Controls" number-input section with `<CardFabricDesigner design={design} onChange={(d) => { setDesign(d); setDirty(true); }} />`.
- `loadTemplate`: `setDesign(payloadToDesign(t))` (keep 404 → `defaultDesign()` behavior + notice).
- `save`: `api.saveTemplate(token, clientId, designToPayload(design))` (keep version/notice behavior).
- Remove now-unused `updatePhoto`/`updateField`/`addField`/`removeField`/`payloadFromEditable`/`editableFromPayload` (superseded by `design.ts`).

- [ ] **Step 2: Verify build**

Run: `pnpm build`
Expected: `next build` passes; no unused-import/type errors.

- [ ] **Step 3: Verify in a real browser**

Run: `pnpm dev` (background), then drive `http://localhost:3000/design-studio` in a browser: sign in (or confirm the page shows the "Not signed in" gate if no session), select a client, confirm the canvas renders the card, drag a field, save, reload, confirm the move persisted. If the backend is unreachable locally, record the render + typecheck as the verification and note the live backend URL for the user.

- [ ] **Step 4: Commit**

```bash
git add src/app/design-studio/page.tsx
git commit -m "feat(web): upgrade design-studio to fabric canvas card designer"
```

---

## Self-Review

- **Spec coverage:** Goals (canvas editor, 1050×675, direct manipulation, same contract, fabric@7 only, M3) → Tasks 1–4. Non-goals (no AI/CSV/barcode/print/backend) → no task touches them. Anti-goals (contract preservation, no MUI/Radix, client-only) → Global Constraints + Task 2 round-trip test + Task 3 `ssr:false`.
- **Step scan:** Every step is one checkable action (add dep / write test / run / implement / commit). No "TBD" or "handle edge cases" lines.
- **Type consistency:** `CardDesignState`, `payloadToDesign`, `designToPayload`, `designToFabricObjects`, `fabricObjectsToDesign`, `snapshot`/`restore` names match across Tasks 2–4. `TemplatePayload`/`FieldSpec` imported from `@/lib/api` throughout.
- **Review Focus:** (1) null/404 → `defaultDesign` (Task 2 test + Task 4 loadTemplate). (2) sparse fields → defaults (Task 2 test). (3) round-trip fidelity (Task 2 test). (4) SSR → Task 3 `ssr:false` + build. (5) save guard → Task 4 (page keeps `!clientId || !design || saving` disabled state).
- **Proportion:** Plan ~90 lines of spec vs ~330 lines of plan — plan is ~3.5× the spec, driven by the test/code/commit step structure; code blocks are signatures + the one pure algorithm (design.ts body), not a transcript of the component.
