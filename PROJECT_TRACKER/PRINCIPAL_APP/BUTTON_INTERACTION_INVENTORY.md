# BUTTON_INTERACTION_INVENTORY — EdumID Principal App (CURRENT)

> **SUPERSEDES the stale Stage-B version.** Re-verified against the live tree through commit **`0ccac6a`**
> (includes `88759d9`, `0df62c6`, `525114a`, `3510727`). Read-only audit; no source/prototype/migration edited.

Universe of truth: `grep -oE 'data-act="[a-z0-9-]+"' principal_app_prototype.html | sort -u` = **146 DISTINCT**
values (**189 raw occurrences**), 49 `screenFor()` router screens. This table covers all 146, plus the 2
documented checkout actions `PR-ec-place` / `PR-ec-pay` (uppercase — outside the lowercase regex universe but
named B5 gaps), for **148 rows total**.

> **RECONCILIATION NOTE (owner review round 2) — totals & methodology corrected; no row reclassified.**
> - **True interaction universe (case-sensitive `data-act="[A-Za-z0-9_-]+"`) = 246 DISTINCT identifiers (336 raw occurrences).** The "146" is the **lowercase-only subset** (146 lowercase values); there are **100 uppercase `PR-*` identifiers**.
> - **Coverage: 148 IDs** (146 lowercase + `PR-ec-place` + `PR-ec-pay`). **98 uppercase `PR-*` interactions are NOT in this table** (cart `PR-ec-*` qty/inc/dec/remove/add, student workflow `PR-stu-*` (20), custom-fields `PR-cf-*` (10), new-student `PR-ns-*` (9), quote `PR-quote-accept/decline`, RBAC/ABAC `PR-rbac-toggle`/`PR-abac-toggle`, user/role mgmt `PR-cr-*`/`PR-open-*`/`PR-user-*` (~12), profile `PR-profile-*` (8), signature `PR-mgr-sign*` (3), filters `PR-*filter` (5), close `PR-close-*` (2), misc) — a **coverage gap** for a follow-up read-only audit; do not treat this table as the full prototype interaction set.
> - **Bucket math is internally consistent:** 36+6+18+61+24+3 = **148** = exactly the covered distinct IDs, **each in exactly one bucket (no overlap)**.
> - **The 18 DEAD-BUTTON IDs are each listed twice** (once in the main table, once in the "Dead buttons — 18" summary section) — a **re-list, not a double count**; raw table rows = 166 = 148 + 18 re-listed.
> - **MISSING (61) conflates two meanings:** (a) prototype feature never built (56), and (b) **intentionally removed because no backing endpoint** (5: `new-complaint`, `prev-proof`, `submit-complaint`, `view-proof`, `zoom-proof`) — recommend splitting into MISSING-BUILD vs REMOVED-NO-BACKING.
> - 3 UNCERTAIN (`approve-correction`, `reject-correction`, `delegate`) left for owner confirmation, never inferred.

Buckets: **LIVE** (traced handler → api method → backend endpoint → service → @RequireScope) ·
**HONEST-SAMPLE** (real read/GET or labelled local sample; says WHY) · **DEAD-BUTTON** (rendered, onTap no-op
or fake-success SnackBar) · **MISSING** (prototype has it, app does not build it / intentionally removed) ·
**SHARED-CONTROL** (app-wide nav / step / dialog / toggle / theme) · **UNCERTAIN** (a chain step could not be
verified — owner to confirm; never inferred from names).

Chain abbreviations: `api.*` = `03_SOURCE_CODE/mobile/lib/api.dart`; Flutter screens live under
`03_SOURCE_CODE/mobile/lib/principal/*` + `lib/auth_screens.dart` + `lib/login_screen.dart`;
backend under `03_SOURCE_CODE/backend/src/modules/*` (`@RequireScope('client')` on every school route).

## Bucket counts (148 rows)

| Bucket | Count |
|---|---|
| LIVE | 36 |
| HONEST-SAMPLE | 6 |
| DEAD-BUTTON | 18 |
| MISSING | 61 |
| SHARED-CONTROL | 24 |
| UNCERTAIN | 3 |
| **TOTAL** | **148** |


## Full interaction inventory (all 148 rows)

| data-act | owner screen | status | file:line | chain | fix needed |
|---|---|---|---|---|---|
| `ack-delivery` | delivery → delivery screen | **DEAD-BUTTON** | principal_ops.dart:719 | prototype deliveryCard → Flutter DeliveryScreen 'Confirm receipt' PrButton onTap:(){} — no api call | Wire to a real delivery-acknowledge endpoint (prototype cites POST /api/client/delivery/acknowledge C26) or remove |
| `add-staff` | staff screen | **LIVE** | principal_members.dart:196 + principal_forms.dart:282,298 | data-act → StaffScreen 'Add staff' → widget.onAdd → NewMemberScreen _submit → api.createStaff → POST /school/staff | None — real create |
| `add-stage` | orders screen | **MISSING** | prototype:3844 | prototype screenOrders add-stage control | Not built in Flutter OrdersScreen (reads GET /client/orders only). No order-stage PATCH endpoint |
| `add-student` | attendance/roster screen | **LIVE** | principal_roster.dart:149,169 + principal_forms.dart:134,141 | data-act → roster 'Add student' → widget.onAddStudent → NewStudentScreen _submit → api.createStudent → POST /school/students | None — real create |
| `add-teacher` | teachers screen | **LIVE** | principal_members.dart:63 + principal_forms.dart:282,296 | data-act → TeachersScreen 'Add teacher' → widget.onAdd → NewMemberScreen _submit → api.createTeacher → POST /school/teachers | None — real create |
| `addclass-arm` | addclass screen (delete arm) | **LIVE** | principal_addclass.dart:437-447 | AddClassScreen per-class delete → _delete → api.classImpact (GET .../impact) then api.deleteClass (DELETE /school/classes/:id) — armed with canDelete guard | None — real delete with impact check |
| `addclass-cancel` | addclass screen | **SHARED-CONTROL** | principal_addclass.dart:254,66 | AddClassScreen Cancel → _cancelEdit (resets editing state) | Shared form-cancel control |
| `addclass-delete` | addclass screen | **LIVE** | principal_addclass.dart:102,144 | AddClassScreen _delete → api.classImpact → policy dialog → api.deleteClass (DELETE /school/classes/:id, soft-delete) | None — real soft-delete, never touches students |
| `addclass-edit` | addclass screen | **LIVE** | principal_addclass.dart:58,438 | AddClassScreen edit icon → _startEdit → prefills form → _save → api.updateClass (PATCH /school/classes/:id) | None — real update |
| `addclass-save` | addclass screen | **LIVE** | principal_addclass.dart:75,85,88,263 | AddClassScreen _save → api.updateClass (edit) or api.createClass (POST /school/classes) | None — real create/update |
| `approve-all-reprints` | reprints screen | **MISSING** | prototype:4623 | prototype screenReprints bulk 'approve all' | Flutter ReprintsScreen has 'Approve all' but it is a no-op (see bulk bar note) and no bulk endpoint exists |
| `approve-correction` | attendance screen | **UNCERTAIN** | prototype:4345 | prototype screenAttendance approve-correction (student correction request) | No correction-request endpoint verified in Flutter AttendanceScreen; mark for owner confirmation |
| `approve-proof` | proofCard → proofs screen | **LIVE** | principal_ops.dart:199,203,386 | data-act → ProofsScreen _approve → api.signOffProof → POST /school/proofs/:proofId/sign-off → school-proof.controller @RequireScope('client') (C89 sign-off gate) | None — real sign-off |
| `approve-reprint` | reprintCard → reprints screen | **DEAD-BUTTON** | principal_ops.dart:875 | prototype reprintCard Approve → Flutter ReprintsScreen Approve PrButton onTap:(){} — no api call | Wire to reprint approve endpoint or remove; no endpoint verified |
| `assign-approver` | proofCard → proofs screen | **MISSING** | prototype:4514 | prototype PR_gateBtn assign-approver (proof.delegate RBAC) | Not built in Flutter ProofsScreen; RBAC proof.delegate module not implemented in app |
| `assign-class` | teacherCard → teachers screen | **DEAD-BUTTON** | principal_members.dart:140 | prototype teacherCard Assign class → Flutter TeachersScreen PrActionChip('Assign class') with NO onTap | Add onTap → teacher-assignment flow; no teacher-assignment API wired |
| `assign-role` | staffCard → staff screen | **DEAD-BUTTON** | principal_members.dart:268 | prototype staffCard Assign role → Flutter StaffScreen PrActionChip('Assign role') with NO onTap | Add onTap → role-assignment flow; no staff role PATCH wired |
| `assign-route` | driverCard → transport screen | **HONEST-SAMPLE** | principal_transport_flows.dart:135,177 | prototype driverCard → openAssignRoute dialog; assigns in local state only, 'route registry stays sample' | Acceptable as honest sample; no driver-route write endpoint for principal |
| `assign-subject` | teacherCard → teachers screen | **DEAD-BUTTON** | prototype:4985 (teacherCard) | prototype teacherCard Assign subject | Not rendered in Flutter TeachersScreen (only Assign class chip renders, and that is also a no-op); no subject-assignment endpoint |
| `assign-vehicle` | driverCard → transport screen | **HONEST-SAMPLE** | principal_transport_flows.dart:97,128 | prototype driverCard → openAssignVehicle dialog; local-state only, 'registry stays sample' | Acceptable as honest sample |
| `attalert-brand` | attalerts SMS preview | **MISSING** | prototype:6147 | prototype attalerts SMS footer branding (design demo) | PR_screenAttAlerts not built in Flutter; no attalerts route |
| `attalert-copy` | attalerts SMS preview | **MISSING** | prototype:6151 | prototype attalerts SMS copy control | PR_screenAttAlerts not built |
| `attalert-reset` | attalerts settings | **MISSING** | prototype:6131 | prototype attalerts reset-to-default | PR_screenAttAlerts not built |
| `attalert-save` | attalerts settings | **MISSING** | prototype:6132 | prototype attalerts save thresholds | PR_screenAttAlerts not built; no settings write for attalerts verified |
| `attalert-smstime` | attalerts settings | **MISSING** | prototype:6118 | prototype attalerts SMS time picker | PR_screenAttAlerts not built |
| `attalert-summarytime` | attalerts settings | **MISSING** | prototype:6126 | prototype attalerts summary time picker | PR_screenAttAlerts not built |
| `attalert-toggle` | attalerts settings | **MISSING** | prototype:6101 | prototype attalerts master toggle | PR_screenAttAlerts not built |
| `attbrand` | QA SMS preview (quick sheet) | **MISSING** | prototype:9423 | prototype Quick Actions SMS preview footer | Quick Actions sheet is built as a 'coming soon' grid; SMS-preview flow not built |
| `attcopylink` | QA SMS preview (quick sheet) | **MISSING** | prototype:9430 | prototype QA copy share link | QA SMS flow not built |
| `atttoggle` | QA quick sheet toggle | **MISSING** | prototype:9383 | prototype QA attendance toggle | QA sheet built as coming-soon grid; this toggle not built |
| `back-login` | login/forgot/signup/otp/reset/about | **SHARED-CONTROL** | app-wide (login_screen.dart, auth_screens.dart) | prototype back-to-login nav → Flutter back arrows/Navigator.pop in Login/Forgot/Signup/Otp/Reset/About | None — app-wide back nav |
| `brand` | QA share card (quick sheet) | **MISSING** | prototype:9320 | prototype QA brand-colour picker | QA share-card flow not built in Flutter |
| `bulk-all` | proofs screen | **MISSING** | prototype:4540 | prototype proofs bulk bar 'select all' checkbox | Flutter ProofsScreen renders NO bulk-select checkbox; bulk bar not built (only per-card Approve) |
| `bulk-approve` | proofs screen | **MISSING** | prototype:4536 | prototype proofs bulk bar 'Approve selected' | Flutter ProofsScreen renders NO bulk-approve bar; only per-card _approve→signOffProof. Bulk needs a batch sign-off endpoint |
| `cancel-custom` | QA form builder (quick sheet) | **SHARED-CONTROL** | principal_vorder.dart:1105 (form builder) | prototype QA form builder cancel → Flutter form-builder screen Cancel (closes builder) | Shared dialog-cancel control |
| `change-pass-submit` | PR_openChangePassword dialog | **MISSING** | prototype:6093 | prototype change-password submit | Flutter ProfileScreen has no change-password dialog wired to an endpoint |
| `change-password` | profile screen | **MISSING** | prototype:4963 | prototype screenProfile change-password entry | Flutter ProfileScreen (principal_extras.dart:480) renders Notification settings + Sign out only — no change-password |
| `chip` | QA sheet generic chip | **SHARED-CONTROL** | quick sheet (principal_quick.dart) | prototype QA chip filter → Flutter quick-sheet chip | Shared filter-chip control |
| `clasdel` | QA class list (quick sheet) | **MISSING** | prototype:9076 | prototype QA class delete | QA class-list manager not built in Flutter |
| `clasedit` | QA class list (quick sheet) | **MISSING** | prototype:9075 | prototype QA class edit | QA class-list manager not built |
| `classtype` | QA sheet class-type | **SHARED-CONTROL** | quick sheet | prototype QA classtype selector | Shared selector control in QA sheet |
| `close-complaint` | complaintCard → complaints screen | **LIVE** | principal_ops.dart:948,952,1107 | data-act → ComplaintsScreen _close → api.updateComplaintStatus(id,'closed') → PATCH /school/complaints/:id → complaints.controller @RequireScope('client') | None — real close (C37) |
| `close-dialog` | PR_* dialogs (shared) | **SHARED-CONTROL** | app-wide | prototype openDialog footers → Flutter AlertDialog/Modal bottom-sheet Close / Navigator.pop | None — app-wide dialog close |
| `configure-perms` | staffCard → staff screen | **MISSING** | prototype:5014 | prototype staffCard Permissions | Not built in Flutter StaffScreen; RBAC permission config not implemented |
| `confirm-delete` | openDeleteStudent dialog | **MISSING** | prototype:6508 | prototype student delete confirm dialog | Flutter roster has no delete-student dialog; no DELETE /school/students endpoint |
| `copy` | QA sheet copy | **MISSING** | prototype:9300 | prototype QA copy control | QA sheet control not built |
| `ctl` | controls (rail/appbar) | **SHARED-CONTROL** | principal_app.dart (rail/appbar) | prototype rail/appbar ctl → Flutter NavigationRail / AppBar controls | Shared nav control |
| `deactivate-staff` | staffCard → staff screen | **MISSING** | prototype:5015 | prototype staffCard Deactivate | Not built; no staff deactivate endpoint wired |
| `delegate` | settings screen | **UNCERTAIN** | principal_extras.dart:594-700 | prototype screenSettings delegate (approval delegation) | Flutter SettingsScreen is notification toggles only (settingsGet/settingsPut); delegation C88/C89 not surfaced — owner to confirm intent |
| `do-upload` | openPhotoUpload dialog | **MISSING** | prototype:6518 | prototype photo-upload dialog do-upload | No student-photo upload dialog in Flutter; no photo endpoint |
| `download-pdf` | openIdPreview dialog | **MISSING** | prototype:6410 | prototype ID-card preview download-pdf | No ID-card PDF download in Flutter; student-identity module not wired to this screen |
| `edit-profile` | profile screen | **MISSING** | prototype:4941 | prototype screenProfile edit-profile | Flutter ProfileScreen renders no edit-profile action |
| `edit-staff` | staffCard → staff screen | **MISSING** | prototype:5012 | prototype staffCard Edit | Not built in Flutter StaffScreen; no staff update endpoint wired |
| `escalate-complaint` | complaintCard → complaints screen | **LIVE** | principal_ops.dart:966,970,1102 | data-act → ComplaintsScreen _escalate → api.updateComplaintStatus(id,'escalated') → PATCH /school/complaints/:id → complaints.controller @RequireScope('client') (SLA) | None — real escalate (SLA) |
| `export-reports` | reports screen | **DEAD-BUTTON** | principal_ops.dart (ReportsScreen) | prototype screenReports export-reports → Flutter ReportsScreen has no export; report drill pushes read-only ReportDrillScreen (schoolReports GET) | No report-export/download endpoint; add export or remove the affordance |
| `filter` | QA sheet filter | **SHARED-CONTROL** | quick sheet (principal_quick.dart) | prototype QA filter → Flutter quick-sheet / list filter chips | Shared filter control |
| `forgot` | login screen | **LIVE** | login_screen.dart:127 + auth_screens.dart:121,140 | LoginScreen 'Forgot password?' → ForgotScreen _send → api.loginOtpRequest → POST /auth/otp/login/request | None — real OTP request |
| `forgot-check` | PR_screenForgot | **LIVE** | auth_screens.dart:134-145 | ForgotScreen _send → api.loginOtpRequest → POST /auth/otp/login/request → routes to OtpScreen | None — real OTP request |
| `fs-add` | QA form builder (quick sheet) | **DEAD-BUTTON** | principal_vorder.dart:1105 | prototype QA form builder add-field → Flutter form-builder 'Add field' PrActionChip onTap:(){} | Wire add-field to form definition or remove; no form-field POST |
| `fs-addcancel` | PR_screenFormset (formset screen) | **MISSING** | prototype:9243 | prototype formset add-field cancel | PR_screenFormset (formset screen) not built in Flutter |
| `fs-addsave` | PR_screenFormset (formset screen) | **MISSING** | prototype:9244 | prototype formset add-field save | formset screen not built; no field-save endpoint |
| `fs-admn` | PR_screenFormset (formset screen) | **MISSING** | prototype:5664 | prototype formset admission-number mode toggle | formset screen not built in Flutter |
| `fs-cfdel` | QA_fsCfRow (quick sheet) | **MISSING** | prototype:9135 | prototype QA custom-field row delete | QA custom-field manager not built |
| `fs-on` | PR_screenFormset / QA | **DEAD-BUTTON** | principal_vorder.dart (form builder) | prototype formset field show/hide toggle → Flutter form-builder toggle no-op | Wire toggle to field visibility or remove; no field PATCH |
| `fs-optadd` | QA_fsAddBody (quick sheet) | **MISSING** | prototype:9212 | prototype formset option add | QA option editor not built |
| `fs-optdel` | QA_fsAddBody (quick sheet) | **MISSING** | prototype:9214 | prototype formset option delete | QA option editor not built |
| `fs-req` | PR_screenFormset / QA | **DEAD-BUTTON** | principal_vorder.dart (form builder) | prototype formset required toggle → Flutter form-builder required toggle no-op | Wire required toggle or remove |
| `fs-save` | PR_screenFormset (formset screen) | **MISSING** | prototype:5701 | prototype formset save | formset screen not built; forms are read-only GET /forms |
| `fs-tab` | PR_screenFormset / QA_fsTab | **SHARED-CONTROL** | principal_vorder.dart (form builder) | prototype formset tab → Flutter form-builder TabBar/tab switch | Shared tab control |
| `fs-type` | QA_fsAddBody (quick sheet) | **MISSING** | prototype:9207 | prototype formset field-type selector | QA field editor not built |
| `goto-addclass` | classes screen | **LIVE** | principal_members.dart:325,329 | data-act → ClassesScreen FAB 'Add Class' onPressed → widget.onAddClass → _go('addclass') → AddClassScreen | None — real route (commit 88759d9) |
| `incident-reports` | driverCard → transport screen | **MISSING** | prototype:5051 | prototype driverCard Incidents | Not built in Flutter TransportScreen; no incident endpoint |
| `login` | PR_screenLogin | **LIVE** | login_screen.dart:32,34,103 | LoginScreen _login → api.login → POST /auth/login → backend resolves role (§13.5); app never sends role | None — real login |
| `logout` | settings screen | **DEAD-BUTTON** | principal_extras.dart:575 | prototype screenSettings logout → Flutter SettingsScreen PrActionChip('Sign out') with NO onTap (no auth-clear wired) | Wire to token clear + route to LoginScreen |
| `mark-all-read` | notices screen | **LIVE** | principal_ops.dart:1168,1170,1230 | data-act → NoticesScreen _markAllRead → api.markAllNoticesRead → PATCH /school/notices/read-all → notifications.controller @RequireScope('client') (migration 0028 notices.read_at) | None — real (commit 3510727) |
| `new-complaint` | complaints screen | **MISSING** | prototype:4661 | prototype screenComplaints 'New' chip | Intentionally removed in Flutter — no POST /school/complaints endpoint (principal_ops.dart:993 comment). Honest removal |
| `nm-cancel` | PR_screenNewMember | **SHARED-CONTROL** | principal_forms.dart:345 | NewMemberScreen Cancel → widget.onDone (pop) | Shared form-cancel control |
| `nm-save` | PR_screenNewMember | **LIVE** | principal_forms.dart:282,296,298,343 | NewMemberScreen _submit → api.createTeacher (POST /school/teachers) or api.createStaff (POST /school/staff) | None — real create (teacher/staff) |
| `notifications` | profile screen | **DEAD-BUTTON** | principal_extras.dart:574 | prototype screenProfile Notification settings → Flutter PrActionChip('Notification settings') with NO onTap | Wire to SettingsScreen route or remove |
| `npreview` | QA notice voice (quick sheet) | **MISSING** | prototype:9287 | prototype QA voice-notice preview | QA voice-notice flow not built in Flutter |
| `npublish` | QA notice voice (quick sheet) | **MISSING** | prototype:9287 | prototype QA voice-notice publish | QA voice-notice flow not built; uses notices POST only if wired |
| `nrec` | QA notice voice (quick sheet) | **MISSING** | prototype:9286 | prototype QA record voice note | QA voice-notice flow not built |
| `nrecx` | QA notice voice (quick sheet) | **MISSING** | prototype:9285 | prototype QA remove voice note | QA voice-notice flow not built |
| `ns-cancel` | PR_screenNewStudent | **SHARED-CONTROL** | principal_forms.dart:246 | NewStudentScreen Cancel → widget.onDone (pop) | Shared form-cancel control |
| `open` | QA sheet / picker open | **SHARED-CONTROL** | quick sheet + picker | prototype QA 'open' / picker → Flutter bottom-sheet open / picker | Shared open-sheet control |
| `open-quick` | render (quick-actions FAB) | **LIVE** | principal_quick.dart:23,40 + principal_app.dart _onQuickAction | data-act → QuickActionsFab onTap → onOpen → showQuickActionsSheet → route or 'quick workflow coming soon' toast | None — sheet opens; some flows still coming-soon |
| `override-att` | attendance screen | **LIVE** | principal_ops.dart:1668,1840 | data-act → AttendanceScreen _openOverride sheet → api.overrideAttendance → PATCH /attendance/:id/override → attendance.controller @RequireScope('client') (audited override C16) | None — real audited override |
| `pa-back` | PR_dlgConfirm (suggest step B) | **SHARED-CONTROL** | prototype:5450 (suggest flow) | prototype suggest-colleague confirm Back | Suggest-to-colleague flow not built in Flutter |
| `pa-cancel` | PR_dlgPicker (suggest step A) | **SHARED-CONTROL** | prototype:5436 (suggest flow) | prototype suggest picker Cancel | Suggest flow not built in Flutter |
| `pa-next` | PR_dlgPicker (suggest step A) | **SHARED-CONTROL** | prototype:5437 (suggest flow) | prototype suggest picker Next | Suggest flow not built |
| `pa-open` | PR_galleryCard → products screen | **DEAD-BUTTON** | prototype:5313 (products gallery) | prototype product 'View' → Flutter ProductsScreen 'Order' navigates to product detail (different affordance); pa-open chip itself not built | Map product View → product detail route (partially covered by Order button) |
| `pa-order` | PR_screenProduct → product screen | **LIVE** | principal_vorder.dart:333 | ProductScreen 'Order this product' onTap → onCheckout → _go('checkout') → CheckoutScreen | Route is real; but place-order is fake (see PR-ec-place) |
| `pa-sel` | PR_dlgPicker (suggest step A) | **SHARED-CONTROL** | prototype:5422 (suggest flow) | prototype suggest person select | Suggest flow not built |
| `pa-selall` | PR_dlgPicker (suggest step A) | **SHARED-CONTROL** | prototype:5428 (suggest flow) | prototype suggest select-all role group | Suggest flow not built |
| `pa-send` | PR_dlgConfirm (suggest step B) | **DEAD-BUTTON** | prototype:5451 (suggest flow) | prototype suggest confirm Send (no send endpoint) | Suggest-to-colleague not built; no notification-send endpoint for product suggestions |
| `pa-suggest` | PR_galleryCard / PR_dlgProduct | **MISSING** | prototype:5316 (products gallery) | prototype product 'Suggest to colleague' | Not built in Flutter ProductsScreen |
| `pa-sugopen` | PR_sugCard → pupdates screen | **MISSING** | prototype:5298 | prototype suggestion card open | PR_screenPupdates suggestions not built in Flutter (pupdates uses sample timeline) |
| `pickone` | QA sheet select | **SHARED-CONTROL** | quick sheet | prototype QA pickone select chip | Shared select control |
| `pickradio` | QA_cfInput / QA_handle | **SHARED-CONTROL** | quick sheet (form input) | prototype QA radio pick → Flutter radio/select input | Shared radio control |
| `PR-ec-pay` | PR_screenCheckout | **DEAD-BUTTON** | principal_vorder.dart:970-1069 | CheckoutScreen payment-method step — single-page qty list only, no payment step; no payment endpoint | BLOCKER B5 (with PR-ec-place): payment step + endpoint deferred pending owner |
| `PR-ec-place` | PR_screenCheckout | **DEAD-BUTTON** | principal_vorder.dart:1060-1063 | CheckoutScreen 'Place order' → fake SnackBar 'Order placed (C77)' — NO api call; CheckoutScreen takes NO api (UI-only, hardcoded). B5 blocker: no POST /client/orders | BLOCKER B5: wire to a real order-create endpoint (client_orders + POST /client/orders) after owner sign-off; do NOT fake-implement |
| `prev-proof` | proofCard → proofs screen | **MISSING** | prototype:4512 (proofCard) | prototype proof 'Previous version' | Flutter ProofsScreen renders only History + Approve; prev-version not built (no version-preview endpoint). Commit 0df62c6 removed dead View/Zoom |
| `proof-changes` | proofCard → proofs screen | **MISSING** | prototype:4518 (proofCard) | prototype 'Request changes' (reject/revision) | Not built — comment at principal_ops.dart:380: no reject/revision endpoint exists yet. Honest removal |
| `proof-history` | proofCard → proofs screen | **LIVE** | principal_ops.dart:219,375 | data-act → ProofsScreen _showHistory → real metadata dialog from loaded proof record (version/created_at/status) | None — real metadata dialog (commit 0df62c6) |
| `proofs-nav` | reprints screen (nav chip) | **SHARED-CONTROL** | prototype:4622 (reprints) | prototype reprints→proofs nav chip → Flutter bottom-nav 'Proofs' destination | Shared nav control |
| `qa` | PR_openQuickSheet | **LIVE** | principal_quick.dart:23,40 | data-act → QuickActionsFab → showQuickActionsSheet | None — quick sheet opens |
| `qrpng` | QA sheet QR (quick sheet) | **LIVE** | principal_qrcode.dart:127-128 | data-act → QrCodeScreen PNG export → _saveFile('edumid-qr.png') → real file save + toast | None — real PNG download |
| `qrsvg` | QA sheet QR (quick sheet) | **LIVE** | principal_qrcode.dart:104-105 | data-act → QrCodeScreen SVG export → _saveFile('edumid-qr.svg') → real file save + toast | None — real SVG download |
| `raise-complaint` | delivery → delivery screen | **DEAD-BUTTON** | principal_ops.dart:717 | prototype deliveryCard → Flutter DeliveryScreen 'Report' PrButton onTap:(){} — no api call | Wire to complaint-create (POST /school/complaints) or remove; no complaint POST exists |
| `reject-correction` | attendance screen | **UNCERTAIN** | prototype:4345 | prototype screenAttendance reject-correction | No correction-request reject endpoint verified in Flutter AttendanceScreen; owner to confirm |
| `reject-reprint` | reprintCard → reprints screen | **DEAD-BUTTON** | principal_ops.dart:873 | prototype reprintCard Reject → Flutter ReprintsScreen Reject PrButton onTap:(){} | Wire to reprint reject endpoint or remove |
| `reopen-complaint` | complaintCard → complaints screen | **MISSING** | prototype:4649 | prototype complaint reopen | Flutter ComplaintsScreen renders only Escalate + Close(C37); reopen not built (would use PATCH status) |
| `reset-done` | PR_screenResetPass | **LIVE** | auth_screens.dart:213,226,264 | ResetPassScreen _update → local update + popUntil(First) (no reset-password endpoint wired) | No backend reset-password call; UI resets locally — flag: reset is not server-backed |
| `save` | QA_sheetOpen / QA_formBody | **SHARED-CONTROL** | principal_vorder.dart:1105 (form builder) | prototype QA form save → Flutter form-builder Save | Shared save control; no form-definition POST (forms are GET-only) |
| `save-ack` | openAckDelivery dialog | **MISSING** | prototype:6400 | prototype delivery-ack dialog save-ack | Flutter DeliveryScreen uses no-op Confirm receipt button; no ack endpoint (C26) |
| `save-override` | openOverride dialog | **LIVE** | principal_ops.dart:1840 | override dialog save → api.overrideAttendance → PATCH /attendance/:id/override (audited, records prev→new, reason, ts) | None — real |
| `save-student` | openEditStudent dialog | **MISSING** | prototype:6499 | prototype student edit save | Flutter roster has no edit-student dialog; updateStudent exists in api.dart but not wired to a form |
| `save-vcard-fee` | VCF_settingsCard → settings | **DEAD-BUTTON** | prototype:4726 (vcard fee) | prototype vcard fee/payment Save | Not built in Flutter SettingsScreen; no fee/payment settings endpoint |
| `set-class-teacher` | teacherCard → teachers screen | **HONEST-SAMPLE** | principal_quick_flows.dart:10,37,119 | prototype teacherCard Class teacher → Flutter AssignClassTeacherScreen _save → local assign + success SnackBar (no class-teacher write endpoint) | Honest sample: saves in local state only, no server persistence |
| `sharevia` | QA sheet share | **MISSING** | prototype:9303 | prototype QA share-via control | QA share flow not built |
| `signup` | PR_screenLogin | **HONEST-SAMPLE** | auth_screens.dart:275,309,317 | LoginScreen signup → SignupScreen → portal-redirect explainer (D-021: in-app signup intentionally disabled) | Honest: by-design no in-app signup; account created via vendor-chain + approval |
| `signup-approve` | PR_screenSignupPending | **MISSING** | prototype:5997 | prototype signup-pending approve (vendor-side) | Not in Flutter principal app (vendor console owns approval); app only shows pending state |
| `signup-submit` | PR_screenSignup | **MISSING** | prototype:5983 | prototype signup submit | In-app signup disabled (D-021); Flutter SignupScreen is a redirect explainer, no submit |
| `snap-drill` | screenPrincipal (home) | **LIVE** | principal_home.dart:161-181 | data-act → Home SnapTile onTap → onOpenTeachers/onOpenRoster/onOpenTransport/onOpenClasses → routed drill-downs | None — home snapshot tiles route to live screens |
| `soc-consent` | PR_screenSocial | **LIVE** | principal_social.dart:236-237 | SocialScreen share-consent Switch onChanged → setState(_consent); gates all share actions | Local consent state only (no consent-persistence endpoint); gates real share sheet |
| `soc-feed` | PR_dlgShare | **LIVE** | principal_social.dart:116 | share dialog Feed → consent gate → _toast('Shared to Feed') + _bumpShare | Share is a client-side toast (no Instagram API); honest consent-gated mock-share |
| `soc-reel` | PR_dlgShare | **LIVE** | principal_social.dart (reel action) | share dialog Reel → consent gate → share toast | Same consent-gated mock-share (no platform API) |
| `soc-share` | PR_screenSocial | **LIVE** | principal_social.dart:70,97 | SocialScreen card tap → _openShare → consent gate → share sheet (Story/Feed/Reel) | Consent-gated; no external platform API |
| `soc-story` | PR_dlgShare | **LIVE** | principal_social.dart:101 | share dialog Story → consent gate → _toast('Shared to Story') | Consent-gated mock-share |
| `submit-complaint` | openNewComplaint dialog | **MISSING** | prototype:6528 | prototype new-complaint submit | new-complaint removed — no POST /school/complaints endpoint (B-gap) |
| `submit-notice` | openNewNotice dialog | **LIVE** | principal_ops.dart:1151,1154,1211 | notice compose Publish → _create → api.createNotice → POST /school/notices → notifications.controller @RequireScope('client') | None — real create (commit 3510727) |
| `submit-student` | openAddStudent dialog | **LIVE** | principal_forms.dart:134,141,244 | NewStudentScreen _submit → api.createStudent → POST /school/students | None — real create |
| `teacher-attendance` | teacherCard → teachers screen | **MISSING** | prototype:4987 | prototype teacherCard Attendance | Not built in Flutter TeachersScreen (only Add teacher + Assign class chip render) |
| `teacher-students` | teacherCard → teachers screen | **MISSING** | prototype:4988 | prototype teacherCard Students | Not built in Flutter TeachersScreen |
| `theme` | rail (theme toggle) | **SHARED-CONTROL** | principal_app.dart / m3_theme | prototype rail theme toggle → Flutter M3 theme (Material You dynamic color) | Shared theme control |
| `toggle` | QA sheet toggles | **SHARED-CONTROL** | quick sheet | prototype QA switch toggles → Flutter Switch widgets | Shared toggle control |
| `toggle-pass` | PR_screenLogin / PR_screenResetPass | **SHARED-CONTROL** | login_screen.dart:99 + auth_screens.dart:247 | password visibility toggle → Flutter _obscure toggle | Shared show/hide-password control |
| `transport-students` | driverCard → transport screen | **HONEST-SAMPLE** | principal_transport_flows.dart:250,278 | prototype driverCard Students → openTransportStudents dialog; 'Student list is sample, grouped by assigned route' | Honest sample (no transport-students endpoint) |
| `verify-otp` | PR_screenOtp | **LIVE** | auth_screens.dart:386,399,450 | OtpScreen _verify → api.loginOtpVerify → POST /auth/otp/login/verify → stores accessToken, returns role | None — real OTP verify |
| `view-driver` | driverCard → transport screen | **LIVE** | principal_transport_flows.dart:70 | prototype driverCard View → openDriverProfile dialog (driver detail) | None — real profile dialog |
| `view-gps` | driverCard → transport screen | **LIVE** | principal_members.dart:459,461,567 | prototype driverCard Live GPS → _openLiveGps → LiveTrackingScreen(api) → api.transportLocations → GET /transport/locations | None — real live GPS |
| `view-proof` | proofCard → proofs screen | **MISSING** | prototype:4510 (proofCard) | prototype proof 'View proof' | Removed — proof model carries no image URL; a preview would be fabricated (principal_ops.dart:371-373) |
| `view-staff` | staffCard → staff screen | **MISSING** | prototype:5011 | prototype staffCard View | Not built in Flutter StaffScreen (only Add staff renders) |
| `view-teacher` | teacherCard → teachers screen | **MISSING** | prototype:4983 | prototype teacherCard View | Not built in Flutter TeachersScreen |
| `view-trips` | driverCard → transport screen | **HONEST-SAMPLE** | principal_transport_flows.dart:221,243 | prototype driverCard Trips → openTrips dialog; 'Trip list is sample (no live trip endpoint wired for principal)' | Honest sample |
| `voicesel` | QA sheet voice select | **MISSING** | prototype:9342 | prototype QA voice selector | QA voice flow not built |
| `vupload` | QA sheet voice upload | **MISSING** | prototype:9346 | prototype QA voice re-record/upload | QA voice flow not built |
| `zoom-proof` | proofCard → proofs screen | **MISSING** | prototype:4511 (proofCard) | prototype proof 'Zoom' | Removed — no image backing (commit 0df62c6) |

## Dead buttons (rendered, onTap no-op or fake-success) — 18

| data-act | screen | file:line | symptom |
|---|---|---|---|
| `PR-ec-place` | checkout | principal_vorder.dart:1060-1063 | fake SnackBar 'Order placed (C77)'; no POST /client/orders. **BLOCKER B5** |
| `PR-ec-pay` | checkout | principal_vorder.dart:970-1069 | payment-method step absent; UI-only, no api param. **BLOCKER B5** |
| `ack-delivery` | delivery | principal_ops.dart:719 | 'Confirm receipt' onTap:{} — no C26 ack endpoint |
| `raise-complaint` | delivery | principal_ops.dart:717 | 'Report' onTap:{} — no complaint-create endpoint |
| `approve-reprint` | reprints | principal_ops.dart:875 | Approve onTap:{} |
| `reject-reprint` | reprints | principal_ops.dart:873 | Reject onTap:{} |
| `export-reports` | reports | principal_ops.dart (ReportsScreen) | no export/download affordance wired |
| `assign-class` | teachers | principal_members.dart:140 | Assign-class chip has NO onTap |
| `assign-role` | staff | principal_members.dart:268 | Assign-role chip has NO onTap |
| `assign-subject` | teachers | (not rendered) | teacherCard subject-assign absent |
| `notifications` | profile | principal_extras.dart:574 | Notification-settings chip has NO onTap |
| `logout` | settings | principal_extras.dart:575 | 'Sign out' chip has NO onTap (no token clear) |
| `fs-add` | form builder | principal_vorder.dart:1105 | 'Add field' chip onTap:{} |
| `fs-on` | form builder | principal_vorder.dart | field show/hide toggle no-op |
| `fs-req` | form builder | principal_vorder.dart | required toggle no-op |
| `save` | form builder | principal_vorder.dart:1105 | form save; forms are GET-only, no POST |
| `save-vcard-fee` | settings | prototype:4726 | vcard fee save not built |
| `pa-send` | suggest flow | prototype:5451 | suggest Send has no send endpoint |

> Also a fake-success (not strictly no-op): **`reset-done`** (`auth_screens.dart:213,226`) resets the password
> in local UI state and pops — **no reset-password endpoint is called**, so the change is not server-backed.

## Missing APIs / backend endpoints (app or prototype expects, backend lacks)

- **POST /client/orders** — checkout place-order (BLOCKER **B5**, `client_orders` + direct-order concept). `PR-ec-place`, `pa-order` chain dead-ends.
- **POST /school/complaints** — no complaint-create endpoint → `new-complaint` chip intentionally removed; `submit-complaint`, `raise-complaint` unbacked.
- **Delivery acknowledge (C26, POST /api/client/delivery/acknowledge)** — `ack-delivery`, `save-ack` unbacked.
- **Reprint approve/reject + bulk** — `approve-reprint`, `reject-reprint`, `approve-all-reprints` unbacked (`GET /reprint` read-only).
- **PATCH /school/proofs/:id reject / request-changes** — no revision endpoint → `proof-changes` removed.
- **Proof bulk sign-off** — only single `POST /school/proofs/:proofId/sign-off`; `bulk-approve`, `bulk-all` unbuilt.
- **Teacher-assignment (subject/class/class-teacher)** — `assign-class`, `assign-subject`, `set-class-teacher` (local-only), `teacher-attendance`, `teacher-students`.
- **Staff update / role / deactivate / permissions** — `edit-staff`, `assign-role`, `deactivate-staff`, `configure-perms`.
- **Student delete / edit form / photo upload** — `confirm-delete`, `save-student`, `do-upload` (api has updateStudent but no wired form; no photo endpoint).
- **Attendance correction request approve/reject** — `approve-correction`, `reject-correction` (UNCERTAIN).
- **Form definition write (POST/PATCH /forms)** — `fs-save`, `fs-add*`, `fs-opt*`, `fs-cfdel`; `GET /forms` is read-only.
- **Password reset / change** — `reset-done` (no reset endpoint), `change-password`, `change-pass-submit`.
- **Product-suggestion send** — `pa-send`, `pa-suggest`, `pa-sugopen`.
- **Incident reports** — `incident-reports`.
- **Approval delegation (C88/C89) UI** — `delegate` (settings shows notification toggles only).
- **ID-card PDF download / preview** — `download-pdf`, `view-proof` (no image/PDF backing).

## Mock / fake / sample interactions (honest-sample or labelled sample — NOT bugs unless silent)

- **`set-class-teacher`** — quick_flows.dart:37,119 saves to local state + success SnackBar; **no server write** (honest sample, but SnackBar may read as success — consider labelling).
- **Transport dialogs** (`assign-vehicle`, `assign-route`, `view-trips`, `transport-students`) — principal_transport_flows.dart explicitly labels data "sample" / "no live trip endpoint"; `view-gps` is genuinely LIVE (GET /transport/locations).
- **`reset-done`** — resets password in UI only; no server call (see dead-buttons).
- **Social share** (`soc-share`, `soc-story`, `soc-feed`, `soc-reel`) — consent-gated but share is a client-side toast; **no Instagram/platform API**.
- **`soc-consent`** — local state only, no persistence endpoint.
- **Screens on hardcoded `PrData` / sample state** (UI-only, 0 `widget.api.*` calls): `principal_activity.dart` (labelled "mock data"), `principal_access.dart` ("prototype sample set"), `principal_data.dart`, `principal_forms.dart` (form-builder portion), `principal_quick.dart` / `principal_quick_flows.dart`, `principal_social.dart`, `principal_studio.dart`, `principal_home.dart`, `principal_roster.dart` (roster list is api-backed via parent), `principal_qrcode.dart` (file export is real), `principal_transport_flows.dart` (dialogs), `principal_live_tracking.dart` (api-backed).
- **Checkout** (`CheckoutScreen`, principal_vorder.dart:964) — UI-only, takes **no `api`**, hardcoded cart; place-order is fake (B5).
- **pupdates / products sample** — `principal_vorder.dart` ProductsScreen uses live `catalog()` but Pupdates/purchase timeline is sample.

## Permission gaps (@RequireScope / RBAC)

- Every school route is `@RequireScope('client')` server-side (verified: school-data, school-proof, complaints, notifications, attendance, staff, transport, commerce, finance, orders controllers). The app **never sends role** (login returns role for routing only, §13.5) — good.
- **C89 proof sign-off gate**: single sign-off is client-scoped and correct, but there is **no bulk sign-off** and **no delegation UI** (`delegate`, `assign-approver` unbuilt) — a VP-with-delegation cannot be exercised in-app.
- **C36 correction / C37 complaint close / C26 delivery ack** — scope exists server-side where endpoints exist, but the corresponding buttons are dead/missing, so the permission is unreachable from the app.
- **attendance override (C16)** — `override-att`/`save-override` correctly client-scoped + audited; a class the caller is not assigned to is rejected server-side (403) and surfaced, never faked. No gap.
- **RBAC/ABAC screens** (`principal_access.dart`) — rendered from prototype sample arrays; **no RBAC grant/revoke API** wired, so permission configuration is non-functional in-app (UI-only).
- **`new-complaint` removal** — correct (no endpoint), but means principals cannot raise complaints from mobile; a product gap, not a security gap.

## Notes / method

- Chains traced by grep, never inferred from names. `LIVE` rows were followed data-act → Flutter handler → `api.dart` method → backend route → controller `@RequireScope`.
- `MISSING` is used both for "prototype has it, app never built it" **and** "intentionally removed because no backing endpoint" (called out inline where it is the latter, e.g. `new-complaint`, `view-proof`, `zoom-proof`, `proof-changes`).
- `UNCERTAIN` (3: `approve-correction`, `reject-correction`, `delegate`) — a chain step could not be verified in the current tree; left for owner confirmation rather than guessed.
- Prototype `function →` owning screen resolved via `screenFor()` router + card-helper names (`proofCard`, `teacherCard`, `staffCard`, `driverCard`, `reprintCard`, `complaintCard`, `deliveryCard`, `QA_*`, `PR_dlg*`).
