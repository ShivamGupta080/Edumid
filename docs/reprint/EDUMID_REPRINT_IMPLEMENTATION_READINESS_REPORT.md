# EDUMID Reprint — Implementation Readiness Report

> **STATUS: PREPARATION → PHASE-1 BUILD (AUTHORIZED 2026-12-04).**
> Grounded in the live codebase/DB as inspected 2026-12-04 and the MASTER PRS.
> Phase-1 implementation was **AUTHORIZED by the owner (2026-12-04)**; the build is
> under way slice-by-slice. Completed so far (all TDD + `tsc --noEmit` clean):
>
> | Slice | Scope (owner ruling) | Backend | Commit |
> |---|---|---|---|
> | 1 | School-side reprint — C1 two-stage school-approve, C6 cancel, C2 sub_reason, C8 linked sub-batch cols (migration 0033) | 28/28 | `5979239` |
> | 2 | Type-2 data-correction module — D6=A raise/teacher-approve(C24)/sign-off(any-of-4)/update(C7·C36)/reject (migration 0034) | 11/11 | `489b22a` |
> | 3 | C9=B dedicated evidence upload — `POST /reprint/evidence`, magic-byte MIME sniff, 10 MB cap, private store, opaque `evidence_ref` (migration 0035) | 31/31 (reprint incl. 3 evidence) | `e7ded2e` |
> | 4 | Reprint + data-correction **flow prototype** (mobile, Material You) — 5-step: raise → teacher-approve → sign-off → reprint(C38 preview) → track | UI (verified render) | `01b1619` |
> | 5 | **C8=A release to production** — `POST /reprint/:id/release-production` creates the linked reprint sub-batch (production_jobs row tagged `reprint_id` on the original order), links `linked_order_id`/`linked_subbatch_id`, status → `in_production` (migration 0037 extends the status CHECK); vendor/SA scope, audited | 40/40 (reprint) | `1dcf268` |
> | 6 | **Web-console screen** — `reprint_management_console.html`: role switcher (School/Vendor/Admin Print Manager/Super Admin), KPI strip, requests table with C38 liability + print-route badges, school-approve/release actions, D6=A corrections, C38 report buckets (verified render + DOM) | UI (verified) | `eb5b40f` |
>
> **Remaining:** the formal ~30-case test matrix and sync of the remaining spec docs (billing, UI, DB/API).

---

## 1. Readiness score: **55%**

**Method (weighted by build effort, grounded in verified findings):**

| Capability | Verified state | Weight | Complete |
|---|---|---|---|
| Vendor/production-side reprint (C31/C38/C57): create, resolve, bill, rates, report, 11 reasons, 6 responsibilities, 5 statuses, C38 map, C57 gate, audit, tenancy | **Built + tested (22/22)** | 45 | **45 / 45** |
| Two reprint types (owner) — Type 1 lost/damage, Type 2 data-correction | Modelled in docs; Type 2 depends on a **missing corrections module** | 10 | **3 / 10** |
| School-side (C25) request initiation (Principal/Teacher/Student-Parent) | **GAP** — mobile read-only/sample; no backend school-side create | 10 | **1 / 10** |
| School-side approval (C25 Teacher→Principal) | **GAP** — no school-approve endpoint; `school_admin` not an approver (R-4, conflict C1) | 10 | **0 / 10** |
| Reprint → separate production order / linked sub-batch + release | **GAP** — `resolve` only joins `print_orders`; no order/sub-batch creation (verified) | 8 | **0 / 8** |
| Full journey tracking (printing→QC→dispatch→delivery→receipt→closed) | Reuse-existing design; not wired to a reprint sub-batch | 6 | **1 / 6** |
| Reason catalog granularity (task ~30 → 11 C38 keys via UI sub-reasons) | Mapping designed; UI not built | 3 | **1 / 3** |
| Bulk / multi-student selection | **GAP** — DTO is single-student | 3 | **0 / 3** |
| Evidence attachment | **GAP** — free-text `note` only | 2 | **0 / 2** |
| Cancel-before-lock | **GAP** — no cancel route, no `cancelled` status (verified) | 1 | **0 / 1** |
| Mobile screens (Teacher/Student sample→live; PM; Principal submit) | **GAP** | 5 | **1 / 5** |
| Web console screens (Principal/vendor/PM/accountant) | Prototype HTML references only; Angular not built | 7 | **1 / 7** |

**Total = 54 / 100 ≈ 55%.**

**Interpretation:** the **hardest, most rule-dense half (C31/C38/C57 vendor-side
billing & liability) is genuinely done and tested**. The **school-side half** —
which is exactly what the owner's two reprint types live in — is the majority of
the remaining work, and is **blocked** on the C1 approver-split decision and the
Type-2 corrections dependency.

---

## 2. Verified existing functionality (no screen/doc assumed — code/DB checked)

- `reprint` backend module, 7 endpoints, 3 tables; C38 reason→responsibility map;
  C57 rate precedence + `charge_communicated` gate; hold-on-unclear; quantity
  adjustment audited; append-only `reprint_audit`; token-derived scope. **22/22 unit tests.**
- Related live systems: students/tenancy, projects, proof approval/locking
  (C36), QC disposition (C31), production lifecycle (§411), delivery+receipt
  (C26), notifications (C55), `audit_events`, RBAC/ABAC.
- Mobile Principal/Owner/Coordinator: **LIVE read** of reprints. Teacher/Student: **sample only.**

## 3. Verified gaps (each confirmed by code/DB inspection)

1. **School-side C25 request initiation** — no backend path for Principal/Teacher/Student-Parent to raise.
2. **School-side C25 approval** — no `school-approve` endpoint; `school_admin` not in `APPROVER_ROLES` (R-4/C1).
3. **Corrections module** — none (`PUT /api/corrections/:id` in PRS §14.3 is unbuilt); blocks Type-2.
4. **Reprint → production order / linked sub-batch** — `resolve` does not create one (verified).
5. **Journey tracking on a reprint sub-batch** — not wired.
6. **Reason granularity** (task ~30) — UI sub-reasons not built; backend stays 11 C38 keys.
7. **Bulk / multi-student** — not supported (single-student DTO).
8. **Evidence attachment** — free-text `note` only.
9. **Cancel-before-lock** — no route, no `cancelled` status (verified).
10. **Mobile submit** — no `POST /reprint` in the app; Teacher/Student screens sample.
11. **Web console reprint screens** — prototypes only.

## 4. Approved requirements (from PRS — restated, not changed)
C25 (school-side chain), C31 (reprint references recorded QC), C38 (cost/liability
table + 11 reasons + 6 responsibilities + 5 statuses), C57 (pricing +
communication), C7/C36 (proof locking + single approval), C24 (scope), C26
(delivery/receipt), C55 (notifications), C88/C89 (VP/Coordinator bounds).

## 5. Unresolved owner decisions (block build)
- **R-4 / C1** — **RESOLVED (2026-12-04, Option A):** two-stage — new `reprint.school_approve` (school_admin/VP) for the C25 school-side approval; `resolve` stays vendor/SA-only for the C38/C57 charge. No longer blocking.
- **C3** — **RESOLVED (2026-12-04, Option A):** student liability stays folded into `school`; school is the billing counterparty and recovers from the student off-system. No longer blocking.
- **C2** — **RESOLVED (2026-12-04, Option A):** backend stays the 11 C38 keys; UI offers ~30 sub-reasons mapping to one key each (read-only catalog + optional `sub_reason`); liability decided at `resolve`.
- **C6** — **RESOLVED (2026-12-04, Option A):** add `cancelled` state + `POST /reprint/:id/cancel` (requester, pre-release, audited).
- **C8** — **RESOLVED (2026-12-04, Option A):** reprint is produced through the existing production pipeline as a **linked reprint sub-batch** (§14.8 line 865), linked via `linked_order_id`/`linked_subbatch_id`. No separate child order.
- **C9** — **RESOLVED (2026-12-04, Option B):** dedicated reprint/correction evidence storage (new linkage + upload endpoint), not QC/photo reuse.
- Pre-existing: GST (OD-3, deferred), print-lock for signature, design Layer-2 (0014).

## 6. Required DB / API / UI changes (summary — detail in companion docs)
- **DB:** additive columns for school-approval, request_channel, items, evidence, linked-order, cancel, correction-link; possible `student` responsibility; possible `cancelled` status; a `corrections` module+table (Type 2). No migration created in this pass.
- **API:** `POST /reprint/:id/school-approve`, extend `POST /reprint` (school-side + multi-item + idempotency), `POST /reprint/:id/cancel`, `POST /reprint/:id/release-production`, `PUT /api/corrections/:id`.
- **UI:** Principal (web+mobile) request/tracking, Teacher, Student-Parent (school-mediated), Vendor/SA approval (`resolve`) + detail, PM queue, Accountant financial view.

## 7. Files created/updated in this pass
Created under `docs/reprint/`:
1. `EDUMID_REPRINT_WORKFLOW_MASTER.md`
2. `EDUMID_REPRINT_ROLE_PERMISSION_MATRIX.md`
3. `EDUMID_REPRINT_UI_SPECIFICATION.md`
4. `EDUMID_REPRINT_DATABASE_API_SPECIFICATION.md`
5. `EDUMID_REPRINT_BILLING_LIABILITY_RULES.md`
6. `EDUMID_REPRINT_TEST_PLAN.md`
7. `EDUMID_REPRINT_PRS_CONFLICT_REPORT.md`
8. `EDUMID_REPRINT_IMPLEMENTATION_READINESS_REPORT.md` (this file)
**No production code, schema, migration, auth, permission or workflow was changed.**

## 8. Implementation gate
**Phase-1 implementation AUTHORIZED** by the owner (2026-12-04). Build can
proceed on the school-side reprint (Type-1 + Type-2 + corrections) + the linked
reprint sub-batch, per the resolved rulings. The vendor-side half is already
production-ready.
