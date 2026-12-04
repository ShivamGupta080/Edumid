# EDUMID Reprint — Test Plan

> **STATUS: PREPARATION ONLY.** Phase 1 implementation UNAUTHORIZED.
> No new test is **executed** here; this plan identifies **existing reusable
> tests** and specifies **new tests to add** at implementation time. Per task §15:
> *"Do not claim test success without executing the test."*
>
> Existing test harness: **unit** (`reprint.service.spec.ts` — **22/22 passing**),
> **e2e** (`test/*.e2e-spec.ts`, run via
> `node node_modules/jest/bin/jest.js --config test/jest-e2e.json` — TDD RED→GREEN
> is the established pattern, e.g. `reports-export.e2e-spec.ts` 4/4). Database
> tests run against portable Postgres on **:5433**.

---

## 1. Existing reusable coverage (do not duplicate)

| Area | Existing test | Status |
|---|---|---|
| C38/C57 service logic | `reprint.service.spec.ts` (reason→responsibility map, rate resolution, `charge_communicated` gate, hold, adjustments, audit) | **22/22 unit passing** |
| Approver gating (R-4) | `reprint.service.spec.ts` approver-set tests | passing |
| Reprint e2e contract | `test/reprint.e2e-spec.ts` (if present) + `R-TS-019/020` PRS tests | per PRS |
| Billing e2e | `R-TS-066/067` PRS tests | per PRS |
| e2e harness pattern | `reports-export.e2e-spec.ts`, `bulk-sign-off.e2e-spec.ts` | 4/4, passing |
| Cross-app compile/analyze | `flutter analyze` (0/0/615), `flutter test` (37/37) | passing |

---

## 2. New test matrix (to ADD at implementation)

Format: **ID · Scenario · Role · Preconditions · Action · Expected · Failure**.
Grouped by layer. This maps the task's 30 edge cases (§14) onto concrete tests.

### 2.1 Unit / service (extend `reprint.service.spec.ts`)
- **R-RP-U01** · unknown reason rejected · vendor approver · none · `resolve` with reason outside the 11 C38 keys · 400 + no invented reasons · inventing a reason.
- **R-RP-U02** · responsibility map unchanged for all 11 reasons · service · none · call `responsibilityForReason` per key · matches C38 table · any drift.
- **R-RP-U03** · `billable` requires `charge_communicated` · approver · school reason · resolve with `charge_communicated=false` · `billable=false` · billable=true.
- **R-RP-U04** · courier override limited · approver · `courier_damage` · override to `edumid`/`logistics` · allowed; override to `school`/`vendor` · rejected · school charged.
- **R-RP-U05** · unclear→hold, charges null · approver · `other` · resolve hold · `held`, unit/total null · charges finalised.
- **R-RP-U06** · rate precedence platform→vendor→mainvendor · C57 · none · resolve without explicit rate · correct `rate_source` + `unit_price` · wrong source.
- **R-RP-U07** · qty adjustment audited · approver · approved reprint · adjust quantity · `reprint_audit` `action='adjustment'` row · no audit.
- **R-RP-U08** · duplicate open reprint prevented · requester · open reprint exists · create same student+order+reason · rejected/idempotent · duplicate created.
- **R-RP-U09** · **(C1-A)** school approve gated to `school_admin`/VP · principal · pending school-side reprint · `POST /:id/school-approve` · allowed + `school_approved_by/at` set · teacher/student allowed.
- **R-RP-U10** · self-approval blocked · approver who raised · own request · approve own · rejected · self-approved.

### 2.2 API / e2e (auth, validation, tenancy, workflow)
- **R-RP-E01** · no token → 401 on all reprint routes (mirrors `reports-export` no-perm pattern).
- **R-RP-E02** · bad UUID / bad `decision` / bad reason → 400.
- **R-RP-E03** · resolve by non-approver (e.g. `school_admin`, `coordinator`, `operator`) → 403.
- **R-RP-E04** · tenancy: school A cannot see/resolve school B's reprint; vendor cannot see non-serviced client (mirrors `bulk-sign-off` C51 cross-tenant 403).
- **R-RP-E05** · create→resolve→bill happy path (school reason): statuses pending→approved→billed; `total_charge` correct; `charge_communicated` enforced.
- **R-RP-E06** · create→resolve happy path (defect reason): billable=false, free replacement.
- **R-RP-E07** · reject requires reason; missing reason → 400; reject_reason persisted.
- **R-RP-E08** · `POST /:id/school-approve` (C1-A) → school approval recorded; vendor sees it; then vendor resolve.
- **R-RP-E09** · production release only after approval → release before approval → 409 (C25).
- **R-RP-E10** · cancel before lock (C6, if approved): pending/hold cancellable by requester → `cancelled`; after production release → 409.
- **R-RP-E11** · audit trail: every create/resolve/bill/adjust writes an append-only `reprint_audit` row; no delete endpoint.
- **R-RP-E12** · idempotent create: repeated identical POST → single request (edge case 2).
- **R-RP-E13** · multi-item/bulk create (edge 27): mixed paid+free items in one request; per-item responsibility correct.
- **R-RP-E14** · correction linkage (Type 2): correction → revised proof → reprint; `correction_id` persisted (needs corrections module).

### 2.3 Database integrity (Postgres :5433)
- **R-RP-D01** · FK integrity `reprint_requests.order_id`→`print_orders`, `.original_student_id`→`students`.
- **R-RP-D02** · enum/check constraints on `reason`, `status`, `charge_responsibility` reject invalid values.
- **R-RP-D03** · `reprint_audit` append-only (no UPDATE/DELETE path); migration additive & idempotent.
- **R-RP-D04** · unique/duplicate-prevention constraint (edge 1) holds under concurrency.

### 2.4 Role-permission tests (RBAC)
- **R-RP-P01** · matrix table (role-perm doc) — every ✅/⛔ enforced; esp. `school_admin` NOT able to resolve (current), Coordinator/Student cannot approve, Sub Vendor cannot set rates.
- **R-RP-P02** · `reprint.approve` vs new `reprint.school_approve` (C1-A) grant separation.

### 2.5 Edge cases (map of task §14 → test IDs)
| # | Edge case | Test |
|---|---|---|
| 1 | Same student twice | R-RP-U08 / R-RP-D04 |
| 2 | Duplicate mobile submission | R-RP-E12 |
| 3 | Original card never printed | R-RP-E05 variant (guard) |
| 4 | Original already dispatched | workflow guard (release/resolve) |
| 5 | Original already delivered | workflow guard |
| 6 | Design locked | Type 2 → revised proof path (C7/C36) |
| 7 | Data changed after original proof | R-RP-E14 / Type 2 |
| 8 | Original proof unavailable | guard (Type 2) |
| 9 | Student transferred schools | tenancy guard (R-RP-E04) |
| 10 | Project closed | workflow guard |
| 11 | Vendor assignment changed | tenancy guard |
| 12 | Sub Vendor removed | tenancy guard |
| 13 | Principal account disabled | auth/403 (R-RP-E01/E03) |
| 14 | Teacher removed from class | scope guard (C24) |
| 15 | Rejected after payment | refund/credit path (finance) |
| 16 | Paid but not released | R-RP-E09 variant |
| 17 | Cancel during production | R-RP-E10 (409) |
| 18 | QC defect during reprint print | C31 linked sub-batch |
| 19 | Courier lost the reprint | courier tie override (R-RP-U04) |
| 20 | Delivered but receipt unconfirmed | C26 receipt guard |
| 21 | Vendor liability disputed | `held`/hold (R-RP-U05) |
| 22 | Two users approve simultaneously | optimistic lock / one-wins |
| 23 | Unauthorized production release | R-RP-E09 / R-RP-P01 |
| 24 | Existing reprint already open | R-RP-U08 |
| 25 | Quantity exceeds limit | validation guard |
| 26 | Multiple ID-card types | scoping guard |
| 27 | Bulk mixed paid+free | R-RP-E13 |
| 28 | Revised proof rejected | Type 2 / C36 re-approval |
| 29 | Returned for missing evidence | return-for-info path |
| 30 | Cancel after approval | R-RP-E10 (409) |

### 2.6 Notification / mobile / regression
- **R-RP-N01** · notification emitted on submitted/approved/rejected (C55: requester, PM, vendor) — reuse notification test harness; respects tenant/role.
- **R-RP-M01** · mobile Principal live tracking (existing) unaffected; new submit path compile (`flutter analyze` 0/0) + widget test.
- **R-RP-M02** · mobile Teacher/Student sample→live swap; `flutter test` 37/37 still green.
- **R-RP-R01** · **Regression:** the existing 22/22 service tests + e2e suite must remain green after any change; re-run `tsc --noEmit` (0 errors).

---

## 3. Reuse summary
- **Reuse:** `reprint.service.spec.ts` (22 tests), the e2e harness pattern
  (`reports-export`/`bulk-sign-off`), PRS R-TS-019/020/066/067, `flutter analyze`
  + `flutter test`.
- **Add:** the matrix above (unit + e2e + DB + RBAC + edge + notif + mobile).
- **Do not** mark any test pass without executing it; TDD RED→GREEN is the
  established workflow for new backend behaviour.
