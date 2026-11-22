# EdumID — Driver (Transport) Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Driver** role of the EdumID mobile app — the transport-management
> functional spec (sections A–H). The Driver is a **School Staff transport sub-role** (PRS §14.13, C23,
> C28, C35): school-side, created and permissioned by the Principal, assigned to **one route only**.
> Authoritative sources: the attached **Transport management** spec (A–H), `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md`
> §15 (Android app), §14.13 (school staff), §15.3 (mobile API), C23 / C28 (visibility) and C75 (release scope).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code and does not commit to the mobile framework. It is **consistent with the Student / Teacher /
> Principal prototypes** (same Material You system, same bundled colour engine) so all roles map 1:1 onto the
> approved framework.

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Driver**
mobile app. It implements the full **Transport management functional spec (sections A–H)** — driver dashboard,
driver profile, vehicle, route + stops + map, trip management with live-GPS status, the student boarding list
with the pickup/drop workflow, incident reporting and transport notifications — with realistic mock content,
working navigation, dark/light mode and true dynamic colour (HCT seed → tonal palette), all in a single
self-contained HTML file. It shares the **exact** Material 3 stylesheet and the bundled
`@material/material-color-utilities` engine with `student_app_prototype.html`, so the role apps are
pixel-consistent and can be themed with the same seed.

**"Connected to the approved PRS"** — the Driver app is a **School Staff transport sub-role**: assigned route
only, one-tap guardian call (masked contact), transport-related fields only (C28), and bus tracking / live GPS
marked as a **Phase 2 capability (C75)** — the GPS/trip screens are a design preview of that later capability,
not a Phase 1 commitment.

**Files**

| File | Purpose |
| --- | --- |
| `driver_app_prototype.html` | The entire app, **self-contained**: layout, components, all A–H screens, interactions, mock data, and the bundled Material 3 colour engine (shared with the other role prototypes) |

**Open it:** double-click `driver_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (Transport spec sections A–H)

Bottom navigation (5 items, within the M3 limit): **Home · Route · Trip · Students · More**.
The **More** menu holds the remaining destinations (Vehicle, Report Incident, Notifications, Profile).

| Spec | Screen | Content |
| --- | --- | --- |
| **A** | **Home / Dashboard** | Driver photo, name, driver ID, school; vehicle no. + school chips; **Trip Status** pill (Not Started / Active / Completed); **GPS Status** (Active/Inactive, pulsing); **Today's Trip** band (route, type, date, vehicle); stat cards (Total Stops, Students on Route, Notifications); **Trip Controls** (Start / Pause / Resume / End Trip, Emergency Alert, Report Incident); quick actions (View Route / Students / Vehicle / Notifications); notifications preview |
| **B** | **Profile** (More) | Personal info (full name, photo, mobile, alt mobile, email, gender, DOB, address, emergency contact name + number + relation); Employment info (driver ID, school, joining date, employment status, assigned vehicle, assigned route, **license number restricted**, license expiry, license document uploaded, verification status). Note: **license info & documents are protected — accessible only to authorised school transport administrators** (C28) |
| **C** | **Vehicle** (More) | View only: vehicle number, type (Bus/Van), registration, assigned route, capacity, GPS device ID + status (pulsing when active), vehicle status. Driver **cannot edit** assigned vehicle / fleet info |
| **D** | **Route** | Route name, number, type (Pickup/Drop/Both), status Active; **route map** (SVG path + 6 numbered stop pins); **stop list** (sequence, name, location, pickup time, drop time, student count); assigned-students count. Assigned route only (PRS §14.13) |
| **E** | **Trip management** | Trip info (ID, date, type Morning Pickup / Afternoon Drop / Other, route, vehicle, driver, **start time**, **end time**, pauses, GPS status, trip status); start→end **timeline** with captured times + GPS coords; actions — **Start Trip · Pause Trip (if configured) · Resume Trip · End Trip · Emergency Alert · Report Incident**. Start/end/GPS actions capture timestamp + GPS coordinates (subject to permissions, connectivity, privacy) |
| **F** | **Students on route** | Pickup/Drop toggle; per student — thumbnail, name, admission no., class-section, **assigned stop**, **pickup status** (Pending / Picked Up / Absent) and **drop status** (Pending / Dropped), **guardian contact masked** + one-tap call. Pickup workflow: open route → start trip → confirm pickup / record absent → continue → record incidents. Drop workflow: confirm drop → drop time captured → parent notified where configured |
| **G** | **Report Incident** (More / Trip) | Incident type dropdown, date/time, linked route, linked vehicle, optional student, description, optional photo, **GPS location (captured)**, **Emergency flag** toggle, submitted by driver, status (Submitted / Reviewed) with history |
| **H** | **Notifications** (More) | Route assignment, vehicle assignment, trip schedule, school emergency, student pickup changes, transport changes, GPS connection alerts, route change, parent/school communication (if enabled); unread markers |

---

## 3. Design system

- **Material You (M3)** throughout — identical to the Student/Teacher/Principal prototypes: dynamic colour,
  tonal surfaces, shape tokens, 4dp spacing grid, state layers, FAB, chips, switches, snackbar, dialog,
  navigation bar/rail.
- **Dynamic colour** — colours generated from a **seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline**, exactly like Flutter's `ColorScheme.fromSeed`.
  The seed default `#4F46E5` matches the other role apps; changing it re-themes all of them identically.
- **Theme** — light/dark toggle (M3 tone mapping).
- **Type** — Roboto (Material default); M3 type scale.
- **Route map** — a stylised inline SVG (path + numbered stop pins) as the design-time stand-in for the real
  map widget; no external tile service.
- **Icons** — Material Symbols path data (inline SVG, no external dependency).
- **Namespacing** — every top-level JS identifier is `D_`-prefixed. The bundled colour engine exports nearly
  every single letter as a global, so an unprefixed name (e.g. `const S`) collides and **silently blanks the
  whole app**. The MCU+app concatenation is `node --check`ed to catch this before shipping.

---

## 4. Responsive behaviour (frame-width driven)

The layout reacts to the **frame width** via CSS container queries (same breakpoints as the other role apps).

| Frame width | Layout |
| --- | --- |
| < 600 px | Bottom navigation bar, single column |
| 600–839 px | Navigation rail (left), single column content |
| ≥ 840 px | Navigation rail + 4-column stat cards + 3-column trip controls |

**Reviewer controls** (floating palette button, top-right):
- **Device**: Fill / Phone (400 px) / Tablet (834 px)
- **Theme**: Light / Dark
- **Dynamic colour seed**: 8 presets (re-themes the whole app, light + dark)

---

## 5. Rules encoded in the UI (from the approved PRS / business rules)

| Rule | Encoded as |
| --- | --- |
| PRS §14.13 / C35 | Driver is a School Staff transport sub-role; sees **assigned route only** — route screen states this; no route switch UI |
| C28 | Transport Staff sees **transport-related fields only**; guardian contact is **masked** (`+91 98••• ••543`) and permission-gated |
| C28 / §14.13 | **Driving-license info & documents are protected** — profile shows the license number masked/restricted with a note that only authorised transport administrators can view/update it |
| PRS §14.13 | **One-tap guardian call** — call action shows the permission-gated snackbar (masked contact) |
| C75 | **Bus tracking & live GPS is Phase 2** — the GPS status chip, live-GPS map hint and vehicle GPS section are design previews of that later capability |
| E (trip) | Start/end/pause/resume + Emergency + Report Incident; timestamps and GPS coords captured on start/end |
| F (boarding) | Pickup/drop recording only while the trip is **Active** (disabled otherwise with a "start the trip" hint); absent recording where permitted |
| G (incident) | GPS location captured (if available), emergency flag, status Submitted/Reviewed |
| C61 / PRS §15.1 | School Staff stay signed in for 365 days; rooted devices blocked (shared posture) |

---

## 6. Mapping to the real app (when the framework is approved)

- **Flutter (ADR-002 proposal)**: `ColorScheme.fromSeed(seedColor)` reproduces these exact palettes; M3
  components map directly; the screen → widget mapping is 1:1 with the routes above. The Driver app shares
  the same theme and shell as the other role apps.
- **API contract**: the Driver sits on the **Staff** mobile surface — PRS §15.3 `GET, POST /api/staff/bus-manifest/:routeId`
  (route manifest, tap-to-board, assigned route only), `POST /api/staff/gate-scan` (not applicable to Driver),
  `GET/POST /api/notices`, `GET /api/notifications`, profile via `GET/PUT /api/auth/profile`.
- **Security/privacy**: C42 rooted-device block, C28 server-side DTO projection (guardian contact masked,
  license restricted, transport fields only), one-tap guardian call permission, no real student data used —
  all mock data.

---

## 7. Verification performed

Rendered in real Chromium and **functionally verified** (DOM + visual):

- All **11 screens** render and navigate: Home, Route, Trip, Students, Incident, Vehicle, Notifications,
  Profile, More — plus the login/OTP surface. 5-item bottom nav on phone, rail on tablet/fill; every More
  sub-screen reaches its correct title and carries a back button.
- **Trip lifecycle (E)**: Not Started → **Start** → Active (start time captured) → **Pause** → Paused →
  **Resume** → Active → **End** → Completed (end time captured) → **New Trip** resets. The status pill,
  timeline dots and start/end times all update.
- **Students (F)**: 8 rows; Pickup/Drop toggle; pickup recording (Picked Up / Absent) and drop recording
  update the status pill and fire a timestamped snackbar; actions are disabled until the trip is Active;
  the one-tap guardian call shows the masked/permission-gated snackbar.
- **Incident (G)**: form fills, Emergency flag toggles, submit prepends a "Submitted" report to the history
  (count 2 → 3) and shows the confirmation snackbar.
- **Emergency Alert (E)**: confirm dialog opens; "Send alert" fires the GPS snackbar.
- **Route (D)**: info rows, SVG map (path + 6 pins S1–S6), 6 stops (seq 1–6, times, counts) all present and
  reachable by scrolling; assigned-route-only note.
- **Profile (B) / Vehicle (C)**: all personal/employment rows render; license number masked + restricted note;
  vehicle is view-only with GPS device status.
- Light/dark (`#fffbff` → `#1c1b1f`, primary `#4d44e3` → `#c3c0ff`), seed re-theme (`#0D9488` → teal primary),
  all 37 M3 colour roles resolve in **both** light and dark.
- **Layout integrity**: on phone the content bottom meets the nav bar top exactly (gap 0), no horizontal
  overflow at any device preset; `.main` scrolls with the nav/rail pinned.
- No fatal JS errors; MCU+app concatenation passes `node --check`; 0 top-level identifier collisions
  (all 61 top-level names are `D_`-prefixed).
- Card and screen content is illustrative **mock data only** (no real student data, per development rules).

---

## 8. Open items (do not build on these until approved)

- **Bus tracking and live GPS is Phase 2 (C75)** — the GPS status, live-map hint and vehicle telemetry shown
  here are a **design preview** of that later capability, not a Phase 1 build commitment.
- ADR-002 Flutter — **proposed, awaiting owner approval** (blocks the real mobile implementation, not this design).
- The transport spec is a Driver-scoped functional spec; the PRS Staff mobile surface is narrower
  (`/staff`, `/bus-manifest`). The extra screens (trip management, incident report, GPS) extend that surface
  and should be confirmed against the PRS before implementation.
- M3 `surface-container*` roles derived from the tonal palette (the bundled 0.3.0 engine exposes base roles only;
  container roles use the standard M3 tone mapping — matches Flutter default surface behaviour).
