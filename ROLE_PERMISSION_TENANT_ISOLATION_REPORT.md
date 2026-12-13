# EdumID RBAC Audit & Repair — Tenant Isolation Test Report (Report 5/6)

**Date:** 2026-12-09

## Scope
Verify tenant isolation, ownership scoping, and assignment boundaries were NOT weakened by the repair (mandate: never weaken tenant isolation / data ownership / proof locks / approval gates / privacy / deletion safeguards).

## Files/modules inspected
`03_SOURCE_CODE/backend/src/common/guards/scope.guard.ts` (tenant scope via `user.client`); `clients.service.ts` / `projects.service.ts` (ownership server-side, foreign→404); `school-data.service.ts` (student create/edit gated, soft-delete only with 0 active students); `migrations_chain_draft/0038_phase_b_rbac_repair.sql` (additive grants only — no wildcard, no cross-tenant grant).

## Roles/actions covered
Main Vendor (own clients/projects), School Admin (own school), Teacher (class-scoped via `user_classes`), Student (own record), Staff (OWN/assigned scope L50), Driver (own route/vehicle), all role apps' tenant-bound reads.

## Changes made (isolation-relevant)
- **No wildcard grants, no broad bypass, no frontend-only checks.** Every new grant in migration 0038 is a specific key → specific role (additive).
- **Ownership server-side:** vendor `POST/PATCH /clients` and `POST/PATCH /projects` — a foreign client/project ID is rejected 404 server-side (not faked client-side); scope asserted via `user.client`.
- **Teacher class-scope:** correction approve/reject assert `NOT_ASSIGNED_TO_CLASS` SERVER-SIDE (a non-assigned teacher is rejected 403 — never faked client-side).
- **Proof lock C16:** no silent bypass — proof sign-off remains delegation-gated.
- **Deletion safeguard:** student soft-delete only with 0 active students; never delete/reassign students.

## Tests actually run and results
| Check | Result |
|---|---|
| `scope.guard.ts` inspection — tenant scope via `user.client` | VERIFIED (no cross-tenant path) |
| `clients.service.spec.ts` / `projects.service.spec.ts` — ownership + foreign→404 | PASS |
| `school-data.rbac-repair.spec.ts` — student create/edit gating + soft-delete | PASS |
| Backend full suite (post-repair) | **314/314 PASS** |
| Migration 0038 grant audit (SELECT) | VERIFIED — only the 8 additive grants, no cross-tenant/wildcard |

## Remaining gaps
- **No safe test DB** (§17.3 client-only mode) → negative cross-tenant e2e not run here (Report 6, BLOCKED). Backend ownership/gating is verified by unit tests + guard inspection; a live negative e2e (tenant A cannot read tenant B) is the remaining verification.

## Exact unresolved PRS/owner decisions
Same as Report 2 items 1-9. No isolation decision was weakened or changed by this repair.

## Evidence links/paths
`03_SOURCE_CODE/backend/src/common/guards/scope.guard.ts`; `clients.service.ts:916-938`-adjacent ownership guards; `school-data.service.ts` gating; migration 0038.

## Commit hash
`84c94f6` (Phase B) — isolation-relevant backend changes all in this commit; no isolation weakening in any subsequent mobile commit (mobile lanes only wired reads/writes to already-guarded endpoints).
