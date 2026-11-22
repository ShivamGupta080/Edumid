# EdumID — Student Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Student** role of the EdumID mobile app (PRS §15).
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` §15 (Android app) and §15.4 (student identity features).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code, and it does not commit to the mobile framework. When the owner confirms the framework,
> this design maps 1:1 onto it (see "Mapping to the real app" below).

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Student** mobile app.
It implements every Student route from PRS §15.2 with realistic content, working navigation, dark/light mode,
and true dynamic colour (HCT seed → tonal palette), all in a single self-contained HTML file.

**Files**

| File | Purpose |
| --- | --- |
| `student_app_prototype.html` | The entire app, **self-contained**: layout, components, screens, interactions, mock data, and the bundled Material 3 colour engine |

**Open it:** double-click `student_app_prototype.html` (needs no server, no internet, no sibling files).

**Sibling role prototypes (same design system):** `parent_app_prototype.html` (README_Parent.md),
`teacher_app_prototype.html` (README_Teacher.md),
`principal_app_prototype.html` (README_Principal.md),
`driver_app_prototype.html` (README_Driver.md) and
`vendor_fe_app_prototype.html` (README_VendorFE.md).

---

## 2. Screens (PRS §15.2 Student routes)

| Route | Screen | Content |
| --- | --- | --- |
| `/login` | Login | School code + phone/email + password; "forgot password"; School Admin signup link; rooted-device notice (C42) |
| `/verify-otp` | OTP | 6-digit OTP boxes, auto-advance, resend timer |
| `/student` | Home | Identity hero (name, class, roll, admission, session, ID-verified), ID-card status flow (5 steps), quick actions (View ID Card / View Attendance / School Notices / Contact School), attendance summary, notices, upcoming events, transport, today's timetable |
| `/id-card` | Digital ID | Card front/back (flip), watermarked "Digital Copy — For Verification Only", PDF + Share, signed link |
| `/qr-verify` | QR Verify | Public read-only verification: enrolment status, name, admission no., photo, academic year |
| `/vcard` | vCard | .vcf download, institution contact, emergency helpline, privacy note (PRS §15.4) |
| `/reprint-requests` | Reprint | Class-scoped reprint list (status pills) + new-request dialog (two-tier flow) |
| `/attendance` | Attendance detail | Month selector chips (Aug–Nov 2026), session badge, Present/Absent/Leave/Late tiles, total working days + percentage, colour-coded monthly calendar + legend |
| `/notices` | Notifications | Full notification inbox: attendance alerts, school notices, exam schedules, holiday/event announcements, ID-card status updates, transport alerts, fee notices (permission-gated), emergency notices |
| `/timetable` | Timetable | Day selector (Mon–Sat), period rows (start/end time, period no., subject, teacher, room), break note |
| `/profile` | Student profile | Hero (photo, name, class, roll, admission, session); Personal info (photo 1:1, gender, DOB, blood group, nationality, religion, **Aadhaar masked**, mobile, email); Admission & school (admission no., date, session, class, section, roll, house, category, enrollment status, school, previous school, class teacher, student type); Parent/Guardian 1-2 + Other (name, relation, mobile, alternate, email, occupation, photo, WhatsApp, emergency flag); Address (house, street, locality, landmark, town, city, district, state, PIN, country, type); Photo workflow (1:1, preview, crop, face-check, original preserved, approved-photo replacement policy); Update-contact + correction-request actions |
| `/documents` | Documents | Permission-controlled list: ID card, school circular, academic certificate, transfer certificate, report card, other (each with an Always/Authorised/Restricted pill) |
| `/bus` | Live bus tracking (Phase 2 preview, C75) | Animated route map (dashed path, done/next/todo stop dots, moving bus marker), LIVE pill, 2×2 live stats (ETA, speed, next stop, capacity), pickup/drop times, Refresh, route-stop list with "Reaching soon" on the next stop |

Bottom navigation (≤5 items per M3): **Home · ID Card · Verify · More**. More menu holds vCard, Reprint,
QR link, preferences (theme, biometric, language), account and logout.

---

## 3. Design system

- **Material You (M3)** throughout: dynamic colour, tonal surfaces, shape tokens (8/12/16/28), 4dp spacing grid,
  state layers, FAB, chips, switches, snackbar, dialog, navigation bar/rail.
- **Dynamic colour** — colours are **generated from a seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline** in the file, exactly like Flutter's
  `ColorScheme.fromSeed`. Light and dark schemes are both derived; the reviewer can change the seed to
  preview the whole app re-themed.
- **Theme** — light/dark toggle; dark scheme uses M3 tone mapping (surface tone 6, onSurface 90, etc.).
- **Type** — Roboto (Material default); M3 type scale (display/headline/title/body/label).
- **Motion & micro-interactions** (enhancement pass): screen-transition fade/slide on navigation, staggered
  entrance (quick actions, notices, reprint cards via `--i` cascade), press/hover scale on every interactive
  element, layered hero with tonal gradient + shadow, tonal icon tiles, semantic status pills
  (ok/warn/bad), M3 FAB (bottom-right), share bottom sheet (scrim + slide-up), attendance ring + bars +
  weekly mini-chart that animate on entry (count-up, stroke/width/height transitions), and a skeleton
  shimmer on first load. All animation is disabled under `prefers-reduced-motion`.
- **Richer demo data** (still mock only): notice categories (Exam/Sports/Fees chips), a 4th notice,
  a Rejected reprint entry, a weekly attendance chart (Mon 100, Tue 100, Wed 100, Thu 0-miss, Fri 92),
  and consistent attendance totals (142 present + 10 absent = 152 working days, 93%).
- **Dashboard widgets** (Student home, per the dashboard field spec): admission-number + academic-session
  chips in the hero, a 5-step ID-card status flow (Photo Pending → Proof Pending → Approved → Printing →
  Delivered, current step highlighted), spec-mapped quick actions, an upcoming-events card (date tiles) and a
  transport card (route, bus no., stop, pickup time, "Assigned" pill). Contact School opens a **permission-gated**
  bottom sheet (call / email / transport desk) — a demo of PRS §15.1 / C28 visibility rules, no new business logic.
- **Attendance detail screen**: month selector (Aug–Sep–Oct–Nov 2026), session badge, Present/Absent/Leave/Late
  tiles, total working days + computed percentage, and a colour-coded monthly calendar with a legend. The
  November data is self-consistent (18 present + 1 absent + 1 leave + 1 late = 21 working days, 86%).
- **Notifications screen**: the full 9-notice inbox (attendance alert, school notices, exam schedules, holiday
  and event announcements, ID-card status, transport alert, fee window, emergency drill), each with a category
  chip and a colour-coded dot (emergency = error tone).
- **Student profile, timetable & documents** (full Section 2 of the student spec): a profile screen with five
  labelled sections (personal, admission & school, parent/guardian ×3, address, photo workflow) where sensitive
  fields (Aadhaar, mobile) are masked and the photo workflow shows the 1:1 / preview / crop / face-check /
  original-preserved / approved-photo-replacement rules; a weekly timetable with a Mon–Sat day selector and
  period rows (time, period no., subject, teacher, room); and a permission-controlled documents screen (ID card,
  circular, academic certificate, transfer certificate, report card, other) with Always / Authorised / Restricted
  pills. All mock data only — no business rules invented, no real student data.
- **Live bus tracking** (user-requested addition, shown as a **Phase 2 preview** per C75 — bus tracking and live
  GPS are a listed Phase 2 feature, not a Phase 1 business rule): an animated route map (dashed path, done/next/
  todo stop dots, a bus marker that travels the route via SVG `animateMotion`, pulsing LIVE dot), a 2×2 live-stats
  grid (ETA, speed, next stop, capacity), pickup/drop times with a Refresh action, and a route-stop list that
  highlights the next stop ("Reaching soon"). Reached from the home Transport card (now "Live") and the More menu;
  mock data only.
- **ID card** — 1050×675 CR80 proportions, scaled with CSS container queries (`cqw`) so it stays crisp at any width;
  navy header, logo, photo, fields, QR (signed-token placeholder), signature line, diagonal watermark.
- **Icons** — Material Symbols path data (inline SVG, no external dependency).

---

## 4. Responsive behaviour (frame-width driven)

The layout reacts to the **frame width**, not the window width, via CSS container queries, so the
"device preset" controls simulate real breakpoints faithfully.

| Frame width | Layout |
| --- | --- |
| < 600 px | Bottom navigation bar, single column |
| 600–839 px | Navigation rail (left), single column content |
| ≥ 840 px | Navigation rail + 4-column quick actions + two-column (attendance / notices + events + transport) |

**Reviewer controls** (floating palette button, top-right):
- **Device**: Fill / Phone (400 px) / Tablet (834 px)
- **Theme**: Light / Dark
- **Dynamic colour seed**: 8 presets (re-themes the whole app, light + dark)

---

## 5. Mapping to the real app (when the framework is approved)

- **Flutter (ADR-002 proposal)**: `ColorScheme.fromSeed(seedColor)` reproduces these exact palettes; M3
  components (NavigationBar, NavigationRail, Card, FilledButton, Switch, SnackBar, etc.) map directly;
  `ThemeMode.dark` for the toggle. The screen → widget mapping is 1:1 with the routes above.
- **API contract**: every interactive action here corresponds to a mobile endpoint in PRS §15.3
  (login/signup/verify-otp, profile, id-card/pdf/vcard, verify-card, reprints, attendance/summary, notices, notifications).
- **Security/privacy notes encoded in the UI**: HMAC-signed QR token (no raw DB id), watermarked PDF,
  time-limited share link, server-derived tenant context (headers are hints only), privacy review pending for
  parent phone / national ID in the vCard, no real student data used.

---

## 6. Verification performed

- Rendered in a real Chromium browser at 390×844 (phone), 834×1112 (tablet) and 900×1000 (fill).
- Confirmed: no fatal console/JS errors; all 7 screens render and navigate; bottom nav ⇄ rail switch at the
  correct breakpoints (phone → bottom nav; tablet/fill → rail + 4-column quick grid at ≥840px); light and dark
  schemes; seed re-theme (e.g. `#0D9488` → primary `#006a61`); ID card front/back flip is readable and not
  mirrored; reprint dialog opens and submitting adds a request (status "In Review"); login → OTP flow; logout.
- **Enhancement pass** re-verified: entry animation fills the attendance card (ring → 93%, counts → 142/10/93,
  bars → 93%/7%, weekly chart → 38/38/38/2/35 px with the Thu miss in the tertiary colour); FAB sits above the
  bottom nav on phone and at the corner on the rail layout (no overlap with nav items or rail); share bottom
  sheet opens (4 options) and copy/close works; notification + theme + biometric switches toggle state and
  re-render; reprint cards show correct status pills (ok/warn/bad) and stagger in; notice category chips render.
- **Dashboard-widget pass** re-verified: home renders the hero chips (ADM-2024-0871 · 2026–27), the 5-step ID
  status flow with "Approved" as the current step, the 4 spec quick actions, 9 notices, 3 upcoming events and the
  transport card with no horizontal overflow on phone; `/attendance` renders month chips, the four stat tiles,
  working days (21) + 86%, and a 30-day November calendar (18 present / 1 absent / 1 leave / 1 late / 9 weekend /
  5 blanks) with a 5-item legend, and month switching updates the stats; `/notices` renders all 9 notification
  types; the Contact School sheet opens with 4 options and its call action shows a snackbar; the back button is
  present on both new screens. All verified at 390×844, 834×1112 and 900×1000 (clean, no clipping).
- **Profile/timetable/documents pass** re-verified: `/timetable` renders the Mon–Sat day chips (switchable),
  5 period rows (time, period no., subject, teacher, room) and the break note; `/profile` renders all five
  sections with the Aadhaar/mobile masked, three guardian cards (with the emergency flag) and the photo-workflow
  rules, and its correction-request button opens a dialog whose submit shows a snackbar; `/documents` renders the
  6 permission-controlled documents with correct Always/Authorised/Restricted pills; the home now shows a
  "Today's timetable" widget (4 periods + full-week button); the More menu gained Profile/Timetable/Documents/
  Transport/School-information entries; and the `student.section` "undefined" leak was fixed (explicit `section`
  field). No horizontal overflow on phone; all clean in dark mode.
- **Live bus tracking pass** re-verified: the home Transport card now shows a "Live" pill and navigates to `/bus`;
  `/bus` renders the animated route map (6 stop dots: 3 done, 1 highlighted next, 2 todo; a bus marker travelling
  the dashed path; pulsing LIVE · FC Road (Stop 9) pill), the 2×2 live stats (ETA 4 min / Speed 42 km/h / Next
  stop FC Road / Capacity 32/45), pickup/drop times with a working Refresh action (snackbar), and the 6-stop route
  list with a single "Reaching soon" on the next stop; the More menu Transport item navigates to `/bus` too. No
  horizontal overflow on phone or tablet (rail); dark mode clean; vision 9/10.
- All 26 Material colour roles resolve to non-empty values in **both** light and dark.
- Card and screen content is illustrative mock data only (no real student data, per development rules).
- Two layout/colour defects found and fixed during review: (a) colour roles were written as camelCase CSS
  custom properties while the stylesheet read kebab-case (now kebab-case, all roles resolve); (b) the app
  column lacked `min-height:0`, so tall screens pushed the bottom navigation bar out of the clipped viewport
  (now the bar stays pinned and content scrolls).
- **Enhancement defects found and fixed**: (a) the weekly-chart bars had zero height (percentage height against
  a content-sized column) — fixed with a definite-height `.aw-track` wrapper; (b) the FAB bottom offset used a
  viewport media query while the layout switches on a *container* query — fixed to `@container` so the FAB
  always clears the nav bar exactly when the nav bar is shown; (c) mock attendance totals were inconsistent
  (142 + 6 ≠ 152) — set absent to 10 so the total and the 93% agree.

---

## 7. Open items (do not build on these until approved)

- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- M3 surface-container roles were derived from the tonal palette (the bundled 0.3.0 engine exposes the base
  scheme roles; containers use the standard M3 tone mapping). Matches Flutter's default surface behaviour.
- Exact public fields shown on the QR verification page need **privacy approval** (PRS §15.4).
- vCard parent-phone inclusion needs **privacy review** (PRS §15.4).
