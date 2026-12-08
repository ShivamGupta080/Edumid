# Flutter Role-App Lane — Master Progress (§23.9 UI-Complete Track)

Lane owner: Hermes (Flutter lane). Started 2026-12-08.
Gate: §23.9 UI-complete = all prototype screens implemented + interactions wired + APIs
integrated + responsive checked + screenshots compared. **A role is NOT VERIFIED from
`flutter analyze 0 errors` alone** (edumid-flutter-role-app skill rule).

Status vocabulary: NOT_STARTED / AUDIT_IN_PROGRESS / PARTIAL / VERIFIED / BLOCKED.

## Fresh entry-gate baseline (verified this session, 2026-12-08)
- `flutter analyze` (03_SOURCE_CODE/mobile): **0 errors / 0 warnings** (608 info-lints only).
- `flutter test`: **55/55 passed, exit 0** (incl. principal/teacher/SP/owner fidelity +
  designer live-wiring widget tests + accountant data tests).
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
| 24 | Teacher | teacher_app_prototype.html | teacher | teacher_home_fidelity_test | AUDIT_IN_PROGRESS |
| 25 | Student | student_app_prototype.html | student | student_record_test | NOT_STARTED |
| 26 | Parent | parent_app_prototype.html | parent | — | NOT_STARTED |
| 27 | Owner (Primary Owner) | owner_app_prototype.html | owner | owner_home_fidelity + metrics | NOT_STARTED |

## Resume-from (next session)
1. Finish the principal §23.9 interaction audit (prior baseline: LIVE 37 / HONEST-SAMPLE 7 /
   DEAD-BUTTON 38 / MISSING 132 / SHARED-CONTROL 29 / UNCERTAIN 3 = 246). Re-verify against
   current HEAD; wire DEAD-BUTTON/MISSING gaps on main session (TDD).
2. Then teacher (audit dispatched in parallel), then SP/owner/designer (have fidelity tests).
3. Then the no-fidelity-test roles (VP, coordinator, student, parent, vendor_fe, sub-vendor,
   photographer, accountant full audit). Sales Person blocked on missing prototype (row 20).

## Constraints honored
- Role-app file edits are SEQUENTIAL (shared `role_router.dart` + `api.dart`); read-only audits
  may be parallel (≤2 subagents).
- Owner parallel edits to mobile lane: `.metadata` only — lane separation honored. No `lib/`
  owner edits uncommitted at lane start.
- Never mark VERIFIED on analyze/tests alone; each role needs the full §23.9 interaction audit
  + prototype compliance + business-logic fidelity.