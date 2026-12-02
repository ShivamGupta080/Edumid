# BUTTON_INTERACTION_INVENTORY — EdumID Principal App

Source of truth: `principal_app_prototype.html` data-act attributes (251 distinct, 342 occurrences).
Owner screen = the prototype function that renders the control.

Buckets: **DEAD-BUTTON** (rendered, onTap no-op or fake success) · **MISSING** (absent) · **SHARED-CONTROL** (app-wide nav/step/dialog) · **IMPLEMENTED** (handler present) · **AUDIT-REQUIRED** (not yet classified).

| data-act | owner screen | status | file:line | fix needed |
|---|---|---|---|---|
| `' + act + '` | controls, screenSettings | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `' + u.act + '` | PR_screenPupdates | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `'+act+'` | QA_fsSwitch | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `'+focusId+'` | rerender | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-aabac-tab` | PR_screenAccess | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-abac-toggle` | PR_screenABAC | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-addfield` | PR_screenFormset | **DEAD-BUTTON** | principal_vorder.dart:1105 | "+ Add Field" is onTap:(){} — no dialog/sheet. |
| `PR-afilter` | PR_screenActivity | **PRESENT** |  | Activity filter present. |
| `PR-approve-request` | PR_AAA_openRequestSheet | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cart-dec` | PR_screenNewRequest | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-cart-inc` | PR_screenNewRequest | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-cf-add` | PR_renderFieldDialog | **MISSING** | principal_vorder.dart | Custom-field add dialog missing. |
| `PR-cf-del` | PR_screenFormset | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-fon` | PR_screenFormset | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-freq` | PR_screenFormset | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-optadd` | PR_renderFieldDialog | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-optdel` | PR_renderFieldDialog | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-req` | PR_renderFieldDialog | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-cf-vis` | PR_renderFieldDialog | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-clear-ufilters` | PR_screenAccessUsers | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-close-dialog` | handleAction | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-close-sheet` | PR_AAA_openOrderSheet, PR_AAA_openRequestSheet, PR_AAA_openUserSheet, PR_openEditProfile, PR_openManagerSign, PR_openProfileEdit, PR_openProfileSign | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-cr-cancel` | PR_screenCustomRoles | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-cr-new` | PR_screenCustomRoles | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-cr-open` | PR_screenCustomRoles | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-cr-perm` | PR_screenCustomRoles | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-cr-save` | PR_screenCustomRoles | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-cws-filter` | PR_classSummary | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-deactivate-user` | PR_AAA_openUserSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-download-po` | PR_AAA_openOrderSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ec-add` | PR_dlgProduct, PR_galleryCard | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-ec-buynow` | PR_dlgProduct | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ec-dec` | PR_ecCartRows | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ec-inc` | PR_ecCartRows | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ec-pay` | PR_screenCheckout | **DEAD-BUTTON** | principal_vorder.dart:970-1069 | Payment-method step missing entirely; part of the same single-page qty list. |
| `PR-ec-place` | PR_screenCheckout | **DEAD-BUTTON** | principal_vorder.dart:970-1069 | Checkout "Place order" shows a fake SnackBar; UI-only screen, no api param, hardcoded _catalog. Wire to a real order-create endpoint + multi-step flow (cart→address→pay→done). |
| `PR-ec-qty-dec` | PR_dlgProduct | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ec-qty-inc` | PR_dlgProduct | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ec-remove` | PR_ecCartRows | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ec-save-address` | PR_screenCheckout | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-ec-step` | PR_screenCheckout | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-edit-profile` | PR_cardActions | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ep-photo` | PR_openEditProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-force-logout` | PR_AAA_openUserSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-fstype` | PR_renderFieldDialog | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-grant-delegation` | PR_openDelegations | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-mark-received` | PR_cardActions | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-mgr-sign` | PR_managerSignBlock | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-mgr-sign-rm` | PR_managerSignBlock | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ns-addmore` | PR_screenNewStudent | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ns-clearfile` | PR_nsBulkCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ns-delrow` | PR_nsBulkCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ns-file` | PR_nsBulkCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ns-import` | PR_nsBulkCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ns-mode` | PR_screenNewStudent | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ns-save` | PR_screenNewStudent | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-ns-template` | PR_nsBulkCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-ofilter` | PR_screenPurchase | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-open-order` | PR_screenPurchase | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-open-request` | PR_screenRequests | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-open-user` | PR_screenAccessUsers | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-pay-init` | PR_screenInvoice | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-profile-correction` | screenProfile | **MISSING** | profile screens | Correction-request flow not surfaced (data profile). |
| `PR-profile-correction-go` | PR_profileRequestCorrection | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-profile-lock` | screenProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-profile-save` | PR_openProfileEdit | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-profile-sign` | PR_profileSignBlock | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-profile-sign-rm` | PR_profileSignBlock | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-profile-unlock-confirm` | PR_unlockProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-quote-accept` | PR_screenQuote | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-quote-decline` | PR_screenQuote | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-rbac-toggle` | PR_screenRBAC | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-rc-confirm` | PR_openReceiveDialog | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-reactivate-user` | PR_AAA_openUserSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-reject-confirm` | handleAction | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-reject-request` | PR_AAA_openRequestSheet | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-restore-user` | PR_AAA_openUserSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-restrict-user` | PR_AAA_openUserSheet | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-revoke-delegation` | PR_openDelegations | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-rfilter` | PR_screenRequests | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-save-edit` | PR_openEditProfile | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-send-print` | PR_cardActions | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-confirm` | PR_stuScreenApproval | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-cr-reason` | PR_stuScreenChanges | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-cr-type` | PR_stuScreenChanges | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-del-rule` | PR_stuScreenRules | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-draft-design` | PR_stuScreenRules | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-draft-field` | PR_stuScreenRules | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-draft-op` | PR_stuScreenRules | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-draft-value` | PR_stuDraftValues | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-lock` | PR_stuScreenApproval | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-proof-pick` | PR_stuScreenProofs | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-proof-review` | PR_stuScreenProofs | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-proof-search` | PR_stuScreenProofs | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-save-rule` | PR_stuScreenRules | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-stu-select-project` | PR_stuScreenProjects | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-step` | PR_stuScreenAllocation, PR_stuScreenApproval, PR_stuScreenChanges, PR_stuScreenDesigns, PR_stuScreenHistory, PR_stuScreenInstances, PR_stuScreenProofs, PR_stuScreenRules, PR_stuScreenValidation, PR_stuSubNav | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-stu-submit-cr` | PR_stuScreenChanges | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-stu-toggle-design` | PR_stuScreenDesigns | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-submit-draft` | PR_AAA_openOrderSheet | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `PR-submit-request` | PR_screenNewRequest | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-ufilter` | PR_screenAccessUsers | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `PR-user-perm` | PR_AAA_userAccessSection | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `PR-user-pol` | PR_AAA_userAccessSection | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `ack-delivery` | deliveryCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `add-staff` | screenStaff | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `add-stage` | screenOrders | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `add-student` | screenAttendance | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `add-teacher` | screenTeachers | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `addclass-arm` | row | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `addclass-cancel` | row | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `addclass-delete` | row | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `addclass-edit` | row | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `addclass-save` | row | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `approve-all-reprints` | screenReprints | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `approve-correction` | screenAttendance | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `approve-proof` | proofCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `approve-reprint` | reprintCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `assign-approver` | proofCard | **MISSING** | principal_ops.dart:320-337 | Per-proof "Assign approver" (C36 delegation) dialog missing. |
| `assign-class` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `assign-role` | staffCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `assign-route` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `assign-subject` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `assign-vehicle` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `attalert-brand` | PR_smsPreview | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `attalert-copy` | PR_smsPreview | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `attalert-reset` | statusRow | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `attalert-save` | statusRow | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `attalert-smstime` | statusRow | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `attalert-summarytime` | statusRow | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `attalert-toggle` | sw | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `attbrand` | QA_smsPreview | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `attcopylink` | QA_smsPreview | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `atttoggle` | tog | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `back-login` | PR_screenAbout, PR_screenCredentials, PR_screenForgot, PR_screenOtp, PR_screenResetPass, PR_screenSignup, PR_screenSignupPending | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `brand` | QA_handle, QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `bulk-all` | screenProofs | **MISSING** | principal_ops.dart:206-248 | Proofs bulk bar select-all checkbox missing; per-card Approve only. |
| `bulk-approve` | screenProofs | **MISSING** | principal_ops.dart:206-248 | Proofs bulk-approve sticky bar (Approve N of M, disabled-until-selected) missing. |
| `cancel-custom` | QA_sheetOpen | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `change-pass-submit` | PR_openChangePassword | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `change-password` | screenProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `chip` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `clasdel` | QA_classListHtml | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `clasedit` | QA_classListHtml | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `classtype` | QA_sheetBody | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `close-complaint` | complaintCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `close-dialog` | PR_dlgProduct, PR_dlgShare, PR_openChangePassword, PR_openDelegations, PR_openReceiveDialog, PR_profileRequestCorrection, PR_renderFieldDialog, PR_unlockProfile, openAckDelivery, openAddStudent, openDeleteStudent, openEditStudent, openIdPreview, openNewComplaint, openNewNotice, openOverride, openPhotoUpload, openProofPreview | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `configure-perms` | staffCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `confirm-delete` | openDeleteStudent | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `copy` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `ctl` | controls | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `deactivate-staff` | staffCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `delegate` | screenSettings | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `do-upload` | openPhotoUpload | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `download-pdf` | openIdPreview | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `edit-profile` | screenProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `edit-staff` | staffCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `escalate-complaint` | complaintCard | **DEAD-BUTTON** | principal_ops.dart:1027 | Escalate renders but is onTap:(){}. |
| `export-reports` | screenReportDrill, screenReports | **DEAD-BUTTON** | principal_members.dart:638,737 | Reports Export + drill download render but are onTap:(){}. |
| `filter` | QA_screenHtml | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `forgot` | PR_screenLogin | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `forgot-check` | PR_screenForgot | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `fs-add` | QA_formBody | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-addcancel` | QA_fsAddBody | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-addsave` | QA_fsAddBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `fs-admn` | PR_screenFormset | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-cfdel` | QA_fsCfRow | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-on` | PR_screenFormset | **DEAD-BUTTON** | principal_vorder.dart:1126-1140 | Per-field Show toggle renders but is inert; add state + persistence. |
| `fs-optadd` | QA_fsAddBody | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-optdel` | QA_fsAddBody | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `fs-req` | PR_screenFormset, QA_handle | **DEAD-BUTTON** | principal_vorder.dart:1126-1140 | Per-field Required toggle renders but is inert. |
| `fs-save` | PR_screenFormset | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `fs-tab` | PR_screenFormset, QA_fsTab | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `fs-type` | QA_fsAddBody | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `goto-' + act + '` | screenPrincipal | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `goto-addclass` | PR_screenClasses | **MISSING** | principal_members.dart:319 | Header "Add Class" filled button missing; no goto-addclass action. |
| `incident-reports` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `login` | PR_screenLogin | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `logout` | openSheet, screenSettings | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `mark-all-read` | screenNotices | **MISSING** | principal_ops.dart:1051-1201 | Notices mark-all-read bulk action + Undo snackbar missing; no per-notice Read/Unread dot. |
| `new-complaint` | screenComplaints | **DEAD-BUTTON** | principal_ops.dart:920,1027 | Complaints New/Escalate render but are onTap:(){}. |
| `nm-cancel` | PR_screenNewMember | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `nm-save` | PR_screenNewMember | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `notifications` | screenProfile | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `npreview` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `npublish` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `nrec` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `nrecx` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `ns-cancel` | PR_screenNewStudent | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `open` | QA_renderPicker, QA_screenHtml | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `open-quick` | render | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `override-att` | screenAttendance | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-back` | PR_dlgConfirm | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-cancel` | PR_dlgPicker | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-next` | PR_dlgPicker | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-open` | PR_galleryCard | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `pa-order` | PR_screenProduct | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-sel` | PR_dlgPicker | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-selall` | PR_dlgPicker | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-send` | PR_dlgConfirm | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-suggest` | PR_dlgProduct, PR_galleryCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `pa-sugopen` | PR_sugCard | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `pickone` | QA_handle, QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `pickradio` | QA_cfInput, QA_handle | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `prev-proof` | proofCard | **DEAD-BUTTON** | principal_ops.dart:321-323 | "Previous version" renders but is onTap:(){}. |
| `proof-changes` | proofCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `proof-history` | proofCard | **DEAD-BUTTON** | principal_ops.dart:321-323 | "History" renders but is onTap:(){}. |
| `proofs-nav` | screenReprints | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `qa` | PR_openQuickSheet | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `qrpng` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `qrsvg` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `raise-complaint` | deliveryCard | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `reject-correction` | screenAttendance | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `reject-reprint` | reprintCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `reopen-complaint` | complaintCard | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `reset-done` | PR_screenResetPass | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `save` | QA_formBody, QA_sheetOpen | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `save-ack` | openAckDelivery | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `save-override` | openOverride | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `save-student` | openEditStudent | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `save-vcard-fee` | VCF_settingsCard | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `set-class-teacher` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `sharevia` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `signup` | PR_screenLogin | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `signup-approve` | PR_screenSignupPending | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `signup-submit` | PR_screenSignup | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `snap-drill` | screenPrincipal | **AUDIT-REQUIRED** |  | Not yet classified — surfaced by compliance audit where a gap exists. |
| `soc-consent` | PR_screenSocial | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `soc-feed` | PR_dlgShare | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `soc-reel` | PR_dlgShare | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `soc-share` | PR_screenSocial | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `soc-story` | PR_dlgShare | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `submit-complaint` | openNewComplaint | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `submit-notice` | openNewNotice | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `submit-student` | openAddStudent | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `teacher-attendance` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `teacher-students` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `theme` | rail | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `toggle` | QA_sheetBody | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `toggle-pass` | PR_screenLogin, PR_screenResetPass | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `transport-students` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `verify-otp` | PR_screenOtp | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `view-driver` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `view-gps` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `view-proof` | proofCard | **DEAD-BUTTON** | principal_ops.dart:321-323 | "View" renders but is onTap:(){}. |
| `view-staff` | staffCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `view-teacher` | teacherCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `view-trips` | driverCard | **IMPLEMENTED** |  | Handler present in app (wired or API-backed). |
| `voicesel` | row | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `vupload` | row | **SHARED-CONTROL** | app-wide | Shared nav/step/dialog control; implemented app-wide. |
| `zoom-proof` | proofCard | **DEAD-BUTTON** | principal_ops.dart:321-323 | "Zoom" renders but is onTap:(){}. |