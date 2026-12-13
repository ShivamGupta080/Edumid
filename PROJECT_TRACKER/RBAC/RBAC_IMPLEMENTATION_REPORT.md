# RBAC_IMPLEMENTATION_REPORT.md

**EdumID Master RBAC — implementation report (2026-12-14)**

Scope: implement the owner permission spec (TASK-1, 2026-12-14) + master matrix (`05_USER_ROLES_PERMISSIONS.md`) across backend enforcement and DB grants. Frontend live enforcement is server-side; the Flutter role apps route by server-resolved role (`role_router.dart`).

## Implemented & verified

### 1. Backend write-guard role gates (TASK-1)
| Endpoint | Gate | Blocked roles |
|---|---|---|
| `POST /complaints/:id/assign` | `assertComplaintManager` | Student/Parent/Staff/Teacher |
| `POST /complaints/:id/progress` | `assertComplaintManager` | Student/Parent/Staff/Teacher |
| `POST /complaints/:id/resolve` | `assertComplaintManager` | Student/Parent/Staff/Teacher |
| `POST /complaints/:id/confirm-close` | `assertComplaintManager` | Student/Parent/Staff/Teacher |
| `POST /complaints/:id/reopen` | `assertComplaintManager` | Student/Parent/Staff/Teacher |
| `POST /staff/gate-scan` | staff + school authorities | Student/Parent/Teacher/Coordinator/Driver |
| `POST /transport/locations` | driver + school authority | Student/Parent/Teacher/Coordinator/Staff |
| `PATCH /transport/drivers/:id` | school authority only | Driver/Staff/Coordinator/Teacher/Student/Parent |
| `POST /transport/students/:id/assign` | school authority only | Driver/Staff/Coordinator/Teacher/Student/Parent |

All gates are `super_admin`-bypass and fail-fast (before tenant `resolveClient`), returning `403 NOT_AUTHORISED`. `raise` (own request) and own-record writes (finance client payment, vcard revoke, forms save) stay client-open — self-service, not management.

### 2. DB grant alignment (migration `0058`)
- GRANT `student.photo.upload` → `school_admin`, `super_principal` (fixed 403 on `POST /school/students/:id/photo`).
- GRANT `complaint.close/reopen` → `school_coordinator` (VP=Coordinator complaint updates).
- REVOKE `design.instance.*`, `design.proof.lock`, `receipt.confirm` → `vice_principal` (owner spec: NO proof sign-off / checkout).
- REVOKE `complaint.reopen` → `teacher`.

### 3. Already enforced (verified, no change)
- Vendor cannot confirm school receipt: `receipt` requires `distribution.confirm`/`receipt.confirm`, held by `school_admin`+`teacher` only — vendor roles 403.
- Attendance: mark = class-scope (`resolveMarkableClasses`, teacher via `user_classes`); override = `canOverride` (`school_admin`/`super_principal`/`admin`). Service-level, not a permission key.
- Export (`report.export`) = Principal/SuperP/Owner only (migration `0057`); VP/Coordinator/Staff/Teacher keep `report.view_scoped` only.
- Tenant isolation: every service scopes by `client_id`/`owner_vendor_id` (see RBAC_SECURITY_TEST_REPORT.md).

## Implemented but not fully verified
- Frontend RBAC editor (`principal_access.dart`) is a **design preview only**; its `_perms` base shows VP with `att_override` + `proof_approve`, which the backend does NOT grant (backend `canOverride` + `proof.approve` grants exclude VP; owner TASK-1 spec forbids both). Live enforcement is server-side and correct; the preview mismatch is cosmetic. The C88/C89 delegation is the intended VP deputy path (server-enforced) — pending owner confirmation that delegation-overrides-base.

## Blocked / requires owner decision
- Teacher / VP / Coordinator `student.create/edit/soft_delete` — matrix grants assigned-scope student management; owner TASK-1 spec forbids user/class management. **unresolved-conflict.**

## Not implemented
- None within scope. Platform-scope RBAC/ABAC policy editor (live) is not built — documented, not part of this audit.
