# EDUMID Reprint — Database & API Specification

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> Grounded in: the live `reprint` module + DB as inspected 2026-12-04.
> **No schema, migration, endpoint or contract has been created or modified.**
> This document inventories what EXISTS and specifies what a build would ADD,
> distinguishing the two clearly.

---

## 1. Existing entities (live)

### 1.1 `reprint_requests`
Columns (from DB inspection):
`id, order_id, project_id, original_student_id, reason, quantity,
charge_responsibility, rate_source, unit_price, total_charge, billable,
requester_id, approver_id, status, reject_reason, created_at, approved_at,
billed_at`.

- `reason` ∈ the 11 C38 keys. `status` ∈ {pending, approved, rejected, hold, billed}.
- `charge_responsibility` ∈ {school, edumid, vendor, subvendor, logistics, held}.
- `rate_source` ∈ {platform, vendor, mainvendor}.
- `billable` boolean — only ever `true` for a school-responsible reprint **after**
  `charge_communicated` (C57).
- **No `school_approved_by` / `school_approved_at`** columns → the C25 school-side
  approval is not tracked (conflict C1).
- **No evidence link**, **no production-sub-batch link**, **no correction link**.

### 1.2 `reprint_rates`
C57 pricing: `scope` (platform/vendor), `vendor_id`, `unit_price`,
`max_price` (platform cap), `active`, timestamps.

### 1.3 `reprint_audit`
Append-only audit of reprint actions (incl. `action='adjustment'` for quantity
changes, resolve, bill, rate changes).

### 1.4 Related (reuse, not reprint-owned)
`print_orders` (the original order — `reprint_requests.order_id` FK),
`projects`, `clients`, `students` (via `original_student_id`),
`proofs` / `proof_reviews` (C36 approval/locking), production-job +
`production_stage_events` (QC C31, lifecycle §411), delivery + receipt (C26),
`audit_events`, `notifications`.

---

## 2. Existing API surface (live, do not re-invent)

| Method & path | Actor | Purpose |
|---|---|---|
| `POST /reprint` | client/vendor caller (token-scoped) | Create reprint (references original order+student; `status=pending`). |
| `POST /reprint/:id/resolve` | `APPROVER_ROLES` (SA + vendor-side) | Assign C38 responsibility + C57 price + `billable` (+ qty adjust, `charge_communicated`, reject reason). |
| `POST /reprint/:id/bill` | SA + vendor-side | Mark `billed` after school confirms charge+reason. |
| `GET /reprint` | token-scoped | List (school→own, vendor→own+subs, SA→all). |
| `GET /reprint/report` | token-scoped | C38 report: free replacements, customer billing vs internal cost. |
| `GET /reprint/rates` | SA + vendor | Read active rates in scope. |
| `POST /reprint/rates` | SA / Main Vendor | Set platform default or own rate (within SA cap). |

**22/22 unit tests pass** on the service.

---

## 3. Proposed additions (to build — NOT yet implemented)

The task's requirements map onto the existing model with **additive** changes.
Reuse is preferred over new entities (safety + task §12: "Do not create duplicate
architecture unnecessarily").

### 3.1 Schema additions (indicative — final ERD pending C1/C3/C6/C8/C9 decisions)

| Change | Why | Conflict/decision |
|---|---|---|
| `reprint_requests.school_approved_by`, `.school_approved_at` | Track the C25 school-side approval step. | C1 option (A). |
| `reprint_requests.request_channel` (`principal`/`teacher`/`student_parent`/`vendor`/`production_manager`) | Record the C25 request source for the chain + audit. | §4 role initiation. |
| `reprint_requests.parent_reprint_id` | Support multi-item / bulk (one request, N student items) — **or** a separate `reprint_request_items` table. | Task bulk; conflict C8. |
| `reprint_requests.evidence_ref` | Link to **dedicated reprint/correction evidence storage** (owner ruling C9 = B — new evidence linkage + upload endpoint, not QC/photo reuse). | **RESOLVED (B)** |
| `reprint_requests.linked_order_id` / `linked_subbatch_id` | The reprint's own production output — a **linked reprint sub-batch** in the existing production pipeline (owner ruling C8 = A). | **RESOLVED (A)** |
| `reprint_requests.cancelled_at`, `cancel_reason`; status `cancelled` | Cancel-before-lock. | Conflict C6 (needs owner OK to extend C38 states). |
| `reprint_requests.correction_id` | Link a Type-2 data-correction to its reprint. | Depends on the **corrections module** (not built). |
| `student` (and possibly `shared`) in `CHARGE_RESPONSIBILITIES` | Distinct student liability. | Conflict C3 (owner: fold into `school` (A) or add (B)). |

> **No migration is created in this pass.** These are proposed; the final set
> depends on the C1/C3/C6/C8/C9 adjudications. Migration would be a new
> `04_DATABASE/migrations/00NN_reprint_school_side.sql` (additive, idempotent,
> following the `0029`/`0032` convention).

### 3.2 Proposed API additions (indicative)

| Method & path | Actor | Purpose | Conflict |
|---|---|---|---|
| `POST /reprint/:id/school-approve` | `school_admin` (+VP within limits) | Record the C25 school-side approval; gate vendor visibility. | C1 (A) |
| `POST /reprint` (extend) | + Principal/Teacher/Student-Parent (token-scoped) | Allow school-side initiation with `request_channel` + multi-student items. | §4, C2 |
| `POST /reprint/:id/cancel` | requester (before lock) | Cancel an unapproved reprint. | C6 |
| `POST /reprint/:id/release-production` | vendor/PM (approved only) | Link/create the reprint sub-batch in the production pipeline. | C8 |
| `PUT /api/corrections/:id` (**corrections module**) | student/parent → teacher endorse → principal sign | Data-correction flow (Type 2 prerequisite). | §14.3 line 798 — **module does not exist** |

**Idempotency:** `POST /reprint` should be idempotent on
(`order_id`, `original_student_id`, `reason`, `requester_id`, open-status) to
prevent duplicate submission (task §13 + edge case 2). Duplicate-prevention:
reject a second open reprint for the same student+order unless the prior is
`rejected`/`cancelled`/`billed`.

**Transactions:** create/resolve/bill each in a DB transaction; `reprint_audit`
writes in the same transaction as the state change (append-only, never delete).

### 3.3 Corrections module (Type-2 prerequisite — owner design 2026-12-04)

The PRS correction flow (§14.3 line 798, `PUT /api/corrections/:id`) has **no
implementation**. Owner-specified design (recorded 2026-12-04):

- **UI:** shows the **old (current on-record) data**; a **checkbox** selects the
  field(s) to correct; **correct data** filled below; **evidence** attached.
- **Initiation:** student / parent / teacher (class-scoped).
- **Teacher review:** student/parent-raised → assigned Class Teacher sees +
  approves. Teacher's own data-filling fault → Teacher self-initiates the same way.
- **Final sign-off:** Principal / Vice Principal / Super Principal / Coordinator
  — **any authorized member of the set, no threshold** (owner ruling 2026-12-04).
- **Apply:** `PUT /api/corrections/:id` applies the correction (preserves original
  record + history, per §8 student-data rules); if the locked proof is invalidated
  (C7), a revised proof goes through C36 approval before the reprint.
- **Entities (proposed, additive):** `correction_requests` (`id, student_id,
  field, old_value, new_value, evidence_ref, raised_by, teacher_approved_by/at,
  final_approver_id, status, created_at`), `correction_audit`.
- **Reuses:** existing student record (never a new student), photo/evidence (C29),
  audit (`audit_events`), RBAC/tenancy. No duplicate architecture.

---

## 4. Request/response contracts (existing — authoritative)

Contracts are enforced by `class-validator` DTOs (`reprint.dto.ts`) — the approved
vocabularies are the contract; nothing beyond them is accepted. Key rules:

- **Create:** `order_id` (UUID, req), `original_student_id` (UUID, req),
  `reason` (must be one of the 11 C38 keys), `quantity` (positive int), optional
  `project_id`/`note`/**`sub_reason`** (a catalog-defined UI sub-reason mapping to
  exactly one `reason` key; read-only catalog exposes the mapping).
  `requester_id` = VERIFIED token sub (never a body field).
- **Resolve:** `decision` ∈ {approved, rejected, hold}; optional
  `charge_responsibility` (override **only** for the C38 courier tie
  `courier_damage`/`courier_loss` → `edumid`|`logistics`); `quantity` (adjust,
  audited); `charge_communicated` (must be `true` to set `billable=true`);
  `reject_reason` (required when rejecting).
- **Bill:** `school_confirmed` (boolean, required) — the C57 attestation.

The full billing/liability behaviour (what `resolve` computes from `reason`) is
in `EDUMID_REPRINT_BILLING_LIABILITY_RULES.md`.
