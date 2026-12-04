# EDUMID Reprint — PRS Conflict Report

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> Per project safety rule 9: *"If an existing PRS rule conflicts with a proposed
> workflow, report the conflict instead of silently changing the PRS."* Every
> conflict below is **reported for owner adjudication — none is silently resolved
> and no PRS rule is changed.**
>
> Sources: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (rules C25, C31, C38, C57, C7,
> C24, C36, §14.3, §14.8, §14.9), live reprint module
> (`03_SOURCE_CODE/backend/src/modules/reprint/`), and the DB.

---

## Conflict register

### C1 — School-side approval exists in PRS but NOT in the backend (R-4)  ‖ **BLOCKING**
- **PRS says:** C25 — *"Student request: Student → Teacher review → Principal
  final approval. Teacher request: Teacher → Principal. Principal may initiate
  and approve school-side requests. … Printing starts only after approval and
  production release."* §14.9 (line 876-878) reiterates the Student→Teacher→
  Principal→vendor chain and that the Principal may initiate **and** approve
  school-side requests.
- **Backend says:** the only approval step is `POST /reprint/:id/resolve`, gated
  to `APPROVER_ROLES = [super_admin, main_vendor, vendor_admin, sub_vendor,
  production_manager]`. **`school_admin` is NOT an approver.** There is **no
  school-side approval endpoint** and **no `school_approved_*` column** in
  `reprint_requests`. `POST /reprint` sets status straight to `pending` (awaiting
  vendor resolve) with **no school review**.
- **Conflict:** the PRS school-side (C25) approval stage is **unimplemented**; the
  backend implements only the vendor C38/C57 charge-liability assignment. The
  service itself flags this ambiguity: *"C25's school-side Principal approval is a
  separate school-side step recorded upstream in the requester flow; THIS resolve
  endpoint performs the C38 charge-liability + C57 rate assignment … so it is
  restricted to Super Admin + vendor-side approvers. If the owner wants the
  Principal to perform charge assignment too, that is a change to record — not
  invented here."*
- **Options (owner decides):**
  - **(A) Two-stage (recommended):** add a distinct **school-side approval**
    endpoint (`POST /reprint/:id/school-approve`, restricted to `school_admin`
    via C25/C88) that records `school_approved_by/at` and gates visibility to the
    vendor; keep `resolve` vendor/SA-only for C38/C57 liability+price. Honours
    C25 (Principal approves school-side) **and** C38/C57 (vendor assigns charge).
  - **(B) Principal also assigns charge:** add `school_admin` to
    `APPROVER_ROLES`. This changes who may perform C38 charge assignment — a PRS
    interpretation change, not a silent one.
- **Impact:** BLOCKING for the school-side half. Must be adjudicated before build.

### C2 — Reason granularity: task catalog (≈30) vs approved C38 catalog (11)  ‖ **non-blocking, design**
- **PRS says:** C38 defines the reprint **reason** domain (recorded verbatim in
  `reprint.dto.ts` as 11 keys: `production_defect, edumid_mistake,
  vendor_mistake, subvendor_mistake, school_data_error, lost_damaged,
  changed_photo, duplicate_request, courier_damage, courier_loss, other`). The
  DTO states: *"nothing beyond these is accepted (no invented reasons)."*
- **Task proposes:** ~30 granular reasons across 5 categories (e.g. "blurred
  printing", "wrong color", "incorrect roll number", "wrong card dispatched").
- **Conflict:** the task's catalog is a **UI-level granularity** that must
  **collapse into** the 11 backend C38 keys. Adding 30 new backend reason values
  would **change C38** (safety rule 10: preserve approved decisions).
- **Resolution (proposed, non-blocking):** keep the **11 C38 keys as the backend
  contract**; expose the task's granular reasons as **UI sub-reasons** that each
  map deterministically to exactly one C38 key (e.g. "blurred printing" →
  `production_defect`; "incorrect roll number" → `school_data_error`; "wrong card
  dispatched" → `vendor_mistake`). **Owner confirms** the sub-reason→key mapping.
  No new backend reason values are introduced.

### C3 — "Student/Parent responsibility" as a distinct billing class  ‖ **BLOCKING for billing**
- **PRS says:** C38 — *"Lost or damaged card, changed photo or duplicate request:
  school **or student**."*
- **Backend says:** `CHARGE_RESPONSIBILITIES = [school, edumid, vendor, subvendor,
  logistics, held]`. `responsibilityForReason` maps `lost_damaged`,
  `changed_photo`, `duplicate_request` → **`school`** (comment: *"school-or-student
  → school"*). There is **no `student` responsibility**; student liability is
  folded into `school`.
- **Task proposes:** distinct "Student/Parent responsibility" (and "Shared
  responsibility").
- **Conflict:** distinguishing a **student** charge responsibility (and a
  "shared" class) is **not** in the approved C38 enum or the backend. It affects
  who is invoiced and how the C38 ledger splits.
- **Options:** **(A)** keep student folded into `school` (school is the billing
  counterparty; the school may then recover from the student off-system) — no PRS
  change; **(B)** add a `student` responsibility (and a "shared" split) — a **C38
  change** requiring owner sign-off + billing-ledger work. **Recommended: (A)**
  unless the owner explicitly wants student-level invoicing.

### C4 — "Shared responsibility" class  ‖ **non-blocking**
- **PRS says:** C38 defines a single genuine tie — *"Courier damage or loss:
  EdumID **or** the logistics party responsible."* The DTO explicitly permits a
  `charge_responsibility` override **only** for that courier tie (`'edumid' |
  'logistics'`). C38's unclear case is `held` (investigate, don't finalise).
- **Task proposes:** a "Shared responsibility" class.
- **Conflict:** "shared" is **not** a C38 responsibility. The closest approved
  concepts are the **courier tie** (edumid↔logistics override) and **`held`**
  (investigation). **Resolution:** do not add "shared"; use the existing courier
  tie override + `held`. Owner confirms.

### C5 — Lifecycle status names: proposed rich lifecycle vs C38 5 statuses + production pipeline  ‖ **non-blocking, design**
- **PRS says:** C38 fixes the reprint record's states to
  `pending/approved/rejected/hold/billed`. The broader
  Queued→Printing→QC→…→Dispatched→Delivered journey is the **production-job
  lifecycle** (§411) acting on a **linked reprint sub-batch** (§14.8 line 865),
  with receipt confirmation via C26.
- **Task proposes:** Draft→Submitted→School Review→Vendor/Admin Review→
  Approved/Returned→Payment Pending→Production Released→Production Queue→
  Printing→QC→Dispatched→Delivered→School Receipt→Closed (+ Cancelled, On Hold,
  Investigation Pending, Awaiting Revised Data/Proof, Payment Failed,
  Production Failed, Delivery Failed).
- **Conflict:** reifying all of these as **reprint-record statuses** would change
  C38 and duplicate the production pipeline. **Resolution (proposed):** the
  reprint record keeps the **C38 5**; the **journey** lives on the linked
  production sub-batch + delivery records (existing pipeline); task statuses like
  "Awaiting Revised Data/Proof" map to C7 correction/proof re-approval; "Payment
  Failed" maps to the existing payment state; "Cancelled" is a **new** state
  needing a C38 decision (see C6).

### C6 — Cancel-before-lock  ‖ **needs owner decision (minor PRS extension)**
- **Task proposes:** "Cancel a request before the applicable processing lock."
- **PRS/backend says:** the C38 statuses have **no `cancelled`**; there is **no
  cancel endpoint**. Cancel-before-approval is not enumerated in C38.
- **Options:** **(A)** treat cancel as a soft terminal state on an unapproved
  reprint (add `cancelled` + a cancel endpoint, cancellable only by the requester
  while `pending`/`hold` and before production release) — a small C38 extension;
  **(B)** don't support cancel (delete/hide). **Owner decides** whether a
  `cancelled` state is added to C38.

### C7 — Direct student/parent reprint submission  ‖ **NOT a conflict — preserved as-is**
- **PRS says:** C25 line 876 — Student requests go **through the Teacher first**,
  then Principal. §14.3 (line 798) — corrections: student/parent submit → Class
  Teacher endorse → Principal sign-off → `PUT /api/corrections/:id`.
- **Task says:** student/parent may request *"if supported by existing PRS"*;
  otherwise preserve the **school-mediated** workflow and report the direct
  option separately.
- **Finding:** PRS **does** authorise a **school-mediated** student/parent
  reprint (via the C25 chain) and a correction flow. It does **NOT** authorise a
  **direct** student/parent→vendor submission. **Decision:** preserve the
  school-mediated flow (safety rule 10). **No direct student→vendor reprint.**
  Reported separately, not implemented.

### C8 — Production-order generation for a reprint  ‖ **GAP, to verify on build**
- **PRS says:** C25 — *"Reprints do not increase student count but do increase
  production quantity"*; §14.8 line 865 — failed cards create a **linked Reprint
  Sub-Batch**.
- **Backend says:** `resolve` assigns C38 liability + C57 price + `billable` but
  **does not create a new production order / reprint sub-batch**; the reprint
  references the original `order_id`. Production release for the reprint (and
  linking a sub-batch) is **not observed** in the module.
- **Conflict:** the task requires "generate a separate production order" —
  reusing the existing production pipeline via a linked sub-batch is PRS-aligned,
  but the **link + release step is missing** in the backend. **Resolution:** on
  build, either link a reprint sub-batch into the existing production job (§14.8)
  or generate a separate child order — **needs an owner/architecture decision**
  (prefer the linked sub-batch to avoid duplicating the production lifecycle).

### C9 — Evidence attachment  ‖ **GAP**
- **Task proposes:** supporting evidence / QC evidence upload on a reprint.
- **PRS/backend says:** C31 requires evidence for a QC failure (recorded in the
  QC/production side); the reprint DTO carries only a free-text `note`. The
  photo module (C29) handles photos but is not linked to reprint evidence.
- **Resolution:** evidence for a reprint should **reference the recorded QC
  evidence** (C31) where the reprint stems from a production defect; for
  school-side reprints (lost/damage/data), an evidence upload needs a new linkage
  (photo module reuse). Needs an owner/architecture call — reuse vs new storage.

---

## Summary

| # | Conflict | Blocking? | Owner action |
|---|---|---|---|
| C1 | School-side approval missing (R-4) | **YES** | Pick (A) two-stage or (B) Principal assigns charge |
| C2 | Reason granularity 30 vs 11 | No | Confirm UI sub-reason→11-key mapping |
| C3 | Student/Parent responsibility class | **YES** (billing) | Fold into `school` (A) or add `student` (B) |
| C4 | "Shared responsibility" | No | Don't add; use courier tie + `held` |
| C5 | Lifecycle status names | No | Keep C38 5; reuse production pipeline |
| C6 | Cancel-before-lock | Minor | Add `cancelled` state? |
| C7 | Direct student/parent reprint | No | Preserve school-mediated (decided) |
| C8 | Production-order generation | Build-time | Linked sub-batch vs child order |
| C9 | Evidence attachment | Build-time | Reuse QC/photo evidence vs new storage |

**Blocking conflicts C1 and C3 must be adjudicated before Phase-1 implementation.**
C2/C4/C5/C7 have clear non-PRS-changing resolutions (proposed above).
C6/C8/C9 are build-time architecture decisions to settle during implementation
planning, not before authorization.
