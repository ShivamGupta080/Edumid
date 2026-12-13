# RBAC_REGRESSION_TEST_REPORT.md

**EdumID Master RBAC — regression test report (2026-12-14)**

## Backend unit suite (authoritative, local `:5433` + mocked services)

```
Test Suites: 55 passed, 55 total
Tests:       550 passed, 550 total
Snapshots:   0 total
Time:        85.836 s
Ran all test suites.
```
(`--runInBand`, full backend `src`). Previous baseline 545/545 (run-143) → **550/550** after adding `rbac-master-audit.grants.spec.ts` (5 tests). No regression.

## Targeted module regression (after migration 0058)

```
school + complaints + design + attendance: 21 suites / 200 tests PASS
complaints + staff:                         21/21
transport:                                  18/18
```
VP/teacher grant revokes and the complaint/transport/staff role gates broke no existing spec.

## Type-check / build

- `tsc --noEmit` → **exit 0 (clean)**.
- `flutter analyze` (mobile) → 0 issues (prior verification, unchanged; no mobile source changed this audit).

## Known RED (pre-existing, owner-gated, NOT this audit)

- Backend e2e: 235/246 (4 suites / 11 tests RED), root-caused run-143: `delegation-vs-0057` OWNER_DECISION_REQUIRED + stale D-021 fixtures sibling-lane. No new e2e regression introduced by this audit (no e2e-touched production path changed).
- Razorpay gateway test logs `BAD_ACCESS_KEY` (no live key) — expected, test still passes/skips.

## Migration chain

- `0057` (prior TASK-1) + `0058` (this audit) both applied to local `:5433`; idempotent; `pgmigrations` chain on prod will apply on next deploy (owner-gated).
