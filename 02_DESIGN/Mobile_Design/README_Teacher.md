# EdumID — Teacher Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Teacher** role of the EdumID mobile app (PRS §15.2).
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` §15 (Android app), §15.2 (Teacher routes),
> §15.3 (mobile API), §14.3 (teacher class scope), and §15.4 (C28 privacy projection).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code and does not commit to the mobile framework. It is **consistent with the Student prototype**
> (same Material You system, same colour engine, same CR80 card) so both map 1:1 onto the approved framework.

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Teacher**
mobile app. It implements every Teacher route from PRS §15.2 with realistic content, working navigation,
dark/light mode and true dynamic colour (HCT seed → tonal palette), all in a single self-contained HTML file.
It shares the **exact** Material 3 stylesheet and the bundled `@material/material-color-utilities` engine with
`student_app_prototype.html`, so the two role apps are pixel-consistent and can be themed with the same seed.

**"Connected with Student as needed"** — the Teacher app links into the student world at every point:
the roster opens a connected student detail (identity + digital ID card + photo + actions), attendance rows
and correction/reprint cards all reference the student, and the digital ID preview reuses the same CR80 card
the Student app shows.

**Files**

| File | Purpose |
| --- | --- |
| `teacher_app_prototype.html` | The entire app, **self-contained**: layout, components, screens, interactions, mock data, and the bundled Material 3 colour engine (shared with the Student prototype) |

**Open it:** double-click `teacher_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (PRS §15.2 Teacher routes)

| Route | Screen | Content |
| --- | --- | --- |
| `/teacher` | Dashboard | Teacher identity hero (name, role, classes, school), stat cards (students in scope, present today, pending corrections, reprints in review), quick actions, today's classes with attendance status, notices |
| `/students` | Roster | Class-scoped roster with search (name/roll/admission), class filter chips, per-student status pills, Add-student FAB; **unassigned teacher sees "No classes assigned"** (BR-046) |
| `/students/:id` | Student detail (connected) | Photo, name/class/roll, status; identification fields with **Admission No. read-only** (BR-041); **C28 privacy banner** (no national ID / income / fee / margin); digital ID card preview (same CR80 card); update photo (1:1), edit authorized fields, request reprint, raise correction, soft delete |
| `/attendance` | Attendance | Class + date selector, per-student Present/Absent toggles, Mark-all-present, bulk save (`POST /api/attendance/bulk`), summary link |
| `/corrections` | Corrections | Two-tier flow (PRS §15.2): student/parent → **teacher endorses** → Principal signs off; teacher-initiated corrections go **straight to Principal**; endorse / send / reject |
| `/reprint-requests` | Reprints | Class-scoped reprint list (BR-050) with status pills, per-student, new-request dialog |

Bottom navigation (5 items, within the M3 limit): **Home · Students · Attendance · Corrections · Reprints`.

---

## 3. Design system

- **Material You (M3)** throughout — identical to the Student prototype: dynamic colour, tonal surfaces,
  shape tokens, 4dp spacing grid, state layers, FAB, chips, switches, snackbar, dialog, navigation bar/rail.
- **Dynamic colour** — colours generated from a **seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline**, exactly like Flutter's `ColorScheme.fromSeed`.
  The seed default `#4F46E5` matches the Student app; changing it re-themes both apps identically.
- **Theme** — light/dark toggle (M3 tone mapping).
- **Type** — Roboto (Material default); M3 type scale.
- **ID card** — 1050×675 CR80 proportions via CSS container queries; navy header, logo, photo, fields,
  QR (signed-token placeholder), signature line, diagonal watermark — reused from the Student app.
- **Icons** — Material Symbols path data (inline SVG, no external dependency).

---

## 4. Responsive behaviour (frame-width driven)

The layout reacts to the **frame width** via CSS container queries, so the "device preset" controls simulate
real breakpoints faithfully (same breakpoints as the Student app).

| Frame width | Layout |
| --- | --- |
| < 600 px | Bottom navigation bar, single column |
| 600–839 px | Navigation rail (left), single column content |
| ≥ 840 px | Navigation rail + 4-column stat cards + 4-column quick actions + two-column (classes / notices); roster splits into two columns |

**Reviewer controls** (floating palette button, top-right):
- **Device**: Fill / Phone (400 px) / Tablet (834 px)
- **Theme**: Light / Dark
- **Dynamic colour seed**: 8 presets (re-themes the whole app, light + dark)

---

## 5. Teacher rules encoded in the UI (from the approved PRS / business rules)

| Rule | Encoded as |
| --- | --- |
| BR-046 / PRS §14.3 | Unassigned teacher → empty roster + "No classes assigned. Contact the School Administrator."; no Add-student FAB |
| BR-041 | Admission No. shown **read-only** on the detail + edit dialog; save snackbar states it is unchanged |
| C28 / BR-049 | Privacy banner: national ID, income, fee balance, vendor margin never shown (server DTO projection) |
| BR-047 / C24 | Add student only into an assigned class (dialog class select is limited to assigned classes) |
| BR-050 | Reprints only for assigned-class students (dialog student list is the scoped roster) |
| PRS §14.3 | Two-tier correction flow; teacher-initiated corrections skip teacher endorsement → Principal |
| BR-045 | Photos editable until Verify & Lock (photo dialog note) |
| C6 / C33 | Soft delete keeps audit, erases photo; confirm dialog states this |
| PRS §15.1 / C42 | Login screen notes rooted devices are blocked (shared posture) |

---

## 6. Mapping to the real app (when the framework is approved)

- **Flutter (ADR-002 proposal)**: `ColorScheme.fromSeed(seedColor)` reproduces these exact palettes; M3
  components map directly; the screen → widget mapping is 1:1 with the routes above. The Student and Teacher
  apps share the same theme, shell and CR80 card widget.
- **API contract**: every interactive action corresponds to a PRS §15.3 mobile endpoint — `GET /api/teacher/dashboard`,
  `GET /api/teacher/students` (returns `[]` when unassigned), `POST /api/students/upload-profile-photo`,
  `GET/POST /api/attendance/bulk` + `GET /api/attendance/summary`, `GET/POST/PUT /api/corrections`,
  `GET/POST /api/reprints` (class-scoped), `GET/POST /api/notices`, `GET /api/notifications`.
- **Security/privacy**: C42 rooted-device block, C28 server-side DTO projection (fields absent from the Teacher
  view), soft delete (C6/C33), no real student data used — all mock data.

---

## 7. Verification performed

Rendered in real Chromium and **functionally verified** (DOM + visual):

- All 6 screens render and navigate; 5-item bottom nav on phone, rail on tablet/fill.
- Roster: 10 students; search "diya" → 1; class filter 10B → 3.
- Connected student detail: admission read-only (BR-041), C28 privacy banner, back nav; digital ID preview
  dialog opens showing the watermarked CR80 card.
- Attendance: 7 rows for 10A; Present/Absent toggles work; Mark-all → "7/7 present"; Save → bulk stub.
- Corrections: 4 cards; Endorse → "Endorsed CR-2201 · now with Principal"; pending pill 2 → 1.
- Reprints: 3 → dialog → submit → 4, "Reprint request submitted".
- Add student (dialog → +1), edit (save, admission unchanged), photo upload (1:1 stub), soft delete (→ −1).
- Unassigned teacher → "No classes assigned" empty state, no FAB.
- Light/dark (background `#fffbff` → `#1c1b1f`), seed re-theme (`#0D9488` → primary `#52dbcb`), all M3 roles resolve.
- No fatal JS errors; combined script passes `node --check`.

---

## 8. Open items (do not build on these until approved)

- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- ADR-002 and the framework decision also gate the shared shell/card refactor across Student + Teacher.
- M3 `surface-container*` roles derived from the tonal palette (the bundled 0.3.0 engine exposes base roles only;
  container roles use the standard M3 tone mapping — matches Flutter default surface behaviour).
