# Flutter Role-App Lane — Master Progress (§23.9 UI-Complete Track)

Lane owner: Hermes (Flutter lane). Started 2026-12-08.
Gate: §23.9 UI-complete = all prototype screens implemented + interactions wired + APIs
integrated + responsive checked + screenshots compared. **A role is NOT VERIFIED from
`flutter analyze 0 errors` alone** (edumid-flutter-role-app skill rule).

Status vocabulary: NOT_STARTED / AUDIT_IN_PROGRESS / PARTIAL / VERIFIED / BLOCKED.

## Fresh entry-gate baseline (verified this session, 2026-12-08)
- `flutter analyze` (03_SOURCE_CODE/mobile): **0 errors / 0 warnings** (608 info-lints only).
- `flutter test`: **64/64 passed, exit 0** (post teacher Batch-2; 55 at lane start → 59 Batch-1 →
  64 Batch-2). `flutter analyze`: 0 errors / 0 warnings.
- Live stack: backend :3000 = 200, portable Postgres :5433 = up, prod = 200.

## Role × §23.9 status (12 mobile surfaces, matrix §1 rows 16–27)
| Row | Role | Prototype | Flutter dir | Fidelity test | §23.9 status |
|-----|------|-----------|-------------|---------------|--------------|
| 16 | Main Vendor | vendor_fe_app_prototype.html | vendor | vendor_roster_filter_test | NOT_STARTED |
| 17 | Sub Vendor | (C73 mobile sub-vendor) | vendor | — | NOT_STARTED |
| 18 | Accountant | accountant_app_prototype.html | accountant | accountant_app_widget + data | §23.9 AUDIT dispatched (read-only, parallel) |
| 19 | Field Photographer / Data Collector | 02_DESIGN/Mobile_Design role app | (capture/roster) | — | NOT_STARTED |
| 20 | Sales Person | — (no prototype) | — | — | NOT_STARTED (blocked: no approved prototype) |
| 21 | Principal (school_admin) | principal_app_prototype.html | principal | principal_home_fidelity_test | **OWNER-GATED (RCN-12 Option 2)** — wiring BLOCKED pending owner GATE-1 authorization; read-only §23.9 audit DONE (246 acts: LIVE 25/DEAD 59/MISSING 31/SHARED 119/UNCERTAIN 1). DO NOT edit lib/principal/** without owner authorization |
| 22 | Vice Principal (C88) | vice_principal_app_prototype.html | vice_principal | — | NOT_STARTED |
| 23 | School Coordinator (C89) | school_coordinator_app_prototype.html | coordinator | — | NOT_STARTED |
| 24 | Teacher | teacher_app_prototype.html | teacher | teacher_home_fidelity_test + teacher_wiring_test | WIRING_BATCH2_DONE (audit 120 acts: DEAD 3→0, LIVE 9→15 via bcb2afd+b980470; all DEAD + top MISSING now LIVE or honest-blocked; remaining = lower-tier MISSING + responsive + screenshots before §23.9-VERIFIED) |
| 25 | Student | student_app_prototype.html | student | student_record_test | NOT_STARTED |
| 26 | Parent | parent_app_prototype.html | parent | — | NOT_STARTED |
| 27 | Owner (Primary Owner) | owner_app_prototype.html | owner | owner_home_fidelity + metrics | §23.9 AUDIT dispatched (read-only, parallel) |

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

## GOVERNANCE CONFLICT (found 2026-12-08 resume) — affects principal lane
- **`EdumID_Hermes_Master_Directive.md` is NOT on disk** (4th confirmation: cron runs 5/6/7 + this
  resume). It is a Hermes attachment that never landed in the repo. Work proceeds on the tracker
  files (CHECKPOINT / EDUMID_TASK_QUEUE / SKILL_USAGE_LEDGER / matrix), which encode its requirements.
- **PRINCIPAL app wiring is OWNER-GATED.** The owner's own `PROJECT_TRACKER/PRINCIPAL_APP/` tracker
  (dirty, uncommitted edits in the working tree) records **RCN-12 Option 2 (02 Dec 2026, final):
  "Phase 1 NOT AUTHORIZED — existing implementation preserved untouched"** (`OWNER_REVIEW_DECISIONS.md`
  §F). Principal build/wiring needs **GATE-1 owner authorization**. Therefore principal §23.9 gaps
  (59 DEAD + 31 MISSING, incl. security Access-governance) are **NOT wired by this lane** — editing
  `lib/principal/**` would violate the standing preserved-untouched policy. Read-only audit was done
  (above) but no code changes. **Owner must authorize GATE-1** to proceed on principal.
- **Teacher prototype is being actively modified by the owner** (`02_DESIGN/Mobile_Design/
  teacher_app_prototype.html`, 504 insertions uncommitted). Teacher further wiring is deferred
  until that lands (wiring against a moving prototype = wasted/risky). Batch-1+2 wiring stands on
  the prototype as of HEAD 2b26177.

## Resume-from (next session)
1. **Owner + Accountant §23.9 audits dispatched** (read-only, parallel, non-principal, stable
   prototypes). On return: record six-bucket baselines, then wire their top gaps via TDD subagents
   (teacher-files-only-style partition; neither role is RCN-12-gated).
2. **Principal = BLOCKED on owner GATE-1** (RCN-12). Do NOT touch lib/principal/**. Surface the
   authorization ask to the owner; the security-relevant Access-governance gaps make it high-value
   IF authorized.
3. **Teacher further wiring deferred** (owner editing its prototype). Batch-1+2 stand; remaining
   lower-tier gaps + responsive + screenshots after the owner's prototype edit lands.
4. Then VP, coordinator, student, parent, vendor_fe, sub-vendor, photographer (audits, then wire).
   Sales Person blocked on missing prototype (row 20).

## Constraints honored
- Role-app file edits are SEQUENTIAL (shared `role_router.dart` + `api.dart`); read-only audits
  may be parallel (≤2 subagents).
- Owner parallel edits to mobile lane: `.metadata` only — lane separation honored. No `lib/`
  owner edits uncommitted at lane start.
- Never mark VERIFIED on analyze/tests alone; each role needs the full §23.9 interaction audit
  + prototype compliance + business-logic fidelity.