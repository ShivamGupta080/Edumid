# EdumID — Parent Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Parent** role of the EdumID mobile app (PRS §15.1).
> Authoritative source: `01_PRODUCT/Parent_Section_Requirements.md` (sections 1–8), `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md`
> §15 (Android app), §15.1 (scope & rules), §15.3 (mobile API), §15.4 (identity/privacy), and
> `00_MASTER_KNOWLEDGE/02_APPROVED_DECISIONS.md` (D-018: bus tracking moved Phase 2 → Phase 1).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code and does not commit to the mobile framework. It is **consistent with the Student prototype**
> (same Material You system, same colour engine, same CR80 card) so both map 1:1 onto the approved framework.

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Parent**
mobile app. It implements the **Parent section requirements (sections 1–8)** — parent dashboard, student ID card,
data & proof verification, correction requests, notifications and live bus tracking — with realistic content,
working navigation, dark/light mode and true dynamic colour (HCT seed → tonal palette), all in a single
self-contained HTML file. It shares the **exact** Material 3 stylesheet and the bundled
`@material/material-color-utilities` engine with `student_app_prototype.html`, so the role apps are
pixel-consistent and can be themed with the same seed.

**Scope guard:** the app covers only the **EdumID student-data collection, ID-card proof verification, correction
and related communication workflow**. It does **not** include general school ERP features (fees, attendance,
homework, timetable, academic reports) unless separately approved in the SOW.

> **Owner-requested addition (22 Nov 2026):** the **Ward Attendance** and **Ward Notices** screens were added at
> the owner's request. Attendance is a general school ERP feature **outside the approved Parent scope** — it is
> shown as an honest **demo preview** (mock data only, no business rule invented) labelled on-screen "pending SOW
> approval". **Notices** are school communication within the Parent workflow and are included without that caveat.

**Files**

| File | Purpose |
| --- | --- |
| `parent_app_prototype.html` | The entire app, **self-contained**: layout, components, all screens, interactions, mock data, and the bundled Material 3 colour engine (shared with the Student prototype) |

**Open it:** double-click `parent_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (Parent section spec §2, §3, §8)

Bottom navigation (4 items): **Home · ID Card · Verify · More**. Sub-screens (Live Bus Tracking, Notifications,
Correction Request) open from the Home quick actions / transport card / See-all chip and the **More** menu.

| Spec | Screen | Content |
| --- | --- | --- |
| **§2 Screen 1 / §3** | **Home / Parent Dashboard** (`/parent`) | Parent name + role (Father/Mother/Guardian) + school; ID-card project status summary (Photo Status, Student Data Status, Proof Status, ID Card Status, Last Updated); ID-card status flow (Photo Captured → Proof Ready → Review → Approved → Printing → Delivered); Quick Actions — **Student ID Card · Proof Verification · Live Bus Tracking · Correction Request**; student card (photo, name, admission no., class/section, roll, school); Transport live card; Notifications preview |
| **§2 Screen 2** | **Student ID Card** (`/id-card`) | Front/back CR80 preview with flip, photo, student info, card design, signed-QR placeholder, card status pill; watermarked-PDF + Share actions; signed verification link |
| **§2 Screen 3 / §4–5** | **Data & Proof Verification** (`/verify`) | Student information **view-only** (§4 — direct editing not enabled); parent/guardian details (§1 — Father/Mother/Other); photo preview + proof status; proof preview (front card) + proof version; buttons — **View proof · Approve details · Request correction · Previous proof**; Confirm-information toggle (enabled case); approval-control note (parent approval does not replace the school's final approver) |
| **§8.1 Screen A** | **Live Bus Tracking** (`/bus`) | Live route map with animated bus marker, LIVE pill, 2×2 live stats (ETA / Speed / Next stop / Capacity), pickup-drop times, Refresh, route-stop list with next-stop highlight, driver name + contact (**permitted fields only, C28**) |
| **§2 Screen 4 / §8.1 Screen B** | **Notifications** (`/notifications`) | ID-card workflow (proof ready for review, correction request updates, ID-card status, dispatch/delivery where authorised) + Bus notifications (departed, approaching, route change) |
| **§6** | **Correction Request** (`/correction`) | Student name + admission (read-only), Correction Category dropdown (11 categories), Incorrect Information, Correct Information, Correction Description, Supporting Document upload (optional), Request Date / Status (system-generated); previous requests |
| **owner-requested** | **My Wards** (`/wards`) | Multi-ward selection screen: all wards linked to the parent login as cards (avatar, name, class·section, admission, school, photo + proof status pills), tap to select and open that ward's dashboard / attendance / notices; note that the ward–parent linkage is school-managed on the student record |
| **owner-requested** | **Ward Dashboard** (`/ward-dash`) | Small dashboard + details like the Student app for the selected ward: hero (avatar, name, class·section, admission, roll, school, session), ID-card project status summary + status flow, quick actions (ID card, verify, bus, attendance, notices, correction), details table (DOB, gender, blood group, valid till, father/mother, address) — view-only |
| **owner-requested** | **Ward Attendance** (`/attendance`) | View-only: ward chips to switch child, per-ward month chips (Aug–Nov 2026), Present/Absent/Leave/Late stats, total working days + percentage, monthly calendar with legend; entering from Home shows the ward selection screen first (multi-ward); scope note — general school ERP feature, demo preview **pending SOW approval**; read-only, corrections via the class teacher |
| **owner-requested** | **Ward Notices** (`/notices`) | Per-ward school notices & announcements: ward chips to switch child, notice list (exam, sports, attendance, holiday, ID-card, bus); entering from Home shows the ward selection screen first (multi-ward) |
| — | **More** | Parent profile + role; links (Student ID Card, Proof Verification, Live Bus Tracking, Notifications, Correction Request, Ward Attendance, Ward Notices, My Wards); Preferences (notifications, theme, biometric, language); Account (school info, privacy & security); Log out |
| — | **Login / OTP** | Phone-or-email + school code + password, then 6-digit OTP; rooted-device block note (PRS §15.1 · C42) |

---

## 3. Design system

- **Material You (M3)** throughout — identical to the Student prototype: dynamic colour, tonal surfaces,
  shape tokens, 4dp spacing grid, state layers, chips, switches, snackbar, navigation bar/rail.
- **Dynamic colour** — colours generated from a **seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline**, exactly like Flutter's `ColorScheme.fromSeed`.
- **Responsive** — container-query driven; phone (360–412), tablet (834) and fill (wide) presets; bottom nav
  (<600px) swaps to a NavigationRail (≥600px).

---

## 4. Encoded role rules

| Rule | How it is encoded |
| --- | --- |
| **Parent = guardian of one student** | Single student context (no multi-child list in this prototype); every screen is scoped to the linked student record |
| **Multi-ward under one login** | `wards[]` model (Aarav + Diya): a **My Wards** selection screen (`/wards`) + **Ward Dashboard** (`/ward-dash`) + ward switcher chips on Home/Attendance/Notices; Ward Attendance/Notices entered from Home route through the ward selection screen first (multi-ward), from the Ward Dashboard they open directly for the already-selected ward; switching a ward re-scopes every screen (status, proof, bus, attendance, notices) — **design capability only**, the actual ward–parent linkage is school-managed on the student record (no invented linkage rule) |
| **Review-only, no direct editing** (§4) | Student information renders view-only; the only editable surface is the **Correction Request** screen; "Direct editing is not enabled here" is stated on the Verify screen |
| **Parent approval ≠ final approval** (§5) | "Approve details" records a parent confirmation only and explicitly states the school (Principal / delegated user) remains the final proof approver |
| **Bus tracking scope (D-018)** | Live Bus Tracking is shown as **Phase 1 in-scope per owner decision D-018** (amends C75) — labelled on the Bus screen, README and report; mock/demo data only, no new Phase 1 business rule invented |
| **Ward Attendance scope** | Attendance is a general school ERP feature **outside the approved Parent scope** (parent spec scope guard). It is shown at the owner's request as an **honest demo preview** — mock data only, labelled on-screen "pending SOW approval", no business rule invented; not claimed as approved scope. Ward **Notices** are school communication and are included without that caveat |
| **No general school ERP features** | No fees, homework, timetable or academic-report screens; attendance is present only as the clearly-labelled owner-requested demo preview |
| **Privacy projection (C28)** | Parent/guardian mobiles **masked** (+91 98••• ••543); no national ID / income / fee-balance / vendor-margin value anywhere (scan clean); driver contact = permitted fields only |
| **Rooted devices blocked (C42)** | Login note: "Rooted or modified devices are blocked (PRS §15.1 · C42)" |
| **Notifications channeled via profile** | Notification toggles note sync through `PUT /api/auth/profile` (PRS §15.1) |
| **Design prototype only** | ADR-002 (Flutter) is Proposed/unapproved — no framework commit; AGENTS.md §2 (no invented business rules), §4 (no unapproved scope) |

---

## 5. Flutter mapping (reference)

Every screen maps 1:1 to an Android route set (PRS §15.2 is parent-route-agnostic; the route names below are
the design-level surface for the Parent role, to be confirmed against the PRS before backend work):

`/parent` → dashboard; `/id-card` → student ID card; `/verify` → data & proof verification;
`/bus` → live bus tracking; `/notifications` → notification inbox; `/correction` → correction request.
Colour, shape, elevation and typography tokens carry directly from this prototype to the Material 3 Flutter theme.

---

## 6. Verification (real Chromium, browser harness)

All 12 screens render and navigate (bottom nav + rail + sub-screens with back); card front/back flip; correction
submit adds a request to the previous-requests list; ward attendance month chips switch the month; **multi-ward
flow** — My Wards selection (2 ward cards), Ward Attendance/Notices route through the ward selection screen from
Home and open directly from the Ward Dashboard, ward chips switch the active ward inline (attendance per-ward:
Aarav 86% vs Diya 71%, notices per-ward, proof status per-ward); theme
dark/light with all M3 roles resolving; 8-seed re-theme; device presets phone/tablet/fill; layout integrity (main
content bottom = nav top exactly, no overlap, content fully scrollable to the last element); privacy scan clean
(no Aadhaar-like numbers, no ₹ amounts, mobiles masked); `node --check` on the MCU+app concatenation passes; no
console/JS errors; bus screen labels bus tracking as Phase 1 in-scope (D-018); attendance screen labels itself
"outside the approved Parent scope … pending SOW approval". One style fix during review:
`.list-item .li-title/.li-sub` forced to `display:block` so in-card list items stack title-over-sub (the shared
base CSS left them inline).

**UI enrichment pass (owner request "enhance & enrich the UI"):** visual/motion polish only, no business rules —
attendance summary is now a **donut ring** (month % present) + 2×2 stat cells + a **Mon–Fri week bar chart**
(absent day in error colour); the Ward Dashboard hero is a **gradient card** with the student photo, three
status chips (photo / data / ID-card status) and a **workflow progress bar** (N of 6 steps, linked-parent
caption); each **My Wards** card gained a workflow progress bar + attendance-% pill; the **ward chips** carry a
status dot; **Ward Notices** gained **category filter chips** (All/Exam/Sports/Attendance/Holiday/ID Card/
Transport) and **NEW** badges on recent items; entrance stagger extended to the new components
(`rise` + `--i`, reduced-motion respected). Verified: ring/bars/cells render with correct values, filter chips
filter the list, hero photo + chips + progress render, layout integrity gap = 0, 0 console errors.

**UX-depth pass (owner request "more detailed and easy to use"):** detail + usability only, no business rules —
a **Next-step guidance card** (Home + Ward Dashboard) that derives the single next actionable step from the
ward's existing proof statuses (photo → data → proof review → card), lists all four as a checklist with
done/pending states and a "Next" tag, and offers a full-width **Go** button to the right screen; an **ID-card
workflow timeline** (ID Card screen) with dated steps (photo captured → proof generated → parent review →
school approval → printing → delivered); a **verification checklist** (Verify screen) with per-field
Verified/Review state and an "N of 8 verified" summary; **Recent activity** + a **4-month attendance trend
bar chart** (Ward Dashboard). Verified: next-step titles correct per ward (Aarav "Proof ready — review it",
Diya "Student photo pending"), Go button navigates to Verify, checklist 8/8 for Aarav, timeline 6 steps / 2
done for Aarav, activity 4 rows, trend 4 bars (91/92/90/86% Aarav), 0 console errors.
