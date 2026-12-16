# Fabric.js Card Designer for EdumID Web Console — Design Doc

**Date:** 2026-12-16
**Status:** Draft — awaiting approval
**Target:** `D:\EDUMID\03_SOURCE_CODE\web` (Next.js 14 web console)

## Intent & Why

EdumID's `/design-studio` page currently edits an ID-card template via **number inputs**
(background color, photo box x/y/w/h, field x/y/w/h/font_size/color) with a static
`CardPreview` on the side. The user wants the **direct-manipulation canvas capability**
of the saasapp `DesignerStudio` (Fabric.js) brought into EdumID for **ID card design**:
drag/move/resize photo box and text fields directly on the card.

Decision (user): integrate into the Next.js web console as a `/design-studio` route,
using the **ID-card-essential subset** of DesignerStudio.

## Goals

- Fabric.js canvas editor at `/design-studio` (upgrade in place, same URL & contract)
- Canvas renders the fixed **1050×675** card space (matches `CARD_W`/`CARD_H` and `CardPreview`)
- Direct manipulation: add / move / resize / delete **photo box** and **text fields** on canvas;
  background color; undo / redo; delete-selected
- Load existing template via `api.getTemplate(token, clientId)`; save via
  `api.saveTemplate(token, clientId, TemplatePayload)` — **unchanged contract**
- Minimal dependency: add `fabric@7` only
- Styling: existing web-console **M3 / Tailwind** classes (NO MUI / Radix / shadcn)

## Non-Goals (explicitly out)

- No AI modals (photo editor / background remove / crop)
- No CSV / variable-data binding panel
- No barcode / QR generation UI (QR already lives in the payload via `CardPreview`)
- No shape gallery beyond basics (rect / circle / line / star)
- No production / print-workflow integration — the existing
  `public/design-library/design_studio.js` print engine stays untouched
- No backend changes — reuse `GET/PUT /clients/:id/template`

## Anti-Goals (failure = don't ship)

- Breaking the existing `/design-studio` save/load contract or `TemplatePayload` shape
  (other consumers: client workspace, CardPreview, `normalizeDesign`)
- Pulling MUI / Radix / shadcn into the console (theme clash + dependency bloat)
- SSR breakage: Fabric touches `window` → the designer must be client-only
  (`'use client'` + `dynamic(..., { ssr: false })`)

## Approaches Considered

- **A — Full port of saasapp DesignerStudio as-is.** FabricCanvas.tsx (182 KB) +
  PropertiesPanel + ElementsPanel + ShapesGallery + AI modals + MUI/Radix/shadcn + saasapp
  backend-API mapping. *Rejected:* ~10K lines, heavy dependency tree, M3/visual clash,
  and most features (variable rendering, masks, SVG, word-wrap modes, CSV, production)
  are irrelevant to a fixed 1050×675 card.
- **B — ID-card-essential subset** (chosen by user). *Sub-decision (my engineering call):*
  do **not** import the coupled `FabricCanvas.tsx` (30+ method imperative handle that
  drags in `fabricUtils` (123) + `alignmentUtils` (269) + `variableRendering` (1009) +
  `AlignmentGuides` — ~1,400 lines of saasapp-specific logic). Instead write a focused
  `CardFabricDesigner` in the web console that uses `fabric@7` **directly** against the
  1050×675 `TemplatePayload` contract, borrowing DesignerStudio's *patterns*
  (object model, selection, properties) but not its code. *Reason:* importing the coupled
  stack into Next.js is high-risk/high-coupling for features card design doesn't need.

## The How (decided)

1. Add `fabric@7` to `03_SOURCE_CODE/web` via `pnpm add fabric`
2. New client component `src/components/design/CardFabricDesigner.tsx`
3. Upgrade `src/app/design-studio/page.tsx`: keep client picker + load/save via `api`,
   replace the number-input control panel with the Fabric canvas + a slim M3 toolbar
4. Canvas: `fabric.Canvas` at 1050×675 (scaled to fit container); background rect,
   photo box (labeled rect), text fields as `fabric.Textbox` with `data-field` = student
   field key; placeholder text = field label
5. Toolbar (M3): add field (dropdown of student fields), add photo box, background color,
   undo, redo, delete selected
6. Properties (selection-driven): x / y / w / h / font_size / color / bold / italic / align
7. Persistence: canvas objects ⇄ `TemplatePayload` `{background, photo{x,y,w,h}, fields[]}`
   via `api.saveTemplate` / `api.getTemplate` (field key + geometry on each object)
8. Client-only: `'use client'`, dynamic import `ssr:false`; page already auths via `getToken`

## What's Left to the Builder

- Exact student-field list for the "add field" dropdown (from `Student` fields in `api.ts`
  + design-studio defaults: full_name, roll_no, admission_no, father_name, mother_name, dob…)
- Undo/redo mechanism (recommended: simple stack of `canvas.toJSON()` snapshots, capped)
- Photo box representation (recommended: `fabric.Rect` + non-editable label)
- Canvas fit-to-container scaling (recommended: CSS scale wrapper, keep 1050×675 logical space)
- Whether to keep `CardPreview` beside the canvas (recommended: yes — it previews with a
  real student's data, the canvas shows the editable template)
