# EdumID RBAC Audit & Repair — Implementation Report (Report 2/6)

**Date:** 2026-12-09 | **Phase:** B (backend repair) + E (mobile role-app live wiring)

## Scope
Repair all clearly authorized RBAC permission gaps identified in `ROLE_PERMISSION_GAP_AUDIT.md` (Report 1). Two workstreams:
- **Phase B (backend):** permission keys/roles/grants (migration 0038) + new/refined endpoints for vendor client & project create/edit, student create/edit/photo, school read keys.
- **Phase E (mobile):** wire every role app's view-only/blocked actions to live backend endpoints; replace all sample-data fallbacks with honest empty (C28).

## Files/modules inspected
- Backend: `app.module.ts`, `clients.controller/service/spec`, `ops.service/spec`, `projects/*` (NEW module), `school-data.controller/service` + `school-data.rbac-repair.spec`, `scope.guard.ts`.
- Mobile: `api.dart`; `lib/{principal,vendor,student,staff,coordinator,teacher,sp,school}/…`; `lib/driver/driver_screens.dart`.
- Migration: `migrations_chain_draft/0038_phase_b_rbac_repair.sql` (applied to local :5433 only; prod Railway NOT touched).

## Roles/actions covered
| Role | Actions now live |
|---|---|
| Main/Sub Vendor | create/update client (POST/PATCH /clients), create/update project (POST/PATCH /projects), profile header live |
| School Admin / Principal | dashboard metrics live, profile live (DOB/Designation removed — not served) |
| Teacher | corrections Endorse/Reject (C24/C38), reprint queue, verify queue, notifications, profile, timetable |
| School Coordinator | orders (GET /client/orders), delivery, reprints, complaints, notices, proofs, teachers, staff, profile, data-home |
| Super Principal | projects, user access, add class/teacher/staff |
| School (VP) | add class/teacher/staff, projects |
| Staff | notices, notifications, students, student-detail, data-home |
| Student | bus, social-cards (§4.17 excluded UNTOUCHED) |
| Driver | banner-honesty: each screen names its OWN honest blocker (trip/roster/incident/social), no false blanket lie |
| Field Exec / Operator / Photographer | roles seeded by migration 0038 |

## Changes made
1. **Migration 0038 (Phase B):** 8 INSERTs — new permission keys `client.create`, `photo.upload`, `production.job.start`, `project.create`, `staff.view`, `student.create`, `student.photo.upload`; roles `field_executive`, `operator`, `photographer`; grants `main_vendor→client.create/project.create`, `school_admin→staff.view/student.create`, `student→student.photo.upload`.
2. **Backend:** `POST/PATCH /clients` (vendor ownership, foreign→404), `POST/PATCH /projects`, student create/edit gated, read keys, soft-delete, photo upload. `scope.guard` verified — tenant scope via `user.client`.
3. **Mobile:** 10 role-app lanes live-wired; all sample-data fallbacks in wired screens replaced with honest `—` / named empty state (C28). ~90 new widget/unit tests. 2 latent `setState(() => _future = api.x())` arrow-returning-Future reload bugs fixed (vendor_screens L908/L2020).

## Tests actually run
- Backend: `pnpm test` **314/314 (29 suites)** post-commit; `nest build` clean.
- Mobile: `flutter test` **249/249** (was 151 baseline); `flutter analyze` **0 errors**.
- See Reports 3 & 4 for detail.

## Remaining gaps
- **Student own-record read scope** (home summary, reprint own-list, attendance own-read) — backend read gap, sibling cron queue (needs own-record scope, never Principal-only override C16).
- **Vendor share/reach GET, vendor-enumerating GET, print-job-journey GET** — partly §16.4 owner-decision-gated, sibling cron queue.
- **Honest-blocked screens (documented, correct):** staff contact-parent/correction/mark-all-read/staff-mgmt/print-stage; teacher reprint approve/reject (no authority); VP user-access (403 NOT_DELEGATOR), proof sign-off (delegation-gated); SP honest-blocked no-endpoint screens; student excluded screens §4.17.

## Exact unresolved PRS/owner decisions
1. **Accountant C15** (web-only) — accountant mobile NOT repaired (do NOT build).
2. **Driver B3/C75** (GPS privacy) — GPS within trip/privacy/consent/device controls (Phase 2), not this repair.
3. **Pre-Press 0032** (instance cycle) — not repaired.
4. **Student-app-exclusion §4.17** (attendance/fees/timetable/homework/exams) — UNTOUCHED, asserted.
5. **Proof-lock C16** (no silent bypass) — proof sign-off stays delegation-gated.
6. **School Staff scope L50** (OWN/assigned) — staff 403 on school-wide reads = correct enforcement; OPEN (owner decision).
7. **Teacher home hero TData fallback** (test-pinned) — C28 tension; OPEN (owner decision).
8. **Owner-vs-SuperAdmin separation §3.8** — owner lane architecturally blocked; OPEN.
9. **ChatGPT Permission Matrix** — AI suggestion, NOT an owner decision; PENDING, no RBAC change.

## Evidence links/paths
- `ROLE_PERMISSION_GAP_AUDIT.md` (Report 1), `03_SOURCE_CODE/backend/migrations_chain_draft/0038_phase_b_rbac_repair.sql`.
- Commits: `84c94f6` (Phase B), `11d0e60` (principal), `f2d13a2` (vendor), `76e6ef6` (driver guard), `81d00da` (student), `d180b77` (staff), `2193904` (coordinator), `5ca070f` (teacher), `ed02a4b` (SP + api teacher methods), `f7fe536` (school), `4839e0f` (vendor header).
- `PROJECT_TRACKER/FLUTTER_ROLE_APPS/MASTER_PROGRESS.md`, `PROJECT_TRACKER/DECISION_REGISTER.md`.

## Commit hashes
See evidence above. HEAD after this report: `4839e0f` (vendor header) — plus report commits (this file + 3-6).
