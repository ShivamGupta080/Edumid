# Student ID-Card Workflow — Web Console Enhancement Reference

Shared contract for adding the **Student ID-card workflow** (Readdy spec reconciliation)
into every EdumID Web_Console role app. Each role app already has a design system
(`assets/console.css` tokens + `assets/console.js` `ic()`/`W_*`) and its own role prefix.
This doc is the SINGLE source for what to add and what each role may see (PRS).

Read `D:\EDUMID\02_DESIGN\Web_Console\DESIGN_SPEC.md` first (shell, namespacing, layout-bug fixes).

## 1. Why this exists
Web consoles currently show students only as directory rows / aggregate counts.
The approved ID-card workflow spec (from the Readdy UI workflow, reconciled to PRS)
needs a consistent per-student **card-production journey** visible to the roles that
own that journey. This is an ENHANCEMENT pass, not a rebuild: preserve every existing
route, drill chain, Back, breadcrumb, modal, theme toggle and both layout-bug CSS fixes.

## 2. The 7 physical card stages (production/logistics only)
Render as a horizontal stepper (desktop) / vertical timeline (<820px). A stage a card
does not need is SKIPPED (PRS §5.2) — missing stage is correct, not a bug.

| # | Stage id | Label | Typical actor (informational) |
|---|----------|-------|-------------------------------|
| 1 | ready      | Ready / Not Sent          | School |
| 2 | sent       | Sent for Print            | School |
| 3 | printing   | Printing Started          | Production Manager (only PM starts print, C13) |
| 4 | done       | Printing Done             | Production Manager |
| 5 | transit    | Packed & In Transit       | PM / dispatch |
| 6 | delivered  | Delivered by Vendor       | Vendor |
| 7 | received   | Received at School        | Principal / authorised school user (C26) |

Rules (must be visible in UI copy):
- **Delivered ≠ complete.** Journey completes only at Received at School.
- **Sent for Print ≠ Printing Started** (two separate events).
- Profile-completeness (data fields) is SEPARATE from print-readiness (proof/order approved).

## 3. Append-only event history
Each student carries an append-only event list: `{ stage|event, label, when, by, note? }`.
Profile edits / photo changes are EVENTS, not stages. Never overwrite history.
Render newest-first in the student detail. Show `by` (role) + timestamp `27 Nov 2026 · 10:30 AM`.

## 4. PRS role-scope matrix (what each console may show) — BINDING
Source: PRS §9, C28, C73, §5.1. A field not granted = do NOT render it. Server-side
enforcement is the real boundary; UI reflects the grant. Demo data = no real PII.

| Console (prefix) | Student route exists? | Scope per PRS | Fields allowed | Actions allowed |
|------------------|----------------------|---------------|----------------|-----------------|
| super_admin (SA_) | yes (`_screenStudents`) | Whole platform | Aggregate + identifiers, minimal PII, permanent-delete approval | View, approve permanent delete (type-to-confirm admission no), audit |
| admin (AD_) | yes (`_screenStudents`) | Platform ops, own scope | Aggregate + identifiers, minimal PII | View, escalate |
| vendor (VN_) | yes (`students` "Students & Photos") | Own clients, ownership bounds (C28) | adm, name, class/sec, roll, photo-status, proof, card stage, parent name — NO parent phone/address/DOB | View, request recapture, correction queue, soft-delete (own scope), dispatch |
| sub_vendor (SV_) | yes (`students` + `Student detail`) | Own clients only (C11/C28) | id, class, school, roll, cap, comp, ai, corr, st + card stage — NO parent PII | View, capture, correction |
| production_manager (PM_) | NO student route | Assigned vendors only; NO finance; student PII minimal (C73) | Batch-level counts + per-card stage + adm + name + class ONLY — NO parent/DOB/address | Move stage (start print, done, dispatch), record courier — NOT receive (C26) |
| staff_designer (STF_) | NO student route | Designer/Pre-Press, web only (C73) | adm, name, class, photo-status, proof — production fields only | View photo/proof readiness |
| staff_dataclerk (STF_) | NO student route | Data Clerk, web only (C73) | adm, name, class, roll, photo-status, card stage, correction | Capture/correct data (own scope) |
| staff_operator (STF_) | NO student route | Machine Operator, web/tablet (C73) | Batch + stage + adm + name ONLY (minimal) | Update assigned stage only (C45) |
| staff_accountant (STF_) | NO student route | Accountant, web only (C73) | MINIMUM identifiers for billing only (adm, name, class, qty) — NO photo/DOB/parent (C28) | View counts for billing |

School-side roles (Principal/Teacher/Staff-mobile) own "Mark Received" and live in the
school app, NOT the web console. Web consoles must NOT offer "Mark Received" — render it
as a locked/informational step ("Confirmed in school app") where the received stage shows.

## 5. What to ADD per console
1. If a student route/screen already exists: enhance it.
   - Add a **Card stage** column/chip to the directory (7-stage current stage).
   - Add a **profile-completeness** indicator (data fields complete %) separate from print-readiness.
   - Add drill-down **Student detail** (or enhance existing SV one) with:
     a) identity header, b) current card stage stepper, c) profile fields (scope-filtered),
     d) parent info (only if role allowed), e) print/dispatch info, f) append-only timeline.
   - Respect §4 scope — filter fields by role.
2. If NO student route (PM_, STF_): add ONE new sidebar route `students` in the
   Production/operational group with a scoped student/card view + detail drill-down,
   using the SAME components (`.card`, `.table.data`, `.chip`, `.progress`, `.stepper`).
   Keep it consistent with that console's existing route array + drill scheme.

## 6. Stepper component (add to the console's own `<style>`, prefix-safe)
Use existing tokens (`--elev-*`, `--expr-radius-*`, success/warn/danger/info tones).
Stepper: flex row of 7 nodes, done=success check, current=accent ring, pending=muted,
skipped=dashed muted. Vertical timeline <820px. Ensure `min-width:0` on flex children
(layout-bug #1) so 390px does not h-scroll.

## 7. Naming / safety
- Prefix every new identifier with the console's role prefix (VN_/SV_/PM_/STF_/SA_/AD_).
- Never redeclare `ic`, `ICONS`, `W_*`.
- Additive only. Do not rename existing routes/ids. PRESERVE list = all routes, drill
  chain + Back, breadcrumb, modals, theme toggle, both layout-bug CSS fixes.
- After edit: extract all `<script>`, `node --check` (NATIVE `C:/...` path), serve
  `python3 -m http.server <port>` from `Web_Console/`, crawl EVERY sidebar route,
  assert `#view` non-blank + no `undefined`/`NaN` + hScroll false at 390px.

## 8. Demo data rule
Add realistic INDIAN demo students with demo card-stage + event history (no real PII).
Match the console's existing data shape (see VN_STUDENTS / SV_STUDENTS above).
