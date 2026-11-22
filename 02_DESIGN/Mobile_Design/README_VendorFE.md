# EdumID — Vendor Field Executive Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Vendor Field Executive / Field Photographer / Data Collector** role of the
> EdumID mobile app — the **Vendor Staff mobile UI/UX spec (§7.1, sections A–J)**. The Field Executive is a
> **vendor-side, mobile-only** role (C15, C35, C73): restricted to **assigned schools and projects** within the
> assigned vendor and project scope.
> Authoritative sources: the attached **Vendor Staff — Mobile UI/UX** spec (A–J), `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md`
> §15 (Android app), C15 / C35 / C73 (role & device matrix, Field Executive/Staff separation), C43 (offline data
> collection), C28 (privacy projection), §15.1 (scope), §15.3 (mobile API), §18.1 (tenancy/access rules).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code and does not commit to the mobile framework. It is **consistent with the Student / Teacher /
> Principal / Driver prototypes** (same Material You system, same bundled colour engine) so all roles map 1:1
> onto the approved framework.

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Vendor Field
Executive** mobile app. It implements the full **Vendor Staff spec §7.1 (sections A–J)** — field-executive
dashboard, profile, assigned schools, school detail, student collection list, the collection form (basic /
guardian / address), photo capture with asynchronous AI quality checks, collection completion, field
notifications, and the role restrictions — with realistic mock content, working navigation, dark/light mode and
true dynamic colour (HCT seed → tonal palette), all in a single self-contained HTML file. It shares the **exact**
Material 3 stylesheet and the bundled `@material/material-color-utilities` engine with `driver_app_prototype.html`,
so the role apps are pixel-consistent and can be themed with the same seed.

**"Connected to the approved PRS"** — the Field Executive is a **vendor-side, mobile-only** role: assigned
schools/projects only (C35), mobile-only device (C15/C73), offline-first collection with server-confirmed sync
(C43), privacy projection (C28: contact numbers masked, no financial/vendor-margin data, no proof/payment/print/
delete/hierarchy access), and the server always re-validates vendor + school + project scope (AGENTS.md §2, PRS
§15.1).

**Files**

| File | Purpose |
| --- | --- |
| `vendor_fe_app_prototype.html` | The entire app, **self-contained**: layout, components, all A–J screens, interactions, mock data, and the bundled Material 3 colour engine (shared with the other role prototypes) |

**Open it:** double-click `vendor_fe_app_prototype.html` (needs no server, no internet, no sibling files).

**Sibling role prototypes (same design system):** `student_app_prototype.html` (README.md),
`teacher_app_prototype.html` (README_Teacher.md), `principal_app_prototype.html` (README_Principal.md) and
`driver_app_prototype.html` (README_Driver.md).

---

## 2. Screens (Vendor Staff spec §7.1, sections A–J)

Bottom navigation (5 items, within the M3 limit): **Home · Schools · Students · Alerts · More**.

| Screen | Spec | Content |
| --- | --- | --- |
| Login | §15.1 | Vendor code + mobile/email + password, rooted-device notice (C42), server-scope note |
| Verify OTP | §15.1 | 6-digit OTP boxes, auto-advance, resend timer |
| Home (dashboard) | **A** | Staff hero (photo, name, Staff ID, vendor + role chips), 3 stats (Assigned Schools, Pending Students, Completed Projects), Today's Assignment (school, project, pending count, deadline, progress bar), Quick Actions (My Schools · Start Collection · Pending Students · Sync Data), notifications preview, C35/C73 restriction banner |
| Profile | **B** | Personal info (name, photo, mobile + alternate **masked**, email, gender, DOB, address), Emergency contact (name, masked number, relation), Employment info (Staff ID, Vendor, Role = Field Executive, joining date, employment status, assigned schools/projects, account status), C28 privacy note |
| Assigned schools | **C** | Assigned-school cards (name, code, session, project, project-status pill, pending/done counts); assigned-only note (C35) |
| School detail | **C** | School info (code, address, contact person, contact mobile **permission-controlled/masked**, session, assigned date, deadline), project block (name, status, assigned/pending/completed, progress), actions: View student list · Start/Resume collection |
| Student collection list | **D** | Search (name / admission number), filters (class chips + collection-status chips), rows: photo thumb, name, admission no., class-section, roll, collection + photo + sync status pills |
| Student collection form | **E** | Tabs: Basic details (name*, admission*, class*, section*, roll, gender, DOB, blood group, session*, student mobile) · Guardian (father/guardian name + mobile, mother/guardian name + mobile, other guardian + relationship + mobile, emergency contact) · Address (house, street, locality, landmark, village/town, city, district, state, PIN). Controls: Save Draft · Capture/Retake Photo · Submit · Previous/Next · Reset · Search · Sync. Validation note (required, format, duplicate admission no.) |
| Photo capture | **F** | 1:1 frame with student identity tag, Capture / Gallery (if permitted), AI quality checks (face, blur, brightness, background — asynchronous), crop-1:1 + face-positioning note, Save & Upload, retake |
| Collection completion | **H** | Data-completion %, photo/data/submission/sync statuses, submitted timestamp, collected-by, 4-step collection flow |
| Notifications | **I** | New school/project assignment, deadline, reminder, data/photo correction requested, sync failed, project completed, assignment removed |
| More | **J** | Allowed: Profile · Notifications · Assigned schools · Preferences (notifications, biometric) · Vendor info · Sign out. **Restricted (locked, C35/C73):** Proof approval · Payment records · Finance & billing · Print orders · Student deletion · Vendor hierarchy management |

---

## 3. Design system

- **Material You (M3)** throughout: dynamic colour, tonal surfaces, shape tokens, 4dp spacing grid, state layers,
  chips, switches, snackbar, dialog, navigation bar/rail.
- **Dynamic colour** — colours generated from a seed via the official HCT engine (`themeFromSourceColor` →
  `SchemeTonalSpot`) **bundled inline**, exactly like Flutter's `ColorScheme.fromSeed`. Light and dark schemes are
  both derived; the reviewer can change the seed (8 presets) to preview the whole app re-themed. Default seed
  `#0F766E` (teal) — distinct from the Driver (indigo) and Student/Teacher/Principal seeds.
- **Responsive** — container-query driven on `#app`: phone (single column, bottom nav) ⇄ tablet/wide (navigation
  rail, ≥600px) ⇄ wider grid (≥840px). Verify at 390×844 (phone), 834×1112 (tablet) and fill/wide.

---

## 4. Role rules encoded (per the spec + PRS)

| Rule | Encoded as |
| --- | --- |
| Mobile-only role (C15, C73) | App is phone-first; Designer/Pre-Press and Accountant/Billing are web-only and not in this app |
| Assigned schools & projects only (C35) | Schools list shows only the 3 assigned; no unassigned/sibling-vendor data anywhere |
| No proof approval | Locked "Proof approval" item in More (C35) |
| No payment / finance | Locked "Payment records" + "Finance & billing" in More |
| No print orders | Locked "Print orders" in More |
| No student deletion | Locked "Student deletion" in More (soft-delete is school-side, C6) |
| No vendor hierarchy | Locked "Vendor hierarchy management" in More |
| Contact mobile permission-controlled (C28) | School contact mobile shown masked + "(permission-controlled)"; staff mobiles masked |
| Photo 1:1 crop + AI checks (spec F) | Capture screen fixed 1:1, AI checks (face/blur/brightness/background), async note, original preserved |
| Offline collection + server-confirmed sync (C43) | Save Draft (unique offline ID note), Sync action, local-copy-removed-after-confirm note |
| Template-driven fields (spec E) | Only template fields rendered (basic/guardian/address); no unnecessary personal data |
| Server-side scope validation (§15.1, AGENTS §2) | Login banner: vendor/school scope re-validated server-side; headers are hints only |

---

## 5. Flutter / implementation mapping

| Prototype surface | Real app (post ADR-002 approval) |
| --- | --- |
| Single self-contained HTML | Flutter app; each `data-screen` → a route/`Widget` |
| `V_state.screen` + `V_screenFor()` | `Navigator` + a per-role `Screen` widget per route |
| `V_collect` form object | A form `StatefulWidget` bound to the collection template |
| Mock data (no real student data) | API DTOs from the PRS §15.3 mobile contract |
| Snackbar / dialog / chips / switches | Material `SnackBar`, `AlertDialog`, `Chip`, `Switch` |
| HCT seed → `SchemeTonalSpot` | Flutter `ColorScheme.fromSeed` (same algorithm) |

---

## 6. Verification summary (browser harness, Chromium)

- All 12 screens render and navigate (bottom nav + rail + More sub-screens with back).
- Collection workflow end-to-end: school → student list → open pending student (routes to capture) → Capture →
  Run AI checks (4/4 pass) → Save & Upload (photo → Captured) → Submit (data → Complete, collect → Completed) →
  Completion screen (90% — photo+data complete, sync still pending, which is the correct state) → Next student.
- Search "meera" → 1 row; class/status filters update the list; state persists across navigation.
- Login → OTP (6 boxes, auto-advance) → verify → home; logout → login.
- Dark/light theme: `--md-surface` / `--md-primary` (and all 37 M3 roles) resolve to non-empty values in both.
- Seed re-theme: primary changes across the 8-swatch picker.
- Responsive: phone (bottom nav) ⇄ tablet (navigation rail, navbar `display:none`); `main` bottom == navbar top
  (overlap **0**), no horizontal overflow, content fully scrollable to the last element.
- Restrictions: all 6 C35/C73-locked items render in More; allowed items (Profile, Notifications, Schools, Sign out)
  work. No proof/payment/finance/print/delete/hierarchy functional path exists.
- Privacy: no real sensitive values render — no 12-digit identifiers, no ₹ amounts, mobiles masked (C28).
- Syntax gate: MCU+app concatenation passes `node --check`; **0 top-level identifier collisions** (all names
  `V_`-prefixed, matching the mandated namespacing rule).

---

## 7. Open items (do not build on these until approved)

- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- The attached spec is Vendor Staff-scoped; the PRS §15.2 mobile surface has **no dedicated Field Executive route
  row** and §15.3 lists no vendor-FE endpoints — the routes/endpoints here are prototype-level and **should be
  confirmed against the PRS** before backend implementation (recorded as an assumption, not an invented rule).
- Exact collection-template fields per school, and whether gallery upload / AI photo processing are enabled per
  school, are **school-configurable** (spec E/F) — the prototype shows the enabled case.
- AI-enhanced photo application policy (review-before-apply, PRS §15.4) is demonstrated as a note; the real
  review flow belongs to the school-side proof pipeline.
