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

| 2 | **Prototype refresh (owner UI update)** — 16 role prototypes rewritten by owner on 2026-12-25 22:04–23:27 (new design system: `.stat-card .quick-card .kpi-tile .list-item .pill .class-tile .tone` + tone colour engine). Supersedes the Dec-24 copies. UI truth for the student→parent→teacher→principal parity job. | 2026-12-25 | `02_DESIGN/Mobile_Design/*_hermes.html` × 16 (student, parent, teacher, principal, staff, vice_principal, school_coordinator, school_owner, super_principal, accountant, designer, driver, operator, vendor_fe + principal_design_proof_studio_hermes, principal_proof_workflow_hermes). md5 verified equal: student `05b89f47…`, parent `dbab849c…`, teacher `1fd4f792…`, principal `e38838eb…` | pending commit | copy md5-verified; prototype served on :8190; Flutter build on :8184 is the OLD UI (21:48) so a gap list is expected | `D:\EDUMID` copies remain (read-only source); old `*_app_prototype.html` are deleted in D:\EDUMID and stay deleted here |

| 3 | **Teacher round 2 — prototype resync + owner per-screen animation docs + scoped permission migration** | 2026-12-26 | `02_DESIGN/Mobile_Design/teacher_app_hermes.html` (920,799 B `b1e426bd63e0` → 938,698 B `ab39589806354616`); `03_SOURCE_CODE/backend/migrations_chain/0082_teacher_student_view.sql` (**force-added — folder is `.gitignore:83`**); `PROJECT_TRACKER/TEACHER_SCREEN_INVENTORY.md`; `_visual_audit/TEACHER_SCREENS_ONE_BY_ONE.html` + `teacher_md_inventory.json` | pending commit | flutter analyze 0 errors; build web OK (5,265,320 B); jest teacher 30/32 (2 pre-existing); live /teacher/* 200/403/401; attendance POST 200 marked:2 | Owner's 38 MD animation docs stay in the owner's zip (not vendored); demo data (1 project, 3 classes, 131 students, 2 user_classes) lives in the local DB only — not in git |

**Note on 0082:** the file was `git add -f`'d by owner approval because `migrations_chain/` is gitignored — without it a Railway deploy ships code that guards on `student.view` with no grant, so teacher data screens return 403 again. Revert of the grant: `DELETE FROM role_permissions WHERE role_id=(SELECT id FROM roles WHERE key='teacher') AND permission_id=(SELECT id FROM permissions WHERE key='student.view');`

## Pre-migration audit (baseline, 2026-12-23)

**D:\_edumid_main_all** — clean, 1 uncommitted file: `AGENTS.md` (lead edit). Last commit: `06548f2`.

**D:\EDUMID** — uncommitted changes present:
- Modified: backend src (app.module, main, clients, students.service, photos, school-data, teacher), mobile principal/student/teacher screens, web sub-vendor/vendor pages, AGENTS.md, PROJECT_TRACKER/PROTOTYPE_TO_PRODUCTION_TRACEBILITY.md
- Deleted: prototype files (principal, teacher, staff, driver, operator, owner, etc.), idcard_tracking files, sub_vendor_console.html
- Untracked: *_hermes.html prototypes, sub_vendor_console_v2.html, backend scripts/logs, form-settings module, data-hub module, photo-studio specs, teacher-proof modules, PROJECT_TRACKER new files, root level files (saasapp, edumid-fw-deploy, etc.)

**Backup:** D:\EDUMID_BACKUP_20261223\EDUMID_FULL (running in background, pid 12256)
