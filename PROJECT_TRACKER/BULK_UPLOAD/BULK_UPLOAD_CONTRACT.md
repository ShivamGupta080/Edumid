# Bulk Upload — API Contract (source of truth for web + Flutter shared screens)

Base: `{API_BASE}/api/v1` (school-side + vendor-side SAME endpoints — SHARED SCREEN RULE).
All requests require the logged-in user's Bearer token. All responses `{ data: ... }`.

## 1. GET /bulk-import/fields?section=student|teacher|staff[&campusId=]
Returns the section's field list from the school's **Form Settings** + synonyms:
```json
{ "data": [ { "key": "name", "label": "Full Name", "required": true, "type": "name", "synonyms": ["fullname","studentname"] }, ... ],
  "formSettings": { "fields": [ { "key": "custom", "label": "Custom", "required": false, "type": "text" } ], "required": { "name": true } } }
```
Field keys (per section): student = id(Admission No), name, father, mother, dob, gender, cls, sec, mobile;
teacher = id(Employee ID), name, dob, gender, mobile, email, subject; staff = id, name, father, dob, mobile, desig, subtype(Staff Category).

## 2. POST /bulk-import/preview
Body: `{ section, campusId?, clientId?, rows: [{"<sourceHeader>": "<value>", ...}], mapping: {"<sourceHeader>": "<fieldKey>"}, options: { idMode: 'auto'|'file', mobileMode: 'blank'|'skip' } }`
- `rows` = client-side parsed rows (CSV/Excel via xlsx.full.min.js), one object per row, keys = original headers.
- `mapping` = sourceHeader → fieldKey (one field ← one column).
- `campusId` = target campus (Owner/Super Principal/Super Admin/Admin/Principal pass it; Vendor roles pass `clientId` = school client id). Single-campus school roles may omit → token campus.
Response (no writes): `{ data: { clientId, section, rows: [ { i, row, raw, cleaned, status, notes, idDup } ] } }`
- `status`: `ok` | `fix` (auto-corrected) | `dup` (duplicate/suspected) | `err` (invalid → skipped by default).
- `notes`: `[["err"|"dup"|"warn", "reason"], ...]`. `cleaned` = the cleaned values (struck-through original shown when changed).

## 3. POST /bulk-import/commit
Body: `{ section, campusId?, clientId?, rows, mapping, options, decisions: {"<rowIndex i>": "import"|"skip"}, idempotencyKey? }`
- `decisions` = per-row override (default: ok/fix→import, dup/err→skip). "Import with new number" = set idMode auto + decisions[i]="import".
- Idempotent: same `idempotencyKey` returns the prior batch (no double insert). One transaction per batch.
Response: `{ data: { id, total_rows, imported_rows, skipped_rows, auto_fixed, status }, skipped: [ {row, name, reason} ] }`

## 4. GET /bulk-import/batches?[campusId=]  → history (last 50)
## 5. GET /bulk-import/skipped-report/:batchId → text/csv download

## Scope (server-enforced — do NOT replicate in UI beyond hiding the entry point)
- **Sections available per role** (from Add permission today, no new permissions):
  - Principal, Super Principal, Owner, Super Admin, Admin → student + teacher + staff.
  - Vendor Staff, Main Vendor, Vendor, Sub Vendor → **student only** (vendor-side; teacher/staff would 400 `VENDOR_NO_TEACHER_STAFF`).
- **Campus selector**: Owner & Super Principal (and Super Admin/Admin) choose a campus (or their scope); Principal/Vice Principal/Coordinator locked to own campus; vendor roles pick the school client (vendor scope).
- **Entry point visibility**: show "Bulk upload" next to the single-add form ONLY where that role has Add permission today (school side: the role's existing Add Student/Add Teacher/Add Staff screen; vendor side: the student Add/import screen).

## UI flow (identical everywhere — 1 web component + 1 Flutter screen)
1. **Upload**: drag&drop `.csv/.xlsx/.xls`, parse client-side (xlsx.full.min.js; CSV via the lib too), "Download blank template" (from fields endpoint; header row = field labels), ask idMode (Auto-generate / Use numbers from my file).
2. **Match columns**: each file column → 3 sample values + dropdown of field labels (auto-match by synonym/partial; "Don't import"; block Continue until required fields mapped).
3. **Review & fix**: chips (All / Ready / Auto-fixed / Need your decision / Will be skipped), table of cleaned values (original struck-through when changed), "What we found" notes, per-row Import/Skip/Import with new number/Import anyway, bulk "Skip all flagged", invalid-mobile choice (Leave blank and import / Skip row).
4. **Done**: counts imported/skipped, skipped list with reasons, "Download skipped rows" CSV, "Upload another file".

## Write behaviour (server, matches prototype + owner rules)
- Default login for every uploaded student/teacher/staff: password = DOB → **DDMMYYYY** (D-021); XL `password` column overrides (teacher/staff only).
- Staff category (subtype) → login role: Driver→driver, Accountant→accountant, Office Staff/Receptionist→staff role + designation; missing role/category auto-created at write time.
- Class/section in the XL that is missing from the class list is **auto-created**.
- Every record lands in its respect list with its subtype (student→class roster, teacher→teachers, staff→staff/Driver/Accountant/Office-Staff lists).
