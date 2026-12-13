# RBAC_SECURITY_TEST_REPORT.md

**EdumID Master RBAC — security/negative authorization test report (2026-12-14)**

All numbers below are REAL executions (not estimates). Environment: local backend unit suite + live local DB `:5433`.

## A. Write-guard negative tests (forbidden role → 403)

| Spec | Tests | Result |
|---|---|---|
| `complaints.write-guard.spec.ts` | 6 | PASS — Student/Parent/Staff/Teacher → `403 NOT_AUTHORISED` on assign/progress/resolve/confirm-close/reopen; Principal/Coordinator/Owner pass; `raise` still open |
| `staff.gate-scan.spec.ts` | 2 | PASS — Student/Parent/Teacher/Coordinator/Driver → 403; Staff/Principal/SuperP/Owner pass |
| `transport.write-guard.spec.ts` | 6 | PASS — report: forbidden 403, driver/Principal/Owner pass; bindDriver/assignStudent: forbidden+driver 403, Principal/Owner pass |

## B. Grant-alignment tests (live DB, post-migration-0058)

| Spec | Tests | Result |
|---|---|---|
| `rbac-master-audit.grants.spec.ts` | 5 | PASS — school_admin+super_principal hold `student.photo.upload`; school_coordinator holds `complaint.close/reopen`; vice_principal NOT hold `design.instance.*`/`design.proof.lock`/`receipt.confirm`; teacher NOT hold `complaint.reopen`; **vice_principal grant set == school_coordinator grant set (exact)** |
| `phase1-roles-p1-1.grants.spec.ts` | — | PASS (super_principal ⊇ school_admin keyset; vice_principal holds coordination.view) |

## C. Tenant-isolation (cross-school / cross-campus refusal)

Covered by the school module suite (all PASS):
- `school-data-idguards.spec.ts` — foreign-school id → 404 (empty-not-leak), no cross-tenant mutation.
- `school-access.spec.ts` — access-state scoped to caller's school; another campus refused.
- `school-proof.spec.ts` — proof sign-off scoped to own school; foreign proof 404.
- `school-data.tracking.spec.ts`, `school-data.card-stage.spec.ts`, `school-data.teacher-assign.spec.ts` — per-feature school/campus scoping.
- `attendance.service.spec.ts` — C16 assigned-class scope (teacher `user_classes` only; school-wide roles = own school).

Every scoped service resolves `client_id` from the caller's own client (never a body/query id) and treats a foreign id as absent → 404, so cross-tenant access is impossible even with a crafted URL.

## D. Vendor receipt confirmation

`receipt` requires `distribution.confirm` (school_admin + teacher) — vendor roles hold NO `receipt.confirm`/`distribution.confirm` → vendor cannot confirm school receipt (owner spec §"Vendor: cannot confirm receipt for a school").

## E. Frontend (design preview, not live enforcement)

`principal_access.dart` `_perms` base shows VP with `att_override` + `proof_approve`; backend excludes VP (canOverride + proof.approve grants). The screen is explicitly a design preview ("Toggling changes the design prototype only"); LIVE enforcement is server-side and correct. Documented as a cosmetic mismatch (pending owner confirmation on delegation-overrides-base).

## F. Known RED (owner-gated, NOT this audit's regression)

Backend e2e: 235/246 green; 4 suites / 11 tests RED — root-caused (run-143): (1) `delegation-vs-0057` OWNER_DECISION_REQUIRED (architectural conflict between the delegation feature and migration 0057's VP revokes), (2) stale D-021 fixtures sibling-lane (test-data issue). Both are owner-decision/test-fixture items, not production defects; unit suite is green.
