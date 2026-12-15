# EDUMID — BULK UPLOAD FEATURE (task specification)

**Phase:** Phase 1 (M3 Project & data — import, mapping, validation, duplicates, form settings, roster; PRS C75: Phase 1 = full ID-card workflow). Verified against `07_AI_AGENTS/Reports/Phase0/09_Development_Roadmap.md` M3 row + PRS C75 (line 355). NOT Phase 2.

**Authoritative inputs (in order):**
1. Owner SHARED SCREEN RULE (single shared screen per surface; role/campus scope server-side).
2. Formal task (2026-12-15): "Build the Bulk Upload feature (CSV/Excel)… following the approved prototype `edumid-bulk-upload.html`".
3. Owner clarifications (2026-12-15): staff subtypes (Driver/Office Staff/Receptionist/Accountant → respective lists), class/section auto-create, staff category auto-create, default login + password-from-XL for ALL uploaded student/teacher/staff.

## 1. Feature placement (shared screen, per surface)

One shared screen/component per surface — web console and Flutter role app. NO per-role screens.

| Role | Surface | Bulk Upload sections (only where role has Add perm today) | Campus scope |
|---|---|---|---|
| Principal (`school_admin`) | Flutter | Student, Teacher, Staff | Locked to own campus (`user.client`) |
| Owner (`super_admin` mobile roleKey) | Flutter | Student, Teacher, Staff | Campus selector — all campuses (platform, ABAC `canAccessCampus`=true) |
| Super Principal (`super_principal`) | Flutter | Student, Teacher, Staff | Campus selector — from `GET /auth/contexts` memberships (ADR-004) |
| Vendor Staff (`vendor_staff`) | Web (`/data-clerk`) | **Student ONLY** (has `student.create`; NO teacher/staff create) | Vendor scope (`user.vendor`) |
| Super Admin (`super_admin`) | Web (`/admin`) | Student, Teacher, Staff | Platform — all campuses (campus selector) |
| Admin (`admin`) | Web (`/internal-admin`) | Student, Teacher, Staff | Platform/vendor scope (campus selector) |
| Main Vendor (`main_vendor`) | Web (`/vendor`) | Student, Teacher, Staff | Vendor scope (`user.vendor`) |
| Vendor (`vendor_admin`) | Web (`/vendor`) | Student, Teacher, Staff | Vendor scope (`user.vendor`) |
| Sub Vendor (`sub_vendor`) | Web (`/sub-vendor`) | Student, Teacher, Staff | Sub-vendor scope (its clients) |

**Owner decision (2026-12-15, D2):** roles = Principal, Super Principal, Owner (mobile) + Vendor Staff, Super Admin, Admin, Main Vendor, Vendor, Sub Vendor (web). Vice Principal / Coordinator are NOT in the owner's final list (task spec §1 mentioned them; owner answer overrides — flagged in audit). **D1 = 3:** CSV + Excel both. **OD-1:** staff category = login role (Driver→driver, Accountant→accountant, Office Staff/Receptionist→staff role + designation; missing role/category auto-created). **OD-2 (agent call):** default login password = DOB→DDMMYYYY for all three sections (D-021 rule, matches prototype DOB field); optional XL `password` column overrides. **OD-4:** client-side parse (prototype `xlsx.full.min.js`), server receives rows JSON (matches existing `ImportsService`).

## 2. Wizard flow (prototype-faithful)

1. **Upload**: `.csv/.xlsx/.xls`, drag-and-drop, "Try sample" (dev only), "Download blank template" (generated from school Form Settings). Ask: does the file have admission numbers (or employee IDs)? → Auto-generate / Use numbers from file.
2. **Match columns**: every file column + 3 sample values + dropdown of school Form-Settings fields. Auto-match headers (normalize → exact synonym → partial longest-synonym). User override / "Don't import". Block Continue until required (from Form Settings) mapped. One column→one field, one field→one column.
3. **Review and fix**: chips (All/Ready/Auto-fixed/Need your decision/Will be skipped), cleaned table with original struck-through on change, "What we found" notes, per-row action (Import/Skip/Import with new number/Import anyway), bulk buttons (Skip all flagged, Use new numbers for number clashes), invalid-mobile choice (Leave blank & import / Skip row).
4. **Done**: counts (imported/skipped/auto-fixed), skipped list with reasons, "Download skipped rows" CSV, "Upload another file".

## 3. Column matching — fields from school Form Settings (NOT hardcoded)

- Fields = the school's Form Settings (`form_settings.settings` JSONB, one row per `client_id`; PRS §782 field list incl. custom fields + required flags). `commerce.service.ts` has the read/upsert (lines 154/182) — reuse as the field source.
- Header normalize (lowercase, strip spaces/dots/symbols) → exact synonym match → partial longest-synonym match.
- **Synonyms in a table Owner/Super Principal can extend** (new headers learned). Migrated synonyms seeded from the prototype's `F` map (name/full name/student name→Full Name; f. name/fname→Father Name; dob/d.o.b→DOB; adm no/admission number→Admission No; class/std/standard→Class; sec/section/div→Section; mobile/mob no/phone→Mobile; emp id/employee id→Employee ID; etc.).

## 4. Formatting & validation (server-side authoritative)

- Full Name → UPPERCASE, trim extra spaces. Other text (father/mother/subject/designation etc.) → Proper Case. Class/Section → uppercase trimmed. Email → lowercase. Gender → Male/Female/Other normalized.
- DOB → dd/mm/yyyy; accept dd/mm/yyyy, dd-mm-yyyy, dd.mm.yyyy, yyyy-mm-dd, Excel serials; reject impossible (31/02/2014), future, <1940 → skip with reason.
- Mobile → digits only, exactly 10 digits, start 6–9; else blank-and-import OR skip-row per user choice (show affected rows).
- Required (from Form Settings) missing → skip with reason.
- Show original + cleaned side by side in review.

## 5. Duplicate checks (against existing DB records, not only in-file)

- Admission No / Employee ID:
  - **Auto mode**: generate next number server-side **inside one transaction** (two uploads can never get the same number).
  - **File mode**: repeated in-file OR already-in-school → held back; default **Skip**; user can "Import with new number". Tell user which rows + why.
- Same student in same Class+Section: same name + father name + DOB.
- Suspected duplicate school/campus-wide: same name + DOB.
- Teachers/staff: duplicate Employee ID + same name + DOB.
- All flagged default Skip; need explicit user decision to import.

## 6. Backend (one endpoint set, all roles; role+campus scope server-side)

- Endpoints (API style follows existing `imports`/`school-data`):
  - `POST /bulk-import/parse` — file (multipart CSV/Excel) → headers + sample rows (no writes).
  - `GET /bulk-import/fields?section=&campusId=` — Form-Settings field list for the section.
  - `POST /bulk-import/preview` — mapping + options → cleaned rows + statuses + notes (no writes).
  - `POST /bulk-import/commit` — per-row decisions → one transaction per batch, idempotent (double-tap safe), tied to batch id.
  - `GET /bulk-import/batches` + `GET /bulk-import/skipped-report/:batchId` — history + skipped rows CSV.
- Enforce role+campus+vendor scope every endpoint. Validate file type/size (5 MB / 5000 rows, configurable). Reject macro/formula injection (`= + - @` leading cells → treated as text).
- Audit log: who, file name, campus, counts (imported/skipped/auto-fixed), timestamp; skipped-report per batch.
- Real error codes, never fake success.

### 6.1 Write behavior (owner clarification)
- **Students** → inserted into their Class+Section; if the Class+Section is in the XL but NOT in the class list → auto-create it (`POST /school/classes` `createClass` logic). 
- **Teachers** → teachers list (`createRoleUser(user,'teacher',dto)`).
- **Staff** → staff list **with subtype**: Driver→driver list, Office Staff→office staff list, Receptionist→receptionist list, Accountant→accountant list. If the staff category does not exist → auto-create it + save data there.
- **Default login for ALL uploaded student/teacher/staff**: login created; **password defaults from the XL data** (students: DOB→DDMMYYYY per D-021; teacher/staff: password column or DOB-derived — PENDING DECISION OD-3).
- No preview writes; commit = one transaction per batch, idempotent on batch id.

## 7. Frontend (web + Flutter, prototype-faithful)
- Desktop: tables. Tablet (~820px): same layout, tables scroll sideways. Mobile (~390px): upload+rules stack, steps show only current name, mapping/review become cards with per-field labels, flagged cards colored left border, Back/Import bar sticky bottom, touch targets ≥44px.
- Handle loading/empty/wrong-type/large/network/session-expiry with fix-it messages. Dark mode + keyboard focus on web.

## 8. Acceptance test file (prototype sample rows)
Mixed headers, lowercase names, dd-mm-yyyy + yyyy-mm-dd dates, 8-digit/11-digit/+91 mobiles, repeated admission no in-file, admission no already in school, same student twice in one class, impossible date 31/02/2014. Per role: correct rows imported/held/skipped, formatting exact, skipped report matches, campus scope respected, second upload shows duplicates vs first import.

## 9. Open decisions (owner must answer; listed in audit)
- **OD-1: Staff subtype/category model.** No `staff_categories` table; staff designation/role live in `users.profile` (CreateUserDto `role`/`designation`/`department`). Roles `driver`/`staff` exist; `accountant` via mig 0030; `receptionist`/`office_staff` do NOT exist. Need: does "staff category" = a login role (auto-create the role) OR a profile field/department (auto-create the category value)? Affects schema + role provisioning.
- **OD-2: Default login password for teacher/staff.** createRoleUser requires `password` (argon2). For bulk, password = ? (XL `password` column, or DOB-derived like students, or phone). 
- **OD-3: Role-set discrepancy.** Task lists 6 roles (Owner/SP/Principal/VP/Coordinator/Vendor Staff); earlier chat listed 5 web vendor/platform roles instead. Confirm authoritative set.
- **OD-4: Excel parsing library** on the backend (parsing client-side vs server-side). Prototype parses client-side (`xlsx.full.min.js`) → server receives rows JSON. Recommend: reuse client-side parse (matches prototype), server accepts rows JSON.

## 10. Build order (after decisions)
1. Migration: synonyms table + staff category (per OD-1) + bulk_import_batches audit table.
2. Backend: `bulk-import` module (parse/fields/preview/commit/batches/skipped-report) + scope guards + e2e.
3. Web: shared `BulkUploadWizard` component wired into role apps.
4. Flutter: shared `BulkUploadScreen` wired into Principal/Owner/SP/VP/Coordinator role apps.
5. Acceptance per role×section + audit report `PROJECT_TRACKER/BULK_UPLOAD/BULK_UPLOAD_AUDIT.md`.
