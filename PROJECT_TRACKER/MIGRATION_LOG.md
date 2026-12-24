# EDUMID Migration Log — D:\EDUMID → D:\_edumid_main_all

## Rule source
`.hermes.md` — ON-DEMAND MIGRATION RULE (10 points)

## Log format per migration
| # | Feature | Date | Files moved (source → target) | Commit ID | Build/Test | What remains in D:\EDUMID |
|---|---------|------|-------------------------------|-----------|------------|---------------------------|

## Migrations

| # | Feature | Date | Files moved | Commit ID | Build/Test | What remains |
|---|---------|------|-------------|-----------|------------|---------------|

| 1 | Teacher lane — POST /teacher/proofs/:id/flag + /correction routes, flagProof() / submitTeacherCorrection() service methods, TeacherCardsScreen UI, T1–T24 1-based screen index | 2026-12-24 | `03_SOURCE_CODE/backend/src/modules/teacher/teacher.controller.ts`, `teacher.service.ts`; `03_SOURCE_CODE/mobile/lib/teacher/teacher_app.dart`, `teacher_screens.dart`; `PROJECT_TRACKER/SCREEN_NUMBER_INDEX.md`, `.json` | pending commit | nest build success; flutter analyze 0 errors / 0 new warnings; web build HTTP 200 on :8184 | — |

## Pre-migration audit (baseline, 2026-12-23)

**D:\_edumid_main_all** — clean, 1 uncommitted file: `AGENTS.md` (lead edit). Last commit: `06548f2`.

**D:\EDUMID** — uncommitted changes present:
- Modified: backend src (app.module, main, clients, students.service, photos, school-data, teacher), mobile principal/student/teacher screens, web sub-vendor/vendor pages, AGENTS.md, PROJECT_TRACKER/PROTOTYPE_TO_PRODUCTION_TRACEBILITY.md
- Deleted: prototype files (principal, teacher, staff, driver, operator, owner, etc.), idcard_tracking files, sub_vendor_console.html
- Untracked: *_hermes.html prototypes, sub_vendor_console_v2.html, backend scripts/logs, form-settings module, data-hub module, photo-studio specs, teacher-proof modules, PROJECT_TRACKER new files, root level files (saasapp, edumid-fw-deploy, etc.)

**Backup:** D:\EDUMID_BACKUP_20261223\EDUMID_FULL (running in background, pid 12256)
