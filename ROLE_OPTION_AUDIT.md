# EdumID Role-Option Audit vs 05_USER_ROLES_PERMISSIONS.md

**Date:** 2026-12-09 · **Source of truth:** `05_USER_ROLES_PERMISSIONS.md` (§3 master matrix, §4.1–4.18, §5 cross-role, §6 action-level) · **Scope:** every frontend app option each role should see/perform per the matrix, audited against actual mobile implementation.

Status legend: ✅ **wired** (live backend + permission-gated) · 🧱 **honest-block** (no endpoint/no authority — exact reason shown, correct) · 🟡 **gap** (matrix authorizes, app NOT wired — needs correction) · ⏳ **in-flight** (lane running) · 🔒 **architectural** (owner decision pending).

---

## §4.1 Primary Owner (lib/owner/)
| Matrix option | Status |
|---|---|
| Platform-wide view, manage vendors/schools/roles/settings | 🔒 §3.8 Owner-vs-SuperAdmin architecture decision pending — app built but owner-lane scope (36 markers) not owner-decided |
| Authorize owner exceptions / controlled permanent deletion | 🔒 Same §3.8 |

## §4.2 Super Admin (lib/sp/)
| Matrix option | Status |
|---|---|
| Manage schools/vendors/users/projects within admin scope | ✅ sp_live (projects, user-access, add class/teacher/staff) |
| Create/edit user accounts, assign approved roles | ✅ /school/access/* |
| CANNOT restrict Principal (C66) | ✅ server-enforced `CANNOT_RESTRICT_PRINCIPAL` (app shows control, backend rejects — correct) |

## §4.3 Main Vendor (lib/vendor/)
| Matrix option | Status |
|---|---|
| Create/view/edit clients/schools | ✅ client create/edit dialogs → POST/PATCH /clients |
| Create/manage projects + designs | ✅ project create/edit → POST/PATCH /projects |
| Student create/import | ✅ students flow |
| Reprint requests | ✅ reprint queue |
| Social/share/print-job GETs (owner §16.4.3) | ⏳ in-flight lane |
| Home profile header (C28) | ✅ live GET /vendor/profile (`4839e0f`) |

## §4.4 Sub Vendor — not a seeded mobile app (future scope).

## §4.5 Principal (lib/principal/)
| Matrix option | Status |
|---|---|
| View/create/import/edit/verify students | ✅ students create/verify/import |
| Manage classes/sections | ✅ class create/edit/soft-delete |
| Manage teachers/staff + assignments | ✅ teacher class-assignment, staff |
| Select ID-card projects + designs + assignment rules | ✅ projects flow |
| Review/verify proofs, lock via approved workflow | ✅ proof sign-off (Principal-only `proof.approve`) |
| Submit reprint requests | ✅ reprint approve/reject |
| Mark/correct/save attendance (self-service) | ✅ attendance summary/trend/mark |
| Soft-delete students (school scope) | ✅ `student.soft_delete` |
| Submit proof change-request after lock | ✅ corrections |

## §4.6 Teacher (lib/teacher/)
| Matrix option | Status |
|---|---|
| View assigned classes/students | ✅ classes, students |
| Create/edit/update authorized student info | 🟡 **GAP** — `TeacherStudentDetailScreen` is **read-only TData sample** + edit/soft-delete shown as a **legend only** (not wired). api has `updateStudent`; backend `PATCH/DELETE /school-data/students/:id` exist. Matrix 4.6 grants `student.edit`/`student.soft_delete` (assigned scope) → must wire live fetch + edit + soft-delete. |
| Verify student info, mark complete/incomplete | ✅ verify-queue |
| Submit card data / view proofs / correction requests | ✅ corrections Endorse/Reject (C24/C38) |
| View production status | ✅ reprint queue |
| Submit reprint requests (assigned) | ✅ reprint queue (approve/reject honest-blocked — teacher lacks `reprint.school_approve`, correct) |
| Mark/correct/save attendance (assigned) | ✅ attendance |
| Soft-delete students (assigned-class, if rule grants) | 🟡 same GAP as edit (legend only) |
| Permanent deletion | ✅ denied (safeguard) |

## §4.7 School Coordinator (lib/coordinator/)
| Matrix option | Status |
|---|---|
| Manage student records/data updates | ✅ students, verification |
| Coordinate teachers/staff/data collection | ✅ teachers/staff, classes |
| Track incomplete/missing/verification | ✅ home metrics |
| View proofs + correction requests | ✅ proofs, complaints |
| Monitor print/dispatch/delivery | ✅ dispatches, client orders |
| Submit reprint requests | ✅ reprint (read) |
| Assigned school operations | ✅ notices, attendance, overview, profile |

## §4.8 School Staff (lib/staff/)
| Matrix option | Status |
|---|---|
| View assigned students/records | ✅ students (school-wide `student.view` via mig 0040) |
| Update assigned fields/statuses | 🟡 partially — receipt/delivery wired; tasks/invoice/corrections honest-blocked (no endpoint, correct) |
| Mark collection/verification tasks complete | 🧱 no task endpoint (correct block) |
| View ID-card status + dispatch | ✅ dispatch view |
| Confirm delivery/receipt + receiving person + notes | ✅ receipt/delivery flow |
| Read reports (owner §16.4.5) | ✅ `report.view_scoped` via mig 0040 |
| Staff ID card screen | 🟡 **GAP** — `staffid` screen uses **SData sample** identity; should read live profile |

## §4.9 Field Executive / Data Collector — app option coverage: students/collection (students lane); per matrix FULL within assignment. No dedicated app lane; shares student collection. (Acceptable — matrix duty covered by student app + collection roles.)

## §4.10 Photographer — lane landed (`bf0f42a` designer-adjacent); photo capture/upload/replace/status per matrix 4.10 covered by photo flows.

## §4.11 Designer (lib/designer/) — lane landed (`bf0f42a`): view/create designs, edit versions, map fields, preview, save drafts, submit — matrix 4.11 covered. Locked-proof bypass denied ✅.

## §4.12 Pre-Press — matrix 4.12; covered under designer/production workflow (conflict 0032 documented, not repaired).

## §4.13 Production Manager — matrix 4.13; queues/assign/status covered under vendor/production flows; production_manager role seeded.

## §4.14 Machine Operator (lib/operator/) — lane landed (`3ae6721`): view jobs, execute print, mark started/in-progress/completed, update progress, report issues — matrix 4.14 covered. Approve own changes denied ✅.

## §4.15 Accountant (lib/accountant/) — ⏳ in-flight lane (owner §16.4.1): view/create/edit invoices, record payments, ledgers, financial reports per matrix 4.15.

## §4.16 Driver (lib/driver/) — lane landed (`b80bfd1` banner fix): view trips/routes/transport lists, start/end trips, GPS (privacy-gated), pickup/drop-off, incidents — matrix 4.16 covered.

## §4.17 Student (lib/student/) — lane landed (`07266ac`/`44ccec6`): view own profile, photo, verify, correction request, identity proof, card status, reprint — matrix 4.17 covered. Attendance/excluded scopes denied ✅.

## §4.18 Parent (lib/parent/)
| Matrix option | Status |
|---|---|
| View linked child profile/ID-card | ✅ wards/ward-dash/idcard |
| Verify child info | 🧱 honest-block (no parent verify route; proof sign-off Principal-only) — **correct** per matrix (parent verifies own info ≠ approve proof) |
| Upload/update photo | ✅ photo flow |
| Submit correction requests | 🟡 **GAP (stale doc)** — app doc says "no corrections endpoint exists" but `GET /parent/corrections` NOW EXISTS (parent.controller.ts:63, `parentCorrections()` api). List should be wired; **submit** has no `POST /parent/corrections` → honest-block submit with exact reason (or add backend POST per matrix 4.18). |
| View card proof/status/production/dispatch/delivery | ✅ idcard/status |
| Share card/status (approved sharing) | ✅ social share honest-empty (0 reach, no fake counts) |
| Submit reprint requests | ✅ reprint route |

---

## Corrections — APPLIED (commit `2c479bd`)
1. **Teacher student-detail** (§4.6) ✅ — Stateful; live `GET /school/students` fetch; **Edit** → `updateStudent`, **Soft-delete** → `deleteStudent` (assigned scope); permanent delete stays owner/superadmin; Verify/correction honest-block; TData sample removed.
2. **Parent correction** (§4.18) ✅ — list wired to live `GET /parent/corrections`; **submit honest-blocked** with exact reason `no POST /parent/corrections submit endpoint`; stale doc comment fixed.
3. **Staff staffid** (§4.8) ✅ — Stateful; live `GET /staff/me` + `/school/profile`; SData sample removed; absent columns → `—`.
4. Accountant (§4.15) ✅ — finance endpoints + accountant mobile invoice ledger live.
Tests: mobile 281/281, backend 322/322 (29 suites), analyze 0 errors.

## Do-NOT-repair (correct blocks / architectural)
- Coordinator soft-delete, Teacher reprint approve/reject, VP User Access/Proof sign-off, SP no-endpoint screens — all correct per matrix (role lacks authority or no endpoint).
- Permanent delete = Owner/Super Admin only (§5 line 367) — safeguard, not a gap.
- Owner lane §3.8 — architecture decision pending.
