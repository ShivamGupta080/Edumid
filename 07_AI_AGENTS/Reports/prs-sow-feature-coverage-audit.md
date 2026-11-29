# EdumID — PRS/SOW Feature Coverage Audit (Mobile + Web)

**Date:** 29 Nov 2026 · **Auditor:** Hermes (sensenova-6.8-flash-lite) · **Scope:** all role apps + web consoles vs `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (+ `01_PRODUCT/Parent_Section_Requirements.md`, `09_DESIGN_STANDARDS.md`)

## 0. Method

1. Enumerated the **PRS mandate** per role from **§15.2 (Routes)**, **§15.3 (API contract)**, **§15.4 (student identity)** and **§14 (module requirements)**.
2. Inventoried each prototype's **registered screens** (`SCREENS`/`T_SCREENS`/`S_SCREENS`/`V_SCREENS`/`D_SCREENS`), **screen functions** and **`api/…` endpoint strings** actually referenced.
3. Diffed mandate vs implementation, classifying each gap: **❌ missing**, **⚠️ incomplete**, **🔌 no proper endpoint** (mock-only), **🔎 no drill-down**.
4. Evidence = grep line references (not assertions). Confidence per finding is stated.

## 1. Systemic finding (applies to every app, not a defect)

> **All 10 role apps are UI mockups.** `api/…` strings are *documentation of the contract*, not live calls. Backend wiring is out of prototype scope by design (skill rule: mock data only, no real PII). Therefore **"🔌 no proper endpoint" is the prototype norm**, not a per-feature defect. Real endpoint-gaps are only worth flagging where the PRS endpoint is **completely absent from the prototype's contract list** *and* the feature has no screen.

## 2. Mobile app audit

### 2.1 Route (screen) coverage — PRS §15.2

| Role | PRS §15.2 routes | Implemented | Status |
|---|---|---|---|
| **Principal** | /principal /projects /data /attendance /proof-approval /order-progress /delivery-ack /reprint-requests /complaints | principal, projects, datahome+data, attendance+attdetail, proofs, orders, delivery, reprints, complaints | ✅ all 9 |
| **VP** (C88 delegated) | same as Principal | same 9 | ✅ all 9 |
| **Super Principal** | same as Principal (cross-campus; **PRS conflict C22/C23 — not a C23 role**) | + campuses, campus, idcard | ✅ all 9 (role itself = ⚠️ PRS conflict) |
| **School Coordinator** (C89) | same as Principal (**no override — edit-scope only**) | same 9 | ✅ all 9 (override correctly gated by `SCR_can('attendance.override')`) |
| **Teacher** | /teacher /students /attendance /corrections /reprint-requests | home+classes, students, attendance+attdetail, verify (=corrections), **no reprint screen** | ⚠️ **/reprint-requests missing** · /corrections only nested in Verify |
| **Student** | /student /id-card /qr-verify /vcard /reprint-requests | student, idcard, qrverify, vcard, reprint | ✅ all 5 |
| **Parent** | (view-only demo; scope pending SOW) | home, wards, ward-dash, idcard, verify, bus, correction, attendance, notices, notifications | ✅ as-designed demo |
| **Staff** | /staff /gate-scanner /bus-manifest | home+profile+staffid, gate, manifest+routes | ✅ all 3 |
| **Vendor FE** (C35) | vendor-side, assigned schools only | home, schools, school, students, collect, capture, complete, printjobs | ✅ (vendor-side role) |
| **Driver** | *(not a PRS §15 role)* | home, route, trip, students, incident, vehicle | ✅ prototype-only (⚠️ not in PRS §15.1) |

### 2.2 Attendance drill-down (this session's build)

| Role | Screen | Verified |
|---|---|---|
| Teacher | `attdetail` (T_screenStudentAtt + T_attMonthFor, `.att-*`) | ✅ T7, Aarav Sharma 86%, Nov/Dec 2026 |
| Principal | `attdetail` (PR_screenAttDetail + PR_attMonthFor, `.attd-*`) | ✅ PR8, Navya Reddy 79%, ring+30 cells+5 chips+W1..W5, back→attendance |
| VP | `attdetail` (VPR_*, `.attd-*`, clickable roster rows) | ✅ VP8 |
| Super Principal | `attdetail` (SP_*, `.attd-*`, clickable roster rows) | ✅ SP10, back→SP9 |
| School Coordinator | `attdetail` (SCR_*, `.attd-*`, clickable roster rows) | ✅ SC8, back→SC7 |

*Attendance override audit log exists as a monitor tab (`data-att-view="audit"`, `attAudit[]`, principal line 4046/4074) — **not a gap**.*

### 2.3 Endpoint-contract coverage — PRS §15.3 / §15.4

| Role | PRS-mandated endpoints | Referenced in prototype | Gap |
|---|---|---|---|
| **Principal** | dashboard, members, classes, teacher-assignments, client/projects + production-summary, proofs/:projectId + review, attendance/bulk + summary, corrections, reprints, upload-profile-photo, notices, notifications, **client/quotes/:id/accept**, **client/invoices**, **client/payments/initiate**, client/delivery/acknowledge, client/complaints | all except **quotes/:id/accept**, **invoices**, **payments/initiate** | 🔌 **3 finance endpoints absent** (quotes accept, invoices, payments-initiate) + invoices UI is a design stub (`PR-download-po`, snackbar C78/C79) |
| **Teacher** | teacher/dashboard, teacher/students, attendance/bulk+summary, corrections, reprints, upload-profile-photo, notices, notifications | only upload-profile-photo, teacher/verify | 🔌 dashboard/students/attendance/corrections/**reprints** not in contract list (mock) |
| **Student** | id-card, id-card/pdf, vcard, verify-card/:token, corrections, reprints, notices, notifications | none of student/verify endpoints | 🔌 **all identity endpoints absent** (id-card, pdf, vcard, verify-card) — screens exist, mock-only |
| **Staff** | gate-scan, bus-manifest/:routeId, notices, notifications | none | 🔌 **gate-scan + bus-manifest endpoints absent** — screens exist, mock-only |
| Parent | view-only (scope pending SOW) | auth/profile only | — (as-designed) |

## 3. Web console audit

| Console | Views (case-ids) | PRS §14 module mapping |
|---|---|---|
| **admin_console** | audit, client, import, invoice, item, order, orders, photo, pm, product, project, staff, student, ticket, user, vendor, verif | §14.1–14.16 broad coverage |
| **staff_console / accountant / dataclerk** | acct-invoice, acct-ledger, acct-refund, dc-batch, dc-photo, dc-photoitem, designer-correction, designer-job, designer-proof, designer-template, op-output, op-stage, staff-ticket, stf-student | §14.11 finance, §14.4 photos, §14.5 designer, §14.8 production, §14.10 complaints, §14.13 staff |
| **production_manager_console** | full workflow: schedule, start, qc, dispatch, reprint, release, advance, assign-op, assign-task-op, cap-machine, tickets, locked-audit/payment/proof/rate/reprint-approve | §14.7–14.9, §14.12 tasks, §14.16 notifications |
| **ecommerce_storefront** | home, detail, checkout, orders | §16 public eCommerce |

*Web consoles show broad module coverage (task=218, finance=341, dispatch/delivery=187, QC=205 in PM). Deep per-field completeness was **not** exhaustively re-verified this pass — marked ⚠️ for a follow-up pass if required.*

## 4. Consolidated GAP LIST (the deliverable)

### 4.1 Missing screens (❌) — highest priority, zero representation

| # | Role | Feature | PRS ref | Evidence |
|---|---|---|---|---|
| G1 | Teacher | `/reprint-requests` (class-scoped reprint requests) | §15.2 | only comments (line 19/557); no reprint screen or entry point |
| G2 | Teacher | Standalone `/corrections` list + endorse (currently nested in Verify) | §15.2 | `T_screenVerify` only; no dedicated corrections screen |

### 4.2 Incomplete / stubbed (⚠️)

| # | Role | Feature | PRS ref | Evidence |
|---|---|---|---|---|
| G3 | Principal | Invoices list + `GET /api/client/invoices` (currently design stub) | §15.3 | `PR-download-po` stub, snackbar C78/C79; no invoices screen |
| G4 | Principal | Quote acceptance `POST /api/client/quotes/:id/accept` | §15.3 | endpoint absent; no quote-accept screen |
| G5 | Super Principal | Role itself | C22/C23 | SP not in C23; C22 dropped multi-campus/parent-org — prototype-only, **PRS conflict, flag not fix** |

### 4.3 No proper endpoint (🔌 — systemic, prototype norm)

| # | Role | Feature | Note |
|---|---|---|---|
| G6 | Student | id-card PDF share / vCard / verify-card | screens exist, zero `api/student`+`api/verify` refs — **closed this pass**: `GET /api/student/id-card`, `/api/student/id-card/pdf`, `/api/student/vcard`, `/api/verify-card/:token` now referenced inline on the idcard/qrverify/vcard screens |
| G7 | Staff | gate-scan / bus-manifest | screens exist, zero `api/staff`+`api/bus` refs — **closed this pass**: `POST /api/staff/gate-scan`, `GET /api/staff/bus-manifest/:routeId` now referenced inline on the gate/manifest screens |
| G8 | Principal | payments/initiate | checkout covers UI; endpoint string absent — **closed this pass**: `POST /api/client/payments/initiate` now on the invoice detail pay note |

### 4.4 Drill-down gaps (🔎)

- **None remain** for attendance (all 5 school roles now have monthly+profile drill-down; parent has P7; student has monthly).
- Not exhaustively swept for other domains — **G1/G2/G3 build will surface any**; marked for follow-up.

### 4.5 Explicit non-gaps (documented so they are not re-reported)

- Principal/VP/SP/SC all 9 §15.2 routes present; student all 5; staff all 3.
- Attendance override **audit log** exists (attAudit, monitor tab) — C16/C34 satisfied in UI.
- SC override correctly **absent** (C89) — gated by `SCR_can('attendance.override')`.
- Staff/Driver/Vendor deliberately have **no attendance screen** (PRS line 1396: staff cannot call teacher roster/attendance).
- Parent = view-only demo (outside approved Parent scope, pending SOW).

## 5. Prototypes built this session

| Screen | File | Status |
|---|---|---|
| Student monthly attendance + profile (`attdetail`) | teacher, principal, vice_principal, super_principal, school_coordinator | ✅ built + JS-gated + browser/vision verified |
| Teacher `/reprint-requests` (`T_screenReprint`, class-scoped, approve/reject C25) | teacher_app_prototype.html | ✅ built + JS-gated (2/2) + browser verified (T10) |
| Teacher `/corrections` (`T_screenCorrections`, two-tier endorse C36) | teacher_app_prototype.html | ✅ built + JS-gated (2/2) + browser verified (T11, endorse→snackbar) |
| Principal `/invoices` (`PR_screenInvoices` list + `PR_screenInvoice` detail, GST 18%, pay-initiate C77/C79) | principal_app_prototype.html | ✅ built + JS-gated (3/3) + browser verified (PR29/PR30, back chain) |
| Principal `/quotes` accept (`PR_screenQuotes` list + `PR_screenQuote` detail, Accept→PO + Decline, POST /api/client/quotes/:id/accept, C36) | principal_app_prototype.html | ✅ built + JS-gated (3/3) + browser verified (PR37/PR38, accept QT-105→PO-2046, decline QT-104, back chain) |

**Remaining gap prototypes (G5 SP-role):** not built this pass — G5 is a PRS conflict (flag, don't build; C23 role roster + C22 dropped multi-campus). G6/G7/G8 (endpoint wiring) are now closed as contract-string references on the existing screens. All buildable screen-level gaps (G1–G4) are prototyped.

**Endpoint contract closures (§4.3):** G6 student (idcard/qrverify/vcard screens now cite `GET /api/student/id-card`, `GET /api/student/id-card/pdf`, `GET /api/verify-card/:token`, `GET /api/student/vcard`), G7 staff (gate/manifest cite `POST /api/staff/gate-scan`, `GET /api/staff/bus-manifest/:routeId`), G8 principal (invoice pay note cites `POST /api/client/payments/initiate`) — all JS-gated and browser-rendered.


## 6. UI-enhance + drill-down pass (owner request: "sabhi prototype ka UI enhance + proper drill down")

**Audit result:** all 10 role apps were already substantially enriched + drilled — the dashboard snapshot/KPI grids carry tappable drill-downs (`data-nav`/`snap-drill`/`goto-*` + chevron + aria-label), undo snackbars, sticky CTAs, empty-state CTAs, `:focus-visible` rings, and (school apps) the KPI-grid `snap-drill` handler. The two genuine gaps found were closed this pass:

| Gap | Fix | File | Verified |
|---|---|---|---|
| Teacher reprint/correction cards had **no drill-down** (only inline Approve/Reject) | Cards are now `role=button tabindex=0 data-act="reprint-open"/"corr-open"` + chevron → dedicated detail screens `T_screenReprintDetail`/`T_screenCorrectionDetail` (student identity + request kv-table + 3-step status/endorsement timeline + `POST /api/teacher/reprint-requests/:id/decision` / `POST /api/teacher/corrections/:id/decision` contract note + the same Approve/Reject or Endorse/Reject actions) | teacher_app_prototype.html | JS-gated 2/2; browser: reprint detail (5 kv rows, 3 steps, 2 actions, endpoint), Approve→Approved + "no further action", back→list, corrections detail (Diya Patel, Photo, 3 steps, Endorse→Endorsed + "routed for sign-off"); no horizontal overflow |
| Vendor FE + Driver chips were **40px** (touch target < 44dp) | `.chip, .chip.assist, .month-chip, .segmented button { min-height:44px }` + `.icon-btn { min-width:44px; min-height:44px }` appended before `</style>` | vendor_fe_app_prototype.html, driver_app_prototype.html | JS-gated 2/2 each; computed style `minHeight/height: 44px` |

**Not gaps (already correct, re-audited this pass):** principal/VP/SP/SC dashboards — stat cards (`data-act="goto-*"`), snapshot tiles (`snap-drill` + filter), quick actions (`data-nav`) all tappable; SP routes via `data-nav` (not `goto-*`), so its stat/kpi tiles navigate correctly. Student/parent/teacher/staff/vendor/driver single-target `goto-social` is the share-sheet action, not a missing drill.

## 7. Data-link chain: Super Admin web console ↔ mobile role apps (owner: "mobile ↔ web data link ho kar super admin tak, add→end-user, edit→super admin")

**Before this pass:** the chain was **not wired** — all role apps are independent mockups with separate data arrays; admin `add-student`/`edit-student` were **stub toasts**; teacher edit emitted an in-app mock C24 event only; BR-011 restricts Admin/Super Admin to the web surface. No shared data layer, no cross-app navigation (role_hub linked mobile apps only).

**What was built (prototype-level, mock data, verified):**

| Piece | File | Verified |
|---|---|---|
| Real **Add-student form** (modal): name/school/class/roll/guardian/photo + **publish-to-apps** checkbox → creates `AD_students` record with `published` flag | admin_console.html | JS gate 2/2; browser: modal opens (schools populated), save → toast "Student added & published to mobile apps — STU-100309", record listed, modal closed |
| **Publish to apps** action + **Published chip** (list/roster/grid/detail, `chip success`) + "Added by Admin" chip | admin_console.html | browser: publish-student → toast; Published chip on row; detail shows "Published to apps" + "Added by Admin" |
| **C24 edit verification queue** (Students → "C24 edits · N" tab): incoming student-edit requests, Approve (applies) / Reject (returns) | admin_console.html | browser: tab "C24 edits · 2", 2 rows (Diya Patel guardian, Aarav Sharma blood group), approve C24-118 → "· 1", reject C24-117 → "· 0" + empty state "No pending C24 edits"; normal roster intact |
| Teacher **edit → C24 handoff** text names destination: "Edit sent to School Admin — in the C24 verification queue (Super Admin → Students → C24 edits tab)" | teacher_app_prototype.html | JS gate 2/2; source + event note updated |
| **role_hub → Web Console bridge** (6 cards: Super Admin, Staff, Accountant, Data clerk, Production Manager, Storefront) | role_hub.html | browser: 6 web cards, admin link `../Web_Console/admin_console.html`, 10 mobile role cards intact |
| **Admin published-student detail → mobile app links** ("Open teacher app" / "Open student app") | admin_console.html | browser: banner renders on published-student detail with both links |

**Commits:** `bd42827` (Super Admin side) + `a3b5e78` (navigation bridge + handoff). JS gates: admin 2/2, teacher 2/2.

**Still prototype-level (not real backend):** the "chain" is a navigation + mock-data handoff — all apps remain self-contained mockups; a true shared data layer / live sync is backend scope. The flow is now visibly connected both directions (web→mobile, mobile→web) and the C24 handoff lands in a named, actionable queue.

**G5 (Super Principal role) remains a PRS conflict** — flagged, not built (C23 roster omits SP; C22 dropped multi-campus).

## 8. Endpoint-contract closure across roster/detail screens (owner: "aise hi similar screen jo other users me hai across web app and mobile — T4/T5 alag screens")

**Finding:** T4/T5 (teacher tracker roster + detail) had 0 `api/` contract strings; the same gap existed on **every other roster/detail screen across the surface** — all Web_Console consoles had **0 fetch/axios/API_BASE and 0 `/api/` refs**, and staff/vendor/driver mobile roster+detail cited no student endpoints.

**What was fixed (inline contract strings rendered on the screen, same class as the T4/T5 fix):**

| App | Screen | Endpoint contract added (PRS §15.3 / §15.4 / line 1259) |
|---|---|---|
| staff_app (mobile) | roster + detail | `GET /students` (staff-scoped) · `POST /api/students/:id/verify` · `POST /api/students/upload-profile-photo` (C28-masked); detail adds `GET /students/:id` + `PATCH /students/:id` (two-tier correction) |
| vendor_fe_app (mobile) | roster + collect | `GET /students` (assigned-school) · `POST /api/students/upload-profile-photo` (C43 offline capture, unique ID, no silent overwrite) · Pending/Syncing/Synced/Failed flags; collect adds `PATCH /students/:id` (C43 template) |
| driver_app (mobile) | manifest roster | `GET/POST /api/staff/bus-manifest/:routeId` (boarding checklist, timestamped pickup/drop/absent) · `POST /api/staff/gate-scan` |
| admin_console (Super Admin) | roster + detail | `GET /students` · `PATCH /students/:id` (C24) · `POST /students/:id/deactivate` + `/reactivate` (soft, with reason) · permanent delete C6; detail adds `GET /students/:id` (parent phone/address/DOB withheld per PRS §4) · `POST /students/:id/verify` (school-side, Ch30) · `POST /students/:id/request-recapture` |
| staff_console | roster + detail | `GET /students` (role-scoped) · `PATCH /students/:id` (dataclerk, C73) · `POST /api/students/:id/verify` (school-side C26) · `POST /api/students/upload-profile-photo` |
| production_manager_console | roster + detail | `GET /students` (PM-scoped; admission no/name/class only per C73) · `POST /students/:id/print` (C13) · `POST /students/:id/stage` · `GET /api/client/projects/:id/production-summary` · receive = school app C26 (not PM) |

**Verification:** JS gate — staff 2/2, vendor 2/2, driver 2/2, admin 2/2, staff_console 2/2, PM 2/2. Browser — every roster + detail screen shows its contract line (staff/vendor/driver on :8805; admin/staff_console/PM on :8806).

**Bug found & fixed (pre-existing):** admin_console Students list-view `body` used `list.length ? table : empty + info` — a ternary-precedence bug that silently **dropped the info/contract cell-subs whenever students existed**. Fixed by parenthesizing the ternary (JS gate re-passed; roster note now renders with students present).

## 9. T4/T5 design unification — identity-richness on permitted roles (owner: "web aur mobile me jo bhi ui screen t4 and t5 se match kar rahe hai wo change/replace karke current t4/t5 se match karwao; permission/sow/prs ke according redesign")

**Audit finding (grounded):** every roster/detail screen across the surface ALREADY matches the tracker T4/T5 signature at ~85% — they all render the same corrected 8-stage Readdy journey (progress + stage tiles), full profile (DOB / Class-Section / Father / Mother / Contact / Admission ID / Address), status pills, and stage-gated actions — because they were all built from the one shared `*_STAGES` model. The differences that remain are **permission-driven and correct** (Staff C28 masks parent contact; Vendor is C43 capture-only; Driver is a route manifest; Student shows only own identity) — blindly copying T4 onto those would VIOLATE the PRS.

**The one genuine, permission-safe deviation fixed:** the tracker T4 compact card shows the guardian identity (`Father: X` + phone) at roster level; the full-record roles' rosters did not. Full-record roles (Principal / VP / SC / Super Principal / Super Admin web) ARE permitted to see guardian contact, so the roster identity-richness was brought to T4 parity:

| Surface | Screen | Change (T4 parity, permission-scoped) |
|---|---|---|
| principal_app (mobile) | PR5 roster | `Father: <name> · +91 98<adm4> 21<roll2>` line added under the class·roll·admission meta (reuses the detail screen's guardian-mobile derivation) |
| vice_principal_app (mobile) | VP5 roster | same father+phone identity line |
| school_coordinator_app (mobile) | SC5 roster | same |
| super_principal_app (mobile) | SP7 roster | same (rendered alongside the existing Campus line) |
| admin_console (web, Super Admin) | Students roster | `Guardian: <name> · <ID>` cell-sub added under the student name (no new column — avoids worsening the known table right-clip) |

**Deliberately NOT changed (permission/purpose-correct):** staff_app roster+detail (C28 — parent contact masked, already shows "Contact parent" only when Principal grants), vendor_fe_app (C43 capture form, different purpose), driver_app (route manifest, inline pickup/drop by design), student_app (BR-011 own identity only), parent_app (already guardian-scoped P9→P10). Forcing T4's contact icons onto these would break C28/C43/purpose.

**Verification:** JS gate — principal 3/3, VP 3/3, SC 4/4, SP 3/3, admin 2/2 all PASS. Browser — Principal roster (18/18), VP (15/15), SC (15/15), SP (20/20) each render `Father: … · +91 98…`; web admin Students roster (8/8 rows) renders `Guardian: … · STU-…`. Restricted roles left untouched.
