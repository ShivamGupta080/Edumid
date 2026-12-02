# EdumID — Four-Day Task Queue (authoritative execution queue)

> Single authoritative queue. Statuses: NOT_STARTED · READY · IN_PROGRESS · BLOCKED · IMPLEMENTED · TESTING · VERIFIED · DEFERRED_WITH_REASON.
> Master: `FOUR_DAY_EXECUTION_MASTER.md`. Each task: ID · module · deliverable · deps · files · status · tests · evidence · blocker · next.

## Principal App — Cycle 01–24

### P-101 · M0 Auth & scope foundation — verify + harden
- **Deliverable:** principal auth gate + tenant/campus isolation verified; no cross-tenant read; permission 403.
- **Deps:** none. **Files:** `backend/src/modules/school-data/*`, `common/guards/*`, `mobile/lib/login_screen.dart`, `api.dart`.
- **Status:** READY (mostly built; verify + close gaps). **Tests:** permission + tenant-isolation jest. **Next:** P-111.

### P-111 · M1 Core ops — complaints close/reopen
- **Deliverable:** `close` + `reopen` complaint actions wired to real `PATCH /school/complaints/:id`; **fix: `escalated` was rejected (400) — added to allowed status set** (additive); Reopen button added for closed/resolved.
- **Deps:** P-101. **Files:** `mobile/lib/principal/principal_ops.dart`, `backend/src/modules/school/school-data.service.ts`, `backend/src/modules/school/school-data.service.spec.ts`.
- **Status:** VERIFIED. **Tests:** 4/4 jest (status validation), backend tsc clean, flutter analyze 0 errors. **Evidence:** commit `feat/principal` (P-111). **Next:** P-112.

### P-112 · M1 Core ops — class assign (teacher→class, screen 23)
- **Deliverable:** `Assign class` stub → **real** `PATCH /school/teachers/:id/classes` (new, additive) + class-picker dialog + `api.assignTeacherClasses`; sets a teacher's full class set in `user_classes`, tenant-scoped (foreign class → CLASS_NOT_FOUND), audited (`teacher.classes.set`).
- **Deps:** P-101. **Files:** `mobile/lib/principal/principal_members.dart`, `mobile/lib/api.dart`, `backend/src/modules/school/school-data.service.ts`, `school-data.controller.ts`, `school-data.teacher-assign.spec.ts`.
- **Status:** VERIFIED. **Tests:** 8/8 jest (4 P-111 + 4 P-112), backend tsc clean, flutter analyze 0 errors. **Evidence:** commit `fix(principal)` P-112. **Next:** P-113.

### P-113 · M1 Core ops — staff/teacher role & subject assignment (screen 23/24)
- **Deliverable:** honest disposition per §13/§19 — `Assign role` (staff) + `Assign subject` (teacher) are **prototype design stubs with no approved backend rule**. Wired both to a clear **blocked-reason dialog** (no fake success, no invented hierarchy). `assign-role` blocked pending C73 channel-access rule (BR-012 role-grant hierarchy); `assign-subject` blocked — no subject entity exists.
- **Deps:** P-101. **Files:** `mobile/lib/principal/principal_members.dart` (`_showBlocked` helper + 2 chips).
- **Status:** VERIFIED (honest blocked). **Tests:** flutter analyze 0 errors. **Evidence:** commit `fix(principal)` P-113. **Blockers:** OD-8/C73 (assign-role), subject-model (assign-subject) — both DEFERRED_WITH_REASON. **Next:** P-114.

### P-114 · M1 Core ops — notifications per-item read/unread (screen 8)
- **Deliverable:** per-notice **read/unread dot** + **Read/Unread tag** + **per-item Mark read** → real `PATCH /school/notices/:id/read` (new, additive, tenant-scoped, 0028) + `readAt` in `GET /school/notices` projection + `api.markNoticeRead`.
- **Deps:** P-101. **Files:** `mobile/lib/principal/principal_ops.dart`, `mobile/lib/api.dart`, `backend/src/modules/school/school-data.service.ts`, `school-data.controller.ts`, `school-data.notice-read.spec.ts`.
- **Status:** VERIFIED. **Tests:** 11/11 jest (3 specs), backend tsc clean, flutter analyze 0 errors. **Evidence:** commit `feat(principal)` P-114. **Next:** P-115.

### P-115 · M1 Core ops — formset Save/Required/Show toggles
- **Deliverable:** honest disposition — wire to `forms`/`form_settings` if a write path exists; else HIDE (no fake success).
- **Deps:** P-101. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors (235 pre-existing info lints only). **Evidence:** commit `487ac6f` — `GET /forms` read exists but NO `form_settings` write endpoint anywhere → honest blocked-state dialog on Add field/Edit/Preview form (P-113 pattern), no fake success. **Next:** P-121.

### P-121 · M2 Student mgmt — new-student create/edit
- **Deliverable:** `createStudent`/`updateStudent` wired end-to-end (endpoints exist).
- **Deps:** P-101. **Files:** `principal_forms.dart`, `school-data.service.ts`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors; live `PATCH /school/students/:id` → HTTP 200 (student `3cc01aa5`). **Evidence:** commit `8de0669` — CREATE (NewStudentScreen→createStudent) was wired; UPDATE built: roster row tap → real student detail (was orphan hardcoded) → Edit dialog → `updateStudent`; admissionNo immutable (C24). **Next:** P-122.

### P-122 · M2 Student mgmt — bulk import + photo
- **Deliverable:** bulk import path + photo capture/upload where backed; honest fallback otherwise.
- **Deps:** P-121. **Files:** `principal_forms.dart`, `principal_extras.dart`, `principal_widgets.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors. **Evidence:** commit `5e87bf7` — audit: bulk import (`POST /clients/:clientId/imports/students`) and ALL photo routes (`clients/:clientId/photos/*`) are **vendor-scoped** (`@RequireScope('vendor')`, `user.vendor` gate); prototype `PR-ns-import` is a mock (`snackbar('... imported (mock)')`); **NO principal endpoint exists** → honest blocked-state (P-113): "Bulk import (CSV)" chip in NewStudentScreen + "Photo" quick-link in StudentDetailScreen → shared `showBlockedDialog` reason dialog. No fake success. **Next:** P-123.
- **Status:** VERIFIED. **Next:** P-123.

### P-123 · M2 Student mgmt — studio sub-workflows + custom fields
- **Deliverable:** design/rule/proof studio wiring per design module; custom-field add/del/toggle persisted.
- **Deps:** P-121. **Files:** `principal_studio.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors. **Evidence:** commit `9c80ab0` (studio) — the mobile StudioScreen is a faithful project overview + step navigator (real design wizard is the web Design Studio, C21-C29; step placeholders honest). Wired the dead "Continue to designs →" chip → selects project + advances to Designs. **Custom fields: honest-blocked via P-115** — `students.custom_fields` JSONB exists but **no endpoint writes it** (`profileFromDto` C28-safe only), `form_settings` read-only; prototype custom-field dialog is part of the Form Settings builder (already `_showBlocked`). No fake persistence. **Next:** P-131.

### P-131 · M3 Commerce/checkout — B5 school order flow (directive §10)
- **Deliverable:** `POST /client/orders` school-scoped (reuse `/public/checkout` insert template re-scoped to school client; REUSE `/client/payments/initiate`); `client_orders`+`client_order_items` additive migration; NOT `/public/checkout` retail client.
- **Deps:** P-101. **Files:** `commerce/*`, `04_DATABASE/migrations/0029_client_orders.sql`, `mobile/lib/principal/principal_vorder.dart`.
- **Status:** NOT_STARTED. **Blockers:** OD-3 GST (config default), OD-4, OD-5 C75, R-3 webhook. **Tests:** e2e on healthy DB (B4). **Next:** P-132.

### P-132 · M4 Payments/orders — order lifecycle + payment intent reuse
- **Deliverable:** lifecycle Requested→…→Delivered (C36·C26) enforced; payment via reused finance path; production blocked until verified advance (C87).
- **Deps:** P-131. **Status:** NOT_STARTED. **Next:** P-141.

### P-141 · M5 Proof/production — bulk sign-off + reprint approve/reject + signature
- **Deliverable:** bulk sign-off, reprint approve/reject single+bulk, signature APIs; honest hide where no endpoint.
- **Deps:** P-101. **Files:** `principal_ops.dart`. **Status:** VERIFIED (worker `deleg_2a09a46c`). **Tests:** backend tsc 0 errors; `reprint.service.spec.ts` 22/22; `school-data.service.spec.ts` 4/4; flutter analyze 0 errors (independently re-confirmed). **Evidence:** commit `6c4c687` — bulk sign-off honest-blocked (no batch endpoint, only single `POST /school/proofs/:id/sign-off`); reprint approve/reject honest-blocked (**C38/C57**: `isApprover` = super_admin/main_vendor/vendor_admin/sub_vendor/production_manager — `school_admin` is NOT the reprint approver); `signOffProof` wired (pre-existing). **Blockers:** R-4 (C25-vs-C38/C57 conflict — needs owner ruling). **Next:** P-151.

### P-151 · M6 Staff/access — RBAC/ABAC toggle persist or hide; user status actions; delegation (R-2)
- **Deliverable:** toggles persist (write API) or honestly hidden; deactivate/reactivate/restore/restrict/force-logout wired; delegation per ruled model.
- **Deps:** P-101. **Files:** `principal_access.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors. **Evidence:** commit `c8ab4b8` — audit: access screen is a **design preview** (no backend access module exists; RBAC banner states "Toggling changes the design prototype only"); toggles were a **silent local flip (fake persist)** → honest-blocked via `showBlockedDialog` (RBAC + ABAC, no endpoint, enforcement server-side; delegation toggle carries the **R-2** ruling reason). Users-tab status actions are **absent** (no deactivate/restore/restrict/force-logout buttons) = honestly hidden; C66/C62 banner documents the capability. **Blockers:** R-2 (delegation — do not invent). **Next:** P-161.

### P-161 · M7 Reports/exports — real export endpoint + file
- **Deliverable:** export to real file (PDF/CSV) via real endpoint; no sample-only.
- **Deps:** P-101. **Files:** `principal_members.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors. **Evidence:** commit `33be32f` — report data is **LIVE** (`GET /school/reports`, `api.schoolReports`); the **Export chip was a dead button** and **no export endpoint exists** (no `/school/reports/export`, no reports module) → honest-blocked via the P-113 reason dialog (no fake file). **Next:** P-171.

### P-171 · M8 Profile/settings — profile/signature/lock persist + real logout
- **Deliverable:** profile PATCH/PUT, signature/lock/correction where backed; sign-out is real.
- **Deps:** P-101. **Files:** `api.dart`, `principal_extras.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors; live `POST /auth/logout` → **HTTP 204** (refresh token revoked, C61). **Evidence:** commit `c8bd056` — **real sign-out**: `Api` stores the refresh token (login response) + `logout()` posts `POST /auth/logout`; ProfileScreen Sign out wired + returns to login. Honest-blocks: Edit (no `PATCH /school/profile`), Change password (`changePassword` service exists but **no route**), Notification settings (no endpoint). **Blockers:** R-1 (approve/reject-correction). **Next:** P-201.

## Teacher → Cross-role (Cycle 25–48) — queued in stage order per master §2
- P-201 Teacher (25–28) · P-301 Staff+Coordinator (29–31) · P-401 VP+SuperP (32–34) · P-501 Owner+SuperAdmin (35–37) · P-601 Vendor (38–40) · P-701 Field (41–42) · P-801 Designer/Prod (43–44) · P-901 Accountant (45) · P-1001 Driver (46) · P-1101 Student+Parent (47) · P-1201 Integration/security (48).
- Each NOT_STARTED, DEFERRED until the prior stage's Principal tasks are VERIFIED (directive §7 order).

### P-201 · Teacher app (M1–M8) — faithful prototype port, honest-block audit + real mark-all-read
- **Deliverable:** Teacher role app wired to real endpoints where backed; honest-blocked where not.
- **Deps:** P-171. **Files:** `teacher_app.dart`, `teacher_screens.dart`, `teacher_ops.dart`. **Status:** VERIFIED. **Tests:** flutter analyze 0 errors, 0 warnings. **Evidence:** commit `ba6898b` + follow-up.
- **Already real (contract-backed):** attendance (`POST /attendance/bulk` + roster), students, proofs list, notices, profile (live data); proof approval "Not permitted (unless delegated)" honest.
- **Wired to real endpoint:** notifications "Mark all read" → `api.markAllNoticesRead()` (PATCH `/school/notices/read-all`, migration 0028) — was a local-only fake flip.
- **Honest-blocked (no teacher-scoped backend / R-1 / R-4):** reprint Approve/Reject ×2 (R-4 — reprint approval is vendor/Super Admin per C38/C57; corrected misleading "C25 → Principal" banner), corrections Endorse/Reject ×2 (R-1 — no corrections/endorse endpoint), proof Verify data ×2 (no teacher verify endpoint; `POST proofs/:proofId/review` is `@RequireScope(vendor)`), proof Request correction ×3 (R-1), proof Approve/Reject (R-4 — final approval is Principal C89/vendor; fixed miswire where "Approve" opened the student), Send enquiry (no endpoint), Generate link (no endpoint), Send SMS (vendor-scoped), profile Edit/Lock/Send/Print/Change password (no PATCH profile / lock / share / print / change-password route).
- **R-4 note:** same C25-vs-C38/C57 reprint-approval conflict as P-141 — recorded in `FOUR_DAY_BLOCKERS.md`.

### P-301 · Staff + Coordinator (Cycle 29–31) — VERIFIED
- **Deliverable:** Staff role app faithful to `staff_app_prototype.html` (~19 screens) + Coordinator app faithful to `school_coordinator_app_prototype.html` (~19 screens).
- **Staff DONE:** commit `c5a7137` "feat(staff): port staff prototype app to Flutter with honest blocked states" — `staff_app.dart` + `staff_data.dart` + `staff_ops.dart` + `staff_screens.dart` + `role_router.dart` route `'staff' → StaffApp(api: api)`. flutter analyze **0 errors** (independently re-confirmed). **LIVE (reused unmodified):** gate (`POST /staff/gate-scan`), manifest (`GET /staff/bus-manifest/:routeId`). **HONEST-BLOCK (no endpoint):** tasks start/complete/report/history, invoices/receipt/refund, routes/route (call-driver), corrections approve/return, profile edit/lock/send/print/change-password, product order-enquiry/suggest, staff notifications mark-all-read (no staff-notif endpoint). **SAMPLE-DATA (faithful):** home, datahome, students, student, notices, schedule, staffid, gallery, products, social. Sign-out = real `POST /auth/logout`. No fake success / no silent local flips (verified).
- **Coordinator DONE:** commit `0c1bfe2` "feat(mobile): add School Coordinator role app (coordinator)" — `coordinator_app.dart` (304) + `coordinator_data.dart` (302) + `coordinator_screens.dart` (2098) + `role_router.dart` route `'school_coordinator' → CoordinatorApp(api: api)`. flutter analyze **0 errors** (independently re-confirmed). **LIVE (verified endpoints, all real `api.dart` methods):** home/datahome (`/school/overview`), data roster (`/school/students`), student detail (edit LIVE; soft-delete honest-block — C6 not held), classes (`/school/classes`; Add Class honest-block), proofs (`/school/proofs`; sign-off + assign-approver honest-block — proof.approve/proof.delegate not held, C89), delivery (`/client/shipments`; confirm-receipt honest-block — distribution.confirm, C26), reprints (`/reprint`; approve/reject honest-block — reprint.approve not held, C25), complaints (`/school/complaints`; close/reopen honest-block — C37), notices (list + mark-all-read LIVE), settings (`/settings/client` GET; write honest-block — settings.manage not held), profile (`/school/profile`), teachers (`/school/teachers`), staff (`/school/staff`). **HONEST-BLOCK:** attendance (C16 not in SCHOOL_WIDE_ROLES), studio (design.* not held), transport (migration 0012), reports/products/social/access/activity (no held permission). Permission-aware dispositions (no invented permissions — R-1/R-2 respected). No fake success (verified).
- **Note:** `school/` is the shared Principal/VP campus shell (C22 single-campus), NOT the Coordinator app.

### P-401 · VP + Super Principal (Cycle 32–34) — VP VERIFIED, SP in progress
- **Deliverable:** VP app live (faithful to `vice_principal_app_prototype.html`, finance:false) + Super Principal app live (faithful to `super_principal_app_prototype.html`, ADR-004 multi-campus).
- **VP DONE:** commit `bb8d28f` "feat(mobile): wire Vice Principal app to live school API" — `school_app.dart` (1066-line sample→live rewrite) + `vice_principal_app.dart` (accepts `Api`, non-const) + `role_router.dart` (case `'vice_principal'` passes api). flutter analyze **0 errors** (independently re-confirmed). **LIVE (verified source + live backend, endpoints exist + guard confirms VP):** principal (`/school/overview` + `/school/students`), students (`/school/students`), attendance (`/attendance/summary` + `/attendance/records`; `PATCH /attendance/:id/override` CONFIRMED — migration 0012 grants VP attendance.override), attdetail, proofs (read; sign-off honest-block — `@Abac delegated`, needs active delegation not statically confirmed), orders (`/client/orders`), delivery (`/client/shipments`), reprints (`/reprint`), complaints (`/school/complaints` + PATCH), notices (list + create), settings (read; save honest-block — VP has settings.view not settings.manage), profile (`/school/profile`), classes, teachers, staff, transport (`/transport/locations`), reports, products (`/public/catalog` public), product, formset (`/forms`), newstudent (`POST /school/students`). **HONEST-BLOCK (no confirmed endpoint / finance C22 / R-1):** checkout (finance action, VP no finance scope), data/datahome (Principal-managed tracker), projects/studio/social/access/activity/purchase/requests/newrequest (web-portal/vendor, no client-scoped endpoint). api.dart untouched (methods already existed). No invented permissions (verified).
- **SP DONE:** commit `95f76c4` "feat(sp): wire Super Principal app live to client-scoped endpoints" — `sp_app.dart` (549-line live rewrite, campus gate now discovers real campuses from `GET /auth/contexts` via new `Api.schoolContexts()`) + `sp_live.dart` (862 new live hosts) + `sp_data.dart` (105) + `api.dart` (+17 `schoolContexts`) + `role_router.dart` (case `'super_principal'` passes api); **DELETED** old sample `sp_screens.dart`/`sp_screens_more.dart`/`sp_screens_ops.dart` (replaced by live hosts; **no external references** — verified). flutter analyze **0 errors** (independently re-confirmed). **LIVE (source + live 200 verified):** campus gate (`/auth/contexts` real campuses; C22 no cross-campus leak), principal dashboard (`/school/overview`), campuses (`/auth/contexts`), campus detail (`/school/overview` + `/school/profile`), attendance (shared `GET /attendance/summary`), proofs (`/school/proofs` + **LIVE sign-off `POST /school/proofs/:id/sign-off`** — super_principal holds proof.approve natively, unlike delegation-gated VP), student (`/school/students`), classes, teachers, staff, transport (`/transport/locations`), reports (`/school/reports`), orders (`/client/orders`), delivery (`/client/shipments`), reprints (`/reprint`), complaints (`/school/complaints`), notices (`/school/notices`), settings (`GET+PUT /settings/client` — SP holds settings.view AND settings.manage, toggles persist REAL), formset (`/forms`), newstudent (`POST /school/students`), profile (`/school/profile`), products (`/public/catalog`). **HONEST-BLOCK (R-1 web-portal/vendor, R-2 finance C22, no endpoint):** data/datahome/projects/studio/pupdates/social/access/activity/purchase/requests/newrequest/idcard (no client-scoped endpoint), checkout (finance action), product detail (sample; checkout honest-block). **SAMPLE-DATA:** attdetail (shared principal drill-down, no per-student endpoint), product detail. No invented permissions (verified). api.dart change is additive + provably real (`GET /auth/contexts`).
- **BUG FIXED (this cycle):** `GET /school/notices` returned **HTTP 500** for all school roles — root cause: live `data` cluster's `notices` table was missing `read_at` (migration 0028 never applied to this cluster; columns were only `id, client_id, title, body, created_by, created_at, deleted_at`). Applied `04_DATABASE/migrations/0028_notices_read_at.sql` to :5433 (`ADD COLUMN IF NOT EXISTS read_at` + backfill, purely additive). **Re-probed: `GET /school/notices` → HTTP 200** (real "Annual Day" notice, readAt backfilled) **+ `PATCH /school/notices/read-all` → HTTP 200** (`marked:0`). No source change needed (migration already committed `3510727`). jest notice-read 3/3, tsc 0. Unblocks notices for Principal/VP/SP/Coordinator/Teacher.

### P-501 · Owner + SuperAdmin (Cycle 35–37) — IN PROGRESS
- **Deliverable:** School Owner app (faithful port of `owner_app_prototype.html`, OWNER_ namespace, top-auth) wired to real endpoints per super_admin permission (finance/invoice in-scope), honest-block the rest.
- **Status:** Owner port subagent dispatched (`deleg_458a8e83`) — faithful nav/screen reproduction + permission-aware live wiring + honest-blocks. Verify on completion (analyze + endpoint checks).

### P-1301 · Final 96-hour acceptance (directive §20)

## Non-finality
Queue is the execution plan; no task is complete until its evidence is recorded and its tests run. B4/B2/B3/GST/R-1/R-2/R-3 isolated per `FOUR_DAY_BLOCKERS.md`.
