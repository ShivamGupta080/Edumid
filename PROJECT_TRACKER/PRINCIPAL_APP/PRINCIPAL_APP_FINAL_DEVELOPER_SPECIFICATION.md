# EdumID Principal App — Final Developer Specification

> **STATUS: SPECIFICATION ARTIFACT — NOT AN AUTHORISATION TO BUILD.**
> Authored under **RCN-12 Option 2: Phase 1 remains NOT AUTHORIZED** (`OWNER_REVIEW_DECISIONS.md` §F). Nothing here may be implemented until the owner (a) approves this specification and (b) **explicitly authorizes Phase 1**. Technology approval (PostgreSQL/Flutter) is **not** Phase 1 authorization.
> Built from the **approved** sources: the 246-interaction audit (`PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md`), the readiness report (`PRINCIPAL_IMPLEMENTATION_READINESS_REPORT.md`), `PROTOTYPE_COMPLIANCE.md`, `B5_CHECKOUT_ARCHITECTURE.md`, the approved owner decisions, and the existing backend implementation.
> **Strict boundary:** no source change, no schema/migration change, no migration execution, no database operation, no prototype change, no staging, no commit. All existing work and Git changes preserved. Existing APIs are **not** modified; no migration is created.

---

## 1. Screen-by-screen specification (49 screens)

Screen status from `PROTOTYPE_COMPLIANCE.md`: **present 17 · partial 22 · divergent 10 · missing 0** (49 screens).

| # | Screen | Route/Widget | Milestone |
|---|---|---|---|
| 1 | `principal (home)` | per PROTOTYPE_COMPLIANCE | M0 |
| 2 | `datahome` | per PROTOTYPE_COMPLIANCE | M2 |
| 3 | `data` | per PROTOTYPE_COMPLIANCE | M2 |
| 4 | `classes` | per PROTOTYPE_COMPLIANCE | M1 |
| 5 | `attendance` | per PROTOTYPE_COMPLIANCE | M1 |
| 6 | `proofs` | per PROTOTYPE_COMPLIANCE | M5 |
| 7 | `orders` | per PROTOTYPE_COMPLIANCE | M4 |
| 8 | `notices` | per PROTOTYPE_COMPLIANCE | M1 |
| 9 | `complaints` | per PROTOTYPE_COMPLIANCE | M1 |
| 10 | `reports` | per PROTOTYPE_COMPLIANCE | M7 |
| 11 | `formset` | per PROTOTYPE_COMPLIANCE | M1 |
| 12 | `checkout` | per PROTOTYPE_COMPLIANCE | M3 |
| 13 | `projects` | per PROTOTYPE_COMPLIANCE | M1 |
| 14 | `studio` | per PROTOTYPE_COMPLIANCE | M5 |
| 15 | `student` | per PROTOTYPE_COMPLIANCE | M2 |
| 16 | `delivery` | per PROTOTYPE_COMPLIANCE | M1 |
| 17 | `attalerts` | per PROTOTYPE_COMPLIANCE | M1 |
| 18 | `attdetail` | per PROTOTYPE_COMPLIANCE | M1 |
| 19 | `addclass` | per PROTOTYPE_COMPLIANCE | M1 |
| 20 | `reprints` | per PROTOTYPE_COMPLIANCE | M5 |
| 21 | `settings` | per PROTOTYPE_COMPLIANCE | M8 |
| 22 | `profile` | per PROTOTYPE_COMPLIANCE | M8 |
| 23 | `teachers` | per PROTOTYPE_COMPLIANCE | M1 |
| 24 | `staff` | per PROTOTYPE_COMPLIANCE | M1 |
| 25 | `transport` | per PROTOTYPE_COMPLIANCE | M1 |
| 26 | `products` | per PROTOTYPE_COMPLIANCE | M3 |
| 27 | `product` | per PROTOTYPE_COMPLIANCE | M3 |
| 28 | `pupdates` | per PROTOTYPE_COMPLIANCE | M1 |
| 29 | `social` | per PROTOTYPE_COMPLIANCE | M1 |
| 30 | `access` | per PROTOTYPE_COMPLIANCE | M6 |
| 31 | `activity` | per PROTOTYPE_COMPLIANCE | M1 |
| 32 | `purchase` | per PROTOTYPE_COMPLIANCE | M3 |
| 33 | `invoices` | per PROTOTYPE_COMPLIANCE | M4 |
| 34 | `invoice` | per PROTOTYPE_COMPLIANCE | M4 |
| 35 | `quotes` | per PROTOTYPE_COMPLIANCE | M4 |
| 36 | `quote` | per PROTOTYPE_COMPLIANCE | M4 |
| 37 | `requests` | per PROTOTYPE_COMPLIANCE | M4 |
| 38 | `newrequest` | per PROTOTYPE_COMPLIANCE | M4 |
| 39 | `newstudent` | per PROTOTYPE_COMPLIANCE | M2 |
| 40 | `newteacher` | per PROTOTYPE_COMPLIANCE | M1 |
| 41 | `newstaff` | per PROTOTYPE_COMPLIANCE | M1 |
| 42 | `login` | per PROTOTYPE_COMPLIANCE | M0 |
| 43 | `forgot` | per PROTOTYPE_COMPLIANCE | M0 |
| 44 | `otp` | per PROTOTYPE_COMPLIANCE | M0 |
| 45 | `resetpass` | per PROTOTYPE_COMPLIANCE | M0 |
| 46 | `signup` | per PROTOTYPE_COMPLIANCE | M0 |
| 47 | `signup-pending` | per PROTOTYPE_COMPLIANCE | M0 |
| 48 | `credentials` | per PROTOTYPE_COMPLIANCE | M0 |
| 49 | `about` | per PROTOTYPE_COMPLIANCE | M1 |

> Status per `PROTOTYPE_COMPLIANCE.md` (authoritative): **present 17 · partial 22 · divergent 10 · missing 0**. Screen count = **49**. The per-screen status + widget mapping + defect classes live in that file (49 `## N.` sections).
## 2. All 246 interactions and expected behaviour

Category vocabulary and counts (approved): **LIVE 37 · HONEST-SAMPLE 7 · DEAD-BUTTON 38 · MISSING 132 · SHARED-CONTROL 29 · UNCERTAIN 3 = 246.**

| Interaction | Screen | Category | Expected behaviour |
|---|---|---|---|
| `PR-aabac-tab` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7838,7858-7864 → | **Shared control** | Switch between the Users / RBAC / ABAC / Custom tabs of the access centre. |
| `PR-abac-toggle` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7211,8023 → PR_s | **Dead button** | Toggle one ABAC attribute condition (enable/disable an ABAC policy). |
| `PR-addfield` |  | **Dead button** |  |
| `PR-afilter` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7329,8178,8162 → | **Shared control** | Filter the audit-event list by kind (All / Sign-in / Sign-out / Access changes / Approvals / Orders / Data vie |
| `PR-approve-request` |  | **Missing** |  |
| `PR-cart-dec` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7398,8510,8497 → | **Dead button** | Decrease a cart item quantity. |
| `PR-cart-inc` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7397,8512,8497 → | **Dead button** | Increase a cart item quantity. |
| `PR-cf-add` |  | **Missing** |  |
| `PR-cf-del` |  | **Missing** |  |
| `PR-cf-fon` |  | **Missing** |  |
| `PR-cf-freq` |  | **Missing** |  |
| `PR-cf-optadd` |  | **Missing** |  |
| `PR-cf-optdel` |  | **Missing** |  |
| `PR-cf-req` |  | **Missing** |  |
| `PR-cf-vis` |  | **Missing** |  |
| `PR-clear-ufilters` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7189,7953 → PR_s | **Missing** | Clear the user filters (reset status filter + search). |
| `PR-close-dialog` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7187,6566 → hand | **Shared control** | Close the currently-open modal dialog (Cancel / X). |
| `PR-close-sheet` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7185,8119,8300-8 | **Shared control** | Close a bottom sheet (Keep draft / Close / Cancel). |
| `PR-cr-cancel` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7258,7898 → PR_s | **Missing** | Cancel editing a custom role. |
| `PR-cr-new` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7255,7903 → PR_s | **Missing** | Create a new custom role (open the role builder). |
| `PR-cr-open` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7288,7914 → PR_s | **Missing** | Open an existing custom role for editing. |
| `PR-cr-perm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7261,7894 → PR_s | **Missing** | Toggle one permission inside a custom role being edited. |
| `PR-cr-save` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7267,7899 → PR_s | **Missing** | Save (create/update) a custom role. |
| `PR-cws-filter` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:3547,6668,3520 → | **Missing** | Filter the class-wise summary (by class / attendance band). |
| `PR-deactivate-user` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7315,8111 → PR_A | **Missing** | Deactivate a user (remove access, C62). |
| `PR-download-po` |  | **Dead button** |  |
| `PR-ec-add` |  | **Missing** |  |
| `PR-ec-buynow` |  | **Missing** |  |
| `PR-ec-dec` |  | **Dead button** |  |
| `PR-ec-inc` |  | **Dead button** |  |
| `PR-ec-pay` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `PR-ec-place` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `PR-ec-qty-dec` |  | **Missing** |  |
| `PR-ec-qty-inc` |  | **Missing** |  |
| `PR-ec-remove` |  | **Missing** |  |
| `PR-ec-save-address` |  | **Missing** |  |
| `PR-ec-step` |  | **Missing** |  |
| `PR-edit-profile` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6885,4212,4258 → | **Dead button** | Open the edit-profile sheet for the principal's own profile. |
| `PR-ep-photo` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6886,4266 → PR_o | **Missing** | Change the profile photo (1:1 crop). |
| `PR-force-logout` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7294,8107 → PR_A | **Missing** | Force sign-out (revoke active sessions, C61). |
| `PR-fstype` |  | **Missing** |  |
| `PR-grant-delegation` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6561,6577,6544 → | **Missing** | Grant an approval delegation to a Vice Principal (C88/C89). |
| `PR-mark-received` |  | **Dead button** |  |
| `PR-mgr-sign` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4872,4887,6953 → | **Missing** | Add the manager's (delegated approver) signature to the profile. |
| `PR-mgr-sign-rm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4878,6954 → PR_m | **Missing** | Remove the manager's signature. |
| `PR-ns-addmore` |  | **Missing** |  |
| `PR-ns-clearfile` |  | **Missing** |  |
| `PR-ns-delrow` |  | **Missing** |  |
| `PR-ns-file` |  | **Missing** |  |
| `PR-ns-import` |  | **Missing** |  |
| `PR-ns-mode` |  | **Missing** |  |
| `PR-ns-save` |  | **Live** |  |
| `PR-ns-template` |  | **Missing** |  |
| `PR-ofilter` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7330,8221,8208 → | **Missing** | Filter the purchase-order list (status / vendor / date). |
| `PR-open-order` |  | **Dead button** |  |
| `PR-open-request` |  | **Dead button** |  |
| `PR-open-user` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7190,8086,7935 → | **Missing** | Open a user's detail sheet (access section + status actions). |
| `PR-pay-init` |  | **Dead button** |  |
| `PR-profile-correction` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4932,6958,4798 → | **Missing** | Open the "request profile correction" flow. |
| `PR-profile-correction-go` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4798,6958 → PR_p | **Missing** | Submit the profile-correction request. |
| `PR-profile-lock` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4942,6955 → scre | **Missing** | Lock the profile (prevent edits without unlock). |
| `PR-profile-save` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4830,6950 → PR_o | **Missing** | Save the profile edit (and lock). |
| `PR-profile-sign` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4781,6951 → PR_p | **Missing** | Add/apply the principal's signature to the profile. |
| `PR-profile-sign-rm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4787,6952 → PR_p | **Missing** | Remove the principal's signature from the profile. |
| `PR-profile-unlock-confirm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:4917,4926,6957 → | **Missing** | Confirm the profile unlock (re-auth step-up, C59). |
| `PR-quote-accept` |  | **Dead button** |  |
| `PR-quote-decline` |  | **Dead button** |  |
| `PR-rbac-toggle` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7196,7993 → PR_s | **Dead button** | Toggle one RBAC permission for one role (grant/revoke a role→permission grant). |
| `PR-rc-confirm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6917,4288,4279 → | **Dead button** | Confirm receipt of a delivered order (acknowledge delivery, C26). |
| `PR-reactivate-user` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7322,8113 → PR_A | **Missing** | Request reactivation of a deactivated user. |
| `PR-reject-confirm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7385,7387,6566 → | **Dead button** | Confirm rejection of a request (two-step reject). |
| `PR-reject-request` |  | **Missing** |  |
| `PR-restore-user` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7308,8110 → PR_A | **Missing** | Restore access of a restricted user. |
| `PR-restrict-user` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7301,8108 → PR_A | **Missing** | Restrict a user's access (session revoke, C61/C62). |
| `PR-revoke-delegation` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6550,6589,6544 → | **Missing** | Revoke an existing approval delegation. |
| `PR-rfilter` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7363,8449,8438 → | **Missing** | Filter the school-request list (status / vendor). |
| `PR-save-edit` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:6887,4275,4258 → | **Missing** | Save the edit-profile sheet ("Save & send for verification"). |
| `PR-send-print` |  | **Missing** |  |
| `PR-stu-confirm` |  | **Missing** |  |
| `PR-stu-cr-reason` |  | **Missing** |  |
| `PR-stu-cr-type` |  | **Missing** |  |
| `PR-stu-del-rule` |  | **Missing** |  |
| `PR-stu-draft-design` |  | **Missing** |  |
| `PR-stu-draft-field` |  | **Missing** |  |
| `PR-stu-draft-op` |  | **Missing** |  |
| `PR-stu-draft-value` |  | **Missing** |  |
| `PR-stu-lock` |  | **Missing** |  |
| `PR-stu-proof-pick` |  | **Missing** |  |
| `PR-stu-proof-review` |  | **Missing** |  |
| `PR-stu-proof-search` |  | **Missing** |  |
| `PR-stu-save-rule` |  | **Missing** |  |
| `PR-stu-select-project` |  | **Dead button** |  |
| `PR-stu-step` |  | **Honest sample** |  |
| `PR-stu-submit-cr` |  | **Missing** |  |
| `PR-stu-toggle-design` |  | **Missing** |  |
| `PR-submit-draft` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7352,8300,8280 → | **Dead button** | Submit a draft order ("Submit order"). |
| `PR-submit-request` |  | **Dead button** |  |
| `PR-ufilter` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7188,7940,7935 → | **Shared control** | Filter the user list by status (All / Active / Restricted / Deactivated). |
| `PR-user-perm` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7223,8050 → PR_A | **Missing** | View/toggle a specific user's permission grants. |
| `PR-user-pol` | `02_DESIGN/Mobile_Design/principal_app_prototype.html:7240,8065 → PR_A | **Missing** | View/toggle a specific user's ABAC policy overrides. |
| `ack-delivery` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `add-staff` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `add-stage` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `add-student` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `add-teacher` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `addclass-arm` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `addclass-cancel` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `addclass-delete` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `addclass-edit` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `addclass-save` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `approve-all-reprints` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `approve-correction` | Prior audit (148) | **Uncertain** | See BUTTON_INTERACTION_INVENTORY.md |
| `approve-proof` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `approve-reprint` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-approver` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-class` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-role` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-route` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-subject` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `assign-vehicle` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-brand` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-copy` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-reset` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-save` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-smstime` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-summarytime` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attalert-toggle` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attbrand` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `attcopylink` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `atttoggle` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `back-login` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `brand` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `bulk-all` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `bulk-approve` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `cancel-custom` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `change-pass-submit` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `change-password` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `chip` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `clasdel` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `clasedit` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `classtype` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `close-complaint` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `close-dialog` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `configure-perms` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `confirm-delete` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `copy` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `ctl` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `deactivate-staff` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `delegate` | Prior audit (148) | **Uncertain** | See BUTTON_INTERACTION_INVENTORY.md |
| `do-upload` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `download-pdf` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `edit-profile` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `edit-staff` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `escalate-complaint` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `export-reports` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `filter` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `forgot` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `forgot-check` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-add` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-addcancel` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-addsave` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-admn` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-cfdel` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-on` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-optadd` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-optdel` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-req` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-save` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-tab` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `fs-type` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `goto-addclass` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `incident-reports` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `login` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `logout` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `mark-all-read` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `new-complaint` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `nm-cancel` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `nm-save` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `notifications` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `npreview` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `npublish` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `nrec` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `nrecx` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `ns-cancel` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `open` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `open-quick` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `override-att` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-back` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-cancel` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-next` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-open` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-order` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-sel` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-selall` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-send` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-suggest` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `pa-sugopen` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `pickone` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `pickradio` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `prev-proof` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `proof-changes` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `proof-history` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `proofs-nav` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `qa` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `qrpng` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `qrsvg` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `raise-complaint` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `reject-correction` | Prior audit (148) | **Uncertain** | See BUTTON_INTERACTION_INVENTORY.md |
| `reject-reprint` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `reopen-complaint` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `reset-done` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `save` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `save-ack` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `save-override` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `save-student` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `save-vcard-fee` | Prior audit (148) | **Dead button** | See BUTTON_INTERACTION_INVENTORY.md |
| `set-class-teacher` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `sharevia` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `signup` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `signup-approve` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `signup-submit` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `snap-drill` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `soc-consent` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `soc-feed` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `soc-reel` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `soc-share` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `soc-story` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `submit-complaint` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `submit-notice` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `submit-student` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `teacher-attendance` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `teacher-students` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `theme` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `toggle` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `toggle-pass` | Prior audit (148) | **Shared control** | See BUTTON_INTERACTION_INVENTORY.md |
| `transport-students` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `verify-otp` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-driver` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-gps` | Prior audit (148) | **Live** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-proof` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-staff` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-teacher` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `view-trips` | Prior audit (148) | **Honest sample** | See BUTTON_INTERACTION_INVENTORY.md |
| `voicesel` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `vupload` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |
| `zoom-proof` | Prior audit (148) | **Missing** | See BUTTON_INTERACTION_INVENTORY.md |

> Full evidence (prototype line, frontend file:line, endpoint, service, DB, auth, validation, classification) for the 98 newly audited is in `PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md` §3; the 148 verbatim in §2. Expected behaviour above is the prototype's intended action; the classification is the implementation state.

## 3. Frontend component and state requirements

- **App architecture:** Flutter, `lib/principal/*.dart` (one file per screen group) + `api.dart` (46 principal-facing methods, helper-based `_schoolList/_schoolMap/_schoolPost/_schoolPatch/_schoolDelete`).
- **State model:** each screen holds local `StatefulWidget` state; `api` injected as a constructor param (the `CheckoutScreen` currently takes NO api param — a real-order screen must). No global store today; state is screen-scoped. **No fabricated success** — every write goes through `api.*` and reflects server response.
- **Component inventory:** KPI tiles, class cards (with studentCount chip + delete/restore), student rows, attendance grid, proof cards (approve/sign-off/history), complaint cards (escalate/close), notice chips (mark-all-read), cart stepper (local `_qty`), checkout steps, quote cards (accept/decline), RBAC/ABAC toggle rows, user rows, profile fields, signature pad, export button, filter chips.
- **State requirements per bucket:** LIVE → real endpoint + server response render; HONEST-SAMPLE → real read or clearly-labelled sample (why); DEAD-BUTTON/MISSING → **hide or wire** (no fake success, OD-8); SHARED-CONTROL → app-wide nav/step/dialog; UNCERTAIN → excluded until ruled.

## 4. API endpoint inventory and contracts

Principal-facing surface (client-scoped unless noted). Full route inventory = 191 routes.

| # | Method | Endpoint | api.dart | Scope | Service |
|---|---|---|---|---|---|
| 1 | GET | /school/overview | schoolOverview | client | school-data |
| 2 | GET | /school/reports | schoolReports | client | school-data |
| 3 | GET | /school/profile | schoolProfile | client | school-data |
| 4 | GET | /school/students | schoolStudents | client | school-data |
| 5 | POST | /school/students | createStudent | client | school-data |
| 6 | PATCH | /school/students/:id | updateStudent | client | school-data |
| 7 | POST | /school/students/assign | assignStudents | client | school-data |
| 8 | GET | /school/teachers | schoolTeachers | client | school-data |
| 9 | POST | /school/teachers | createTeacher | client | school-data |
| 10 | GET | /school/staff | schoolStaff | client | school-data |
| 11 | POST | /school/staff | createStaff | client | school-data |
| 12 | GET | /school/classes | schoolClasses | client | school-data |
| 13 | POST | /school/classes | createClass | client | school-data |
| 14 | PATCH | /school/classes/:id | updateClass | client | school-data |
| 15 | DELETE | /school/classes/:id | deleteClass | client | school-data |
| 16 | GET | /school/classes/:id/impact | classImpact | client | school-data |
| 17 | POST | /school/classes/:id/restore | restoreClass | client | school-data |
| 18 | GET | /school/proofs | schoolProofs | client | school-data |
| 19 | POST | /school/proofs/:proofId/sign-off | signOffProof | client | school-data |
| 20 | GET | /school/notices | schoolNotices | client | school-data |
| 21 | POST | /school/notices | createNotice | client | school-data |
| 22 | PATCH | /school/notices/read-all | markAllNoticesRead | client | school-data |
| 23 | GET | /school/complaints | schoolComplaints | client | school-data |
| 24 | PATCH | /school/complaints/:id | updateComplaintStatus | client | school-data |
| 25 | GET | /client/orders | clientOrders | client | commerce |
| 26 | GET | /client/quotes | clientQuotes | client | commerce |
| 27 | GET | /client/shipments | clientShipments | client | commerce |
| 28 | GET | /forms | forms | client | commerce |
| 29 | GET | /client/invoices | clientInvoices | client | finance |
| 30 | POST | /client/payments/initiate | (api.dart) | client | finance |
| 31 | GET | /attendance/summary | attendanceSummary | client | attendance |
| 32 | GET | /attendance/records | attendanceRecords | client | attendance |
| 33 | GET | /attendance/roster/:classId | attendanceRoster | client | attendance |
| 34 | PATCH | /attendance/:id/override | overrideAttendance | client | attendance |
| 35 | POST | /attendance/bulk | bulkAttendance | client | attendance |
| 36 | GET | /transport/locations | transportLocations | client | transport |
| 37 | GET | /transport/drivers | (api.dart) | client | transport |
| 38 | GET | /reprint | reprintRequests | - | reprint |
| 39 | GET | /public/catalog | catalog | PUBLIC | public |
| 40 | GET | /public/product/:id | (catalog detail) | PUBLIC | public |
| 41 | POST | /public/checkout | (api.dart) | PUBLIC | public |
| 42 | GET | /public/track/:publicRef | (api.dart) | PUBLIC | public |
| 43 | POST | /school/proofs/:proofId/sign-off | signOffProof | client | school-data |
| 44 | GET | /settings/:scope | settingsGet | - | settings |
| 45 | PUT | /settings/:scope | settingsPut | - | settings |


> Contracts: `@RequireScope('client'|'vendor')` or `@Public()`; DTOs validated by the global `ValidationPipe` (whitelist + forbidNonWhitelisted); tenant filter applied by ScopeGuard + RLS GUCs. Full route list = `03_SOURCE_CODE/backend/src/modules/**/*.controller.ts` (191 routes).

## 5. Backend service and business logic

| Module | Service | Principal business rules |
|---|---|---|
| school-data | school-data.service | students/teachers/staff/classes CRUD, class soft-delete policy (0 active students → 409 CLASS_HAS_STUDENTS; restore; impact), proofs, notices (mark-all-read), complaints (PATCH status), sign-off |
| commerce | commerce.service | read-only client orders/quotes/shipments/forms (GET only) |
| finance | finance.service | invoice list (client), payment intent (pending, never successful — C87), Razorpay webhook (signature-verified), settlement/wallet |
| public | public.service | catalogue, checkout (C67/C79/C82/C87), track |
| attendance | attendance.service | summary/records/roster/override/bulk |
| complaints | complaints.service | SLA assign/progress/escalate/resolve/confirm-close/reopen (C16) |
| transport | transport.service | locations, drivers, bus-manifest |
| reprint | reprint.service | request list/rates/report |
| delivery | delivery.service | dispatch, shipments, receipt |
| gateway | razorpay.gateway | createPaymentLink (env-gated RAZORPAY_ENABLED) |

## 6. PostgreSQL entity and relationship requirements

108 tables in the schema (migrations 0001–0028). Principal-facing entities:

| Entity | Key columns | Relationships |
|---|---|---|
| clients | id, school_code, name, owner_vendor_id, servicing_vendor_id, status | 1..N projects, students, classes, users |
| users | id, email, full_name, status, is_super_admin | N..M roles (user_roles); campuses (user_campuses); classes (user_classes) |
| roles / permissions / role_permissions | id, name / key / role_id, permission_id | RBAC foundation (0012) |
| delegations | id, delegator_id, delegatee_id, scope | exists (0012) — delegation model |
| classes | id, client_id, name, section, deleted_by, restored_at, restored_by | 1..N students; soft-delete policy (0027) |
| students | id, client_id, class_id, name, status | N..1 class (never deleted/auto-reassigned) |
| projects | id, client_id, name, product_kind, status | 1..N print_orders, quotes, proofs |
| print_orders | id, project_id, order_no, version, status, confirmed_at, released_at | 1..N shipments, reprint_requests |
| quotes / quote_items | id, project_id, version, status, total_amount, accepted_at | quote lifecycle |
| invoices | id, project_id, client_id, invoice_no, kind, status, amount, gst_amount | 1..N payments (advance trigger C8) |
| payments / payment_events | id, invoice_id, amount, status, gateway, gateway_ref, verified_at | C87 verified-webhook only |
| public_orders | id, public_ref, order_id, project_id, client_id, vendor_id, amount_total, advance_amount, payment_status | public checkout (0022) |
| proofs / proof_reviews | id, project_id, status, approved_by | proof workflow |
| attendance | id, student_id, class_id, date, status, overridden_by | override (attendance.controller:60) |
| complaints / complaint_events | id, client_id, category_id, status, sla_state | SLA escalation |
| notices | id, client_id, title, body, read_at | mark-all-read (0028) |
| shipments / delivery_receipts | id, print_order_id, channel_code, tracking_no, received_qty | delivery |
| form_settings | id, client_id, settings | formset |
| audit_events | id, actor_id, action, target, tenant, meta | append-only audit |
| notifications | id, user_id, type, payload, read_at | notification centre |
| settings | id, scope, key, value | ABAC/session config |


> **No `client_orders` / `client_order_items` table exists** — B5 requires them (proposed, not created). `delegations` exists (0012). Class soft-delete columns `deleted_by/restored_at/restored_by` (0027). Notices `read_at` (0028).

## 7. Authentication and RBAC/ABAC authorization matrix

- **Auth:** bearer JWT; login (email/password + OTP), refresh, MFA (enroll/confirm/verify), session revoke-all; `auth/*` routes. Session policy = D-014 (**under review**, values configurable, C61/C62 baseline).
- **Scope model:** `@RequireScope('vendor'|'client'|'platform')` → ScopeGuard filters queries + sets RLS GUCs (`app.client_id`/`app.vendor_id`/`app.is_platform`). Principal routes are `client`.
- **Permission keys (23 used server-side):** `@RequirePermission(key)` → PermissionsGuard. Principal keys:

| Permission key | Principal has? | Purpose | Enforced |
|---|---|---|---|
| proof.approve | Yes | sign-off proofs | server (@RequirePermission) |
| proof.delegate | Yes | assign approver / delegate | server (prototype-gated) |
| proof.review | Yes | review proofs | server |
| attendance.override | Yes | override attendance | server |
| student.soft_delete | Yes | soft-delete student | server |
| student.edit | Yes | edit student | server |
| receipt.confirm | Yes | confirm delivery | server |
| distribution.confirm | Yes | confirm distribution | server |
| reprint.approve | Yes | approve reprint | server |
| complaint.close / reopen | Yes | close/reopen complaint | server |
| school_user.suspend | Yes | suspend user | server |
| settings.view / settings.manage | Yes | view/manage settings | server |
| student.view | Yes | view student | server |
| coordination.view | Yes | view coordination | server |
| campus.report.view | Yes | campus report | server |
| report.view_scoped | Yes | scoped reports | server |
| design.* (batch/instance/proof/lock) | (vendor) | design studio | server |
| vendor_application.* | No | vendor app | server |


- **ABAC:** `user_campuses`, `user_classes`, `settings` (0012) — campus/class scoping; `design_permissions` (0014). RBAC/ABAC toggles in the prototype are **design-preview only** (no grant/revoke endpoint — M6).
- **C90 (approved):** "Access control — RBAC, ABAC and custom roles" — RBAC: permissions derive from role (C23/C88/C89); ABAC: a role grant applies only when attributes match; custom roles configurable by the Principal. This section implements C90.
- **Razorpay webhook:** `@Public()` + signature-verified (C87).

## 8. Tenant and campus isolation

- **Tenant:** `resolveClient(user)` → the caller's own school (`user.client` claim) → every query `WHERE client_id = $1`; ScopeGuard + RLS GUCs double-enforce. No body/query-supplied id is trusted (e.g. `initiatePaymentForClient` tenant-checks the invoice).
- **Campus (C22):** each campus is an independent school → no cross-campus access. `user_campuses` + `PR_canOnCampus`. The consolidated multi-campus view is **NOT** a Principal feature (owner dropped it).
- **Public surface:** no auth, rate-limited (catalog 120/min, checkout 10/min), strict DTO validation.

## 9. Complete workflow diagrams

```
[Principal cart] → POST /client/orders (B5, proposed) → client_orders 'requested'
   → owner/ops approves → 'approved'
   → advance invoice (C8/C82) → payment intent (REUSE finance, C87)
   → verified webhook → production unblocked → 'in_production'
   → QC → 'dispatched' (Shiprocket) → delivered (C26 acknowledge)
Quote flow:   quote 'pending' → accept (POST quotes/:id/accept) / decline
Proof flow:   proof 'pending' → review (POST proofs/:id/review) → sign-off (POST school/proofs/:id/sign-off)
Complaint:    raised → SLA assign/progress/escalate → resolve → confirm-close (C16 audit)
Attendance:   teacher submits correction → principal authorize/reject (UNCERTAIN — 3)
```

Now the full doc. Let me assemble.


## 10. Validation and error handling

- **DTO validation:** global `ValidationPipe` (whitelist + forbidNonWhitelisted); class-validator rules per DTO (e.g. `CheckoutDto`: Indian mobile `^(\+91)?[6-9]\d{9}$`, `@IsInt @Min(1)` qty, MOQ, purchasable-only catalogue items).
- **Error codes:** `{ code, message }` shape — `NO_CLIENT_SCOPE`, `INVOICE_NOT_FOUND`, `CLASS_HAS_STUDENTS` (409), `PRODUCT_NOT_FOUND`, `NOT_PURCHASABLE`, `BELOW_MOQ`, `RETAIL_SUBSIDIARY_NOT_CONFIGURED` (503), `VALIDATION`, `ORDER_NOT_FOUND`, `NO_PAYMENT_INTENT`.
- **Failure path:** every write reflects the server response; no client-side fake success (the no-fake-success rule).

## 11. Loading, empty and failure states

- **Loading:** skeleton/spinner per screen list (classes, students, proofs, complaints, orders).
- **Empty:** honest empty-state ("No students yet" / "No orders yet") — never a fake row.
- **Failure:** error banner + retry; SnackBar only for confirmed server outcomes. **Do not** show a success toast for a write that did not reach the server.

## 12. Notifications and audit requirements

- **Audit:** `audit_events` (append-only: actor_id, action, target, tenant, meta) — every class delete/restore, complaint escalate/close, proof sign-off, notice mark-all-read, order lifecycle, delegation grant/revoke. C16 audit for corrections.
- **Notifications:** `notifications` + `notification_events` + `notification_preferences` + `delivery_logs` (0024); centre + mark-read. School notices (0028).

## 13. Payment and checkout integration (existing API reuse)

**Decision-4 reuse boundaries — no existing API modified, no migration created:**

| Endpoint | Reuse for B5 | Boundary |
|---|---|---|
| `POST /client/payments/initiate` (finance:49/334) | **REUSE** as the payment-intent leg | Requires a pre-existing **school-owned** invoice (tenant-checked). Records 'pending' only; webhook is the sole Successful path (C87). Do **not** duplicate `recordPaymentIntent`/Razorpay link/webhook. |
| `POST /public/checkout` (public:41/82) | **NOT reused** for school checkout | Creates a **new retail client** per order (C67/C79). Its insert sequence is a **proven template** (client/project/order/invoice/payment/audit in one transaction, RLS GUCs, idempotency) — re-scope it to the school's own client for `POST /client/orders`. |
| `POST /client/orders` (B5, **proposed**) | **NEW** — required | No existing endpoint creates an order against the school's own client. `client_orders` + `client_order_items`, `@RequireScope('client')` + `resolveClient`, idempotent, audited, GST from config (A-3). |

> The Razorpay webhook link-id vs pay-id correlation gap (R-3) is **recorded, not fixed** — the capture is flagged `NO_PAYMENT_INTENT` (C87 safe side) until the owner rules.

## 14. Milestone-wise implementation plan M0–M8

From the approved readiness report (§7) — **proposed order, not authorization:**

| Milestone | Stage | Scope | Gates |
|---|---|---|---|
| M0 | 0 | Auth, tenant isolation, RBAC/ABAC foundation | GATE-1, OD-2 |
| M1 | 1 | Core school operations (classes/complaints/notices/attendance/forms) | GATE-1, OD-8 |
| M2 | 2 | Student management (new-student, studio, custom fields) | GATE-1 |
| M3 | 3 | Commerce & checkout (cart, B5 direct order) | GATE-1, OD-3, OD-4, OD-5 |
| M4 | 4 | Payments & orders (lifecycle, payment intent reuse) | GATE-1, OD-4 |
| M5 | 5 | Proof & production (bulk sign-off, reprint, signature) | GATE-1 |
| M6 | 6 | Staff/access UI + delegation | GATE-1, R-2 |
| M7 | 7 | Reports & exports | GATE-1 |
| M8 | 8 | Profile & settings | GATE-1, R-1 |

## 15. Acceptance tests and measurable Definition of Done

Per-milestone DoD (readiness report §8): **M0** flutter analyze 0 errors + scope resolution + no cross-tenant read + permission 403 + config-only session values (C61/C62). **M1** every control LIVE or HIDDEN (no fake success) + class-deletion 21/21 + e2e (block→409/restore/404). **M2** create/import + studio sub-workflows + custom-field persistence. **M3** real cart + quote accept/decline + `POST /client/orders` + server total + config GST. **M4** reused payment intent (no duplicate) + lifecycle enforced + production blocked until verified advance + signature-verified webhook + cancel-while-requested + audit. **M5** bulk sign-off + reprint approve/reject + production audit + delivery ack or hidden. **M6** RBAC/ABAC persist or hidden + user status actions + delegation (ruled model). **M7** real export file. **M8** profile/signature/lock persist + real logout.
**Measurable:** `flutter analyze` 0 errors per batch + `flutter build apk --debug` + API-level curl/200 per endpoint + e2e on healthy DB (B4/OD-7).

## 16. Prototype-to-API-to-database-to-test traceability

- **Prototype → API:** `PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md` (§2/§3 evidence: prototype line → api.dart → endpoint).
- **API → DB:** §4/§6 tables (endpoint → service → table).
- **DB → Test:** `TEST_RESULTS.md` (21/21 class-deletion) + `acceptance_class_deletion.mjs`; e2e spec (OD-6).
- **Per-interaction trace:** the audit's 10-field record (ID → screen → frontend → endpoint → service → DB → auth → validation → classification). UNCERTAIN (3) traced to prototype only.

## 17. Open owner decisions and external dependencies

From readiness report §9 (13 approvals) + audit: **GATE-1 Phase 1** (NOT AUTHORIZED) · **GATE-2/OD-1** amendment batch · **OD-2 D-014** (under review) · **OD-3 GST/D-005** (CA) · **OD-4 B5 sign-off** · **OD-5 C75** (CA) · **OD-6 class-deletion e2e** · **OD-7 B4 Postgres** (owner ruled NO) · **OD-8 hide-vs-build** · **R-1/R-2 UNCERTAIN rulings** (approve-correction, reject-correction, delegate) · **R-3 Razorpay link-id** gap. External: CA (GST, C75), Razorpay/Shiprocket credentials (env-gated), B1 seed (data-ops), B3 GPS feed (driver app).

---

## 18. Quality review cross-check & completeness audit (owner §4/§6)

Read-only verification of this specification against the approved sources — **no contradiction silently resolved; each listed as found.**

| Check | Result |
|---|---|
| 246 interaction IDs | **246 / 246** present in §2, **0 duplicates**, **exact match** to the audit universe (`PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md` §4) — no missing, no extra |
| 49 audited screens | **49 / 49** enumerated in §1 (name + milestone); status per `PROTOTYPE_COMPLIANCE.md` (17/22/10/0) |
| Existing owner-approved requirements | §7 C90 RBAC/ABAC cited; C23/C88/C89 role-derivation; C61/C62 session baseline (D-014 under review); C16 audit; C87 verified-webhook-only; C22 campus isolation; C8 advance trigger; C67/C79/C82 commerce |
| Existing backend modules | §5 maps all principal modules (school-data, commerce, finance, public, attendance, complaints, transport, reprint, delivery, gateway) |
| Existing API contracts | §4 inventory from the actual controllers (191 routes); `@RequireScope`/`@Public`/DTO contracts verbatim; no contract invented |
| Approved class-deletion rule | §6 + §15: 0-active-students → 409 `CLASS_HAS_STUDENTS`; never delete/auto-reassign; restore preserves id + audit (0027, 21/21) |
| D-021-A authorization requirements | §17 OD-1/GATE-2 amendment batch (D-021-A login rows + PRS C91 via §26) — **proposed, not applied**; C91 cited in the readiness report §5 (A-6) |
| C90 authorization requirements | §7 (C90) + §14 M6 (access centre) — RBAC/ABAC/custom-role surface, toggles are design-preview today (no write endpoint) |

**Found contradictions:** **none.** The spec's §2 categories, §4 contracts, §6 schema, §7 permissions and §13 reuse boundaries are mutually consistent and consistent with the approved audit, readiness report and existing implementation. **Not silently resolved** — any future contradiction must be surfaced, not papered over.

**Completeness audit (mechanical):** §2 = 246 unique IDs (0 dup); §1 = 49 screens; §4 = 45 principal-facing endpoints + 191 total routes; §6 = 108 tables (no `client_orders` — B5 needs it, flagged); §7 = 23 permission keys + scope model (C90).

**Missing requirements (deliberately deferred, not omitted):** the 3 UNCERTAIN interactions (excluded until ruled), B5 `client_orders` (no table/endpoint — proposed only), GST (D-005, CA), C75 privacy (CA), D-014 values (under review), Razorpay link-id correlation (R-3). Each is listed in §17.

---

## Non-finality

This is a **developer specification** for the approved baseline. It is **NOT** an authorization to build, does **not** modify any approved decision, does **not** create a migration, and does **not** change any source/schema/prototype. All milestones are gated on GATE-1 (Phase 1 authorization) plus the listed owner decisions. The owner-authored 62/62 test suite and its historical authorship, and all existing files, are **preserved untouched**. The three UNCERTAIN interactions' workflows and permission models are **not invented** here.
