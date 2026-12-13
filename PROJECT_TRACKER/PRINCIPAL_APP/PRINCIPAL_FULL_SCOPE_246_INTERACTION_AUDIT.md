# EDUMID PRINCIPAL APP — FULL-SCOPE INTERACTION AUDIT

**Scope:** All **246** distinct prototype `data-act` interactions of the EdumID Principal App (336 raw occurrences).
**Method:** Read-only static audit — prototype (`02_DESIGN/Mobile_Design/principal_app_prototype.html`) → Flutter/Web UI (`03_SOURCE_CODE/mobile/lib/principal/*.dart`, `api.dart`) → backend endpoint → service/business logic → DB → auth/authz (`@RequireScope` + `resolveClient`) → validation/error. Classified against the standard vocabulary.

**Previous 148 (146 lowercase + `PR-ec-place` + `PR-ec-pay`) retain their existing classifications verbatim. No reclassification authorized.**
**New 98 uppercase `PR-*` interactions audited this round (Part A 55 commerce/student/form + Part B 43 access/profile/shared/misc).**

**Classification rules:** LIVE (real endpoint, wired, verified) · HONEST-SAMPLE (real read or labelled local sample) · DEAD-BUTTON (rendered no-op or fake success) · MISSING (prototype has, app lacks) · SHARED-CONTROL (app-wide reused) · UNCERTAIN (owner to confirm — never inferred). **No interaction classified LIVE merely for navigating or showing a toast.**

---

## 1. Reconciled totals

| Category | Previous 148 | New 98 | **Total 246** |
|---|---:|---:|---:|
| **LIVE** | 36 | 1 | **37** |
| **HONEST-SAMPLE** | 6 | 1 | **7** |
| **DEAD-BUTTON** | 18 | 20 | **38** |
| **MISSING** | 61 | 71 | **132** |
| **SHARED-CONTROL** | 24 | 5 | **29** |
| **UNCERTAIN** | 3 | 0 | **3** |
| **Total** | **148** | **98** | **246** |

Verified: **246 unique identifiers, zero duplicate counting, zero accidental omission, consistent rules.** The 18 dead buttons re-listed in the earlier summary are NOT double-counted; each ID is in exactly one category.

---

## 2. The original 148 (preserved verbatim)

_Classifications exactly as recorded in `BUTTON_INTERACTION_INVENTORY.md`; not re-audited or reclassified._

| Interaction | Category |
|---|---|---|
|---|---|---|
| `PR-ec-pay` | **DEAD-BUTTON** |
| `PR-ec-place` | **DEAD-BUTTON** |
| `ack-delivery` | **DEAD-BUTTON** |
| `approve-reprint` | **DEAD-BUTTON** |
| `assign-class` | **DEAD-BUTTON** |
| `assign-role` | **DEAD-BUTTON** |
| `assign-subject` | **DEAD-BUTTON** |
| `export-reports` | **DEAD-BUTTON** |
| `fs-add` | **DEAD-BUTTON** |
| `fs-on` | **DEAD-BUTTON** |
| `fs-req` | **DEAD-BUTTON** |
| `logout` | **DEAD-BUTTON** |
| `notifications` | **DEAD-BUTTON** |
| `pa-open` | **DEAD-BUTTON** |
| `pa-send` | **DEAD-BUTTON** |
| `raise-complaint` | **DEAD-BUTTON** |
| `reject-reprint` | **DEAD-BUTTON** |
| `save-vcard-fee` | **DEAD-BUTTON** |
| `assign-route` | **HONEST-SAMPLE** |
| `assign-vehicle` | **HONEST-SAMPLE** |
| `set-class-teacher` | **HONEST-SAMPLE** |
| `signup` | **HONEST-SAMPLE** |
| `transport-students` | **HONEST-SAMPLE** |
| `view-trips` | **HONEST-SAMPLE** |
| `add-staff` | **LIVE** |
| `add-student` | **LIVE** |
| `add-teacher` | **LIVE** |
| `addclass-arm` | **LIVE** |
| `addclass-delete` | **LIVE** |
| `addclass-edit` | **LIVE** |
| `addclass-save` | **LIVE** |
| `approve-proof` | **LIVE** |
| `close-complaint` | **LIVE** |
| `escalate-complaint` | **LIVE** |
| `forgot` | **LIVE** |
| `forgot-check` | **LIVE** |
| `goto-addclass` | **LIVE** |
| `login` | **LIVE** |
| `mark-all-read` | **LIVE** |
| `nm-save` | **LIVE** |
| `open-quick` | **LIVE** |
| `override-att` | **LIVE** |
| `pa-order` | **LIVE** |
| `proof-history` | **LIVE** |
| `qa` | **LIVE** |
| `qrpng` | **LIVE** |
| `qrsvg` | **LIVE** |
| `reset-done` | **LIVE** |
| `save-override` | **LIVE** |
| `snap-drill` | **LIVE** |
| `soc-consent` | **LIVE** |
| `soc-feed` | **LIVE** |
| `soc-reel` | **LIVE** |
| `soc-share` | **LIVE** |
| `soc-story` | **LIVE** |
| `submit-notice` | **LIVE** |
| `submit-student` | **LIVE** |
| `verify-otp` | **LIVE** |
| `view-driver` | **LIVE** |
| `view-gps` | **LIVE** |
| `add-stage` | **MISSING** |
| `approve-all-reprints` | **MISSING** |
| `assign-approver` | **MISSING** |
| `attalert-brand` | **MISSING** |
| `attalert-copy` | **MISSING** |
| `attalert-reset` | **MISSING** |
| `attalert-save` | **MISSING** |
| `attalert-smstime` | **MISSING** |
| `attalert-summarytime` | **MISSING** |
| `attalert-toggle` | **MISSING** |
| `attbrand` | **MISSING** |
| `attcopylink` | **MISSING** |
| `atttoggle` | **MISSING** |
| `brand` | **MISSING** |
| `bulk-all` | **MISSING** |
| `bulk-approve` | **MISSING** |
| `change-pass-submit` | **MISSING** |
| `change-password` | **MISSING** |
| `clasdel` | **MISSING** |
| `clasedit` | **MISSING** |
| `configure-perms` | **MISSING** |
| `confirm-delete` | **MISSING** |
| `copy` | **MISSING** |
| `deactivate-staff` | **MISSING** |
| `do-upload` | **MISSING** |
| `download-pdf` | **MISSING** |
| `edit-profile` | **MISSING** |
| `edit-staff` | **MISSING** |
| `fs-addcancel` | **MISSING** |
| `fs-addsave` | **MISSING** |
| `fs-admn` | **MISSING** |
| `fs-cfdel` | **MISSING** |
| `fs-optadd` | **MISSING** |
| `fs-optdel` | **MISSING** |
| `fs-save` | **MISSING** |
| `fs-type` | **MISSING** |
| `incident-reports` | **MISSING** |
| `new-complaint` | **MISSING** |
| `npreview` | **MISSING** |
| `npublish` | **MISSING** |
| `nrec` | **MISSING** |
| `nrecx` | **MISSING** |
| `pa-suggest` | **MISSING** |
| `pa-sugopen` | **MISSING** |
| `prev-proof` | **MISSING** |
| `proof-changes` | **MISSING** |
| `reopen-complaint` | **MISSING** |
| `save-ack` | **MISSING** |
| `save-student` | **MISSING** |
| `sharevia` | **MISSING** |
| `signup-approve` | **MISSING** |
| `signup-submit` | **MISSING** |
| `submit-complaint` | **MISSING** |
| `teacher-attendance` | **MISSING** |
| `teacher-students` | **MISSING** |
| `view-proof` | **MISSING** |
| `view-staff` | **MISSING** |
| `view-teacher` | **MISSING** |
| `voicesel` | **MISSING** |
| `vupload` | **MISSING** |
| `zoom-proof` | **MISSING** |
| `addclass-cancel` | **SHARED-CONTROL** |
| `back-login` | **SHARED-CONTROL** |
| `cancel-custom` | **SHARED-CONTROL** |
| `chip` | **SHARED-CONTROL** |
| `classtype` | **SHARED-CONTROL** |
| `close-dialog` | **SHARED-CONTROL** |
| `ctl` | **SHARED-CONTROL** |
| `filter` | **SHARED-CONTROL** |
| `fs-tab` | **SHARED-CONTROL** |
| `nm-cancel` | **SHARED-CONTROL** |
| `ns-cancel` | **SHARED-CONTROL** |
| `open` | **SHARED-CONTROL** |
| `pa-back` | **SHARED-CONTROL** |
| `pa-cancel` | **SHARED-CONTROL** |
| `pa-next` | **SHARED-CONTROL** |
| `pa-sel` | **SHARED-CONTROL** |
| `pa-selall` | **SHARED-CONTROL** |
| `pickone` | **SHARED-CONTROL** |
| `pickradio` | **SHARED-CONTROL** |
| `proofs-nav` | **SHARED-CONTROL** |
| `save` | **SHARED-CONTROL** |
| `theme` | **SHARED-CONTROL** |
| `toggle` | **SHARED-CONTROL** |
| `toggle-pass` | **SHARED-CONTROL** |
| `approve-correction` | **UNCERTAIN** |
| `delegate` | **UNCERTAIN** |
| `reject-correction` | **UNCERTAIN** |

---

## 3. The new 98 — full audit

_Each interaction documented with all 10 required fields; final classification in field 10._

### PR-aabac-tab

PR-aabac-tab

1. **ID**: `PR-aabac-tab`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7838,7858-7864 → PR_screenAccess()`
3. **Intended action**: Switch between the Users / RBAC / ABAC / Custom tabs of the access centre.
4. **Frontend impl (file:line)**: `principal_access.dart:146-151 (ChoiceChip onSelected → setState(_tab=i)); tab bodies :158-161`
5. **Backend endpoint**: NONE (pure UI tab switch)
6. **Service/business logic**: Local `_tab` state; renders one of four sample-driven tab bodies.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint; enforcement is server-side per screen header (:126).
9. **Validation/error**: None.
10. **Final classification + evidence**: **SHARED-CONTROL** — Tab-switch control, no API (nav/state only → not LIVE). Matches Part A `fs-tab` SHARED-CONTROL precedent for shared tab controls.

### PR-abac-toggle

PR-abac-toggle

1. **ID**: `PR-abac-toggle`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7211,8023 → PR_screenABAC()`
3. **Intended action**: Toggle one ABAC attribute condition (enable/disable an ABAC policy).
4. **Frontend impl (file:line)**: `principal_access.dart:502-505 (_abacRow Switch; local `_abacOn` map)`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Design-preview only: flips local `_abacOn[id]`. :429 preview; `audit` row locked on (mandatory C59 — :81).
7. **DB op**: NONE (in-memory only)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: Locked rows render Switch disabled; no other validation.
10. **Final classification + evidence**: **DEAD-BUTTON** — Rendered switch, local-state only, no persist/endpoint (no ABAC policy API).

### PR-addfield

PR-addfield
- **Interaction ID**: PR-addfield
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5709 (`PR_screenFormset` 'Add Field'); 'formset'→`PR_screenFormset`.
- **Intended user action**: Open the Add-custom-field dialog.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105 — `FormsetScreen` 'Add field' `PrActionChip(..., onTap: () {})` (no-op). List read is live (`api.forms()` :1093) but drives only the header text (:1115-1123); the field list is hardcoded `_fieldsFor` (:1155-1173).
- **Backend endpoint**: forms → `GET /forms` (api.dart:456) — read only; no create/update form endpoint wired.
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/commerce/commerce.service.ts:117-135 (`forms` — SELECT from form_settings WHERE client_id).
- **Database operation**: form_settings (id, settings jsonb, updated_at) — read only.
- **Authentication & authorization**: `@RequireScope('client')` (commerce.controller.ts:38-39); tenant via `resolveClient`.
- **Validation & error handling**: 404 NO_CLIENT_SCOPE (commerce.service.ts:120); GET, no body/DTO.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105 (`onTap: () {}`); no field dialog exists in the app.

### PR-afilter

PR-afilter

1. **ID**: `PR-afilter`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7329,8178,8162 → PR_screenActivity()`
3. **Intended action**: Filter the audit-event list by kind (All / Sign-in / Sign-out / Access changes / Approvals / Orders / Data views).
4. **Frontend impl (file:line)**: `principal_activity.dart:209-211 (filter chips → setState(_filter=id)); filter applied :88-91`
5. **Backend endpoint**: NONE (filters labelled sample data)
6. **Service/business logic**: Local `_filter` filters the honest sample `_events` array (:24-34, labelled "mock data for the design prototype" :196). Backend audit_events are project/platform-scoped — no client-scoped school events (file header :18-21).
7. **DB op**: NONE (read-only over sample; no endpoint)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **SHARED-CONTROL** — Filter-chip control over the screen's honest sample data; no API (matches Part A `filter` = SHARED-CONTROL for list filter chips).

### PR-approve-request

PR-approve-request
- **Interaction ID**: PR-approve-request
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8489 (`PR_AAA_openRequestSheet` 'Approve & raise PO'); 'requests'→`PR_screenRequests`.
- **Intended user action**: Approve a school order request and raise a PO.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:639-704 — `_RequestsScreenWrap` renders sample `_quotes` rows with 'Quote'/'Open' `PrActionChip`s that have NO `onTap` (:693-694); no request detail sheet, no approve control. 0 `api.` calls.
- **Backend endpoint**: none — no api.dart approve-request method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no request approval flow; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:693-694 (Quote/Open chips, no onTap; no approve button).

### PR-cart-dec

PR-cart-dec

1. **ID**: `PR-cart-dec`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7398,8510,8497 → PR_screenNewRequest() / PR_AAA_cart`
3. **Intended action**: Decrease a cart item quantity.
4. **Frontend impl (file:line)**: `principal_vorder.dart:1024-1028 (CheckoutScreen minus IconButton → setState _qty-1, floor 0)`
5. **Backend endpoint**: NONE — cart is a local `_qty` map (:971-973); no cart/order POST
6. **Service/business logic**: Local decrement; the cart has no server representation and "Place order" (:1059-1064) only shows a fake snackbar. No cart/order-write endpoint (commerce is read-only).
7. **DB op**: NONE (in-memory only)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **DEAD-BUTTON** — Local-only qty stepper inside the demo checkout; no persistence, no endpoint.

### PR-cart-inc

PR-cart-inc

1. **ID**: `PR-cart-inc`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7397,8512,8497 → PR_screenNewRequest() / PR_AAA_cart`
3. **Intended action**: Increase a cart item quantity.
4. **Frontend impl (file:line)**: `principal_vorder.dart:1034-1036 (CheckoutScreen plus IconButton → setState _qty+1)`
5. **Backend endpoint**: NONE — cart is a local `_qty` map; no cart/order POST
6. **Service/business logic**: Local increment; no server representation; fake success on Place order.
7. **DB op**: NONE (in-memory only)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **DEAD-BUTTON** — Local-only qty stepper inside the demo checkout; no persistence, no endpoint.

### PR-cf-add

PR-cf-add
- **Interaction ID**: PR-cf-add
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5629 (`PR_renderFieldDialog` 'Add field'); 'formset'→`PR_screenFormset`.
- **Intended user action**: Add the configured custom field.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-del

PR-cf-del
- **Interaction ID**: PR-cf-del
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5696 (`PR_screenFormset` delete custom field); 'formset'→`PR_screenFormset`.
- **Intended user action**: Delete a custom field.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-fon

PR-cf-fon
- **Interaction ID**: PR-cf-fon
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5692 (`PR_screenFormset` show toggle); 'formset'→`PR_screenFormset`.
- **Intended user action**: Toggle a custom field's visibility.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-freq

PR-cf-freq
- **Interaction ID**: PR-cf-freq
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5691 (`PR_screenFormset` required toggle); 'formset'→`PR_screenFormset`.
- **Intended user action**: Toggle a custom field's required flag.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-optadd

PR-cf-optadd
- **Interaction ID**: PR-cf-optadd
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5587 (`PR_renderFieldDialog` add option); 'formset'→`PR_screenFormset`.
- **Intended user action**: Add an option to a choice-type field.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-optdel

PR-cf-optdel
- **Interaction ID**: PR-cf-optdel
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5581 (`PR_renderFieldDialog` remove option); 'formset'→`PR_screenFormset`.
- **Intended user action**: Remove an option from a choice-type field.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-req

PR-cf-req
- **Interaction ID**: PR-cf-req
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5622 (`PR_renderFieldDialog` required switch); 'formset'→`PR_screenFormset`.
- **Intended user action**: Toggle the new field's required flag.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-cf-vis

PR-cf-vis
- **Interaction ID**: PR-cf-vis
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5625 (`PR_renderFieldDialog` visible switch); 'formset'→`PR_screenFormset`.
- **Intended user action**: Toggle the new field's visibility.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-clear-ufilters

PR-clear-ufilters

1. **ID**: `PR-clear-ufilters`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7189,7953 → PR_screenAccessUsers()`
3. **Intended action**: Clear the user filters (reset status filter + search).
4. **Frontend impl (file:line)**: `principal_access.dart:232-262 (Users tab) — no clear-filters control`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Users tab has a search TextField (:237-246, no suffix clear icon) and status ChoiceChips (:252-259); no "Clear filters" button.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No clear-filters affordance in Flutter Users tab.

### PR-close-dialog

PR-close-dialog

1. **ID**: `PR-close-dialog`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7187,6566 → handleAction(act,el)`
3. **Intended action**: Close the currently-open modal dialog (Cancel / X).
4. **Frontend impl (file:line)**: `App-wide AlertDialog close (Navigator.pop) — principal_addclass.dart:124-127 (delete-class confirm), principal_ops.dart:220-223 (proof history), principal_ops.dart:1777-1783 (override attendance)`
5. **Backend endpoint**: NONE (UI only)
6. **Service/business logic**: Dialogs dismissed via Navigator.pop / barrier tap; shared dialog-close pattern.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **SHARED-CONTROL** — App-wide dialog close control (matches Part A `close-dialog` = SHARED-CONTROL).

### PR-close-sheet

PR-close-sheet

1. **ID**: `PR-close-sheet`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7185,8119,8300-8301,8490 → PR_AAA_openOrderSheet / PR_AAA_openRequestSheet / PR_AAA_openUserSheet / PR_openEditProfile / PR_openManagerSign / PR_openProfileEdit / PR_openProfileSign`
3. **Intended action**: Close a bottom sheet (Keep draft / Close / Cancel).
4. **Frontend impl (file:line)**: `App-wide ModalBottomSheet dismiss (Navigator.pop / drag) — principal_app.dart:228-230, principal_quick.dart:149-151, principal_transport_flows.dart:23-25, principal_social.dart:72-74, principal_ops.dart:1183-1185`
5. **Backend endpoint**: NONE (UI only)
6. **Service/business logic**: Bottom sheets dismiss via Navigator.pop / drag handle; shared sheet-close pattern. (The specific prototype sheets referenced are NOT built in Flutter; only quick-actions/transport/share/compose/all-screens sheets exist.)
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **SHARED-CONTROL** — App-wide sheet-close control (same pattern Part A used for `close-dialog`). The prototype's specific sheets are absent, but the close mechanism itself is a reused app-wide control.

### PR-cr-cancel

PR-cr-cancel

1. **ID**: `PR-cr-cancel`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7258,7898 → PR_screenCustomRoles()`
3. **Intended action**: Cancel editing a custom role.
4. **Frontend impl (file:line)**: `principal_access.dart:513-552 — no role editor present`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No role-edit sheet/dialog exists to cancel.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Role editor (and its Cancel) is absent; only an informational card is rendered.

### PR-cr-new

PR-cr-new

1. **ID**: `PR-cr-new`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7255,7903 → PR_screenCustomRoles()`
3. **Intended action**: Create a new custom role (open the role builder).
4. **Frontend impl (file:line)**: `principal_access.dart:523-536 (Custom tab "New custom role" info card; no button/onTap)`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Custom tab renders only a static SectionCard "Role builder is available on the web console" (:533) + C23 guard-rail banner (:538-549). No role-builder flow, no role list, no create action.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None — card is informational.
10. **Final classification + evidence**: **MISSING** — No "create custom role" action; builder is deliberately web-console-only (:533). No custom-role write endpoint.

### PR-cr-open

PR-cr-open

1. **ID**: `PR-cr-open`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7288,7914 → PR_screenCustomRoles()`
3. **Intended action**: Open an existing custom role for editing.
4. **Frontend impl (file:line)**: `principal_access.dart:513-552 (Custom tab) — no role list/rows rendered`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No custom-role records rendered (only info card + guard-rail banner). No role-edit view.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No custom-role list/editor in Flutter; prototype builder not ported.

### PR-cr-perm

PR-cr-perm

1. **ID**: `PR-cr-perm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7261,7894 → PR_screenCustomRoles()`
3. **Intended action**: Toggle one permission inside a custom role being edited.
4. **Frontend impl (file:line)**: `principal_access.dart:513-552 — no role editor / perm matrix present`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No permission matrix for custom roles is rendered.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Custom-role permission toggles absent in Flutter.

### PR-cr-save

PR-cr-save

1. **ID**: `PR-cr-save`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7267,7899 → PR_screenCustomRoles()`
3. **Intended action**: Save (create/update) a custom role.
4. **Frontend impl (file:line)**: `principal_access.dart:513-552 — no role editor / save action`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No save action; role builder is web-console-only per :533.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No custom-role save; no custom-role write endpoint.

### PR-cws-filter

PR-cws-filter

1. **ID**: `PR-cws-filter`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:3547,6668,3520 → PR_classSummary()`
3. **Intended action**: Filter the class-wise summary (by class / attendance band).
4. **Frontend impl (file:line)**: `principal_home.dart:270-309 (_classSummary SectionCard) — no filter control`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Class-wise summary renders `PrData.classes` as progress rows (:277-306) with no filter chips; `PrData.classes` is sample data.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No class-summary filter control in Flutter home dashboard.

### PR-deactivate-user

PR-deactivate-user

1. **ID**: `PR-deactivate-user`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7315,8111 → PR_AAA_openUserSheet()`
3. **Intended action**: Deactivate a user (remove access, C62).
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow) — no status-action buttons on rows`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows carry no action buttons (only avatar/name/meta/status pill). No user-sheet, no status-transition control anywhere.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Status action not rendered in Flutter; prototype action inside PR_AAA_openUserSheet (8086) not ported. No user-management write endpoint.

### PR-download-po

PR-download-po
- **Interaction ID**: PR-download-po
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8301 (`PR_AAA_openOrderSheet` 'Invoice'); 'purchase'→`PR_screenPurchase`.
- **Intended user action**: Download the order's invoice/PO document.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:423-432 — `PurchaseScreen` `_VOrderScreen` actions `['View','Download']`; `_VOrderScreen` renders `PrActionChip(a, ...)` with NO `onTap` (:130). 0 `api.` calls.
- **Backend endpoint**: none — no api.dart download/PO method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:130 (`PrActionChip(a, icon:...)` with no onTap; actions list :431).

### PR-ec-add

PR-ec-add
- **Interaction ID**: PR-ec-add
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5314 (`PR_galleryCard` 'Add') & :5407 (`PR_dlgProduct` 'Add to cart'); screenFor 'products'→`PR_screenProducts`, 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Add a catalogue product to the cart (`state.PR_ecCart`) from the gallery card or the product dialog.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart — no cart exists. `ProductsScreen` 'Order' → `onOpen`→`ProductScreen` (:251-253); `ProductScreen` 'Order this product' → `onCheckout`→`CheckoutScreen` (:333). 0 `api.` calls; UI-only.
- **Backend endpoint**: none (no api.dart cart/order-create method). Note: `POST /public/checkout` exists at {B}/public/public.controller.ts:41 but api.dart does NOT expose it.
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/public/public.service.ts (catalog/checkout) — not wired to app.
- **Database operation**: print_orders / order_items via checkout — not wired (no app call).
- **Authentication & authorization**: `@Public()` + PublicRateLimitGuard (public.controller.ts:16-18) — would apply, but not wired.
- **Validation & error handling**: CheckoutDto (public.dto.ts, global ValidationPipe) — not wired.
- **Final classification + evidence**: **MISSING** — app has no cart/add-to-cart; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:251-253 ('Order' navigates to ProductScreen, no cart state).

### PR-ec-buynow

PR-ec-buynow
- **Interaction ID**: PR-ec-buynow
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5408 (`PR_dlgProduct` 'Buy now'); 'product'→`PR_screenProduct`.
- **Intended user action**: Buy now — pre-fill a single-item cart and jump straight to checkout.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:333 — `ProductScreen` 'Order this product' → `onCheckout` (navigates to `CheckoutScreen`); no buy-now, no cart, no api.
- **Backend endpoint**: none — no api.dart method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a (no route reached).
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no buy-now control; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:333 (single checkout navigation, no buy-now/cart).

### PR-ec-dec

PR-ec-dec
- **Interaction ID**: PR-ec-dec
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8568 (`PR_ecCartRows` '−' in cart step); 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Decrease a cart line quantity.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1024-1027 — `CheckoutScreen` IconButton '−' does `setState(_qty[...]-1)` on hardcoded `_catalog`; local-state only, 0 `api.` calls.
- **Backend endpoint**: none — no api.dart method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — rendered qty stepper in a mock checkout: hardcoded `_catalog` (:11), local `_qty`, 'Place order' fake-success SnackBar (:1059-1064); no API, no cart persistence. Evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1024-1027.

### PR-ec-inc

PR-ec-inc
- **Interaction ID**: PR-ec-inc
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8570 (`PR_ecCartRows` '+' in cart step); 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Increase a cart line quantity.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1034-1036 — `CheckoutScreen` IconButton '+' does `setState(_qty[...]+1)` on hardcoded `_catalog`; local-state only, 0 `api.` calls.
- **Backend endpoint**: none — no api.dart method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — rendered qty stepper in a mock checkout: hardcoded `_catalog` (:11), 'Place order' fake-success SnackBar (:1059-1064); no API. Evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1034-1036.

### PR-ec-qty-dec

PR-ec-qty-dec
- **Interaction ID**: PR-ec-qty-dec
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5401 (`PR_dlgProduct` '−'); 'product'→`PR_screenProduct`.
- **Intended user action**: Decrease quantity in the product dialog before Add/Buy.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:261-337 — `ProductScreen` is a StatelessWidget with no qty stepper and no dialog; only 'Order this product'→`onCheckout`. 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no product dialog/qty stepper in app; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:261-337 (ProductScreen has no stepper).

### PR-ec-qty-inc

PR-ec-qty-inc
- **Interaction ID**: PR-ec-qty-inc
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5403 (`PR_dlgProduct` '+'); 'product'→`PR_screenProduct`.
- **Intended user action**: Increase quantity in the product dialog before Add/Buy.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:261-337 — `ProductScreen` has no qty stepper/dialog; 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no product dialog/qty stepper; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:261-337.

### PR-ec-remove

PR-ec-remove
- **Interaction ID**: PR-ec-remove
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8571 (`PR_ecCartRows` 'Remove'); 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Remove a line from the cart.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:988-1040 — `CheckoutScreen` renders per-product qty +/- only; no 'Remove' row button, no cart list. 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no cart row / Remove control; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:988-1040 (CheckoutScreen qty +/- only).

### PR-ec-save-address

PR-ec-save-address
- **Interaction ID**: PR-ec-save-address
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8649 (`PR_screenCheckout` 'Save & continue'); 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Save the delivery address and continue to the bill step.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:963-1070 — `CheckoutScreen` has no address step/fields; single flat screen (product qty + total + Place order). 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no address form; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:963-1070 (CheckoutScreen has no address inputs).

### PR-ec-step

PR-ec-step
- **Interaction ID**: PR-ec-step
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8630/8648/8662/8664/8665/8681 (`PR_screenCheckout` step nav); 'checkout'→`PR_screenCheckout`.
- **Intended user action**: Navigate the checkout wizard (cart → address → bill → pay).
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:981-1067 — `CheckoutScreen` is a single flat ListView with no stepper/steps; no cart/address/bill/pay screens. 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no multi-step checkout; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:981-1067 (single ListView, no step widget).

### PR-edit-profile

PR-edit-profile

1. **ID**: `PR-edit-profile`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6885,4212,4258 → PR_cardActions(st) / PR_openEditProfile(st)`
3. **Intended action**: Open the edit-profile sheet for the principal's own profile.
4. **Frontend impl (file:line)**: `principal_extras.dart:529 (ProfileScreen SectionHead trailing PrActionChip('Edit')) — no onTap`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Edit chip rendered but carries no onTap (PrActionChip onTap null → InkWell inert). No edit-profile sheet/dialog exists (grep: no profile edit form).
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint; no PATCH/PUT /school/profile in api.dart (only GET /school/profile).
9. **Validation/error**: None — chip inert.
10. **Final classification + evidence**: **DEAD-BUTTON** — Rendered 'Edit' affordance is a no-op (no onTap, no edit sheet, no profile-update endpoint). Part A listed lowercase `edit-profile` as MISSING; the rendered inert chip at :529 is the concrete evidence here.

### PR-ep-photo

PR-ep-photo

1. **ID**: `PR-ep-photo`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6886,4266 → PR_openEditProfile(st)`
3. **Intended action**: Change the profile photo (1:1 crop).
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no photo-edit control; HeroCard (:533) display-only`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No "change photo" control rendered. Prototype snackbar "Photo replaced (design stub)" (:6886) not ported.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-photo edit affordance in Flutter.


<!-- CHECKPOINT: 18/43 interactions written -->

### PR-force-logout

PR-force-logout

1. **ID**: `PR-force-logout`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7294,8107 → PR_AAA_openUserSheet()`
3. **Intended action**: Force sign-out (revoke active sessions, C61).
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow) — no status-action buttons on rows`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows carry no action buttons (only avatar/name/meta/status pill). No user-sheet, no status-transition control anywhere.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Status action not rendered in Flutter; prototype action inside PR_AAA_openUserSheet (8086) not ported. No user-management write endpoint.

### PR-fstype

PR-fstype
- **Interaction ID**: PR-fstype
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5617 (`PR_renderFieldDialog` type chips); 'formset'→`PR_screenFormset`.
- **Intended user action**: Pick the custom field type in the dialog.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1105-1143 — `FormsetScreen` renders a static field list (`_fieldsFor` :1155-1173) with 'Edit' `PrActionChip` no onTap (:1137); no field dialog, no toggles, no custom-field CRUD. Only the list read is live (`api.forms()` :1093).
- **Backend endpoint**: none — no api.dart form-create/update method (GET /forms read-only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the field dialog / custom-field CRUD (form-set is read-only + hardcoded list); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:1137 ('Edit' chip no onTap) and :1155-1173 (hardcoded fields).

### PR-grant-delegation

PR-grant-delegation

1. **ID**: `PR-grant-delegation`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6561,6577,6544 → PR_openDelegations()`
3. **Intended action**: Grant an approval delegation to a Vice Principal (C88/C89).
4. **Frontend impl (file:line)**: `principal_data.dart:21-22 (static const `delegation` string) + principal_ops.dart:267 (display only)`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Delegation exists only as a static display string ("Proof approval delegated to Ms. S. Iyer (Vice Principal)"). No grant/revoke control. (ABAC `delegation` row in principal_access.dart:80 is a design-preview toggle, not a grant.)
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No delegation grant control; no delegation grant/revoke API.

### PR-mark-received

PR-mark-received
- **Interaction ID**: PR-mark-received
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:4222 (`PR_cardActions` 'Mark Received', stage 7); proof/ID-card journey screen.
- **Intended user action**: Confirm full/partial receipt of cards at school (C26).
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_ops.dart:713-722 — `DeliveryScreen` 'Confirm receipt' `onTap: () {}` (no-op); 'Report' also no-op (:717). The shipments LIST is live (`clientShipments` :629, GET /client/shipments).
- **Backend endpoint**: none — no client receipt-ack endpoint (delivery is vendor-only: POST /orders/:id/dispatch + GET shipments); api.dart has no ack method.
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/delivery/* — vendor dispatch only; no client ack service.
- **Database operation**: shipments table (received_qty) — not updated by app.
- **Authentication & authorization**: `@RequireScope('client')` for GET /client/shipments (commerce.controller.ts:31-32); no ack route.
- **Validation & error handling**: none for the ack (no endpoint).
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_ops.dart:719 (`onTap: () {}`). Card-journey Mark Received (per-student stage 7) is absent; the shipment-level 'Confirm receipt' is a no-op.

### PR-mgr-sign

PR-mgr-sign

1. **ID**: `PR-mgr-sign`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4872,4887,6953 → PR_managerSignBlock(st) / PR_openManagerSign()`
3. **Intended action**: Add the manager's (delegated approver) signature to the profile.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no manager-sign block`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No manager signature block rendered.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No manager-sign block in Flutter.

### PR-mgr-sign-rm

PR-mgr-sign-rm

1. **ID**: `PR-mgr-sign-rm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4878,6954 → PR_managerSignBlock(st)`
3. **Intended action**: Remove the manager's signature.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no manager-sign block`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No manager-sign block → no remove.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No manager-sign block/remove in Flutter.


<!-- CHECKPOINT: 27/43 interactions written -->

### PR-ns-addmore

PR-ns-addmore
- **Interaction ID**: PR-ns-addmore
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5810 (`PR_screenNewStudent` 'Add & next'); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Save and add another student in bulk-entry mode.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-clearfile

PR-ns-clearfile
- **Interaction ID**: PR-ns-clearfile
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5755 (`PR_nsBulkCard` Clear); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Clear the imported rows / file.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-delrow

PR-ns-delrow
- **Interaction ID**: PR-ns-delrow
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5749 (`PR_nsBulkCard` delete row); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Remove a row from the bulk import table.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-file

PR-ns-file
- **Interaction ID**: PR-ns-file
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5739-5740 (`PR_nsBulkCard` CSV/Excel upload); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Upload a CSV/Excel file for bulk import.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-import

PR-ns-import
- **Interaction ID**: PR-ns-import
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5756 (`PR_nsBulkCard` Import N students); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Import the validated rows into the school record.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-mode

PR-ns-mode
- **Interaction ID**: PR-ns-mode
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5769 (`PR_screenNewStudent` mode chip); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Toggle between Single Student and Multiple Entries mode.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ns-save

PR-ns-save
- **Interaction ID**: PR-ns-save
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5809-5810 (`PR_screenNewStudent` 'Save student' / 'Done'); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Save the new student to the school record.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:141-148 — `NewStudentScreen._submit()` calls `widget.api.createStudent({...})` then success SnackBar (:150-153) and `onDone()` (:153). Wired.
- **Backend endpoint**: `createStudent` → `POST /school/students` (api.dart:284-285).
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/school/school-data.service.ts:161-183 — `createStudent` inserts with `client_id` from the caller's token claim; `profile` jsonb holds gender/guardian/bloodGroup; unique admission_no → 409.
- **Database operation**: INSERT INTO students (client_id, admission_no, full_name, roll_no, profile) (school-data.service.ts:170-175).
- **Authentication & authorization**: `@RequireScope('client')` (school-data.controller.ts:68-70); tenant via `resolveClient(user)` (school-data.service.ts:162-163).
- **Validation & error handling**: Manual validation in service: 400 VALIDATION (admissionNo+fullName required, :164-166), 404 NO_CLIENT_SCOPE (:163), 409 ADMISSION_TAKEN (:178-179). DTO is a TS interface (school-data.service.ts:859-866), no class-validator decorators.
- **Final classification + evidence**: **LIVE** — real endpoint wired; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:141 (`await widget.api.createStudent(...)`) + api.dart:284-285 + school-data.controller.ts:68-72.

### PR-ns-template

PR-ns-template
- **Interaction ID**: PR-ns-template
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:5742 (`PR_nsBulkCard` Download template); 'newstudent'→`PR_screenNewStudent`.
- **Intended user action**: Download the bulk-import template.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253 — `NewStudentScreen` is a SINGLE-add form only (name/class/guardian/blood/phone/gender + `createStudent`). No bulk card, no mode toggle, no file/import/template/row controls.
- **Backend endpoint**: none — no api.dart bulk-import method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks the bulk-import flow (single-add form only); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_forms.dart:108-253.

### PR-ofilter

PR-ofilter

1. **ID**: `PR-ofilter`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7330,8221,8208 → PR_screenPurchase()`
3. **Intended action**: Filter the purchase-order list (status / vendor / date).
4. **Frontend impl (file:line)**: `principal_vorder.dart:423-433 (PurchaseScreen → _VOrderScreen) — no filter control`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: PurchaseScreen renders `_purchase` sample rows via the generic _VOrderScreen table with only View/Download chips (inert); no filter chips/dropdown.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No order filter control in Flutter PurchaseScreen.

### PR-open-order

PR-open-order
- **Interaction ID**: PR-open-order
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8234 (`PR_screenPurchase` order card → open sheet); 'purchase'→`PR_screenPurchase`.
- **Intended user action**: Open an order's detail sheet.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:423-432 — `PurchaseScreen` `_VOrderScreen` rows render 'View' action `PrActionChip` with NO `onTap` (:130, actions:431); sample `_purchase` data (:46). 0 `api.` calls.
- **Backend endpoint**: none (orders read is `GET /client/orders` via api.dart:447, used by `OrdersScreen` :415 — but PurchaseScreen itself is sample).
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/commerce/commerce.service.ts (orders read) — not the surface reached by PurchaseScreen.
- **Database operation**: print_orders/projects (read) — not reached by PurchaseScreen.
- **Authentication & authorization**: `@RequireScope('client')` (commerce.controller.ts:17-18) — only for the live OrdersScreen, not PurchaseScreen.
- **Validation & error handling**: none on PurchaseScreen.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:130 ('View' chip no onTap; actions :431).

### PR-open-request

PR-open-request
- **Interaction ID**: PR-open-request
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8459 (`PR_screenRequests` request row → open sheet); 'requests'→`PR_screenRequests`.
- **Intended user action**: Open a request's detail sheet.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:693-694 — `_RequestsScreenWrap` rows render 'Open' `PrActionChip` with NO `onTap`. 0 `api.` calls.
- **Backend endpoint**: none (quotes read is `GET /client/quotes` via api.dart:450, used by `QuotesScreen` :792 — but RequestsScreen uses sample `_quotes`).
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/commerce/commerce.service.ts (quotes read) — not the surface reached by RequestsScreen.
- **Database operation**: quotes/projects (read) — not reached by RequestsScreen.
- **Authentication & authorization**: `@RequireScope('client')` (commerce.controller.ts:24-25) — only for the live QuotesScreen.
- **Validation & error handling**: none on RequestsScreen.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:694 ('Open' chip no onTap).

### PR-open-user

PR-open-user

1. **ID**: `PR-open-user`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7190,8086,7935 → PR_screenAccessUsers() / PR_AAA_openUserSheet()`
3. **Intended action**: Open a user's detail sheet (access section + status actions).
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow SectionCard) — static row, no InkWell/onTap`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows render avatar/name/role·empID·campus/status pill only; tapping does nothing. No user sheet/dialog anywhere (grep: no openUserSheet).
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No user-detail sheet in Flutter; rows inert. Prototype PR_AAA_openUserSheet (8086) not ported; no user-management endpoint.


<!-- CHECKPOINT: 9/43 interactions written -->

### PR-pay-init

PR-pay-init
- **Interaction ID**: PR-pay-init
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8366 (`PR_screenInvoice` 'Pay now'); 'invoice'→`PR_screenInvoice`.
- **Intended user action**: Initiate payment of an outstanding invoice.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:616 — `InvoiceScreen` 'Pay now' `onTap: () {}` (no-op); also `_InvoicesWrap` 'Pay' `onTap: () {}` (:564). 0 `api.` calls.
- **Backend endpoint**: Backend EXISTS: `POST /client/payments/initiate` — api.dart has NO method for it (no clientPayments/initiate; see commerce reads :444-465).
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/finance/finance.service.ts (initiatePaymentForClient) — present but unwired.
- **Database operation**: payments table (invoice_id, status pending→successful only via webhook) — not reached by app.
- **Authentication & authorization**: `@RequireScope('client')` (finance.controller.ts:49-52); tenant via token client claim.
- **Validation & error handling**: `ClientInitiatePaymentDto` (class-validator) + HTTP 201 (finance.controller.ts:49-51).
- **Final classification + evidence**: **DEAD-BUTTON** — app button is a no-op while the real endpoint exists unwired; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:616 (`onTap: () {}`); api.dart exposes no payment method (only GET reads :447-465).

### PR-profile-correction

PR-profile-correction

1. **ID**: `PR-profile-correction`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4932,6958,4798 → screenProfile() / PR_profileRequestCorrection()`
3. **Intended action**: Open the "request profile correction" flow.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no correction affordance`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: ProfileScreen renders Personal/Employment PrKvTables + Account actions + C5 banner. No "request correction" control. (The "Correction request pending" block at principal_ops.dart:265 is the proof/attendance correction queue, not a profile correction.)
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-correction flow in Flutter.

### PR-profile-correction-go

PR-profile-correction-go

1. **ID**: `PR-profile-correction-go`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4798,6958 → PR_profileRequestCorrection()`
3. **Intended action**: Submit the profile-correction request.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no correction flow`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No correction request screen/action; no profile-correction endpoint.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-correction submit; no endpoint.

### PR-profile-lock

PR-profile-lock

1. **ID**: `PR-profile-lock`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4942,6955 → screenProfile() / PR_lockProfile()`
3. **Intended action**: Lock the profile (prevent edits without unlock).
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no lock control`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No "Lock profile" affordance; no lock/unlock state in the app.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-lock control or state in Flutter.

### PR-profile-save

PR-profile-save

1. **ID**: `PR-profile-save`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4830,6950 → PR_openProfileEdit() / PR_saveProfileEdit()`
3. **Intended action**: Save the profile edit (and lock).
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no edit form / save`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No profile edit sheet → no save. No PATCH/PUT /school/profile in api.dart.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-edit form/save in Flutter; no profile-update endpoint.

### PR-profile-sign

PR-profile-sign

1. **ID**: `PR-profile-sign`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4781,6951 → PR_profileSignBlock(st) / PR_openProfileSign()`
3. **Intended action**: Add/apply the principal's signature to the profile.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no signature block`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No profile signature block rendered. (Proof sign-off at principal_ops.dart:199-203 is api.signOffProof → POST /school/proofs/:id/sign-off — a different, already-LIVE `approve-proof` interaction, not a profile signature.)
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint (no profile signature API).
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile signature block in Flutter.

### PR-profile-sign-rm

PR-profile-sign-rm

1. **ID**: `PR-profile-sign-rm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4787,6952 → PR_profileSignBlock(st)`
3. **Intended action**: Remove the principal's signature from the profile.
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no signature block`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No signature block → no remove action.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No signature block/remove in Flutter.

### PR-profile-unlock-confirm

PR-profile-unlock-confirm

1. **ID**: `PR-profile-unlock-confirm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:4917,4926,6957 → PR_unlockProfile() / PR_unlockProfileConfirm()`
3. **Intended action**: Confirm the profile unlock (re-auth step-up, C59).
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no lock/unlock state or dialog`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No profile lock state, no unlock dialog.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No unlock flow in Flutter.

### PR-quote-accept

PR-quote-accept
- **Interaction ID**: PR-quote-accept
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8416 (`PR_screenQuote` 'Accept & create PO'); 'quote'→`PR_screenQuote`.
- **Intended user action**: Accept a vendor quote and raise a PO.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:949 — `QuoteScreen` 'Accept' `onTap: () {}` (no-op); screen uses sample `_quotes` (:914). 0 `api.` calls.
- **Backend endpoint**: none — no api.dart accept-quote method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:949 (`onTap: () {}`). Quotes list is live (clientQuotes :792) but the detail Accept is a no-op.

### PR-quote-decline

PR-quote-decline
- **Interaction ID**: PR-quote-decline
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8415 (`PR_screenQuote` 'Decline'); 'quote'→`PR_screenQuote`.
- **Intended user action**: Decline a vendor quote.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:947 — `QuoteScreen` 'Decline' `onTap: () {}` (no-op). 0 `api.` calls.
- **Backend endpoint**: none — no api.dart method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:947 (`onTap: () {}`).

### PR-rbac-toggle

PR-rbac-toggle

1. **ID**: `PR-rbac-toggle`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7196,7993 → PR_screenRBAC()`
3. **Intended action**: Toggle one RBAC permission for one role (grant/revoke a role→permission grant).
4. **Frontend impl (file:line)**: `principal_access.dart:412-417 (_rbacPermRow Switch; local `_rbacOn` map)`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Design-preview only: flips a local `_rbacOn['role:perm']` boolean. Comment :84 "Local toggles (design preview only — enforcement is server-side)"; :342 "Toggling changes the design prototype only". No grant/revoke API exists (148-audit note).
7. **DB op**: NONE (in-memory only)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate; server-side RBAC enforcement stated as future (C28/C61/C62/C66).
9. **Validation/error**: No validation; `locked` perms (perm_delete, rbac_edit≠principal) render Switch disabled (onChanged:null).
10. **Final classification + evidence**: **DEAD-BUTTON** — Rendered switch that flips local UI state only — no persist, no endpoint (no RBAC grant/revoke API).

### PR-rc-confirm

PR-rc-confirm

1. **ID**: `PR-rc-confirm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6917,4288,4279 → PR_openReceiveDialog(st)`
3. **Intended action**: Confirm receipt of a delivered order (acknowledge delivery, C26).
4. **Frontend impl (file:line)**: `principal_ops.dart:719 (delivery card "Confirm receipt" PrButton onTap:(){})`
5. **Backend endpoint**: NONE — no delivery-ack endpoint wired (prototype cites POST /api/client/delivery/acknowledge C26; no such call in api.dart)
6. **Service/business logic**: No-op: onTap:(){} — no dialog, no API. Delivery rows come from sample/live shipment data (read-only).
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **DEAD-BUTTON** — Rendered "Confirm receipt" button is a no-op (no dialog, no API call); no delivery-acknowledge endpoint wired.

### PR-reactivate-user

PR-reactivate-user

1. **ID**: `PR-reactivate-user`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7322,8113 → PR_AAA_openUserSheet()`
3. **Intended action**: Request reactivation of a deactivated user.
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow) — no status-action buttons on rows`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows carry no action buttons (only avatar/name/meta/status pill). No user-sheet, no status-transition control anywhere.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Status action not rendered in Flutter; prototype action inside PR_AAA_openUserSheet (8086) not ported. No user-management write endpoint.

### PR-reject-confirm

PR-reject-confirm

1. **ID**: `PR-reject-confirm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7385,7387,6566 → handleAction / PR_rejectDialog`
3. **Intended action**: Confirm rejection of a request (two-step reject).
4. **Frontend impl (file:line)**: `principal_ops.dart:873 (ReprintsScreen "Reject" PrButton onTap:(){})`
5. **Backend endpoint**: NONE — no reject endpoint (cf. principal_ops.dart:380 "Request changes is omitted: no reject/revision endpoint exists yet")
6. **Service/business logic**: No-op: onTap:(){} — no confirm dialog, no API. (Prototype's PR_rejectDialog at :7385 opens a confirm; the Flutter Reject button is a direct no-op.)
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **DEAD-BUTTON** — Rendered "Reject" button is a no-op; no reject endpoint exists.


<!-- CHECKPOINT: 43/43 interactions written -->

### PR-reject-request

PR-reject-request
- **Interaction ID**: PR-reject-request
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8488 (`PR_AAA_openRequestSheet` 'Reject'); 'requests'→`PR_screenRequests`.
- **Intended user action**: Reject a school order request.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:639-704 — no reject control; sample rows with no-op Quote/Open chips (:693-694). 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no request reject flow; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:693-694.

### PR-restore-user

PR-restore-user

1. **ID**: `PR-restore-user`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7308,8110 → PR_AAA_openUserSheet()`
3. **Intended action**: Restore access of a restricted user.
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow) — no status-action buttons on rows`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows carry no action buttons (only avatar/name/meta/status pill). No user-sheet, no status-transition control anywhere.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Status action not rendered in Flutter; prototype action inside PR_AAA_openUserSheet (8086) not ported. No user-management write endpoint.

### PR-restrict-user

PR-restrict-user

1. **ID**: `PR-restrict-user`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7301,8108 → PR_AAA_openUserSheet()`
3. **Intended action**: Restrict a user's access (session revoke, C61/C62).
4. **Frontend impl (file:line)**: `principal_access.dart:298-332 (_userRow) — no status-action buttons on rows`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: User rows carry no action buttons (only avatar/name/meta/status pill). No user-sheet, no status-transition control anywhere.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Status action not rendered in Flutter; prototype action inside PR_AAA_openUserSheet (8086) not ported. No user-management write endpoint.

### PR-revoke-delegation

PR-revoke-delegation

1. **ID**: `PR-revoke-delegation`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6550,6589,6544 → PR_openDelegations()`
3. **Intended action**: Revoke an existing approval delegation.
4. **Frontend impl (file:line)**: `principal_data.dart:21-22 (static const) + principal_ops.dart:267 (display only)`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Delegation is a static display string; no revoke control. No delegation grant/revoke API.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No delegation revoke control; no delegation API.

### PR-rfilter

PR-rfilter

1. **ID**: `PR-rfilter`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7363,8449,8438 → PR_screenRequests()`
3. **Intended action**: Filter the school-request list (status / vendor).
4. **Frontend impl (file:line)**: `principal_vorder.dart:639-704 (RequestsScreen) — no filter control`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: RequestsScreen renders `_quotes` sample rows with inert Quote/Open chips (:693-694); no filter chips.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No request filter control in Flutter RequestsScreen.

### PR-save-edit

PR-save-edit

1. **ID**: `PR-save-edit`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:6887,4275,4258 → PR_openEditProfile(st)`
3. **Intended action**: Save the edit-profile sheet ("Save & send for verification").
4. **Frontend impl (file:line)**: `principal_extras.dart:526-586 (ProfileScreen) — no edit sheet / save action`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No edit-profile sheet → no save. No PATCH/PUT /school/profile in api.dart.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — No profile-edit save in Flutter; no profile-update endpoint.

### PR-send-print

PR-send-print
- **Interaction ID**: PR-send-print
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:4219 (`PR_cardActions` 'Send Print', stage 3); proof/ID-card journey screen (PR_stuScreenProofs family).
- **Intended user action**: Send the card batch to print (two events: Sent for Print · Printing Started).
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_extras.dart:405-463 — `StudentDetailScreen` (the 'student' record screen) is UI-only on a hardcoded `s` map, accepts `api` but 0 `widget.api.` calls; no Send-to-Print button. Only sample timeline events 'Sent for Print'/'Printing Started' exist in 03_SOURCE_CODE/mobile/lib/principal/principal_roster.dart:205-206.
- **Backend endpoint**: none — no api.dart send-to-print method (proof sign-off single only).
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — no send-print action anywhere in the app; evidence 03_SOURCE_CODE/mobile/lib/principal/principal_extras.dart:405-463 (UI-only sample record) and 03_SOURCE_CODE/mobile/lib/principal/principal_roster.dart:205-206 (sample timeline events only).

### PR-stu-confirm

PR-stu-confirm
- **Interaction ID**: PR-stu-confirm
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2347 (`PR_stuScreenApproval` confirm); studio sub-step.
- **Intended user action**: Confirm the proof/version approval.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-cr-reason

PR-stu-cr-reason
- **Interaction ID**: PR-stu-cr-reason
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2381 (`PR_stuScreenChanges` reason); studio sub-step.
- **Intended user action**: Enter the change-request reason.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-cr-type

PR-stu-cr-type
- **Interaction ID**: PR-stu-cr-type
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2378 (`PR_stuScreenChanges` cr type); studio sub-step.
- **Intended user action**: Set the change-request type.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-del-rule

PR-stu-del-rule
- **Interaction ID**: PR-stu-del-rule
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2240 (`PR_stuScreenRules` delete rule); studio sub-step.
- **Intended user action**: Delete an assignment rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-draft-design

PR-stu-draft-design
- **Interaction ID**: PR-stu-draft-design
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2226 (`PR_stuScreenRules` draft design); studio sub-step.
- **Intended user action**: Pick the design being drafted in a rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-draft-field

PR-stu-draft-field
- **Interaction ID**: PR-stu-draft-field
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2228 (`PR_stuScreenRules` draft field); studio sub-step.
- **Intended user action**: Pick the field for a rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-draft-op

PR-stu-draft-op
- **Interaction ID**: PR-stu-draft-op
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2230 (`PR_stuScreenRules` draft op); studio sub-step.
- **Intended user action**: Pick the operator for a rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-draft-value

PR-stu-draft-value
- **Interaction ID**: PR-stu-draft-value
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2199 (`PR_stuDraftValues`); studio sub-step.
- **Intended user action**: Set the value for a rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-lock

PR-stu-lock
- **Interaction ID**: PR-stu-lock
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2357 (`PR_stuScreenApproval` lock); studio sub-step.
- **Intended user action**: Lock the authoritative project version.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-proof-pick

PR-stu-proof-pick
- **Interaction ID**: PR-stu-proof-pick
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2315 (`PR_stuScreenProofs` pick proof); studio sub-step.
- **Intended user action**: Pick a proof to review.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-proof-review

PR-stu-proof-review
- **Interaction ID**: PR-stu-proof-review
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2330 (`PR_stuScreenProofs` review); studio sub-step.
- **Intended user action**: Review proof details/mapping.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-proof-search

PR-stu-proof-search
- **Interaction ID**: PR-stu-proof-search
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2323 (`PR_stuScreenProofs` search); studio sub-step.
- **Intended user action**: Search proofs.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-save-rule

PR-stu-save-rule
- **Interaction ID**: PR-stu-save-rule
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2233 (`PR_stuScreenRules` save rule); studio sub-step.
- **Intended user action**: Save a drafted assignment rule.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-select-project

PR-stu-select-project
- **Interaction ID**: PR-stu-select-project
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2070 (`PR_stuScreenProjects` 'Select project' / 'Continue to designs'); studio sub-step.
- **Intended user action**: Select a project (or continue to the designs step).
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:147-148 — project card `PrActionChip(selected ? 'Continue to designs →' : 'Select project', icon: ...)` with NO `onTap`. 0 `api.` calls.
- **Backend endpoint**: none.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:147-148 (PrActionChip with no onTap; sample `_projects` :35-51).

### PR-stu-step

PR-stu-step
- **Interaction ID**: PR-stu-step
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2000/2099-2100/2189-2190/2249-2250/2276-2277/2304-2305/2334-2335/2361-2362/2386-2387/2402 (`PR_stuSubNav` + `PR_stuScreen*` step chips); 'studio'→`PR_screenStudio`.
- **Intended user action**: Navigate the studio step navigator (projects/designs/instances/rules/allocation/validation/proofs/approval/changes/history).
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:71-81 — `StudioScreen` step `ChoiceChip`s `onSelected: (_) => setState(() => _step = i)` (works, local state). 0 `api.` calls (screen has no api param, :13-17). Non-projects steps render a placeholder 'open in Design Studio (web console)' (:153-175).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: 03_SOURCE_CODE/backend/src/modules/design/design.service.ts — full wizard is web-console only; not wired to mobile.
- **Database operation**: none (mobile studio shows no live data).
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **HONEST-SAMPLE** — step navigator works but the steps it reaches are sample/placeholder — the app labels the wizard as deferred ('open in Design Studio (web console)', :163) and shows 3 hardcoded sample projects (:35-51). Evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:71-81.

### PR-stu-submit-cr

PR-stu-submit-cr
- **Interaction ID**: PR-stu-submit-cr
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2382 (`PR_stuScreenChanges` submit); studio sub-step.
- **Intended user action**: Submit the change request.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-stu-toggle-design

PR-stu-toggle-design
- **Interaction ID**: PR-stu-toggle-design
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:2088 (`PR_stuScreenDesigns` 'Select'); studio sub-step.
- **Intended user action**: Select a design in the design library.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175 — the step renders a placeholder card ('open in Design Studio (web console)'); no control for this interaction exists in the app. 0 `api.` calls (no api param, :13-17).
- **Backend endpoint**: none — no api.dart studio method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **MISSING** — app lacks this workflow control (studio step is a placeholder); evidence 03_SOURCE_CODE/mobile/lib/principal/principal_studio.dart:153-175.

### PR-submit-draft

PR-submit-draft

1. **ID**: `PR-submit-draft`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7352,8300,8280 → PR_AAA_openOrderSheet(o)`
3. **Intended action**: Submit a draft order ("Submit order").
4. **Frontend impl (file:line)**: `principal_vorder.dart:1059-1064 (CheckoutScreen "Place order" → SnackBar "Order placed (C77).")`
5. **Backend endpoint**: NONE — no order POST; commerce is read-only
6. **Service/business logic**: Fake success: SnackBar only. No order-submit endpoint (GET /client/orders is read-only; no POST /client/orders).
7. **DB op**: NONE (no write; no persist)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **DEAD-BUTTON** — Submit action shows a fake-success SnackBar with no API call → not LIVE; no order-write endpoint exists.

### PR-submit-request

PR-submit-request
- **Interaction ID**: PR-submit-request
- **Prototype file+screen**: 02_DESIGN/Mobile_Design/principal_app_prototype.html:8528 (`PR_screenNewRequest` 'Submit order request'); 'newrequest'→`PR_screenNewRequest`.
- **Intended user action**: Submit a new order request to a vendor.
- **Frontend implementation**: 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:761-763 — `NewRequestScreen` 'Send request' `onTap: () => SnackBar('Request sent (C77).')` (fake-success); screen has NO `api` param. 0 `api.` calls.
- **Backend endpoint**: none — no api.dart create-request method.
- **Backend service/business logic**: n/a.
- **Database operation**: none.
- **Authentication & authorization**: n/a.
- **Validation & error handling**: n/a.
- **Final classification + evidence**: **DEAD-BUTTON** — evidence 03_SOURCE_CODE/mobile/lib/principal/principal_vorder.dart:761-763 (fake-success SnackBar, no API call).

### PR-ufilter

PR-ufilter

1. **ID**: `PR-ufilter`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7188,7940,7935 → PR_screenAccessUsers()`
3. **Intended action**: Filter the user list by status (All / Active / Restricted / Deactivated).
4. **Frontend impl (file:line)**: `principal_access.dart:252-259 (status ChoiceChips → setState(_filter)); filter applied :99-111`
5. **Backend endpoint**: NONE (filters honest sample data)
6. **Service/business logic**: Local `_filter` filters the honest sample `_users` array (:33-42, prototype sample set). No user-management endpoint.
7. **DB op**: NONE (read-only over sample; no endpoint)
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint → no @RequireScope gate.
9. **Validation/error**: None.
10. **Final classification + evidence**: **SHARED-CONTROL** — Filter-chip control over the screen's honest sample user set; no API (matches Part A `filter` = SHARED-CONTROL).


<!-- CHECKPOINT: 36/43 interactions written -->

### PR-user-perm

PR-user-perm

1. **ID**: `PR-user-perm`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7223,8050 → PR_AAA_userAccessSection(u)`
3. **Intended action**: View/toggle a specific user's permission grants.
4. **Frontend impl (file:line)**: `principal_access.dart:232-332 (Users tab) — no per-user permission section`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: Users tab shows only status; no user-permission matrix rendered.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Per-user permission section (prototype PR_AAA_userAccessSection 8038) not ported.

### PR-user-pol

PR-user-pol

1. **ID**: `PR-user-pol`
2. **Prototype file+screen**: `02_DESIGN/Mobile_Design/principal_app_prototype.html:7240,8065 → PR_AAA_userAccessSection(u)`
3. **Intended action**: View/toggle a specific user's ABAC policy overrides.
4. **Frontend impl (file:line)**: `principal_access.dart:232-332 (Users tab) — no per-user policy section`
5. **Backend endpoint**: NONE — no such endpoint in the backend surface (api.dart; Part A backend_surface.json)
6. **Service/business logic**: No per-user policy section rendered.
7. **DB op**: NONE
8. **Auth/authz (@RequireScope + resolveClient)**: No endpoint.
9. **Validation/error**: None.
10. **Final classification + evidence**: **MISSING** — Per-user ABAC policy section not ported.


---

## 4. Reconciled full-scope inventory (all 246)

| # | Interaction | Area | Classification |
|---|---|---|---|
| 1 | `PR-abac-toggle` | Miscellaneous | **DEAD-BUTTON** |
| 2 | `PR-addfield` | Miscellaneous | **DEAD-BUTTON** |
| 3 | `PR-cart-dec` | Miscellaneous | **DEAD-BUTTON** |
| 4 | `PR-cart-inc` | Miscellaneous | **DEAD-BUTTON** |
| 5 | `PR-download-po` | Miscellaneous | **DEAD-BUTTON** |
| 6 | `PR-ec-dec` | Miscellaneous | **DEAD-BUTTON** |
| 7 | `PR-ec-inc` | Miscellaneous | **DEAD-BUTTON** |
| 8 | `PR-ec-pay` | Previously audited (148) | **DEAD-BUTTON** |
| 9 | `PR-ec-place` | Previously audited (148) | **DEAD-BUTTON** |
| 10 | `PR-edit-profile` | Miscellaneous | **DEAD-BUTTON** |
| 11 | `PR-mark-received` | Miscellaneous | **DEAD-BUTTON** |
| 12 | `PR-open-order` | Miscellaneous | **DEAD-BUTTON** |
| 13 | `PR-open-request` | Miscellaneous | **DEAD-BUTTON** |
| 14 | `PR-pay-init` | Miscellaneous | **DEAD-BUTTON** |
| 15 | `PR-quote-accept` | Miscellaneous | **DEAD-BUTTON** |
| 16 | `PR-quote-decline` | Miscellaneous | **DEAD-BUTTON** |
| 17 | `PR-rbac-toggle` | Miscellaneous | **DEAD-BUTTON** |
| 18 | `PR-rc-confirm` | Miscellaneous | **DEAD-BUTTON** |
| 19 | `PR-reject-confirm` | Miscellaneous | **DEAD-BUTTON** |
| 20 | `PR-stu-select-project` | Miscellaneous | **DEAD-BUTTON** |
| 21 | `PR-submit-draft` | Miscellaneous | **DEAD-BUTTON** |
| 22 | `PR-submit-request` | Miscellaneous | **DEAD-BUTTON** |
| 23 | `ack-delivery` | Previously audited (148) | **DEAD-BUTTON** |
| 24 | `approve-reprint` | Previously audited (148) | **DEAD-BUTTON** |
| 25 | `assign-class` | Previously audited (148) | **DEAD-BUTTON** |
| 26 | `assign-role` | Previously audited (148) | **DEAD-BUTTON** |
| 27 | `assign-subject` | Previously audited (148) | **DEAD-BUTTON** |
| 28 | `export-reports` | Previously audited (148) | **DEAD-BUTTON** |
| 29 | `fs-add` | Previously audited (148) | **DEAD-BUTTON** |
| 30 | `fs-on` | Previously audited (148) | **DEAD-BUTTON** |
| 31 | `fs-req` | Previously audited (148) | **DEAD-BUTTON** |
| 32 | `logout` | Previously audited (148) | **DEAD-BUTTON** |
| 33 | `notifications` | Previously audited (148) | **DEAD-BUTTON** |
| 34 | `pa-open` | Previously audited (148) | **DEAD-BUTTON** |
| 35 | `pa-send` | Previously audited (148) | **DEAD-BUTTON** |
| 36 | `raise-complaint` | Previously audited (148) | **DEAD-BUTTON** |
| 37 | `reject-reprint` | Previously audited (148) | **DEAD-BUTTON** |
| 38 | `save-vcard-fee` | Previously audited (148) | **DEAD-BUTTON** |
| 39 | `PR-stu-step` | Miscellaneous | **HONEST-SAMPLE** |
| 40 | `assign-route` | Previously audited (148) | **HONEST-SAMPLE** |
| 41 | `assign-vehicle` | Previously audited (148) | **HONEST-SAMPLE** |
| 42 | `set-class-teacher` | Previously audited (148) | **HONEST-SAMPLE** |
| 43 | `signup` | Previously audited (148) | **HONEST-SAMPLE** |
| 44 | `transport-students` | Previously audited (148) | **HONEST-SAMPLE** |
| 45 | `view-trips` | Previously audited (148) | **HONEST-SAMPLE** |
| 46 | `PR-ns-save` | Miscellaneous | **LIVE** |
| 47 | `add-staff` | Previously audited (148) | **LIVE** |
| 48 | `add-student` | Previously audited (148) | **LIVE** |
| 49 | `add-teacher` | Previously audited (148) | **LIVE** |
| 50 | `addclass-arm` | Previously audited (148) | **LIVE** |
| 51 | `addclass-delete` | Previously audited (148) | **LIVE** |
| 52 | `addclass-edit` | Previously audited (148) | **LIVE** |
| 53 | `addclass-save` | Previously audited (148) | **LIVE** |
| 54 | `approve-proof` | Previously audited (148) | **LIVE** |
| 55 | `close-complaint` | Previously audited (148) | **LIVE** |
| 56 | `escalate-complaint` | Previously audited (148) | **LIVE** |
| 57 | `forgot` | Previously audited (148) | **LIVE** |
| 58 | `forgot-check` | Previously audited (148) | **LIVE** |
| 59 | `goto-addclass` | Previously audited (148) | **LIVE** |
| 60 | `login` | Previously audited (148) | **LIVE** |
| 61 | `mark-all-read` | Previously audited (148) | **LIVE** |
| 62 | `nm-save` | Previously audited (148) | **LIVE** |
| 63 | `open-quick` | Previously audited (148) | **LIVE** |
| 64 | `override-att` | Previously audited (148) | **LIVE** |
| 65 | `pa-order` | Previously audited (148) | **LIVE** |
| 66 | `proof-history` | Previously audited (148) | **LIVE** |
| 67 | `qa` | Previously audited (148) | **LIVE** |
| 68 | `qrpng` | Previously audited (148) | **LIVE** |
| 69 | `qrsvg` | Previously audited (148) | **LIVE** |
| 70 | `reset-done` | Previously audited (148) | **LIVE** |
| 71 | `save-override` | Previously audited (148) | **LIVE** |
| 72 | `snap-drill` | Previously audited (148) | **LIVE** |
| 73 | `soc-consent` | Previously audited (148) | **LIVE** |
| 74 | `soc-feed` | Previously audited (148) | **LIVE** |
| 75 | `soc-reel` | Previously audited (148) | **LIVE** |
| 76 | `soc-share` | Previously audited (148) | **LIVE** |
| 77 | `soc-story` | Previously audited (148) | **LIVE** |
| 78 | `submit-notice` | Previously audited (148) | **LIVE** |
| 79 | `submit-student` | Previously audited (148) | **LIVE** |
| 80 | `verify-otp` | Previously audited (148) | **LIVE** |
| 81 | `view-driver` | Previously audited (148) | **LIVE** |
| 82 | `view-gps` | Previously audited (148) | **LIVE** |
| 83 | `PR-approve-request` | Miscellaneous | **MISSING** |
| 84 | `PR-cf-add` | Miscellaneous | **MISSING** |
| 85 | `PR-cf-del` | Miscellaneous | **MISSING** |
| 86 | `PR-cf-fon` | Miscellaneous | **MISSING** |
| 87 | `PR-cf-freq` | Miscellaneous | **MISSING** |
| 88 | `PR-cf-optadd` | Miscellaneous | **MISSING** |
| 89 | `PR-cf-optdel` | Miscellaneous | **MISSING** |
| 90 | `PR-cf-req` | Miscellaneous | **MISSING** |
| 91 | `PR-cf-vis` | Miscellaneous | **MISSING** |
| 92 | `PR-clear-ufilters` | Miscellaneous | **MISSING** |
| 93 | `PR-cr-cancel` | Miscellaneous | **MISSING** |
| 94 | `PR-cr-new` | Miscellaneous | **MISSING** |
| 95 | `PR-cr-open` | Miscellaneous | **MISSING** |
| 96 | `PR-cr-perm` | Miscellaneous | **MISSING** |
| 97 | `PR-cr-save` | Miscellaneous | **MISSING** |
| 98 | `PR-cws-filter` | Miscellaneous | **MISSING** |
| 99 | `PR-deactivate-user` | Miscellaneous | **MISSING** |
| 100 | `PR-ec-add` | Miscellaneous | **MISSING** |
| 101 | `PR-ec-buynow` | Miscellaneous | **MISSING** |
| 102 | `PR-ec-qty-dec` | Miscellaneous | **MISSING** |
| 103 | `PR-ec-qty-inc` | Miscellaneous | **MISSING** |
| 104 | `PR-ec-remove` | Miscellaneous | **MISSING** |
| 105 | `PR-ec-save-address` | Miscellaneous | **MISSING** |
| 106 | `PR-ec-step` | Miscellaneous | **MISSING** |
| 107 | `PR-ep-photo` | Miscellaneous | **MISSING** |
| 108 | `PR-force-logout` | Miscellaneous | **MISSING** |
| 109 | `PR-fstype` | Miscellaneous | **MISSING** |
| 110 | `PR-grant-delegation` | Miscellaneous | **MISSING** |
| 111 | `PR-mgr-sign` | Miscellaneous | **MISSING** |
| 112 | `PR-mgr-sign-rm` | Miscellaneous | **MISSING** |
| 113 | `PR-ns-addmore` | Miscellaneous | **MISSING** |
| 114 | `PR-ns-clearfile` | Miscellaneous | **MISSING** |
| 115 | `PR-ns-delrow` | Miscellaneous | **MISSING** |
| 116 | `PR-ns-file` | Miscellaneous | **MISSING** |
| 117 | `PR-ns-import` | Miscellaneous | **MISSING** |
| 118 | `PR-ns-mode` | Miscellaneous | **MISSING** |
| 119 | `PR-ns-template` | Miscellaneous | **MISSING** |
| 120 | `PR-ofilter` | Miscellaneous | **MISSING** |
| 121 | `PR-open-user` | Miscellaneous | **MISSING** |
| 122 | `PR-profile-correction` | Miscellaneous | **MISSING** |
| 123 | `PR-profile-correction-go` | Miscellaneous | **MISSING** |
| 124 | `PR-profile-lock` | Miscellaneous | **MISSING** |
| 125 | `PR-profile-save` | Miscellaneous | **MISSING** |
| 126 | `PR-profile-sign` | Miscellaneous | **MISSING** |
| 127 | `PR-profile-sign-rm` | Miscellaneous | **MISSING** |
| 128 | `PR-profile-unlock-confirm` | Miscellaneous | **MISSING** |
| 129 | `PR-reactivate-user` | Miscellaneous | **MISSING** |
| 130 | `PR-reject-request` | Miscellaneous | **MISSING** |
| 131 | `PR-restore-user` | Miscellaneous | **MISSING** |
| 132 | `PR-restrict-user` | Miscellaneous | **MISSING** |
| 133 | `PR-revoke-delegation` | Miscellaneous | **MISSING** |
| 134 | `PR-rfilter` | Miscellaneous | **MISSING** |
| 135 | `PR-save-edit` | Miscellaneous | **MISSING** |
| 136 | `PR-send-print` | Miscellaneous | **MISSING** |
| 137 | `PR-stu-confirm` | Miscellaneous | **MISSING** |
| 138 | `PR-stu-cr-reason` | Miscellaneous | **MISSING** |
| 139 | `PR-stu-cr-type` | Miscellaneous | **MISSING** |
| 140 | `PR-stu-del-rule` | Miscellaneous | **MISSING** |
| 141 | `PR-stu-draft-design` | Miscellaneous | **MISSING** |
| 142 | `PR-stu-draft-field` | Miscellaneous | **MISSING** |
| 143 | `PR-stu-draft-op` | Miscellaneous | **MISSING** |
| 144 | `PR-stu-draft-value` | Miscellaneous | **MISSING** |
| 145 | `PR-stu-lock` | Miscellaneous | **MISSING** |
| 146 | `PR-stu-proof-pick` | Miscellaneous | **MISSING** |
| 147 | `PR-stu-proof-review` | Miscellaneous | **MISSING** |
| 148 | `PR-stu-proof-search` | Miscellaneous | **MISSING** |
| 149 | `PR-stu-save-rule` | Miscellaneous | **MISSING** |
| 150 | `PR-stu-submit-cr` | Miscellaneous | **MISSING** |
| 151 | `PR-stu-toggle-design` | Miscellaneous | **MISSING** |
| 152 | `PR-user-perm` | Miscellaneous | **MISSING** |
| 153 | `PR-user-pol` | Miscellaneous | **MISSING** |
| 154 | `add-stage` | Previously audited (148) | **MISSING** |
| 155 | `approve-all-reprints` | Previously audited (148) | **MISSING** |
| 156 | `assign-approver` | Previously audited (148) | **MISSING** |
| 157 | `attalert-brand` | Previously audited (148) | **MISSING** |
| 158 | `attalert-copy` | Previously audited (148) | **MISSING** |
| 159 | `attalert-reset` | Previously audited (148) | **MISSING** |
| 160 | `attalert-save` | Previously audited (148) | **MISSING** |
| 161 | `attalert-smstime` | Previously audited (148) | **MISSING** |
| 162 | `attalert-summarytime` | Previously audited (148) | **MISSING** |
| 163 | `attalert-toggle` | Previously audited (148) | **MISSING** |
| 164 | `attbrand` | Previously audited (148) | **MISSING** |
| 165 | `attcopylink` | Previously audited (148) | **MISSING** |
| 166 | `atttoggle` | Previously audited (148) | **MISSING** |
| 167 | `brand` | Previously audited (148) | **MISSING** |
| 168 | `bulk-all` | Previously audited (148) | **MISSING** |
| 169 | `bulk-approve` | Previously audited (148) | **MISSING** |
| 170 | `change-pass-submit` | Previously audited (148) | **MISSING** |
| 171 | `change-password` | Previously audited (148) | **MISSING** |
| 172 | `clasdel` | Previously audited (148) | **MISSING** |
| 173 | `clasedit` | Previously audited (148) | **MISSING** |
| 174 | `configure-perms` | Previously audited (148) | **MISSING** |
| 175 | `confirm-delete` | Previously audited (148) | **MISSING** |
| 176 | `copy` | Previously audited (148) | **MISSING** |
| 177 | `deactivate-staff` | Previously audited (148) | **MISSING** |
| 178 | `do-upload` | Previously audited (148) | **MISSING** |
| 179 | `download-pdf` | Previously audited (148) | **MISSING** |
| 180 | `edit-profile` | Previously audited (148) | **MISSING** |
| 181 | `edit-staff` | Previously audited (148) | **MISSING** |
| 182 | `fs-addcancel` | Previously audited (148) | **MISSING** |
| 183 | `fs-addsave` | Previously audited (148) | **MISSING** |
| 184 | `fs-admn` | Previously audited (148) | **MISSING** |
| 185 | `fs-cfdel` | Previously audited (148) | **MISSING** |
| 186 | `fs-optadd` | Previously audited (148) | **MISSING** |
| 187 | `fs-optdel` | Previously audited (148) | **MISSING** |
| 188 | `fs-save` | Previously audited (148) | **MISSING** |
| 189 | `fs-type` | Previously audited (148) | **MISSING** |
| 190 | `incident-reports` | Previously audited (148) | **MISSING** |
| 191 | `new-complaint` | Previously audited (148) | **MISSING** |
| 192 | `npreview` | Previously audited (148) | **MISSING** |
| 193 | `npublish` | Previously audited (148) | **MISSING** |
| 194 | `nrec` | Previously audited (148) | **MISSING** |
| 195 | `nrecx` | Previously audited (148) | **MISSING** |
| 196 | `pa-suggest` | Previously audited (148) | **MISSING** |
| 197 | `pa-sugopen` | Previously audited (148) | **MISSING** |
| 198 | `prev-proof` | Previously audited (148) | **MISSING** |
| 199 | `proof-changes` | Previously audited (148) | **MISSING** |
| 200 | `reopen-complaint` | Previously audited (148) | **MISSING** |
| 201 | `save-ack` | Previously audited (148) | **MISSING** |
| 202 | `save-student` | Previously audited (148) | **MISSING** |
| 203 | `sharevia` | Previously audited (148) | **MISSING** |
| 204 | `signup-approve` | Previously audited (148) | **MISSING** |
| 205 | `signup-submit` | Previously audited (148) | **MISSING** |
| 206 | `submit-complaint` | Previously audited (148) | **MISSING** |
| 207 | `teacher-attendance` | Previously audited (148) | **MISSING** |
| 208 | `teacher-students` | Previously audited (148) | **MISSING** |
| 209 | `view-proof` | Previously audited (148) | **MISSING** |
| 210 | `view-staff` | Previously audited (148) | **MISSING** |
| 211 | `view-teacher` | Previously audited (148) | **MISSING** |
| 212 | `voicesel` | Previously audited (148) | **MISSING** |
| 213 | `vupload` | Previously audited (148) | **MISSING** |
| 214 | `zoom-proof` | Previously audited (148) | **MISSING** |
| 215 | `PR-aabac-tab` | Miscellaneous | **SHARED-CONTROL** |
| 216 | `PR-afilter` | Miscellaneous | **SHARED-CONTROL** |
| 217 | `PR-close-dialog` | Miscellaneous | **SHARED-CONTROL** |
| 218 | `PR-close-sheet` | Miscellaneous | **SHARED-CONTROL** |
| 219 | `PR-ufilter` | Miscellaneous | **SHARED-CONTROL** |
| 220 | `addclass-cancel` | Previously audited (148) | **SHARED-CONTROL** |
| 221 | `back-login` | Previously audited (148) | **SHARED-CONTROL** |
| 222 | `cancel-custom` | Previously audited (148) | **SHARED-CONTROL** |
| 223 | `chip` | Previously audited (148) | **SHARED-CONTROL** |
| 224 | `classtype` | Previously audited (148) | **SHARED-CONTROL** |
| 225 | `close-dialog` | Previously audited (148) | **SHARED-CONTROL** |
| 226 | `ctl` | Previously audited (148) | **SHARED-CONTROL** |
| 227 | `filter` | Previously audited (148) | **SHARED-CONTROL** |
| 228 | `fs-tab` | Previously audited (148) | **SHARED-CONTROL** |
| 229 | `nm-cancel` | Previously audited (148) | **SHARED-CONTROL** |
| 230 | `ns-cancel` | Previously audited (148) | **SHARED-CONTROL** |
| 231 | `open` | Previously audited (148) | **SHARED-CONTROL** |
| 232 | `pa-back` | Previously audited (148) | **SHARED-CONTROL** |
| 233 | `pa-cancel` | Previously audited (148) | **SHARED-CONTROL** |
| 234 | `pa-next` | Previously audited (148) | **SHARED-CONTROL** |
| 235 | `pa-sel` | Previously audited (148) | **SHARED-CONTROL** |
| 236 | `pa-selall` | Previously audited (148) | **SHARED-CONTROL** |
| 237 | `pickone` | Previously audited (148) | **SHARED-CONTROL** |
| 238 | `pickradio` | Previously audited (148) | **SHARED-CONTROL** |
| 239 | `proofs-nav` | Previously audited (148) | **SHARED-CONTROL** |
| 240 | `save` | Previously audited (148) | **SHARED-CONTROL** |
| 241 | `theme` | Previously audited (148) | **SHARED-CONTROL** |
| 242 | `toggle` | Previously audited (148) | **SHARED-CONTROL** |
| 243 | `toggle-pass` | Previously audited (148) | **SHARED-CONTROL** |
| 244 | `approve-correction` | Previously audited (148) | **UNCERTAIN** |
| 245 | `delegate` | Previously audited (148) | **UNCERTAIN** |
| 246 | `reject-correction` | Previously audited (148) | **UNCERTAIN** |

**246 rows — reconciled total.**

---

## 5. Screen coverage

Prototype screens (49) mapped per `PROTOTYPE_COMPLIANCE.md`: **present 17 · partial 22 · divergent 10 · missing 0**. The 246 interactions distribute across these screens; the 98 newly audited cluster on the commerce (checkout/purchase/quotes), student studio, custom-field dialog, access centre and profile extension screens.

---

## 6. Prioritized implementation gaps

| Priority group | Gaps (MISSING+DEAD-BUTTON+UNCERTAIN) |
|---|---:|
| **Core school operations** | 78 |
| **Student management** | 23 |
| **Commerce and checkout** | 15 |
| **Payments and orders** | 12 |
| **Proof and production** | 9 |
| **Staff and access management** | 23 |
| **Reports and exports** | 2 |
| **Profile and settings** | 11 |
| **Total gaps** | **173** |

**Recommended implementation order** (dependency-driven; each gate pending Phase-1 authorization):

1. **Core school operations** — 78 gaps. class/complaint/notice + form-definition + list-filter gaps; requires Phase-1 authorization.
2. **Student management** — 23 gaps. new-student bulk import + studio sub-workflows deferred to web Design Studio; requires form-definition write API.
3. **Commerce and checkout** — 15 gaps. blocked by B5 (no cart/order write endpoint); B5 architecture proposed, NOT implemented.
4. **Payments and orders** — 12 gaps. read-only today; requires B5 `POST /client/orders` + Razorpay `POST /client/payments/initiate` wiring (server-side exists, not in api.dart).
5. **Proof and production** — 9 gaps. single sign-off LIVE; bulk sign-off + reprint approve/reject + signature APIs missing.
6. **Staff and access management** — 23 gaps. no role/user-management or delegation write endpoint exists; requires RBAC/ABAC write API.
7. **Reports and exports** — 2 gaps. no export/PDF endpoint; report screens sample-driven.
8. **Profile and settings** — 11 gaps. no profile PATCH/PUT, no signature/lock/correction/delegation APIs.

**Key blockers (from `BLOCKERS_AND_DECISIONS.md`):** B4 (Postgres `0xC0000142` — environmental, NO recovery authorized) · B5 (checkout direct-order — architecture proposed, deferred) · B2 (D-014 session policy — under review, not finalized) · B1 (demo commerce tables empty — honest-sample fallback) · B3 (live GPS needs driver app).

## 7. Boundaries & Git verification

**RCN-12 Option 2 remains final. Phase 1 remains NOT AUTHORIZED.**
- No source-code modifications (`*.dart`, `*.ts`, `*.html`, `*.sql`).
- No schema or migration changes; no migration execution.
- No database operations; no PostgreSQL recovery.
- No prototype modifications.
- No staging or commits.
- Existing tracker and reports preserved (`BUTTON_INTERACTION_INVENTORY.md`, `PROTOTYPE_COMPLIANCE.md`, `B5_CHECKOUT_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `OWNER_REVIEW_REPORT.md`, etc.).
- Owner-authored 62/62 test suite and its historical authorship preserved.

**Git state at time of writing:** branch `feat/vendor-portal-ui`, HEAD `0ccac6a`, 0 staged, source/prototype/schema modified = 0. This deliverable is a new untracked tracker file (`PROJECT_TRACKER/PRINCIPAL_APP/PRINCIPAL_FULL_SCOPE_246_INTERACTION_AUDIT.md`).

---

## 8. Owner sign-off

STOPPED for owner approval. No implementation begun. Three interactions remain **UNCERTAIN** for explicit owner ruling: `approve-correction`, `reject-correction`, `delegate` (never inferred).
