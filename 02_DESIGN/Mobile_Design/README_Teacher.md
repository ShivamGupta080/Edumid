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
mobile app. It covers the full **Teacher functional spec (sections A–J)** with realistic content, working
navigation, dark/light mode and true dynamic colour (HCT seed → tonal palette), all in a single
self-contained HTML file. It shares the **exact** Material 3 stylesheet and the bundled
`@material/material-color-utilities` engine with `student_app_prototype.html`, so the two role apps are
pixel-consistent and can be themed with the same seed.

**"Connected with Student as needed"** — the Teacher app links into the student world at every point:
the roster opens a connected student detail (identity + digital ID card + photo + actions), attendance rows
reference each student, and the digital ID preview reuses the same CR80 card the Student app shows.

**Files**

| File | Purpose |
| --- | --- |
| `teacher_app_prototype.html` | The entire app, **self-contained**: layout, components, all A–J screens, interactions, mock data, and the bundled Material 3 colour engine (shared with the Student prototype) |

**Open it:** double-click `teacher_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (Teacher functional spec sections A–J)

Bottom navigation (5 items, within the M3 limit): **Home · Classes · Students · Attendance · More**.
The **More** menu holds the remaining destinations (Verify, Proof, Timetable, Notifications, Profile).

| Spec | Screen | Content |
| --- | --- | --- |
| **A** | **Home / Dashboard** (`/teacher`) | Teacher photo, name, employee ID, school; stat cards (today's classes, assigned students, attendance pending, proof review pending); today's timetable; notifications preview; quick actions — **Take Attendance · View Students · Verify Students · Review Proof** |
| **B** | **Profile** (More) | Personal details (name, photo, gender, DOB, mobile, alt mobile, email, address, PIN, emergency contact + name + relation); employment details (employee ID, school, campus, designation, department, employment type, joining date, status); assignments (classes, sections, subjects, class-teacher, session). Note: assignments controlled by authorized school/vendor management |
| **C** | **Assigned Classes** | Class tiles: class, section, total students, attendance / photo / data-verification / proof status, class teacher, subject teacher; per-class actions — Open Class · Student List · Take Attendance · Verify Data · Review Proof |
| **D** | **Student List** | Class-scoped roster: circular photo, name, admission no., class, section, roll, data/photo/proof status; search (name/admission/roll); filter chips; **unassigned teacher sees "No classes assigned"** (BR-046) |
| **E** | **Student Detail** (connected) | Photo, name, admission (class/section/roll), data+photo+proof pills; student fields (DOB, gender, blood group if permitted, mobile if applicable, address if permitted); guardian fields; academic fields; **permission matrix** (view / edit restricted / change admission ✗ / verify data / verify proof / approve final proof ✗ unless delegated / request correction / soft-delete / permanent delete ✗); **C28 privacy banner**; digital ID preview (CR80); 1:1 photo upload; edit fields; soft delete |
| **F** | **Attendance** | Header (date, class, section, subject, period, total, status); 4-state marking — **Present / Absent / Leave / Late**; Mark All Present · Mark All Absent · Reset · Save Draft · Submit · Correction Request; live P/A/L/Late summary; after submit changes restricted & audited |
| **G** | **Verify Students** (More) | Per-student data-completeness progress %; review sections (personal, guardian, address, academic); remarks; Verify · Request Correction · Save Review · Next/Previous; verification queue; workflow note (Collected → Review → Verify → Verified; correction returns for changes) |
| **H** | **Proof Review** (More) | Per-proof card with version, class, the **CR80 card preview** (navy header, photo, fields, signed-QR placeholder), review data/photo/QR; Open · Approve · Reject · Request Correction. Limited to assigned classes; final approval stays with Principal / delegated approver (C36) |
| **I** | **Timetable** (More) | Day chips (Mon–Fri); period rows with start–end time, class, section, subject, room |
| **J** | **Notifications** (More) | Attendance reminders, submission status, verification reminders, proof-review assignments, class-assignment changes, announcements, timetable updates, correction requests, urgent alerts; unread markers + mark-read |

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
- **Namespacing** — every top-level JS identifier is `T_`-prefixed. The bundled colour engine exports nearly
  every single letter as a global, so an unprefixed name (e.g. `const S`) collides and **silently blanks the
  whole app**. The MCU+app concatenation is `node --check`ed to catch this before shipping.

---

## 4. Responsive behaviour (frame-width driven)

The layout reacts to the **frame width** via CSS container queries, so the "device preset" controls simulate
real breakpoints faithfully (same breakpoints as the Student app).

| Frame width | Layout |
| --- | --- |
| < 600 px | Bottom navigation bar, single column |
| 600–839 px | Navigation rail (left), single column content |
| ≥ 840 px | Navigation rail + 4-column stat cards + 4-column quick actions + two-column (timetable / notices); class tiles and roster split into two columns |

**Reviewer controls** (floating palette button, top-right):
- **Device**: Fill / Phone (400 px) / Tablet (834 px)
- **Theme**: Light / Dark
- **Dynamic colour seed**: 8 presets (re-themes the whole app, light + dark)

---

## 5. Teacher rules encoded in the UI (from the approved PRS / business rules)

| Rule | Encoded as |
| --- | --- |
| BR-046 / PRS §14.3 | Unassigned teacher → empty roster + "No classes assigned. Contact the School Administrator."; no Add-student FAB. Classes / timetable / attendance all scoped to the assigned classes |
| BR-041 | Admission No. **read-only** on the detail + edit dialog; permission matrix marks "Change admission number → Not permitted"; save snackbar states it is unchanged |
| C28 / BR-049 | Privacy banner on student detail: national ID, income, fee balance, vendor margin never shown (server DTO projection) |
| BR-047 / C24 | Add student only into an assigned class (dialog class select limited to assigned classes) |
| C36 | Proof review limited to assigned classes; "Approve final school proof → Not permitted (only if delegated)"; approving routes to Principal |
| Attendance (F) | 4-state marking, Save Draft vs Submit, post-submit changes restricted & audited, Correction Request uses the authorized workflow |
| BR-045 | Photos editable until Verify & Lock (photo dialog note) |
| C6 / C33 | Soft delete keeps audit, erases photo; confirm dialog states this; "Permanent delete → Not permitted" |
| C42 / PRS §15.1 | Rooted devices blocked (shared posture) |

---

## 6. Mapping to the real app (when the framework is approved)

- **Flutter (ADR-002 proposal)**: `ColorScheme.fromSeed(seedColor)` reproduces these exact palettes; M3
  components map directly; the screen → widget mapping is 1:1 with the routes above. The Student and Teacher
  apps share the same theme, shell and CR80 card widget.
- **API contract**: every interactive action corresponds to a PRS §15.3 mobile endpoint — `GET /api/teacher/dashboard`,
  `GET /api/teacher/students` (returns `[]` when unassigned), `POST /api/students/upload-profile-photo`,
  `GET/POST /api/attendance/bulk` + `GET /api/attendance/summary`, `GET/POST/PUT /api/corrections`,
  `GET/POST /api/reprints`, teacher verify + proof-review endpoints, `GET /api/notifications`.
- **Security/privacy**: C42 rooted-device block, C28 server-side DTO projection (fields absent from the Teacher
  view), soft delete (C6/C33), C36 delegated proof approval, no real student data used — all mock data.

---

## 6.5 UX polish pass (detail + ease-of-use)

A second pass deepened usability on top of the A–J build while **keeping the Material You system** (the generic
"swap Roboto for a trendy font / purple gradient" advice was deliberately **not** adopted — it conflicts with
`09_DESIGN_STANDARDS` §15.1). What it added:

- **Accessibility**: visible `:focus-visible` rings on every control; `role="progressbar"` + `aria-valuenow`;
  `aria-label` / `role="button"` on tappable cards and roster rows; **Enter/Space** activation for card buttons;
  touch targets bumped to **44–48dp**.
- **Dashboard (A)**: time-based greeting, live date, a **day-progress bar** ("2/2 classes · attendance pending"),
  and the **stat cards are now tappable** (deep-link to Attendance / Students / Proof).
- **Student list (D)**: **status dots** (Data · Photo · Proof) for fast scanning; a **search-clear (✕)** button;
  an empty state with a **"Clear search" CTA**; keyboard-focusable rows.
- **Student detail (E)**: guardian/Father/Mother mobiles are **tappable `tel:` links**; a **sticky bottom action
  bar** keeps the primary **"Verify data"** CTA always reachable.
- **Attendance (F)**: live **"x of y marked · z left"** progress; the actions moved into a **sticky bottom bar**;
  Submit is **disabled with a reason** until ≥1 student is marked; submitting offers **Undo** (restores marks +
  Pending status) — no more fear of an irreversible-looking submit.
- **Verify (G)**: a **step indicator** Personal → Guardian → Address → Academic → Review reflecting completeness.
- **Timetable (I)**: a **"Now"** highlight on the current period + italic free periods.
- **Notifications (J)**: **"Mark all read"** (header flips to "All read") + a "Today" group header.

Detail: `07_AI_AGENTS/Reports/Phase1/03_Teacher_UX_Polish_Report.md`.

---

## 7. Verification performed

Rendered in real Chromium and **functionally verified** (DOM + visual):

- All **10 screens** render and navigate: Home, Classes, Students, Student Detail, Attendance, Verify,
  Proof Review, Timetable, Notifications, Profile — plus the More menu. 5-item bottom nav on phone, rail on
  tablet/fill; every More sub-screen reaches its correct title.
- Dashboard (A): hero, 4 stat cards, today's timetable (4 periods), 4 quick actions.
- Classes (C): 2 tiles (10A/10B) with 5 action chips each.
- Roster (D): 10 students; class filter 10B → 3; search + filter chips.
- Student detail (E): 4 sections (student / guardian / academic / permissions), 10-row permission matrix,
  C28 privacy banner, **admission read-only (BR-041)**; digital ID preview dialog shows the watermarked CR80 card.
- Attendance (F): 7 rows, **4 state buttons each (P/A/Leave/Late)**, live counts, Mark-all + Submit → "submitted,
  restricted & audited".
- Verify (G): completeness % + progress bar, queue (4), Verify action works.
- Proof review (H): 3 cards each with a mini CR80 card preview; Approve → "sent to Principal (C36)".
- Light/dark (background `#fffbff` → `#1c1b1f`), seed re-theme, all M3 roles resolve.
- **Layout integrity**: navbar never overlaps content (main bottom = nav top, gap 0), no horizontal overflow,
  `.main` scrolls correctly with the nav pinned.
- No fatal JS errors; MCU+app concatenation passes `node --check`; 0 top-level identifier collisions.

---

## 8. Open items (do not build on these until approved)

- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- ADR-002 and the framework decision also gate the shared shell/card refactor across Student + Teacher.
- M3 `surface-container*` roles derived from the tonal palette (the bundled 0.3.0 engine exposes base roles only;
  container roles use the standard M3 tone mapping — matches Flutter default surface behaviour).
