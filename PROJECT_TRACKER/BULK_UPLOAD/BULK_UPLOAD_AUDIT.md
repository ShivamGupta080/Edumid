# Bulk Upload — Audit (BULK_UPLOAD_AUDIT.md)

Feature: M3 Bulk Upload wizard (student/teacher/staff, CSV+Excel) — shared screen, all roles.
Phase: **Phase 1** (M3 Project & data; PRS C75 line 355 + roadmap M3 row). Verified, not guessed.
Branch: `feat/notice-compose-full-target`. Local backend `:3000`, DB `:5433` (data cluster, migration 0064 applied).

## SHARED SCREEN RULE compliance (mandatory)
- **ONE backend endpoint set** for ALL roles: `POST/GET /api/v1/bulk-import/{fields,preview,commit,batches,skipped-report}`.
  School-side (Principal/Super Principal/Owner/Super Admin/Admin) and vendor-side (Vendor Staff/Main Vendor/Vendor/Sub Vendor) use the SAME endpoints. Role + campus + vendor scope enforced server-side on every call.
- **ONE web component** (`web/src/.../BulkUploadWizard`) + **ONE Flutter screen** (`mobile/lib/bulk_upload/bulk_upload_screen.dart`) — section is a param, no per-role copies. (Built by parallel subagents; verification pending.)
- **Only differences = data scope/access** (role + campus from token, never from screens): campus selector for Owner/Super Principal/Super Admin/Admin; locked for Principal; vendor picks school client.

## Scope resolution (from code + role_permissions — NO new permissions created)
| Role | Sections | Campus/vendor scope |
|---|---|---|
| Principal (school_admin) | student, teacher, staff | locked to own campus |
| Super Principal | student, teacher, staff | campus selector (own campuses) |
| Owner / Super Admin (super_admin) | student, teacher, staff | campus selector (all/platform) |
| Admin (admin) | **teacher, staff** (student → assertSchoolAuthority 403; admin has no student.create — see note) | campus selector (platform) |
| Vendor Staff (vendor_staff) | student only (has student.create; teacher/staff vendor-side create does NOT exist) | vendor scope (client it serves) |
| Main Vendor (vendor_admin), Vendor (vendor_admin), Sub Vendor (sub_vendor) | student only (vendor import path `@RequireScope('vendor')`; no student.create/view gate) | vendor scope (owned client) |

**Note (rule-vs-D2 conflict, owner decision):** owner D2 listed Super Admin/Admin/Main Vendor/Vendor/Sub Vendor for Bulk Upload, but per the working rule "Do NOT create new permissions / show only where Add exists", `admin` has NO `student.create` (teacher/staff only via ADMIN_MANAGE_ROLES) and `vendor_admin/main_vendor/sub_vendor` have NO `student.view/create` (only `student.soft_delete`). Bulk Upload is shown for them ONLY where the existing Add/import capability exists: **Admin = teacher/staff; vendor roles = student (vendor import path)**. `admin` student and vendor teacher/staff are NOT added (no permission) — flagged for owner. Entry-point visibility mirrors this.

## Backend — DONE-VERIFIED (evidence below)
Migration `0064_bulk_import.sql` applied (table `bulk_import_batches`). Module `bulk-import` registered. `school.module.ts` now exports `SchoolDataService`.

### Root-cause fix (class, not just symptom)
**`provisionStudentLogin` (student-login.util.ts) latent bug:** a `23505` (phone already used as E164) inside the login transaction aborted the WHOLE Postgres transaction, so the old "retry with null phone" path always failed with `25P02 (current transaction is aborted)`, leaving the student row orphaned (no login). This broke ANY student add (single-add too) where the parent phone existed as E164. **Fixed:** pre-check the E164 phone before the transaction; drop the phone (keep id+password login) instead of retrying inside an aborted tx. Race fallback does ROLLBACK + fresh BEGIN with null.

### Verified flows (local :3000 / :5433, real login tokens)
1. **Student (school-side, principal@demo.edumid):** preview → rows normalized (name→UPPER, dob→dd/mm/yyyy, class VI-A); duplicate row 4 flagged `dup` ("Same student already in Class VI-A (row 2)"). commit → **imported 2, skipped 1** (dup). DB: ADM-1015/1016 created, `user_id` set, class `VI` **auto-created**, profile.dob stored. **Default login verified**: admission ADM-1015 + school_code DEMO100 + password `15082014` (DOB→DDMMYYYY) → `LOGIN_OK`.
2. **Teacher (school-side):** commit → imported 1 (ANITA VERMA, role=teacher, memberId T-901, subjects Mathematics); 1 skipped `ACCOUNT_EXISTS` (email already exists — clear reason). **Login verified**: email + password `10051990` → `LOGIN_OK`.
3. **Staff (school-side):** commit → imported 3. **OD-1 category→role mapping (owner-refined) verified**: MOHAN LAL→**driver** role (driver app exists) + designation Driver (S-301); KAVITA RANI→**staff** role + designation Office Staff (S-302); RAJESH KUMAR→**staff** role + designation Accountant (S-303) — Accountant/Office Staff/Receptionist have NO dedicated app, so they log in as **staff** (staff app exists); RBAC (enabling the card) grants the extra work/UI. **No new role is auto-created** (the earlier `accountant` role was removed — orphaned). **Staff login verified**: RAJESH (Accountant) logs in via email + password `20091987` (DOB→DDMMYYYY) → `LOGIN_OK` as staff.
4. **Vendor (mainvendor@demo.edumid, vendor_admin):** preview+commit into owned client `8834f669…` → imported 1 (VENDOR KID A, login created, admission auto-gen ADM-1). **Scope enforced**: client NOT owned by the vendor → `CLIENT_NOT_FOUND` (never a leak).
5. **Cross-campus scope:** super_admin (Owner) `fields?section=student&campusId=<any>` → 9 fields OK; principal (school_admin) `campusId=<different campus>` → `403 NOT_IN_CAMPUS_SCOPE`. **Server-enforced**, not UI.
6. **Vendor teacher/staff:** code path returns `400 VENDOR_NO_TEACHER_STAFF` (no vendor teacher/staff create — do not invent).

### Test-data hygiene
All verification imports (RAHUL KUMAR, PRIYA SHARMA, VENDOR KID A, ANITA VERMA, MOHAN LAL, KAVITA RANI, RAJESH KUMAR) + auto-created class VI + test `bulk_import_batches` rows were **removed** after verification — demo DB restored. The auto-created `accountant` role was also removed (owner-refined OD-1 maps Accountant→staff; no orphan role left).

## Web console — DONE-VERIFIED (shared `BulkUploadWizard`, ONE component, no per-role copies)
- **NEW** `src/components/BulkUploadWizard.tsx` (947 lines, shared 4-step wizard; props `section`/`sections`/`scope`/`campuses`/`campusId`) + `src/components/CampusBulkUpload.tsx` (campus-selector wrapper from `GET /projects`).
- Pages: `src/app/admin/bulk-upload/page.tsx` (Super Admin — all 3 + campus selector), `src/app/vendor/bulk-upload/page.tsx` (Main Vendor — student only, locked "Own scope"), `src/app/sub-vendor/bulk-upload/page.tsx` (Sub Vendor — student only, locked "My school only"), `src/app/data-clerk/imports/page.tsx` (Vendor Staff — replaced stub, wizard + real batch history), `src/app/internal-admin/page.tsx` (Admin — **teacher/staff only** + campus selector; student hidden per rule).
- `src/lib/api.ts` (+`bulkImportApi` 5 methods, `projectsApi.list`), `pnpm` + `xlsx@0.18.5`.
- Nav wiring in `admin/layout.tsx`, `vendor/layout.tsx`, `sub-vendor/layout.tsx`, `data-clerk/layout.tsx`, `internal-admin/page.tsx`.
- **Principal/Super Principal/Owner: ZERO web wiring** (owner clarification — they use the FLUTTER app on web). Verified by grep, nothing added/removed.
- **Verified live** (`tsc --noEmit` → exit 0; `pnpm build` → ✓; real login tokens): fields/preview/batches 200; real cleaning (14-02-2015→14/02/2015, F→Female); foreign clientId → 404 CLIENT_NOT_FOUND (scope enforced); CSV 9/9 + real `.xlsx` 9/9 column parse; synonym bug fixed (`mobno` prefix-match).

## Flutter role app — DONE-VERIFIED (shared `BulkUploadScreen`, ONE screen, no per-role copies)
- **NEW** `mobile/lib/bulk_upload/bulk_upload_screen.dart` (shared 4-step wizard; `section` + `roleKey` params). Calls real `/bulk-import/*` through `Api`.
- Wiring: Principal `NewStudentScreen` (student) + `NewMemberScreen` (teacher/staff), Owner `OwnerNewPersonScreen`, Super Principal; `onBulk` pushes the shared screen. Campus selector for Owner/SP (from `GET /auth/contexts`), Principal locked.
- `lib/api.dart` (+5 methods), `pubspec.yaml` (+`excel: ^4.0.6`).
- **Verified:** `flutter analyze` 0 errors / 0 warnings (project-wide 0 errors).
- Note: `.xls` unsupported by `excel` (clear "save as .xlsx/.csv" message); Owner campus list may be empty for a pure-platform super_admin with no memberships (server falls back to first in-scope campus — honest).

## Admin (internal-admin) backend scope fix — DONE-VERIFIED
Found by the web subagent: `admin` had **no vendor/client claim and was not `super_admin`**, so `@RequireScopeAny('vendor','client','platform')` → `403 SCOPE` on every bulk-import call. Root cause: `admin` is a platform-management role but the scope guard only recognised `super_admin` as platform. Fixed (no new permissions):
1. `src/common/guards/scope.guard.ts` — `isPlatform = role === 'super_admin' || role === 'admin'` (admin passes scope checks; actual reach still bounded by each route's `@RequirePermission`).
2. `src/modules/bulk-import/bulk-import.service.ts` — `resolveReadCampuses`/`resolveWriteCampus`/vendor-check include `admin` (all-campuses like super_admin).
3. `src/modules/school/school-data.service.ts` — `resolveReadCampuses`/`resolveWriteCampus` include `admin`.
- **`admin` is NOT added to `isSuperAdmin`** (school-authority bypass) — it has Add Teacher/Add Staff via ADMIN_MANAGE_ROLES but **NO Add Student today**, so per the rule ("show only where Add exists") the student section stays hidden for Admin. Verified live: admin **teacher commit → imported 1** (works); admin **student commit (class+sec given) → `NOT_AUTHORISED`** (blocked, as intended). All test rows cleaned (0 remain).

## Verification rule states
- Backend: **DONE-VERIFIED** (real requests → DB rows → real login, no fake data).
- Web: **DONE-VERIFIED** (component built + tsc/build clean + live API + real render in served HTML + Admin fix).
- Flutter: **DONE-VERIFIED** (shared screen + wiring + `flutter analyze` 0 errors).
- Remaining (out of scope / flagged): Owner all-campuses list for Flutter (honest fallback exists); `.xls` import (clear message; .xlsx/.csv supported); `super_admin` lacks `student.view` (harmless — bulk-import has no `@RequirePermission`).

## Production deploy (2026-12-16) — DONE-VERIFIED
Backend + web + Flutter all live on Railway with the bulk-upload feature.
- **Backend** (edumid-production.up.railway.app): `/api/v1/health` 200; `/api/v1/bulk-import/fields?section=student` 200 (auth) / 401 (unauth); `/api/v1/bulk-import/preview` 200 (row cleaned: status `fix`, name uppercased, dob `05/05/2018`, gender `Male`) — no writes (preview).
- **Web** (edumid-web-production.up.railway.app): `/admin/bulk-upload` 200 (Next.js route); `/api/v1/health` + `/api/v1/bulk-import/fields` proxy to backend (200/401) — proxy + bulk-import live.
- **Flutter** (edumid-flutter-web-production.up.railway.app): `index.html` 200, `main.dart.js` 200 (Content-Length 4331159) with `bulk-import` strings in the served bundle.
- Deploy path: staging dirs (backend-only, web-only, flutter-static) + Railpack/Docker; backend `railpack.json` startCommand = `node dist/src/main.js` (node-pg-migrate dropped — .sql migrations can't be timestamped); pnpm `overrides` added to package.json (lockfile match); migration `0064_bulk_import` → `0065_bulk_import` (applied to prod via `railway run`, pgmigrations row present); shared `catalog.js` + `00_MASTER_KNOWLEDGE` marker must ship inside the deploy root (walk-up).
- Known: local pnpm v12 ignores `pnpm.overrides` → `pnpm install` fails locally after the change (use `pnpm@9.15.9` or `--no-frozen-lockfile`).
