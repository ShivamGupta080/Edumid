# Flutter Role-App Lane — Master Progress (§23.9 UI-Complete Track)

Lane owner: Hermes (Flutter lane). Started 2026-12-08.
Gate: §23.9 UI-complete = all prototype screens implemented + interactions wired + APIs
integrated + responsive checked + screenshots compared. **A role is NOT VERIFIED from
`flutter analyze 0 errors` alone** (edumid-flutter-role-app skill rule).

Status vocabulary: NOT_STARTED / AUDIT_IN_PROGRESS / PARTIAL / VERIFIED / BLOCKED.

## Fresh entry-gate baseline (verified this session, 2026-12-08)
- `flutter analyze` (03_SOURCE_CODE/mobile): **0 errors / 0 warnings** (608 info-lints only).
- `flutter test`: **59/59 passed, exit 0** (post teacher Batch-1; was 55 — +4 = new
  `teacher_wiring_test.dart`). Includes principal/teacher/SP/owner fidelity + designer live-wiring
  widget tests + accountant data tests. `flutter analyze`: 0 errors / 0 warnings.
- Live stack: backend :3000 = 200, portable Postgres :5433 = up, prod = 200.

## Role × §23.9 status (12 mobile surfaces, matrix §1 rows 16–27)
| Row | Role | Prototype | Flutter dir | Fidelity test | §23.9 status |
|-----|------|-----------|-------------|---------------|--------------|
| 16 | Main Vendor | vendor_fe_app_prototype.html | vendor | vendor_roster_filter_test | NOT_STARTED |
| 17 | Sub Vendor | (C73 mobile sub-vendor) | vendor | — | NOT_STARTED |
| 18 | Accountant | accountant_app_prototype.html | accountant | accountant_app_widget + data | PARTIAL (test-only, no full audit) |
| 19 | Field Photographer / Data Collector | 02_DESIGN/Mobile_Design role app | (capture/roster) | — | NOT_STARTED |
| 20 | Sales Person | — (no prototype) | — | — | NOT_STARTED (blocked: no approved prototype) |
| 21 | Principal (school_admin) | principal_app_prototype.html | principal | principal_home_fidelity_test | AUDIT_IN_PROGRESS (prior 246-interaction baseline exists) |
| 22 | Vice Principal (C88) | vice_principal_app_prototype.html | vice_principal | — | NOT_STARTED |
| 23 | School Coordinator (C89) | school_coordinator_app_prototype.html | coordinator | — | NOT_STARTED |
| 24 | Teacher | teacher_app_prototype.html | teacher | teacher_home_fidelity_test + teacher_wiring_test | WIRING_BATCH1_DONE (audit 120 acts: LIVE 9/DEAD 3/MISSING 32/SHARED 65; Batch-1 closed nt-publish+qr-scan+report-export→LIVE, sms-send→HONEST; ~28 gaps remain) |
| 25 | Student | student_app_prototype.html | student | student_record_test | NOT_STARTED |
| 26 | Parent | parent_app_prototype.html | parent | — | NOT_STARTED |
| 27 | Owner (Primary Owner) | owner_app_prototype.html | owner | owner_home_fidelity + metrics | NOT_STARTED |

## §23.9 audit results (both audits complete, re-verified at HEAD 920e629 / commit 920e629)

### Principal — 246 distinct data-acts (prior baseline RE-CORRECTED, was mis-bucketed)
| Bucket | Prior | Now | Note |
|---|---|---|---|
| LIVE | 37 | **25** | prior counted screen-load reads + toasts as LIVE; now strict save/mutation with verified api chain |
| HONEST-SAMPLE | 7 | **11** | |
| DEAD-BUTTON | 38 | **59** | +21 — AccessScreen/Studio/Checkout/Social/NewRequest/Purchase/Requests/Quote/Invoice are UI-only (final api, 0 widget.api calls) |
| MISSING | 132 | **31** | −101 (prior inflated by mis-bucketing DEAD + SHARED) |
| SHARED-CONTROL | 29 | **119** | +90 (app-wide close-dialog/tab/toggle/filter boilerplate) |
| UNCERTAIN | 3 | **1** | attalert-save untraceable — refused to infer |
- 45 distinct widget.api methods all resolve to real endpoint + @RequireScope.
- Top gaps: reprint approvals (DEAD — gate on whole queue), complaint creation (MISSING),
  correction approvals (MISSING), bulk student import (MISSING), delivery ack (MISSING),
  vendor request/quote/PO/payment chain (MISSING/DEAD), **Access governance SECURITY: deactivate-user/
  force-logout/restrict/grant-delegation all DEAD — AccessScreen UI-only, access not revocable from app**.
- Inventory: `C:/Users/shiva/AppData/Local/hermes/cache/scratch/principal_audit_239.md`.

### Teacher — 120 distinct data-acts (162 occurrences)
| Bucket | Count | Top items |
|---|---|---|
| LIVE | **9** | att-submit, edit-profile, change-password, mark-all-read, goto-attendance/verify/proof/students, dl-share |
| HONEST-SAMPLE | **11** | Approve/Reject/Endorse/Verify/Print/Send via showBlockedDialog (explicit honest reason R-1/R-4/no-endpoint) |
| DEAD-BUTTON | **3** | **nt-publish** (ops:1271, api.createNotice POST /school/notices exists unused) · **sms-send** (ops:1161) · **qr-scan** (ops:1200) — onTap left null, SILENTLY dead (violates §13/§19) |
| MISSING | **32** | report-export (exportSchoolReportsCsv built never called) · ticket-raise · Add-Student (submit-student-full + ns-photo) · attendance helpers (att-all/draft/reset/correction — PATCH /attendance/:id/override exists) |
| SHARED-CONTROL | **65** | |
| UNCERTAIN | 0 | |
- Fidelity test proves ONLY home screen; 3 DEAD-BUTTONs on SMS/QR/Notice screens → §23.9 NOT satisfied by home test alone.
- Inventory: `C:/Users/shiva/AppData/Local/hermes/cache/scratch/teacher_audit_239.md`.

## Resume-from (next session)
1. **TEACHER Batch-1 DONE (commit `bcb2afd`):** nt-publish/qr-scan/report-export→LIVE,
   sms-send→HONEST-SAMPLE. Next: **Teacher Batch-2** — ticket-raise, Add-Student
   (submit-student-full + ns-photo), attendance helpers (att-all/draft/reset/correction —
   PATCH /attendance/:id/override exists). TDD on main session, teacher files only.
2. Then **principal gaps** (59 DEAD + 31 MISSING) — prioritize SECURITY-relevant Access
   governance (deactivate-user/force-logout/restrict — AccessScreen UI-only) + reprint approvals
   + complaint/correction creation. Delegate via TDD subagents (sequential, principal files only).
3. Then SP/owner/designer (have fidelity tests), then no-fidelity-test roles (VP, coordinator,
   student, parent, vendor_fe, sub-vendor, photographer, accountant full audit). Sales Person
   blocked on missing prototype (row 20).

## Constraints honored
- Role-app file edits are SEQUENTIAL (shared `role_router.dart` + `api.dart`); read-only audits
  may be parallel (≤2 subagents).
- Owner parallel edits to mobile lane: `.metadata` only — lane separation honored. No `lib/`
  owner edits uncommitted at lane start.
- Never mark VERIFIED on analyze/tests alone; each role needs the full §23.9 interaction audit
  + prototype compliance + business-logic fidelity.