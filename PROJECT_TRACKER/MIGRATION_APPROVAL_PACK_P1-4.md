# EDUMID — Migration Approval Pack: P1-4 Student attendance / timetable / documents module

**Status:** DRAFT — awaiting ONE owner approval before any SQL is applied.
**Directive basis:** §17.4 (Migration Approval Pack — draft all needed tables at once, one owner approval), §20.3 / D3 (owner approved Student attendance + timetable + documents as a separate module "c"), §20.12(4) build order.
**Queue item:** `P1-4` in `PROJECT_TRACKER/EDUMID_TASK_QUEUE.md`.
**Prepared:** 2026-12-09, directive run 20.

> **RENUMBERED 2026-12-10 (directive run 44) — `0044` → `0046` (ODR-4).** The owner landed the ID-card tracking migrations as committed+applied `0044_delivery_receipt_recipient.sql` + `0045_shipment_student_scope.sql` (commits `5855ce3`/`ab2fe45`, applied to `:5433`). `0044`/`0045` are therefore TAKEN; per the standing flag (runs 41/42) and directive §20.12 the P1-4 pack reserves **`0046`**. No SQL applied by this renumber — planning artifact only. Awaiting ONE owner approval (ODR-1) before any SQL.

---

## Why this pack exists

P1-4 turns three Student screens from honest-empty into real data. Two of them have **no backing table** in the current schema:

| Student screen | Backing today | Needs new table? |
|---|---|---|
| Attendance (`GET /student/attendance`) | REAL — reads `attendance` (migration 0017), own-record isolated | **No** — already built + wired (07266ac) |
| Timetable (`GET /student/timetable`) | honest-empty stub (`no-timetable-table`) | **YES — `class_timetable`** |
| Documents (`GET /student/documents`) | honest-empty stub (`no-student-documents-table`) | **YES — `student_documents`** |

Per directive §17.4, new tables require ONE owner approval and a rollback plan before application. This pack is that request. **No SQL has been applied.** Nothing in the working tree references these tables yet.

---

## Proposed migration `0046_phase1_p1_4_student_module.sql` (ADDITIVE ONLY)

### (a) `class_timetable` — the student's own class/section timetable

Owner-recorded default (§20.3 PROVISIONAL): timetable shows the student's OWN class and section, configured by the school (Principal or Coordinator). Read-only for students.

```sql
CREATE TABLE IF NOT EXISTS class_timetable (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id    UUID NOT NULL REFERENCES clients(id),      -- tenant isolation (C22)
  class_id     UUID NOT NULL REFERENCES classes(id),      -- own-class scope
  day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),  -- 0=Sun..6=Sat
  period       SMALLINT,                                  -- nullable = single/session entry
  start_time   TIME NULL,
  end_time     TIME NULL,
  subject      TEXT NOT NULL,
  teacher_id   UUID NULL REFERENCES users(id),
  room         TEXT NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_class_timetable_class
  ON class_timetable (client_id, class_id, day_of_week, COALESCE(period, -1));
```

### (b) `student_documents` — school-permissioned documents + ID-card digital copy

Owner-recorded default (§20.3): ID-card digital copy (with QR) + other documents with school-controlled permission (**Authorised** = student may view/download; **Restricted** = hidden from the student). Uploaded by authorized school staff. Transfer Certificate stays Restricted (directive §14 K13).

```sql
CREATE TABLE IF NOT EXISTS student_documents (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id     UUID NOT NULL REFERENCES clients(id),     -- tenant isolation
  student_id    UUID NOT NULL REFERENCES students(id),    -- own-record scope
  doc_kind      VARCHAR(40) NOT NULL,                     -- id_card|circular|certificate|report_card|transfer_certificate|other
  title         TEXT NOT NULL,
  visibility    VARCHAR(20) NOT NULL DEFAULT 'restricted'
                  CHECK (visibility IN ('authorised','restricted')),
  file_url      TEXT NOT NULL,                            -- stored upload path
  uploaded_by   UUID NULL REFERENCES users(id),           -- authorized school staff
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at    TIMESTAMPTZ NULL                          -- soft delete only
);
CREATE INDEX IF NOT EXISTS idx_student_documents_student
  ON student_documents (client_id, student_id, visibility)
  WHERE deleted_at IS NULL;
```

The **ID-card digital copy with QR** does NOT need a new row — it is served from the existing ID-card projection / PDF pipeline (J10, `id-card-pdf.e2e-spec`); `documents()` will surface it as an always-available `id_card` entry resolved from the student's own card record.

### (c) Module switch (NO migration)

The "separate module behind a switch" requirement (§20.3) uses the EXISTING `settings` table via the P1-3 helpers (`clientSettingEnabled`), key `student_module.enabled`, default **ON**, toggled by the Principal. When OFF, the student-module read endpoints return `meta.available:false, reason:'module-disabled'` and the UI hides the section — without touching any ID-card feature. No new table.

### (d) Attendance correction request (NO new table)

Owner §20.3: the student's attendance correction request goes to the class Teacher through the **existing Correction Request module** (P1-2, migration 0042). The student raises a correction with `field='attendance'`; it routes to the class Teacher. No new table — reuses `correction_requests`.

---

## Result on the test/dev database (`:5433`, REAL_DATA_LOADED: NO)

- Both tables CREATE IF NOT EXISTS → idempotent, safe to re-run.
- No existing table is altered, dropped, or rewritten. No data migration. No backfill.
- Rollback = `DROP TABLE IF EXISTS student_documents; DROP TABLE IF EXISTS class_timetable;` (both are new, unreferenced by existing code until P1-4 wiring lands).

## Risk

LOW. Additive-only; new tables are unreferenced until the P1-4 service wiring is committed in the same batch. Tenant isolation (`client_id`) + own-record isolation (`student_id`) are enforced in the service layer, mirroring the audited `attendance`/`reprints` pattern (07266ac).

## Owner decision requested (answer once)

- **Approve both tables** (`class_timetable` + `student_documents`) as specified → next run applies 0046 to `:5433` and wires `timetable()` + `documents()` real, TDD, own-record isolated.
- Or **approve one / amend columns** — name the change.
- Or **defer P1-4** — leave both screens honest-empty (they are honest today, never fabricated).

*Until approved, `timetable()` and `documents()` remain honest-empty (`available:false`) — never fabricated. This pack is not an approval.*
