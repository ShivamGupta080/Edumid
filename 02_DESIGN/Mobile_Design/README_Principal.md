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

## 2. Screens (PRS §15.2 Principal routes)

| Route | Screen | Content |
| --- | --- | --- |
| `/principal` | KPI Dashboard | Identity hero (name, role, school, AY), KPI stat cards (active projects, school students, pending proofs, open complaints), **Action needed** review queue (proofs · reprints · delivery discrepancies · complaints), quick actions, **attendance weekly chart**, production summary, notices |
| `/projects` | Projects | Client projects with server-aggregated **stage counts** (Queued → Printing → Finishing → QC → Dispatched → Delivered), weighted progress, vendor + due date, stage funnel per project |
| `/order-progress` | Order progress | Per-project production summary: stage funnel, progress, **production timeline** (stage events with timestamps, staff, remarks) |
| `/data` | School data | School-wide roster (**C28**), class filter chips, search, FAB add student |
| `/data/:id` | Student detail | Full record, photo upload, proof/print status, Digital ID preview, soft delete (**C6** — any school student, photo erased) |
| `/attendance` | Attendance monitor | School-wide view (**C16 · C34**), by-class summary with per-class bars, 6-day trend chart, class drill-down, **audited override** dialog (records timestamp, previous value, new value, reason) |
| `/proof-approval` | Proof approval | Default **final approver (C36)** with delegation notice; proof cards with photo, version, tags, remarks; Approve / Request changes (revised proof needs fresh approval) |
| `/delivery-ack` | Delivery | Multi-level acknowledgement (**C26**): courier, AWB, sent/received/short, **Confirm receipt** (full/partial) and **Report discrepancy** |
| `/reprint-requests` | Reprints | Two-tier flow (**C25**): Student → Teacher → Principal final approval; Approve / Reject with charge-responsibility note |
| `/complaints` | Complaints | School-level (**C37 · C44 · C56**): priority tags (Critical/High/Medium/Low), **SLA bars**, assignee, progress, Close / Reopen (7-day window) / Escalate |
| `/notices` | Notices | GET/POST /api/notices — announcements broadcast to all roles |
| `/settings` | Settings | Theme + biometric (device-persisted), notification channels + default language (sync via PUT /api/auth/profile), **approval delegation (C36)**, sign out |

Bottom navigation (≤5 items per M3): **Home · Data · Attendance · Proofs · More**. The **More sheet** holds
Projects, Order progress, Delivery, Reprints, Complaints, Notices, Settings and Sign out (with live badges).
On wide frames the navigation switches to a **NavigationRail** with all nine destinations.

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
