# EdumID — Prototype-to-Production Traceability Matrix (§23.3, mandatory)

> Owner directive §23 (2026-12-02): prototypes are the PRIMARY UI reference for ALL roles, all 48 cycles. No generic templates, no independent redesign. Role is UI-complete only when every required prototype screen is implemented, wired, and visually verified.
> Master: `FOUR_DAY_EXECUTION_MASTER.md`. Principal screens sourced from `PROTOTYPE_COMPLIANCE.md` (49 screens); other roles added per cycle.

## 1. Prototype inventory (actual discovered paths — §23.2)

| Role / area | Prototype file | Type |
|---|---|---|
| Principal | `02_DESIGN/Mobile_Design/principal_app_prototype.html` | Mobile (reference) |
| Principal sub | `principal_proof_workflow_prototype.html` · `principal_quick_actions_prototype.html` · `quick_actions_enhanced_prototype.html` | Mobile |
| Teacher | `02_DESIGN/Mobile_Design/teacher_app_prototype.html` | Mobile |
| School Staff | `02_DESIGN/Mobile_Design/staff_app_prototype.html` | Mobile |
| School Coordinator | `02_DESIGN/Mobile_Design/school_coordinator_app_prototype.html` | Mobile |
| Vice Principal | `02_DESIGN/Mobile_Design/vice_principal_app_prototype.html` | Mobile |
| Super Principal | `02_DESIGN/Mobile_Design/super_principal_app_prototype.html` | Mobile |
| Primary Owner | `02_DESIGN/Mobile_Design/owner_app_prototype.html` | Mobile |
| Super Admin | `02_DESIGN/Web_Console/super_admin_console.html` | Web |
| Main Vendor | `02_DESIGN/Web_Console/vendor_console.html` | Web |
| Sub Vendor | `02_DESIGN/Web_Console/sub_vendor_console.html` | Web |
| Field Exec/Photographer | `02_DESIGN/Mobile_Design/vendor_fe_app_prototype.html` | Mobile |
| Designer/Pre-Press | `02_DESIGN/Mobile_Design/designer_app_prototype.html` · `Web_Console/staff_designer_console.html` | Mobile + Web |
| Production Manager | `02_DESIGN/Web_Console/production_manager_console.html` | Web |
| Machine Operator | `02_DESIGN/Mobile_Design/operator_app_prototype.html` · `Web_Console/staff_operator_console.html` | Mobile + Web |
| Accountant/Billing | `02_DESIGN/Web_Console/staff_accountant_console.html` | Web |
| Driver/Transport | `02_DESIGN/Mobile_Design/driver_app_prototype.html` | Mobile |
| Student | `02_DESIGN/Mobile_Design/student_app_prototype.html` | Mobile |
| Parent/Guardian | `02_DESIGN/Mobile_Design/parent_app_prototype.html` | Mobile |
| Data Clerk | `02_DESIGN/Web_Console/staff_dataclerk_console.html` | Web |
| Admin console | `02_DESIGN/Web_Console/admin_console.html` | Web |
| Storefront | `02_DESIGN/Web_Console/ecommerce_storefront.html` | Web |
| Design library | `02_DESIGN/Web_Console/reusable_design_library.html` · `design_studio.js` · `vcard_designs.js` | Web |
| Login/Signup | `02_DESIGN/Web_Console/website/login.html` · `login-school.html` · `login-vendor.html` · `account-login.html` | Web |
| Role hub | `02_DESIGN/Mobile_Design/role_hub.html` | Mobile |
| Shared design system | `02_DESIGN/Mobile_Design/_studio_css.css` · `idcard_tracking/idcard_style.css` · `02_DESIGN/Web_Console/assets/console.css` · `website/assets/site.css` · `site2.css` · `_build/pm_extras.css` · `_build/vn_extras.css` | CSS |
| Other workflows | `access_activity_orders_prototype.html` · `idcard_correction_prototype.html` · `idcard_data_flow_prototype.html` · `idcard_tracking_prototype.html` · `product_awareness_prototype.html` · `social_growth_prototype.html` | Mobile |

## 2. Principal — 49 screens (prototype → production → status; §23.3 matrix)

Screen list = `PROTOTYPE_COMPLIANCE.md` rows 1–49. Status key: `present` / `partial` / `divergent`. For each: production file = `03_SOURCE_CODE/mobile/lib/principal/*.dart`; API = `03_SOURCE_CODE/mobile/lib/api.dart`; backend = `03_SOURCE_CODE/backend/src/modules/school|commerce|...`.

| # | Screen | Prototype screen | Production | Status | Interactions to close (§23.4) |
|---|---|---|---|---|---|
| 1 | principal | principal_app_prototype | principal_home.dart | divergent | KPI icon + `sub` drop + 4 snapshot tiles + read/unread dot + campus banner |
| 2 | datahome | principal_app_prototype | principal_data.dart | present | — |
| 3 | data | principal_app_prototype | principal_data.dart | divergent | 10 roster filters + Readdy/completeness/status-strip visuals |
| 4 | classes | principal_app_prototype | principal_roster.dart | partial | Student List chip stub; Full/Partial pill; mini-stats |
| 5 | attendance | principal_app_prototype | principal_members.dart | present | date meta-tile (minor) |
| 6 | proofs | principal_app_prototype | principal_studio.dart | partial | bulk-approve bar; C36 audit note; photo thumb icon |
| 7 | orders | principal_app_prototype | principal_vorder.dart | present | read-only "＋ Stage" |
| 8 | notices | principal_app_prototype | principal_ops.dart | partial→in-progress | **per-notice read/unread dot + Read/Unread tag + per-item Mark read (P-114, done)**; `PATCH /school/notices/:id/read` added |
| 9 | complaints | principal_app_prototype | principal_ops.dart | present | — (Escalate/Close/Reopen P-111 done) |
| 10 | reports | principal_app_prototype | principal_extras.dart | partial | Export stub; spinner vs skeleton |
| 11 | formset | principal_app_prototype | principal_forms.dart | partial | Save stub; Required/Show toggles; admission card; custom-field list |
| 12 | checkout | principal_app_prototype | principal_vorder.dart | divergent | 4-step cart→address→bill→pay→done + success + cart badge |
| 13 | projects | principal_app_prototype | principal_studio.dart | present | — |
| 14 | studio | principal_app_prototype | principal_studio.dart | partial | 10-step stepper; 9 steps placeholder |
| 15 | student | principal_app_prototype | principal_roster.dart | partial | status bar/completeness; quick-links stub; hard-coded record |
| 16 | delivery | principal_app_prototype | principal_vorder.dart | partial | Report + Confirm-receipt stubs |
| 17 | attalerts | principal_app_prototype | principal_members.dart | present | — |
| 18 | attdetail | principal_app_prototype | principal_members.dart | partial | month-selector chips + week-bars; Late cell; hard-coded |
| 19 | addclass | principal_app_prototype | principal_addclass.dart | present | 4→2 field consolidation (minor) |
| 20 | reprints | principal_app_prototype | principal_studio.dart | partial | Reject/Approve/Approve-all stubs; Proofs-nav missing |
| 21 | settings | principal_app_prototype | principal_extras.dart | divergent | only notification card; theme/bio/language/delegation/formset/sign-out missing |
| 22 | profile | principal_app_prototype | principal_extras.dart | partial | 4 action chips stubs (incl Sign out); lock banner + sign blocks + security missing |
| 23 | teachers | principal_app_prototype | principal_members.dart | partial→in-progress | **Assign-class → real PATCH /school/teachers/:id/classes (P-112, done)**; View stub + 3 mini-chips remain |
| 24 | staff | principal_app_prototype | principal_members.dart | partial→in-progress | **Assign-role → honest blocked-reason dialog (P-113, C73 pending)**; View stub remains |
| 25 | transport | principal_app_prototype | principal_transport_flows.dart | present | live-GPS button (addition, B3-gated) |
| 26 | products | principal_app_prototype | principal_vorder.dart | partial | cart badge + conn-banner; header copy divergent |
| 27 | product | principal_app_prototype | principal_vorder.dart | partial | cover media, gallery, feature chips, description missing |
| 28 | pupdates | principal_app_prototype | principal_social.dart | divergent | production-updates; product-updates + suggestions absent |
| 29 | social | principal_app_prototype | principal_social.dart | present | — |
| 30 | access | principal_app_prototype | principal_access.dart | present | — |
| 31 | activity | principal_app_prototype | principal_activity.dart | present | — |
| 32 | purchase | principal_app_prototype | principal_vorder.dart | divergent | generic order list; PO-dashboard (KPIs/progress/ETA/raise) absent |
| 33 | invoices | principal_app_prototype | principal_vorder.dart | partial | Pay stub; Balance-due KPI + empty state + card GST/balance missing |
| 34 | invoice | principal_app_prototype | principal_vorder.dart | partial | Pay-now stub; line items + Subtotal/GST/Paid/Balance missing |
| 35 | quotes | principal_app_prototype | principal_vorder.dart | partial | KPI row + empty state missing; valid-until/units missing |
| 36 | quote | principal_app_prototype | principal_vorder.dart | partial | Accept/Decline stubs; line items + GST + accepted/declined states missing |
| 37 | requests | principal_app_prototype | principal_vorder.dart | divergent | quote list not order-requests; KPIs/filters/requests missing |
| 38 | newrequest | principal_app_prototype | principal_vorder.dart | divergent | 3-field form + fabricated "Request sent" (no API); order-builder absent |
| 39 | newstudent | principal_app_prototype | principal_forms.dart | partial | mode/bulk, DOB/Religion/Caste, Parent, Contact/ID, School, custom fields missing |
| 40 | newteacher | principal_app_prototype | principal_members.dart | partial | fixed field set; no form-settings/custom fields |
| 41 | newstaff | principal_app_prototype | principal_members.dart | partial | fixed field set; no custom fields |
| 42 | login | login.html (web) | mobile login_screen | divergent | email vs mobile+school-code; brand block, password toggle, notes, auth-steps missing |
| 43 | forgot | login.html | login_screen | present | — |
| 44 | otp | login.html | login_screen | present | — |
| 45 | resetpass | login.html | login_screen | present | — |
| 46 | signup | login.html | — | divergent | in-app signup intentionally disabled (D-021) → web redirect; prototype form absent |
| 47 | signup-pending | login.html | — | present | — |
| 48 | credentials | principal_app_prototype | login_screen | present | — |
| 49 | about | principal_app_prototype | principal_extras.dart | present | — |

## 3. Other roles (rows added per cycle; status = §23.9 gate until verified)

Teacher (25–28), Staff+Coordinator (29–31), VP+SuperP (32–34), Owner+SuperAdmin (35–37), Vendor (38–40), Field (41–42), Designer/Prod (43–44), Accountant (45), Driver (46), Student+Parent (47), Integration (48). All start `Not started`; the prototype file above is the reference and the production target is the Flutter/console app for that role. No generic-templating: each is built from its own prototype.

## 4. Shared design tokens (§23.7)

Token system lives in the shared CSS above (`console.css` web, `_studio_css.css` mobile, `assets/console.css`). Production Flutter/console must reference these tokens (colors/typography/spacing/radius/shadow/icon-size/component-height/button/form/card/status) — do not invent a parallel token set.

## 5. Visual verification gate (§23.6/§23.9)

Per screen: capture prototype at a defined viewport → run production at the same viewport → compare layout/sizing/spacing/typography/color/alignment → correct significant differences → document remaining. Desktop/tablet/mobile. Playwright if available; else existing browser/screenshot tools (e.g. `design-artifact-export`, browser screenshots). No pixel-perfect claim without an actual comparison.

## 6. Backend waves behind the Principal app (2026-12-18)

Section 2 tracks prototype→production **screen** status; this note records the backend work those screens depend on, so a `partial` row is never mistaken for a missing API.

- **BW1** (migration `0067_principal_bw1.sql`): `GET/PUT /school/attendance-alerts` + `GET /school/attendance-alerts/log`, `GET/PUT /school/forms/:id`, `GET /school/recognition` (honest-empty), `GET /school/activity`, `GET/POST /client/requests`, `POST /client/orders`.
- **BW2** (migration `0068_principal_bw2.sql`, index-only): New Student field persistence + read projection (`students.profile` / `students.custom_fields` — no schema change), `customFields` on `POST /school/teachers|staff` + the lists, `GET /transport/routes` (derived route list), KPI enrichment on `GET /client/orders` (`totalAmount`·`currency`·`units`), `/client/quotes` (`supplierName`·`supplierCode`·`units`), `/client/invoices` (`orderNo`), and `GET /school/projects/:id/stages` (9-step studio doc, allocation honestly `not_available`). Absent columns are returned as explicit `null` + a `meta.*Available:false` flag — never invented.
- Evidence and per-row detail live in `PROTOTYPE_PARITY_MATRIX.md` §9. **UNVERIFIED at this level:** no mobile wiring for BW2 yet, and the backend e2e suite was not re-run for these waves (unit suite 788/788 green).

## Non-finality
This matrix is the mandatory §23 deliverable. It is live: every screen's status updates as it is implemented + verified. A role is not UI-complete until its rows are all `verified`.
