# RBAC_CHANGELOG.md

**Master RBAC audit (2026-12-14) — permission grant + enforcement changes**

| Commit | Type | What changed |
|---|---|---|
| `047f433` | enforcement | TASK-1: complaints `assign/progress/resolve/confirm-close/reopen` gated `assertComplaintManager` (school_admin/super_principal/admin/vice_principal/school_coordinator); Student/Parent/Staff/Teacher → 403. Added `complaints.write-guard.spec.ts`. |
| `047f433` | enforcement | TASK-1: staff `POST /staff/gate-scan` gated to staff + school authorities; Student/Parent/Teacher/Coordinator/Driver → 403. Added `staff.gate-scan.spec.ts`. |
| `8d7d567` | enforcement | TASK-1: transport `report` → driver + school authority; `bindDriver`/`assignStudent` → school authority only. Added `transport.write-guard.spec.ts`. |
| `5acf570` | grant (migration `0058`) | **GRANT** `student.photo.upload` → `school_admin`, `super_principal`; **GRANT** `complaint.close/reopen` → `school_coordinator`; **REVOKE** `design.instance.*`, `design.proof.lock`, `receipt.confirm` → `vice_principal`; **REVOKE** `complaint.reopen` → `teacher`. |
| `5acf570` | audit | `ROLE_PERMISSION_GAP_AUDIT.md` (22 roles × 81 keys vs owner TASK-1 spec + master matrix). Added `rbac-master-audit.grants.spec.ts` (VP==Coordinator exact alignment). |

**Prior (TASK-1, compacted session):** migration `0057` — `report.export` grant (Principal/SuperP/Owner only), VP four-power revoke, `student.card.send_print` → `school_coordinator`.

**Not changed (documented unresolved):** Teacher / VP / Coordinator `student.create/edit/soft_delete` — master matrix grants assigned-scope student management; owner TASK-1 spec forbids user/class management. Owner decision required.

**Not changed (documented uncertain):** student/parent `student.view` (route-scope verify pending); super_principal `design.list` (read-only, kept); staff `production.stage_run` (migration-0010 intentional, kept).
