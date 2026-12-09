# Flutter Role-App Lane — Master Progress (§23.9 UI-Complete Track)

Lane owner: Hermes (Flutter lane). Started 2026-12-08.
Gate: §23.9 UI-complete = all prototype screens implemented + interactions wired + APIs
integrated + responsive checked + screenshots compared. **A role is NOT VERIFIED from
`flutter analyze 0 errors` alone** (edumid-flutter-role-app skill rule).

Status vocabulary: NOT_STARTED / AUDIT_IN_PROGRESS / PARTIAL / VERIFIED / BLOCKED.

## Fresh entry-gate baseline (verified this session, 2026-12-08)
- `flutter analyze` (03_SOURCE_CODE/mobile): **0 errors / 0 warnings** (608 info-lints only).
- `flutter test`: **64/64 passed, exit 0** (post teacher Batch-2; 55 at lane start → 59 Batch-1 →
  64 Batch-2). `flutter analyze`: 0 errors / 0 warnings.
- Live stack: backend :3000 = 200, portable Postgres :5433 = up, prod = 200.

## Role × §23.9 status (12 mobile surfaces, matrix §1 rows 16–27)
| Row | Role | Prototype | Flutter dir | Fidelity test | §23.9 status |
|-----|------|-----------|-------------|---------------|--------------|
| 16 | Main Vendor | vendor_fe_app_prototype.html | vendor | vendor_roster_filter_test | NOT_STARTED |
| 17 | Sub Vendor | (C73 mobile sub-vendor) | vendor | — | NOT_STARTED |
| 18 | Accountant | accountant_app_prototype.html | accountant | accountant_app_widget + data | §23.9 AUDIT dispatched (read-only, parallel) |
| 19 | Field Photographer / Data Collector | 02_DESIGN/Mobile_Design role app | (capture/roster) | — | NOT_STARTED |
| 20 | Sales Person | — (no prototype) | — | — | NOT_STARTED (blocked: no approved prototype) |
| 21 | Principal (school_admin) | principal_app_prototype.html | principal | principal_home_fidelity_test | **OWNER-GATED (RCN-12 Option 2)** — wiring BLOCKED pending owner GATE-1 authorization; read-only §23.9 audit DONE (246 acts: LIVE 25/DEAD 59/MISSING 31/SHARED 119/UNCERTAIN 1). DO NOT edit lib/principal/** without owner authorization |
| 22 | Vice Principal (C88) | vice_principal_app_prototype.html | vice_principal | — | NOT_STARTED |
| 23 | School Coordinator (C89) | school_coordinator_app_prototype.html | coordinator | — | NOT_STARTED |
| 24 | Teacher | teacher_app_prototype.html | teacher | teacher_home_fidelity_test + teacher_wiring_test | WIRING_BATCH2_DONE (audit 120 acts: DEAD 3→0, LIVE 9→15 via bcb2afd+b980470; all DEAD + top MISSING now LIVE or honest-blocked; remaining = lower-tier MISSING + responsive + screenshots before §23.9-VERIFIED) |
| 25 | Student | student_app_prototype.html | student | student_record_test | NOT_STARTED |
| 26 | Parent | parent_app_prototype.html | parent | — | NOT_STARTED |
| 27 | Owner (Primary Owner) | owner_app_prototype.html | owner | owner_home_fidelity + metrics | §23.9 AUDIT dispatched (read-only, parallel) |

## §23.9 audit results (both audits complete, re-verified at HEAD 920e629 / commit 920e629)

### Principal — 246 distinct data-acts (prior baseline RE-CORRECTED, was mis-bucketed)
| Bucket | Prior | Now | Note |
|---|---|---|---|
| LIVE | 37 | **25** | prior counted screen-load reads + toasts as LIVE; now strict save/mutation with verified api chain |
| HONEST-SAMPLE | 7 | **11** | |
| DEAD-BUTTON | 38 | **59** | +21 — AccessScreen/Studio/Checkout/Social/NewRequest/Purchase/Requests/Quote/Invoice are UI-only (final api, 0 widget.api calls) |
| MISSING | 132 | **31** | −101 (prior inflated by mis-bucketing DEAD + SHARED) |
| SHARED-CONTROL | 29 | **119** | +90 (app-wide close-dialog/tab/toggle/filter boilerplate) |
| UNCERTAIN | 3 | **1** | attalert-save untraceable — refused to infer |
- 45 distinct widget.api methods all resolve to real endpoint + @RequireScope.
- Top gaps: reprint approvals (DEAD — gate on whole queue), complaint creation (MISSING),
  correction approvals (MISSING), bulk student import (MISSING), delivery ack (MISSING),
  vendor request/quote/PO/payment chain (MISSING/DEAD), **Access governance SECURITY: deactivate-user/
  force-logout/restrict/grant-delegation all DEAD — AccessScreen UI-only, access not revocable from app**.
- Inventory: `C:/Users/shiva/AppData/Local/hermes/cache/scratch/principal_audit_239.md`.

### Teacher — 120 distinct data-acts (162 occurrences)
| Bucket | Count | Top items |
|---|---|---|
| LIVE | **9** | att-submit, edit-profile, change-password, mark-all-read, goto-attendance/verify/proof/students, dl-share |
| HONEST-SAMPLE | **11** | Approve/Reject/Endorse/Verify/Print/Send via showBlockedDialog (explicit honest reason R-1/R-4/no-endpoint) |
| DEAD-BUTTON | **3** | **nt-publish** (ops:1271, api.createNotice POST /school/notices exists unused) · **sms-send** (ops:1161) · **qr-scan** (ops:1200) — onTap left null, SILENTLY dead (violates §13/§19) |
| MISSING | **32** | report-export (exportSchoolReportsCsv built never called) · ticket-raise · Add-Student (submit-student-full + ns-photo) · attendance helpers (att-all/draft/reset/correction — PATCH /attendance/:id/override exists) |
| SHARED-CONTROL | **65** | |
| UNCERTAIN | 0 | |
- Fidelity test proves ONLY home screen; 3 DEAD-BUTTONs on SMS/QR/Notice screens → §23.9 NOT satisfied by home test alone.
- Inventory: `C:/Users/shiva/AppData/Local/hermes/cache/scratch/teacher_audit_239.md`.

## DIRECTIVE REFRAME (2026-12-08 — EdumID_Hermes_Master_Directive.md restored + read fully)
The restored directive REFRAMES this lane. Key rules that change the approach:
- **§14.1.3 + §15.3.4: an honest-blocked dialog is NOT completion.** It is correct ONLY for a truly
  `BLOCKED_SCOPE` item. Every OTHER blocked-dialog call site must be replaced by the REAL action
  (build the endpoint, wire it, E2E-test, then remove the dialog/banner).
- **§13.3 (owner, 7 Dec 2026): ALL roles authorized for backend build** — Owner, Super Admin,
  Main/Sub Vendor, Principal, VP, Teacher, Photographer, Designer, Production Mgr, Machine Operator,
  Accountant (web only), Student, Parent, Driver (no GPS). So building missing scoped endpoints IS
  authorized; the limits (Accountant web-only, Driver no-GPS, Phase 1, privacy/legal) still apply.
- **§12.3 backend-first:** backend defects block everything; run backend audit before UI fidelity;
  queue backend items ahead of UI at same priority.
- **§14.2 K1–K14 + §14.3 order:** pre-classified Student/Teacher findings. Foundation (student scope
  RBAC + own-record + tenant isolation + security tests) → student reads → student writes → other
  roles/sessions → client-only fixes. Several carry "owner decision needed" (field-edit rules,
  who-approves-corrections, etc.).
- **§15: the problem is SYSTEMIC across ALL roles**, not just Student/Teacher.
- **§7.5 release gate:** ≥99% of frozen authorized scope VERIFIED; 100% critical journeys; no dead
  buttons/unreachable screens; every repaired defect has regression coverage; skill receipts complete.

## §15.1 MECHANICAL INVENTORY BASELINE (Flutter app, 2026-12-08, read-only grep)
- `showBlockedDialog` call sites: **77** (1 shared helper in principal_widgets.dart).
- Sample-data / "backend feature not wired" / "(demo)" / "design prototype" markers: **145**.
- "no confirmed endpoint" / "honest-blocked" texts: **87**.
- By-role (blocked+sample markers): teacher 42 · student 34 · principal 19 · driver 17 · vendor 10 ·
  accountant 7 · owner 6 · sp 6 · parent 6 · coordinator 4 · vice_principal 0.
- These must trend to ZERO (except true BLOCKED_SCOPE: Driver live-GPS, Phase 2 bus tracking) per
  §15.5. This is the systemic backlog the directive mandates (§14/§15), backend-first (§12.3).
  Web console swept separately below (only 13 markers).

## OWNER + ACCOUNTANT §23.9 AUDITS RETURNED (2026-12-08, read-only)
- **Owner (owner_app_prototype.html, 251 distinct data-acts / 49 router screens):** LIVE 14 ·
  HONEST-SAMPLE 54 · DEAD-BUTTON 3 · MISSING 144 · SHARED-CONTROL 35 · UNCERTAIN 1.
  32 widget.api methods all trace to real endpoint + @RequireScope (0 unresolved).
  Top DEAD (silently inert): view-teacher (owner_screens.dart:1915) · view-staff (:1981) ·
  view-proof (:953). Top MISSING by owner value: bulk proof approval (C36 final approver, only
  single sign-off wired) · student record mgmt (18, read-only) · Form Settings editor (20) ·
  change-password/profile self-service (17 — api.changePassword exists unused) ·
  report-export (exportSchoolReportsCsv proven, never called here — low-effort high-value) ·
  transport (7). RBAC/ABAC (18) correctly honest-blocked (no platform-scope endpoint).
- **Accountant (accountant_app_prototype.html, 104 distinct data-acts / 32 screens):** LIVE 5 ·
  HONEST-SAMPLE 0 · DEAD-BUTTON 2 · MISSING 79 · SHARED-CONTROL 18 · UNCERTAIN 0.
  Only clientInvoices + logout wired in accountant scope. #1 cheapest gap: change-password
  (api.dart:157 changePassword EXISTS, 0 refs in lib/accountant/; profile is a static card).
  ~70 MISSING are OUT-OF-SCOPE by design (C15 school-accountant perms) — NOT defects.
  refund-open/refund-process correctly absent (backend vendor-scoped, prototype MOCK stub C70).
- Full inventories: cache/scratch/owner_audit_239.md · accountant_audit_239.md.

## WEB CONSOLE §15.1 SWEEP (2026-12-08)
- Only **13** blocked/sample markers in `03_SOURCE_CODE/web/src` (vs 145 in Flutter) — web console is
  largely wired. Minor: principal (3), vendor signup DEMO comments (2), signup/status,
  design-studio, data-clerk, accountant/invoices, login/mfa copy. Systemic problem is OVERWHELMINGLY
  in the Flutter app, not the web console.

## BATCH-3 DONE (2026-12-08, committed 5c805c0, self-verified)
- Three wins wired + verified by parent: flutter analyze 0 errors/0 new warnings/0 new info
  (net -4), flutter test **69/69 green** (64 + 5 new in test/owner_accountant_wiring_test.dart).
  accountant change-password (AccountantProfileScreen + _ChangePasswordDialog, api threaded via
  accountant_app.dart:196) · owner change-password (shared dialog, OwnerProfileScreen) · owner
  report-export (OwnerReportsScreen Export chip -> api.exportSchoolReportsCsv, teacher-proven pattern).
  No api.dart/backend/principal changes. → accountant LIVE 5→6, owner LIVE 14→17 (3 new LIVE).

## STEP-2 PRIORITY RESET — MOBILE-FIRST CLIENT-ONLY WIRING (2026-12-08)
- **Safety review** (Step 1): `PROJECT_TRACKER/EdumID_Safety_Review_2026-12-08.md` — directive SHA-256 `34496ee6` re-verified + recorded; 38 git-status entries tabled; 3 flagged risks (migrations_chain untracked+divergent prod source; pnpm-lock overrides removed; hprof/gps-sim/duplicate vcard); env map (local :5433 possibly-real, prod Railway real, NO safe test DB → client-only mode); owner decisions quoted (D-01/D-03/D-04/F-01-04/CRON 2h/§13.3/GATE-1). READ-ONLY, nothing deleted/committed except status docs.
- **Staff LIVE** (commit `c6417c2`): `/staff/me` + `/staff/wallet` wired (dashboard/profile/invoices) — client-only, analyze 0 errors, test 99/99; bus-manifest/gate-scan preserved; C28 honest-empty (`—`, wallet count not invented rows).
- **Parent LIVE** (commit `283ba85`): all 11 screens wired to 10 `/parent/*` endpoints via `ParLiveController` — client-only, analyze 0 errors (3 warnings fixed), test 113/113; honest-empty + meta.reason for no-table endpoints.
- **Student LIVE** (commit `7c8e965`): profile/timetable/documents → existing studentProfile/studentTimetable/studentDocuments (0 call sites before) — client-only, analyze 0 errors, test 118/118; honest-empty + meta.reason (no-timetable-table / no-student-documents-table); fixed real guardians if/for/if else-binding bug (honest empty never rendered). Design-workflow screens = backend gap (untouched).
- **Vendor lane COMPLETE** (backend `556eac4` + screens `c538cf7`): 3 vendor-scoped GET (profile/project/collection-workflow) built backend-first + wired — build clean, backend 250/250, mobile 130/130; honest `{data:null,meta:{reason}}` + em-dash; design-stub/social/roster untouched.
- **Designer backend scope COMPLETE** (commit `4d8e031`): design module routes got @RequireScope('vendor') (designer is vendor-scoped via mig 0032) on designs/change-raise/change-decide; tenant-isolated queries (listBatches/listChangeRequests had cross-vendor leak, now isolated); 273/273 tests (23 new), nest build clean; RBAC never weakened (guards added, none removed); no migration.
- **Designer lane COMPLETE** (backend `4d8e031` + screens `bf0f42a`): 13 'no designer-scoped endpoint' banners → live design.list/design.batch.list/design.change.list data; 140/140 tests (10 new designer_wiring tests), analyze 0 errors, DemoBanner gone, DsSample dead-code (no C28 leak).
- **Principal audit** (user asked): backend endpoints WIRED + CONNECTED (principal token → school/overview, profile, classes, teachers, proofs, notices, complaints, attendance/summary all 200; login role=school_admin OK). Frontend PARTIAL — screens call 40+ real api methods, BUT home dashboard (drivers/projects stages/reprints/deliveries/complaints/attendance-trend/notices) + fallbacks (`?? PrData.principalName`/`schoolName`) still use PrData sample data (C28: should be honest `—`). Fix queue: after operator (per §16.3 order).
- **Operator backend scope COMPLETE** (commit `6008697`): `GET /ops/jobs` (C45 — operator_id = token.sub + vendor scope, service-side isolation per module precedent, no @RequireScope since scope.guard only supports vendor|client|platform); honest `{data:null,meta:{reason}}` (no_operator_scope/no_assigned_jobs); deadline=null (no schema column — honest, flagged); 278/278 tests (5 new), build clean; RBAC never weakened. **Operator screens wiring = NEXT.**
- **Principal audit** (user asked): backend endpoints WIRED + CONNECTED (principal token → school/overview, profile, classes, teachers, proofs, notices, complaints, attendance/summary all 200; login role=school_admin OK). Frontend PARTIAL — screens call 40+ real api methods, BUT home dashboard (drivers/projects stages/reprints/deliveries/complaints/attendance-trend/notices) + fallbacks (`?? PrData.principalName`/`schoolName`) still use PrData sample data (C28: should be honest `—`). Fix queue: after operator (per §16.3 order).
- **Parent endpoint diagnosis** (user tested parent, "not connected"): verified ALL 10 /parent/* endpoints return 200 on BOTH local :3000 AND prod Railway (app baseUrl = prod). Profile/notices/id-card-status have real data; transport/calendar/fees/social-cards = honest-empty (`meta.reason`); proofs/attendance/corrections = data:[]. **This is correct C28 honest behavior, not disconnection** — demo parent has no rows/tables for those. App baseUrl = `https://edumid-production.up.railway.app/api/v1`.
- Remaining client-only targets: **exhausted for existing endpoints** (driver/staff/parent/student wired; teacher deferred). Backend gaps (designer 13/driver 8/student 8/operator 4/vendor 4 banners) need backend build per §12.3.

## PRINCIPAL REPRINT SCHOOL-APPROVE LIVE (2026-12-08, commit 5f52769)
- Reprint honest-block was FACTUALLY WRONG ("no Principal-scoped approve endpoint" /
  "C25 not a backend rule"). Reality: backend `POST /reprint/:id/school-approve`
  (C1=A stage-1) exists; migration `0033` grants `reprint.school_approve` to
  school_admin/vice_principal/super_principal NATIVELY. App had conflated stage-1
  school sign-off (principal) with stage-2 vendor resolve (owner/vendor, NOT wired).
- APPROVE -> school-approve (real UUID) + APPROVE ALL -> loops awaiting items +
  summary; stale false reason DELETED; REJECT stays honest-blocked with CORRECTED
  C6=A requester-only reason (not mapped to cancel/approve).
- Self-verified: flutter analyze 0 errors (603 baseline); flutter test **92/92**
  (85 + 7 new principal_reprint_wiring_test.dart).
- **D-07 RESOLVED** (was cron run-9 mid-edit transient snapshot of this file).
- Reprints queue (J3) unblocked for principal. Principal reprint approve LIVE.

## D-06 CLOSED (cron run 9, commit 8e1d775)
- complaints.service.spec 4/7 RED -> 7/7 GREEN. Root cause: loadOwn() UUID-format
  guard (empty-not-leak, 3c63a7f) runs first; stale spec used non-UUID ids -> 404 at
  guard, never reached status/permission branches. Service was correct, spec stale.
  Test-only fix (valid-UUID fixtures). Full backend suite 240/240, 24 suites.
- Clean-suite gate CLOSED. VC 27/37 unchanged (test-contract fix, not a new journey).

## OWNER DEAD-BUTTONS RESOLVED (2026-12-08, commit 0aeda11)
- Owner's core complaint ('options only text, no real action'): the 3 DEAD-BUTTON rows
  (teacher/staff/proof onTap:null, R-1/R-2 silent dead) now drill into a REAL
  data-driven _OwnerDetailDialog (teacher/staff: Name/Email/Phone/Role/Status; proof:
  ID/Status + every real schoolProofs() field, present-only, em-dash for absent).
  Proof Checkbox selection + Batch-5 bulk-approve preserved (regression-guarded).
- Self-verified: flutter analyze 0 errors/0 new warnings/0 new info-lints;
  flutter test **85/85** (81 baseline + 4 new owner_drillin_test.dart).
- Owner DEAD 3 -> 0. Owner LIVE 20 -> 23.

## OWNER BULK PROOF APPROVAL LIVE (2026-12-08, commit 200e176)
- #1 owner-audit gap RESOLVED: owner proofs screen multi-select + 'Approve selected (N)'
  -> existing api.bulkSignOffProof (POST /school/proofs/bulk-sign-off, P-141 batch
  wrapper around the already-LIVE C36 single sign-off). Summary SnackBar + reload +
  clear; existing single sign-off untouched (regression-guarded).
- Self-verified: flutter analyze 0 errors/0 new warnings/0 new info-lints;
  flutter test **81/81** (75 baseline + 6 new owner_bulk_proof_test.dart).
- Owner LIVE 17 -> 20 (single sign-off was already LIVE; bulk now LIVE).

## ACCESS GOVERNANCE LIVE + E2E-VERIFIED (2026-12-08, commits 7590f7c + a587936)
- Backend module (7590f7c) + principal AccessScreen wiring (a587936) both committed.
- Self-verified: backend school-access.spec 14/14; flutter analyze 0/0, flutter test **75/75**
  (69 + 6 new principal_access_wiring_test.dart).
- **E2E on LIVE backend (:3000 rebuilt+restarted, access module served):** principal login →
  GET /api/v1/school/access → 200 real campus list (superprincipal/driver/staff/teacher/parent/
  principal with role_key+status+active_sessions, tenant-isolated) · restrict parent →
  status='restricted' → activate → status='active' (clean round-trip) · **C66 guard LIVE**:
  restrict principal → 403 CANNOT_RESTRICT_PRINCIPAL.
- P-151 ("design preview, not persisted") CLOSED — principal access governance now usable from app.
- Principal security gap (deactivate-user/force-logout/restrict) RESOLVED — LIVE.

## RCN-12 vs §13.3 RECONCILIATION (principal)
- **OWNER GATE-1 AUTHORIZED (2026-12-08, user answered "1"): principal app wiring UNBLOCKED.**
  RCN-12 Option 2 ("preserved untouched") is OVERRIDDEN by explicit owner authorization. This lane
  may now edit `lib/principal/**` + build principal-scoped backend endpoints (§13.3 already
  authorized backend for Principal). **Access-governance module BUILT + COMMITTED (7590f7c)** —
  GET /school/access + restrict/deactivate/force-logout/activate (C61/C62/C66 + tenant isolation +
  audit_events); 14/14 spec green (self-verified). NEXT: wire principal_access.dart toggles.
- §13.3 ticks Principal for backend build (7 Dec). RCN-12 (repo PRINCIPAL_APP tracker, 02 Dec, final)
  says principal app "preserved untouched / no implementation authorised" (GATE-1).
- Directive line 4: repo owner-approved instructions WIN on conflict. RCN-12 was the governing
  repo policy for the principal app UNTIL the owner's explicit GATE-1 authorization (2026-12-08,
  above) overrode it. Principal wiring is now UNBLOCKED; this lane edits `lib/principal/**` and
  builds principal-scoped backend endpoints per §13.3. (Owner decision recorded above.)
- This lane NOW touches `lib/principal/**` under GATE-1 authorization (owner decision 2026-12-08).


- **`EdumID_Hermes_Master_Directive.md` was RESTORED by the owner 2026-12-08** at `D:\EDUMID\EdumID_Hermes_Master_Directive.md` and read in full (589 lines) — see DIRECTIVE REFRAME above. It is never edited/moved/renamed/deleted. (Earlier "not on disk" notes across cron runs 5/6/7 are now superseded.)
- **PRINCIPAL app wiring is OWNER-GATED** (RCN-12 Option 2, final). Principal §23.9 gaps (59 DEAD + 31 MISSING incl. security Access-governance) NOT wired by this lane — editing `lib/principal/**` would violate the preserved-untouched policy. Read-only audit done; no code changes. **Owner must authorize GATE-1.** (See RCN-12 vs §13.3 reconciliation above.)
- **Teacher prototype is being actively modified by the owner** (`02_DESIGN/Mobile_Design/
  teacher_app_prototype.html`, 504 insertions uncommitted). Teacher further wiring is deferred
  until that lands (wiring against a moving prototype = wasted/risky). Batch-1+2 wiring stands on
  the prototype as of HEAD 2b26177.

## Resume-from (next session)
1. **Owner + Accountant §23.9 audits dispatched** (read-only, parallel, non-principal, stable
   prototypes). On return: record six-bucket baselines, then wire their top gaps via TDD subagents
   (teacher-files-only-style partition; neither role is RCN-12-gated).
2. **Principal = BLOCKED on owner GATE-1** (RCN-12). Do NOT touch lib/principal/**. Surface the
   authorization ask to the owner; the security-relevant Access-governance gaps make it high-value
   IF authorized.
3. **Teacher further wiring deferred** (owner editing its prototype). Batch-1+2 stand; remaining
   lower-tier gaps + responsive + screenshots after the owner's prototype edit lands.
4. Then VP, coordinator, student, parent, vendor_fe, sub-vendor, photographer (audits, then wire).
   Sales Person blocked on missing prototype (row 20).

## Constraints honored
- Role-app file edits are SEQUENTIAL (shared `role_router.dart` + `api.dart`); read-only audits
  may be parallel (≤2 subagents).
- Owner parallel edits to mobile lane: `.metadata` only — lane separation honored. No `lib/`
  owner edits uncommitted at lane start.
- Never mark VERIFIED on analyze/tests alone; each role needs the full §23.9 interaction audit
  + prototype compliance + business-logic fidelity.
## RBAC audit (owner mandate) — progress
- **Phase A backend audit COMPLETE**: `ROLE_PERMISSION_GAP_AUDIT.md` (25 rows: 20 approved-to-repair, 13 already-correct, 5 unresolved-conflict: Accountant C15 / Driver B3-C75 / Pre-Press 0032 / Student-app-exclusion §4.17 / Proof-lock C16). Security over-grants found (any-client student create/edit, school roster read privacy leak, PM dispatch any-vendor) + missing endpoints (vendor client/project create/edit, student soft-delete, self-photo) + unseeded roles (operator, field_executive, photographer).
- **Operator lane COMPLETE** (backend `6008697` GET /ops/jobs + screens `3ae6721`): 5 DemoBanners → live OpJobsStateView (honest-empty names meta.reason, deadline em-dash), 151/151, analyze 0 errors; stash@{0} (cron stale snapshot) dropped post-commit.
- **Driver lane COMPLETE** (cron run 12, `317baa6`): Driver profile/vehicle → live GET /transport/driver/me, 2 sample banners removed, 144/144.
- **Phase B backend repair IN-FLIGHT** (`deleg_b070078c`): security over-grant gates + vendor client/project create/edit + client-scoped student soft-delete + self-photo upload + role-seed migration DRAFT (operator/field_executive/photographer — not applied). **Mobile permission wiring = Phase E, after Phase B.**

## 2026-12-09 — RBAC Phase B BACKEND COMPLETE (owner-approved)
- **Commit `84c94f6`**: school student create/edit gated (school-authority + teacher class-scope); roster/report/teachers/staff/proofs READ keys; PM dispatch gate; vendor client/project create/edit (own-scope); client-scoped soft-delete; self-service own-student photo (review_status=pending).
- **Migration 0038 owner-APPROVED + APPLIED to local :5433** (additive ON CONFLICT DO NOTHING): keys student.create/staff.view/student.photo.upload/client.create/edit/project.create/edit/production.job.*/photo.*; grants school-authority/vendor/self-service; seeds operator/field_executive/photographer. Verified: keys+roles+grants present.
- **Tests 314/314 (29 suites), nest build clean** — re-verified post-commit.
- **Migration record**: `migrations_chain_draft/0038_phase_b_rbac_repair.sql` committed. PROD deploy: owner must add migration to `migrations_chain/` before deploying Phase B code to Railway (else prod 403).
- **UNBLOCKED**: Phase E mobile wiring for the new endpoints (vendor create/edit, photo upload) can now proceed.

## 2026-12-09 — PRINCIPAL lane C28 fix COMPLETE (commit 11d0e60)
- principal_home.dart PrData sample counts → live endpoint data (principal_home_metrics.dart pure derivation, empty→'—', zero→real 0, backend vocab C25/C26/C37)
- principal_app.dart/school_app.dart _HomeHost/_VpHomeHost wired (8 _safeList + _safeMap Future.wait, error+Retry)
- principal_extras.dart HeroCard + ProfileScreen PrData fallbacks removed (live-only, honest empty); ProfileScreen DOB/Designation no longer rendered (endpoint doesn't return them — C28 leak fixed)
- +9 tests (160/160), flutter analyze 0 errors, self-verified

## 2026-12-09 — VENDOR lane client/project create+edit COMPLETE (commit f2d13a2)
- api.dart createClient/updateClient/createProject/updateProject → POST/PATCH /clients, /projects (ownership server-side, foreign→404)
- vendor_screens.dart dialogs wired live (spinner, error+Retry, C28 honest-empty em-dash + meta.reason); FIXED 2 latent setState arrow-returning-Future reload bugs (L908, L2020)
- +8 tests (168/168), analyze 0 errors, self-verified
- FOLLOW-UP (next lane): vendor profile header still uses VendorData sample (C28 spot, separate screen)

## 2026-12-09 — STUDENT lane bus+social COMPLETE (commits 81d00da + 76e6ef6)
- StudentBusScreen + StudentSocialScreen demo → live (GET /student/transport, /student/social-cards); DemoBanner removed; honest-empty meta.reason; C28 em-dash
- §4.17 excluded (attendance/fees/timetable/homework/exams) UNTOUCHED (asserted)
- +7 tests (177/177); analyze 0 errors; self-verified
- 76e6ef6: +65 orphaned sibling driver_wiring_test (blanket-lie guard) verified + committed

## 2026-12-09 — STAFF lane live-wired COMPLETE (commit d180b77)
- notices/notifications/students/student-detail/data-home live (spinner/error+Retry/honest-empty); +16 tests (193/193); analyze 0 errors
- OPEN QUESTION (DECISION_REGISTER): staff scope=OWN/assigned vs prototype school-wide reads (403 risk) — owner decision needed; app C28-honest either way

## 2026-12-09 — COORDINATOR lane live-wired COMPLETE (commit 2193904)
- Orders → GET /client/orders live; Delivery/Reprints/Complaints/Notices/Proofs/Teachers/Staff/Profile/DataHome/Home live keys + live count chips (C37); ALL CData sample fallbacks → honest '—'; dead _ProjectCard removed
- CoordHomeMetrics.from() pure derivation; +17 tests (210/210); analyze 0 errors; self-verified

## 2026-12-09 — TEACHER lane ops live-wired COMPLETE (commit 5ca070f)
- corrections (endorse/reject C24/C38), reprint queue (approve/reject honest-block), verify, notifications, profile, timetable live; +17 tests (227/227); analyze 0 errors
- OPEN QUESTION (DECISION_REGISTER): teacher home hero TData fallback test-pinned (C28 tension, separate screen)

## 2026-12-09 — SUPER_PRINCIPAL lane live-wired COMPLETE (commit ed02a4b)
- projects/user-access/add-class/add-teacher/add-staff live (schoolProjects, listAccess, createClass, createTeacher, createStaff); SpProjectsScreen honest '—' for absent fields
- api teacher methods (teacherApproveCorrection/rejectCorrection) committed with this lane (required by 5ca070f)
- honest-blocked kept for no-endpoint screens (data/studio/pupdates/social/activity/purchase/requests/idcard; checkout finance C22)
- +8 tests (235/235); analyze 0 errors

## 2026-12-09 — RBAC AUDIT & REPAIR — SIX REPORTS COMPLETE
- R1 ROLE_PERMISSION_GAP_AUDIT.md (Phase A) · R2 ROLE_PERMISSION_IMPLEMENTATION_REPORT.md · R3 ROLE_PERMISSION_BACKEND_TEST_REPORT.md (314/314) · R4 ROLE_PERMISSION_FRONTEND_TEST_REPORT.md (249/249) · R5 ROLE_PERMISSION_TENANT_ISOLATION_REPORT.md · R6 ROLE_PERMISSION_E2E_TEST_REPORT.md (BLOCKED: backend down + no safe DB)
- ALL 10 mobile role-app lanes COMPLETE (principal/vendor/student/staff/coordinator/teacher/sp/school/vendor-header + driver banner-honesty)
- Reports 2-6 written + committed with this tracker update

## 2026-12-09 — OWNER DECISIONS APPLIED (5/5 recorded DECISION_REGISTER)
- §16.4.3 Vendor social/share IN-SCOPE → vendor share/list/print-job GETs lane IN-FLIGHT (deleg_468aa8ba sa-0)
- §16.4.1 Accountant mobile IN-SCOPE → accountant mobile lane IN-FLIGHT (deleg_468aa8ba sa-1)
- Staff L50 READ keys granted → migration 0040 applied (b49b0c0): staff now student.view+staff.view+report.view_scoped (READ-ONLY); unblocks /school/students|teachers|staff|reports for staff; backend 314/314 re-verified
- Teacher home hero → owner chose pinned TData placeholder (NO code change; C28 tension stays, recorded)
- Phase F read-only e2e APPROVED (login+GET only, no writes) → pending vendor/accountant lanes land (backend stable)
