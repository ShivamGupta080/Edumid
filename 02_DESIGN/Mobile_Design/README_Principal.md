# EdumID — Principal Mobile App · Responsive UI Design Prototype

> Design-phase deliverable for the **Principal** role of the EdumID mobile app (PRS §15).
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` §15 (Android app), §15.2 (routes), §15.3 (API contract).
> Note: ADR-002 (Flutter) is **PROPOSED, NOT owner-approved**. This is a **design prototype only** — it is not
> production code, and it does not commit to the mobile framework. When the owner confirms the framework,
> this design maps 1:1 onto it (see "Mapping to the real app" below).

---

## 1. What this is

A high-fidelity, **interactive and responsive** Material You (Material 3) prototype of the EdumID **Principal**
mobile app. It implements **every Principal route from PRS §15.2** with realistic content, working navigation,
dark/light mode, true dynamic colour (HCT seed → tonal palette), and the role's approval/override/acknowledgement
interactions — all in a single self-contained HTML file.

**Files**

| File | Purpose |
| --- | --- |
| `principal_app_prototype.html` | The entire app, **self-contained**: layout, components, screens, interactions, mock data, and the bundled Material 3 colour engine |

**Open it:** double-click `principal_app_prototype.html` (needs no server, no internet, no sibling files).

---

## 2. Screens (PRS §15.2 Principal routes + A–L scope)

| Route | Screen | Content |
| --- | --- | --- |
| `/principal` | KPI Dashboard | Identity hero, KPI stat cards (active projects, students, proofs, complaints), **School snapshot** (12 metrics — teachers, staff, drivers, classes, sections, photo/data completion, proof status, ID production/dispatch/delivery, attendance), multi-campus note (single-campus scope; consolidated view not developed yet), **Action needed** queue, quick actions, attendance weekly chart, production summary, notices |
| `/profile` | My Profile | Full **personal** (10) + **employment** (8) detail — Principal ID, school, campus, designation, session; edit + channels |
| `/projects` | Projects | Client projects with server-aggregated **stage counts**, weighted progress, vendor + due date, stage funnel |
| `/order-progress` | Order progress | Per-project production summary: stage funnel, progress, **production timeline** (stage events, timestamps, staff, remarks) |
| `/data` | School data | School-wide roster (**C28**), **8-column status strip** per student (enrollment · photo · data · proof · ID), search + class chips + **sort** (name/roll/class) + **10 status filters**, FAB add |
| `/data/:id` | Student detail | Personal, admission, **guardian**, **academic**, **transport**, **ID-card** sections + **12-row permission grid (E)** + soft delete (**C6**) |
| `/attendance` | Attendance monitor | School-wide (**C16 · C34**), **date/total/present/absent/% tiles**, by-class + 6-day trend + **correction requests** + **audit log** views, class drill-down, **audited override** dialog |
| `/proof-approval` | Proof approval | **Final approver (C36)** + delegation notice; cards with photo/version/tags/remarks + **toolbar** (view · zoom · previous version · approval history · assign approver); Approve / Request changes |
| `/delivery-ack` | Delivery | Multi-level ack (**C26**): courier/AWB/sent-received-short, **Confirm receipt** (full/partial) + Report discrepancy |
| `/reprint-requests` | Reprints | Two-tier flow (**C25**), Approve / Reject with charge-responsibility note |
| `/complaints` | Complaints | School-level (**C37 · C44 · C56**): priority tags, **SLA bars**, assignee, progress, Close / Reopen (7-day) / Escalate |
| `/teachers` | Teacher management | **12** teacher cards: empID, designation, dept, classes, subjects, class-teacher, status; actions — view, assign class/subject, class-teacher, attendance, students |
| `/staff` | School staff | **6** staff cards: designation, dept, role, status; actions — add, view, edit, assign role, configure permissions, **deactivate** (functional) |
| `/transport` | Drivers & transport | **3** routes + **4** driver cards: vehicle, route, license verification, trips, live GPS flag; actions — assign vehicle/route, live GPS, trips, students, incidents |
| `/reports` | School reports | **4** report groups (student · teacher · attendance · ID card) with drill-down tables, export, school-scoped (**K**) |
| `/notices` | Notices | Announcements broadcast to all roles |
| `/settings` | Settings | Theme + biometric, notification channels + language, **approval delegation (C36)**, sign out |

Bottom navigation (≤5 per M3): **Home · Data · Attendance · Proofs · More**. The **More sheet** is grouped —
**School** (Profile, Teachers, Staff, Transport, Reports) · **Operations** (Projects, Orders, Delivery, Reprints,
Complaints) · **Communication** (Notices, Settings) — with live badges. Wide frames switch to a NavigationRail.

## 2b. Attached spec coverage (A–L)

| § | Requirement | Where |
| --- | --- | --- |
| **A** | 14-card dashboard + single-campus restriction (multi-campus consolidated view **not developed yet** — future scope) | Dashboard snapshot grid + campus note |
| **B** | Principal profile (personal + employment) | `/profile` |
| **C** | Student list: 8-column status strip, search/filter/sort, 13 filters | `/data` |
| **D** | Student detail: personal, admission, guardian, academic, transport, ID-card | `/data/:id` |
| **E** | Student editing permissions (soft-delete yes, permanent delete no) | Permission grid |
| **F** | Proof approval: view/zoom/prev-version/history/assign-approver + delegation | `/proof-approval` |
| **G** | Attendance dashboard + overrides, corrections, audit log | `/attendance` |
| **H** | Teacher management + assignments | `/teachers` |
| **I** | School staff management + roles/permissions | `/staff` |
| **J** | Driver & transport management (vehicle, route, GPS, trips, incidents) | `/transport` |
| **K** | School reports (student/teacher/attendance/ID-card) | `/reports` |
| **L** | Notification types (12) | Notices + settings channels |

---

## 3. Design system

- **Material You (M3)** throughout: dynamic colour, tonal surfaces, shape tokens (8/12/16/28), 4dp spacing grid,
  state layers, FAB, chips, switches, snackbar, dialog, bottom sheet, navigation bar/rail.
- **Dynamic colour** — colours are **generated from a seed** via the official HCT engine
  (`themeFromSourceColor` → `SchemeTonalSpot`) **bundled inline** in the file, exactly like Flutter's
  `ColorScheme.fromSeed`. Light and dark schemes are both derived; the reviewer can change the seed to
  preview the whole app re-themed.
- **Theme** — light/dark toggle; dark scheme uses M3 tone mapping.
- **Type** — Roboto (Material default); M3 type scale (display/headline/title/body/label).
- **Motion & micro-interactions** — press/hover scale on interactive elements, animated progress bars,
  animated attendance weekly bars, slide-up bottom sheet, snackbar, dialog transitions. All animation is
  disabled under `prefers-reduced-motion`.
- **Responsive** — container-query driven so the device presets simulate real breakpoints: bottom
  NavigationBar on phone, **NavigationRail** at ≥600px, 4-column quick grid + two-column home at ≥840px.

---

## 4. Role rules reflected (from the approved PRS / decision register)

| Rule | Where it appears |
| --- | --- |
| **C16 · C34** Attendance: Principal views school-wide attendance, performs audited overrides (timestamp, previous value, new value, reason) | `/attendance` monitor + override dialog + audit note |
| **C36** Proofs: Principal is the default final approver, delegable; every approval records user, role, timestamp, proof version; revised proof needs fresh approval | `/proof-approval` + approve action + delegation card in settings |
| **C25** Reprints: Student → Teacher → Principal final approval; printing after approval + release | `/reprint-requests` |
| **C26** Delivery: Production Manager dispatch → vendor status → **Principal receipt** → Teacher distribution; full or partial | `/delivery-ack` confirm-receipt dialog |
| **C37 · C44 · C56** Complaints: Principal closes school-level; SLA-aware priorities; reopen within 7 days | `/complaints` |
| **C28** Visibility: Principal sees all school students; sensitive fields stripped server-side | `/data` + C28 banner on student detail |
| **C6** Soft delete: Principal soft-deletes any school student; photo erased | `/data/:id` remove action + confirm dialog |
| **C10 · C13** Production stages: stage events record timestamps, staff, remarks; only Production Manager starts printing; Principal view read-only | `/order-progress` timeline + read-only banner |
| **PRS §15.1 / §15.3** Settings persist on device; channels + language sync via PUT /api/auth/profile | `/settings` |

---

## 5. API contract (PRS §15.3) — every action maps to an endpoint

Each interactive control is wired (as a design stub) to its matching endpoint:

| Endpoint | Prototype action |
| --- | --- |
| `GET /api/principal/dashboard` | Dashboard KPIs, action-needed queue, attendance trend |
| `GET /api/client/projects`, `/:id/production-summary` | Projects list + per-project stage counts |
| `GET /api/proofs/:projectId`, `POST /api/proofs/:projectId/review` | Proof review + approve / request changes |
| `GET /api/attendance/summary` | School-wide attendance monitor + trend |
| `GET/POST /api/attendance/bulk` | Class drill-down + audited override |
| `GET/POST/PUT/DELETE /api/principal/members` (soft only) | Roster, add, edit, soft delete |
| `POST /api/students/upload-profile-photo` | Photo update (cropped 1:1) |
| `GET/POST/PUT /api/reprints` | Reprint approval |
| `POST /api/client/delivery/acknowledge` | Confirm receipt (full/partial) |
| `GET/POST/PUT /api/client/complaints` | Complaints + close/reopen/escalate |
| `GET/POST /api/notices`, `GET /api/notifications` | Notices + notification channels |
| `GET/PUT /api/auth/profile` | Settings persistence |

---

## 6. Mapping to the real app (when the framework is confirmed)

This is a design reference, not a framework build. When ADR-002 is approved, each screen maps 1:1 to a route
in the chosen framework (Flutter `Navigator`/`go_router`), the M3 colour scheme maps to `ColorScheme.fromSeed`,
and each stub action maps to the API call in §5. Nothing in this file is production code.

---

## 7. Verification

Built and verified in a real browser (Chromium): every screen renders, navigation (bottom nav, rail, More sheet),
theme + seed + device presets, proof approval, attendance override, delivery acknowledgement, reprint approval,
complaint close/reopen, add/edit/soft-delete student, ID preview — all exercised with zero console errors.
Mock data is internally consistent (per-class `present ≤ total`; project stage counts sum to `qty`;
`399/431 = 93%` matches the derived percentage).
