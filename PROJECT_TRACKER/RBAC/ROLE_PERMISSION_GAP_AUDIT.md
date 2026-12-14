# ROLE_PERMISSION_GAP_AUDIT.md

**EdumID Master RBAC audit — Phase A/B (2026-12-14)**

Authoritative sources compared:
- Owner permission spec, TASK-1 (2026-12-14) — LATEST authority for school roles.
- Master role matrix `05_USER_ROLES_PERMISSIONS.md` (ChatGPT 2026-12-08) — authority for vendor/production/design roles (owner has not contradicted it); secondary reference for school roles.
- Live DB `role_permissions` dump (local `:5433`, 2026-12-14): **22 roles, 81 permission keys**.

Method: dumped every role×permission grant from the live DB, diffed each role's grant set against the spec set (owner spec where explicit, else matrix). Each delta classified **CLEAR** (owner spec + matrix agree → repaired) or **CONFLICT** (owner spec forbids, matrix grants → documented, NOT repaired, owner decision required) or **UNCERTAIN** (matrix/migration ambiguity → documented, no change).

---

## CLEAR findings — repaired in `04_DATABASE/migrations/0058_rbac_master_audit_grants.sql`

### Under-grants (role lacks a permission the spec says it must have → role 403s on a legit action)

| Role | Missing key | Spec basis | Impact before fix |
|---|---|---|---|
| `school_admin` (Principal) | `student.photo.upload` | Matrix D "Upload / update student photos: Yes" | `POST /school/students/:id/photo` (gated `@RequirePermission('student.photo.upload')`) → 403 for Principal |
| `super_principal` | `student.photo.upload` | Matrix D (all campuses) | Same 403 for Super Principal |
| `school_coordinator` | `complaint.close`, `complaint.reopen` | Owner spec "Vice Principal = Coordinator: … complaint updates" | Coordinator could not close/reopen a complaint (only `vice_principal` held them) |

### Over-grants (role holds a permission the spec says it must NOT have → privilege beyond role)

| Role | Over-granted keys | Spec basis | Fix |
|---|---|---|---|
| `vice_principal` | `design.instance.create`, `design.instance.map`, `design.instance.proof.generate`, `design.proof.lock`, `receipt.confirm` | Owner spec "VP: NO proof sign-off, NO checkout" | **REVOKED** |
| `teacher` | `complaint.reopen` | Owner spec teacher handles no complaints (TASK-1 role-gate already 403s it) | **REVOKED** (vestigial) |

`s school_admin` KEEPS `design.proof.lock` + `design.instance.*` + `receipt.confirm` — Principal locking proof is matrix-D authorized (not an over-grant). `super_principal` keeps them too (all-campuses).

---

## CONFLICTS — UNRESOLVED (owner decision required; NOT repaired)

The master matrix grants assigned-scope student management to Teacher (E), Coordinator (F); the owner TASK-1 spec says Teacher / VP=Coordinator do **NO user or class management**. These are status `unresolved-conflict`:

| Role | Conflicted keys | Matrix (Dec 8) | Owner spec (Dec 14) |
|---|---|---|---|
| `teacher` | `student.create`, `student.edit`, `student.soft_delete` | E: "Create / update assigned student records: Yes" (assigned scope) | Teacher: "mark attendance, approve class corrections, send for printing, request reprint" — no student mgmt |
| `vice_principal` | `student.create`, `student.soft_delete` | F: "Manage assigned student records: Yes" | VP: "view, edit students" only — "NO user or class management" |
| `school_coordinator` | `student.create`, `student.soft_delete` | F: "Manage assigned student records: Yes" | Coordinator = VP: no user/class mgmt |

Note: these are already constrained server-side by class-scope (teacher/VP can only touch `user_classes` rows), so the conflict is about whether the *permission* is held, not an active cross-scope leak. **Owner decision needed: keep assigned-scope student mgmt for Teacher/VP/Coordinator (matrix) or revoke entirely (TASK-1 spec).** No repair made.

---

## UNCERTAIN — documented, no change

| Role | Key | Reason |
|---|---|---|
| `student`, `parent` | `student.view` | Spec says "view own record"; the own-record route is service-scoped, not necessarily `student.view`-gated. Granting `student.view` could open the school roster if the route guard is broad — **verify the `GET /student/profile` guard before granting** (route-scope check pending). |
| `super_principal` | `design.list`, `design.batch.list`, `design.change.list` | Read-only design views; plausibly in scope for a Super Principal selecting designs across campuses. Low risk, kept. |
| `staff` | `production.stage_run` | Migration 0010 granted it intentionally; matrix G (staff = delivery/confirmation) does not list it, but revoking could break a production workflow. Kept, noted. |

---

## Verified consistent (no delta)

`admin`, `designer`, `driver`, `field_executive`, `main_vendor`, `operator`, `photographer`, `production_manager`, `vendor_admin` — grant sets match the matrix within audit tolerance. `vendor` roles hold NO `receipt.confirm`/`distribution.confirm` → "Vendor: cannot confirm receipt for a school" enforced (owner spec).

`attendance` write is enforced at the SERVICE level (not a permission key): `bulkMark` → `resolveMarkableClasses` (teacher = `user_classes` only; school-wide roles = own school), `override` → `canOverride` (`school_admin`/`super_principal`/`admin`). No `attendance.mark` key exists or is needed — the owner TASK-2 "split mark from override" is satisfied by the service split (class-scope vs canOverride), consistent with the "reuse the existing RBAC schema" rule.

---

## Owner decisions applied (2026-12-14)

### Decision 1 — student management for assigned classes (teacher / VP / coordinator)
Owner: teacher, VP, coordinator MAY create / edit / soft-delete students **for assigned classes only**. No DB change required.

Verified:
- Grants present on live `:5433` for `student.create` / `student.edit` / `student.soft_delete` on `school_admin`, `school_coordinator`, `teacher`, `vice_principal` (all four hold all three keys).
- Class-scope enforced at the service level: `assertTeacherClassScope(user, classId)` is called by `createStudent`, `updateStudent`, `deleteStudent`, `sendForPrinting` in `school-data.service.ts` — a `teacher` caller must have the target `class_id` in `user_classes` (else 403 `CLASS_SCOPE`). `vice_principal` / `school_coordinator` are school-wide managers (their assigned scope = the whole school), which matches the matrix and the owner's "no DB change".
- **Outcome: satisfied — no code or migration change.**

### Decision 2 — temporary delegation of proof sign-off + attendance override to VP, with expiry + audit
Owner: VP may exercise `proof.approve` and `attendance.override` **only** via an ACTIVE, campus-matched, unexpired delegation from a native authority holder; expiry and audit required.

Wired (commit `f7cf41a`, branch `main`):
- `attendance.override` was NOT delegation-aware: the controller declared only `@RequireScope('client')` and `canOverride` was role-only (`school_admin`/`super_principal`/`admin`) — a delegated VP got 403. **Fixed:**
  - `attendance.controller.ts` `PATCH /attendance/:id/override` now declares `@RequirePermission('attendance.override')` + `@Abac({ delegated: 'attendance.override' })` (mirrors `proof.approve` sign-off).
  - `attendance.service.ts` `canOverride` now also allows a caller holding an ACTIVE, unexpired, campus-matched `attendance.override` delegation (direct `delegations` query mirroring `AbacService.hasDelegation`, incl. the principal-holds-authority `EXISTS` check), keeping the native-role fast path.
- `proof.approve` sign-off was already delegation-aware (school-proof controller + AbacGuard).
- `DELEGABLE_AUTHORITIES` includes `attendance.override` and `proof.approve` (grant side works).
- `delegations` table verified live (`:5433`): `principal_id`, `delegate_id`, `authority`, `client_id`, `is_active`, `granted_at`, `revoked_at`, `expires_at`.
- Expiry: both gates enforce `expires_at > now()` + `is_active = TRUE` + `revoked_at IS NULL`. Audit: grant/revoke audited; override writes `audit_events` (C16).

Tests (attendance module): **11/11 pass** — added VP-with-active-delegation ALLOW, VP-without-delegation DENY, VP-expired-delegation DENY (asserts the expiry gate is in the SQL). `tsc --noEmit` clean. Broader attendance+school: 16 suites / 144 pass.

> **DEPENDENCY FLAG — uncommitted, NOT authored here:** `src/common/guards/permissions.guard.ts` carries an uncommitted OWNER RULING 2026-12-14 (D-46 class-1) change: the permission guard now honors `@Abac({ delegated: <same key> })` by calling `AbacService.hasDelegation` before a native-permission 403. **This change is REQUIRED** for the delegation bypass to function end-to-end (without it, PermissionsGuard 403s a VP before AbacGuard runs, so the `@Abac({delegated})` decorator is inert). It is coherent and complete but was present in the working tree when this session started and was NOT authored or committed here — leave it to its owner or fold it in explicitly; do not lose it.
