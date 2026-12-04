# EDUMID Reprint Workflow — Master

> **STATUS: PREPARATION ONLY.** Phase 1 implementation is UNAUTHORIZED.
> This document is an audit + specification + readiness artifact. **No production
> code, schema, migration, auth, permission or workflow has been modified.**
> Grounded in: the MASTER PRS (`00_MASTER_KNOWLEDGE/01_MASTER_PRS.md`), the live
> reprint backend module, and the DB as inspected 2026-12-04.
>
> **Companion docs** (see `docs/reprint/`):
> `EDUMID_REPRINT_ROLE_PERMISSION_MATRIX.md`,
> `EDUMID_REPRINT_UI_SPECIFICATION.md`,
> `EDUMID_REPRINT_DATABASE_API_SPECIFICATION.md`,
> `EDUMID_REPRINT_BILLING_LIABILITY_RULES.md`,
> `EDUMID_REPRINT_TEST_PLAN.md`,
> `EDUMID_REPRINT_PRS_CONFLICT_REPORT.md`,
> `EDUMID_REPRINT_IMPLEMENTATION_READINESS_REPORT.md`.

---

## 1. What already exists (do NOT rebuild)

The reprint system is **not greenfield**. A substantial backend module already
implements the **vendor/production side** of reprints under PRS §3.7
(C31 / C38 / C57):

- **Module:** `03_SOURCE_CODE/backend/src/modules/reprint/`
  (`reprint.controller.ts`, `reprint.service.ts`, `reprint.dto.ts`,
  `reprint.service.spec.ts` — **22/22 unit tests passing**).
- **Endpoints (live):**
  - `POST /reprint` — create a reprint request (references an original
    `order_id` + `original_student_id`; status starts `pending`).
  - `POST /reprint/:id/resolve` — the approver assigns **C38 charge
    responsibility** + **C57 unit price** + `billable` (+ optional quantity
    adjustment, `charge_communicated` attestation, reject reason).
  - `POST /reprint/:id/bill` — mark `billed` after the school confirms charge+reason (C57).
  - `GET /reprint` — scoped list (school→own, vendor→own+view-only subs, SA→all).
  - `GET /reprint/report` — C38 report (free replacements, customer billing vs internal cost liability).
  - `GET /reprint/rates` / `POST /reprint/rates` — C57 pricing (SA sets platform default; Main Vendor sets own within platform cap; Sub Vendor inherits Main Vendor).
- **Tables:** `reprint_requests`, `reprint_rates`, `reprint_audit` (append-only audit).
- **Controlled vocabularies (approved, do not invent):**
  - **Reasons (C38, 11):** `production_defect, edumid_mistake, vendor_mistake, subvendor_mistake, school_data_error, lost_damaged, changed_photo, duplicate_request, courier_damage, courier_loss, other`.
  - **Responsibilities (6):** `school, edumid, vendor, subvendor, logistics, held`.
  - **Statuses (C38, 5):** `pending, approved, rejected, hold, billed`.
- **C38 responsibility→billable map** is implemented in `responsibilityForReason` and is the billing brain (see `EDUMID_REPRINT_BILLING_LIABILITY_RULES.md`).
- **C57 `charge_communicated` gate:** a school-responsible reprint is `billable`
  only after the school is told the charge + reason.
- **Approver set (`APPROVER_ROLES`):** `super_admin, main_vendor, vendor_admin,
  sub_vendor, production_manager` (Super Admin + vendor-side). **`school_admin`
  is NOT an approver** — see the R-4 conflict (§5 below).

**Related existing systems this feature integrates with (all live):**
students + unique identity (C6), projects, design + proof approval/locking
(`proofs`, `proof_reviews`, C36 single approval, `proof.approve`), QC disposition
(C31: rework/reprint/scrap/hold; failed qty cannot complete/dispatch), production
job lifecycle (§411: Queued→Printing→QC→Lamination→Cutting→Assembly→Packing→Ready→Dispatched→Delivered,
with Rework/Reprint/Scrap/Hold from QC), delivery + receipt confirmation (C26),
billing/finance, notifications (C55 channels), `audit_events`, RBAC/ABAC tenancy.

**Mobile (Flutter) reprint surfaces already present:**
- **Principal** — LIVE read-only tracking of `GET /reprint` (list + status + reason + qty + reject_reason). **No submit.** Approve/reject honest-blocked (R-4).
- **Owner / Coordinator** — LIVE read of `GET /reprint`; gated by `reprint.approve`.
- **Teacher** — `TeacherReprintScreen` renders **sample data** (`TData.reprintQueue`), not wired to the API.
- **Student** — `StudentReprintScreen` renders **sample data** + a `DemoBanner` ("backend feature not wired"); describes the C25 flow in text only.
- **No mobile `POST /reprint` exists.** Mobile has **read-only** reprint tracking today.

---

## 2. The two reprint types (owner clarification, 2026-12-04)

The owner clarified there are **two kinds of reprint request** the system must
support. Both are **school-side** reprints (the PRS C25 chain), which are
**currently NOT implemented** — the existing backend only implements the
vendor-side C31 production-defect path:

### Type 1 — Lost / physical-damage reprint (card replacement)
- **Trigger:** a card is lost, physically damaged, or a duplicate/new-photo
  replacement is requested. No production fault; no data error.
- **PRS mapping:** C38 → `lost_damaged` / `changed_photo` / `duplicate_request`
  → responsibility **school (or student)**, billable after the school is told the
  charge + reason (C57).
- **Chain (C25):** Student→Teacher review→Principal final approval (or Teacher→Principal; or Principal self). Then vendor reprints.
- **No proof change needed** (the original locked proof/design is reused).
- **No student data correction needed.**

### Type 2 — Data-correction + reprint
- **Trigger:** the printed card shows wrong data (name, guardian, class/section,
  roll, DOB, school data, or photograph). The card is materially wrong.
- **PRS mapping:** C38 → `school_data_error` (school responsible, billable) OR
  `production_defect`/`vendor_mistake`/`subvendor_mistake` if the wrong data was
  a vendor/production mistake (free to school). **Which one is an investigation
  output, not a default.**
- **Chain:** data correction first, then a **revised proof** if the locked proof
  no longer reflects correct data (C7), then reprint.
- **Correction flow (owner design, 2026-12-04):**
  1. **UI shows the OLD (current on-record) data** — student/teacher/parent can see it.
  2. A **checkbox** selects which field(s) need correcting; below it the user fills
     the **correct data**.
  3. **Evidence** is attached (e.g. birth certificate / school record for a name correction).
  4. **Student/Parent raise** → **Teacher sees + approves** (assigned Class Teacher, C24 scope).
     If the **Teacher's own data-filling** was the fault, the Teacher raises the
     correction the same way (self-initiate).
  5. **Final sign-off:** **Principal / Vice Principal / Super Principal /
     Coordinator** — **any authorized member of the set, no threshold** (owner
     ruling 2026-12-04) → then the correction is applied
     (`PUT /api/corrections/:id`) and the reprint proceeds.
- **CRITICAL GAP:** the **correction workflow has no backend implementation**
  (no module, table, or `PUT /api/corrections/:id`). **Owner ruling D6 = A
  (2026-12-04):** build the corrections module + Type-2 reprint together with
  Type-1 — the correction flow is now in scope for the Phase-1 build.

---

## 3. Approval lifecycle (mapped to the approved PRS — not re-invented)

Per safety rule 9, the proposed workflow is **mapped onto the approved PRS**
rather than replacing it. The reprint record's own status stays the **C38 five**
(`pending → approved | rejected | hold → billed`). The broader journey in the
task (Printing→QC→Dispatched→Delivered→Receipt→Closed) **reuses the existing
production-job + delivery pipeline** (§411, C26/C31) — a reprint does not need a
parallel lifecycle.

```
SCHOOL SIDE (C25 — to build)
  Student/Teacher/Principal raises  ──▶  school-side review/approval
        (Teacher→Principal final; Principal may self-approve school-side)
                                        │
                                        ▼  (school approves; reprint becomes visible to vendor)
VENDOR / PRODUCTION SIDE (C31/C38/C57 — already built)
  resolve  ──▶ C38 liability + C57 price + billable      [pending → approved|rejected|hold]
                │
                ├─ rejected ──▶ CLOSED (reason recorded)
                ├─ hold      ──▶ investigation; charges NOT finalised (C38)
                └─ approved
                     │
                     ├─ billable (school responsible) ──▶ C57 charge communicated
                     │      └─ school confirms ──▶ billed  (POST /reprint/:id/bill)
                     │
                     └─ release to production (C25: "printing starts only after
                        approval and production release") ──▶ EXISTING production job
                        (Queued→Printing→QC→…→Dispatched→Delivered→Receipt, C26)
                        as a LINKED REPRINT SUB-BATCH (§14.8 line 865)
```

**Key mapping decisions (report, not silent change — see conflict report):**
- **School review stage:** C25 mandates a school-side approval (Teacher→Principal)
  before vendor reprint. The backend has **no school-side approval step**. This is
  a **to-build** item (R-4, §5).
- **"Production Released → … → Closed"** = the existing production-job +
  delivery pipeline acting on a **linked reprint sub-batch** (§14.8 line 865:
  "failed cards create a linked Reprint Sub-Batch"). Do **not** duplicate the
  production lifecycle on the reprint record.
- **Approval is role-based**, resolved from the VERIFIED token (never a hardcoded
  user or body-supplied id) — already enforced in the service.
- **No self-approval / no production before approval** — enforced server-side;
  production release is gated on an approved reprint.
- **Rejected must carry a reason** (`reject_reason`) — already in the schema and
  resolve flow.

---

## 4. Request initiation by role (gaps marked)

| Actor | Raise reprint | School approval | Notes |
|---|---|---|---|
| **Principal (school_admin)** | **GAP** — backend `POST /reprint` allows any client-scoped caller, but no mobile/web Principal submit is wired; mobile is read-only. | **GAP** — no backend school-side approval endpoint; `school_admin` not in `APPROVER_ROLES`. | C25: Principal may initiate **and** approve school-side. Must NOT bypass the vendor C38/C57 resolve. |
| **Teacher** | **GAP** — `TeacherReprintScreen` is sample-only. | Teacher cannot approve own request when approval is Principal's (C25). | Class-scoped only (C24). |
| **Student / Parent** | **GAP** — `StudentReprintScreen` is sample + DemoBanner. | Goes through Teacher→Principal (C25); no direct-to-vendor. | C25 line 876 authorises the school-mediated student flow. Direct submission is **not** in the PRS — report separately. |
| **Vendor / Sub Vendor** | Implemented (`POST /reprint`, references a recorded QC failure). | Vendor/SubVendor are approvers for the C38 resolve. | Sub Vendor restricted to assigned clients/projects (existing tenancy). |
| **Production Manager** | Implemented (C31 QC disposition → reprint). | PM is an approver (`APPROVER_ROLES`). | PM must NOT override commercial/financial liability — enforce on the resolve route. |

**Correction linkage (Type 2):** PRS §14.3 (line 798) defines the correction flow
(student/parent submit → Class Teacher endorse → Principal sign-off →
`PUT /api/corrections/:id`). **No corrections module/table/endpoint exists.** A
Type-2 reprint requires this to be built (or scoped) first.

---

## 5. Unresolved owner decisions / PRS conflicts

These **block** implementation and are **reported, not invented** (safety rules 8–9):

- **R-4 (approver split):** C25 gives the Principal school-side reprint approval;
  the implemented `resolve` is vendor/SA-only and `school_admin` is not an
  approver. The service documents this ambiguity explicitly: *"If the owner wants
  the Principal to perform charge assignment too, that is a change to record —
  not invented here."* **Decision needed:** (a) add a distinct school-side
  approval step (new endpoint + `school_approved_*` fields) AND keep resolve
  vendor-only, or (b) add `school_admin` to `APPROVER_ROLES` for charge
  assignment too.
- **Student/Parent as a separate charge responsibility:** C38 says "school **or
  student**"; the backend folds student into `school`. Adding a distinct
  `student` responsibility (and "shared") is a **C38 change** — needs owner sign-off.
- **Reason granularity:** the task proposes ~30 granular reasons; the approved
  catalog is the 11 C38 keys. UI may offer finer sub-reasons that **collapse into**
  the 11 backend keys — adding new backend reason values is a C38 change.
- **Lifecycle status names:** the richer proposed lifecycle must map to the C38 5
  statuses + the existing production pipeline; renaming/adding reprint statuses is
  a C38 change.
- **(pre-existing, deferred)** GST treatment (OD-3), print-lock trigger for
  signature, design Layer-2 (0014).

Full conflict detail: `EDUMID_REPRINT_PRS_CONFLICT_REPORT.md`.

---

## 6. Implementation readiness

**~62%** (calculation in the readiness report). The **vendor-side half is built
and tested (22/22)**; the **school-side half (C25 request initiation + school
approval) and the correction workflow (Type 2) are the principal gaps**, plus
reprint→production-order release and full journey tracking, evidence attachment,
bulk/multi-student, and cancel.

**Implementation is BLOCKED** by (1) Phase-1 authorization and (2) the R-4
approver-split owner decision.
