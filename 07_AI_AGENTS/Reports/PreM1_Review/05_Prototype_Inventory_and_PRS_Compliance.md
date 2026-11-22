# EDUMID — PRE-M1 PROTOTYPE INVENTORY & PRS COMPLIANCE REPORT

> Independent audit · 22 Nov 2026 · **Audit only — nothing deleted, overwritten or merged.**
> Scope: all prototype files/folders in `02_DESIGN/`. **The prototypes were NOT owner-approved — this audit
> does not imply approval and recommends a separate owner decision on reuse.**

## 1. Inventory (all in `02_DESIGN/`)

| # | Prototype | File | Role | Module | Spec / PRS ref | Report |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Student app | `Mobile_Design/student_app_prototype.html` (1326+ lines) | Student | Mobile (M3) | PRS §15.1–15.4 routes, C42 rooted device, C28 visibility | `Reports/Phase1/01_Student_Mobile_App_UI_Prototype_Report.md` |
| 2 | Teacher app | `Mobile_Design/teacher_app_prototype.html` (1537+ lines) | Teacher | Mobile (M3) | A–J functional spec, class scoping | `Reports/Phase1/02_Teacher_Mobile_App_UI_Prototype_Report.md` |
| 3 | Principal app | `Mobile_Design/principal_app_prototype.html` (2327+ lines) | Principal | Mobile (M3) | A–L spec, C36 proof approval, C66 staff suspension | `README_Principal.md` (no numbered report) |
| 4 | Driver (transport) app | `Mobile_Design/driver_app_prototype.html` (1751 lines) | Driver | Mobile (M3) | A–H spec, trip lifecycle, GPS | `Reports/Phase1/03_Driver_Mobile_App_UI_Prototype_Report.md` |
| 5 | Vendor Field Executive app | `Mobile_Design/vendor_fe_app_prototype.html` (1933 lines) | Field Executive | Mobile (M3) | A–J spec, C35/C73 restrictions | `Reports/Phase1/04_Vendor_Field_Executive_Mobile_App_UI_Prototype_Report.md` |
| 6 | Staff app | `Mobile_Design/staff_app_prototype.html` (1801 lines) | School Staff | Mobile (M3) | Staff role surfaces | none |
| 7 | School ID-card dashboard | `Dashboards/school_id_dashboard.html` (281 lines) | School | Web (Dashboard) | Reference design | screenshots only |
| 8 | Role hub | `Mobile_Design/role_hub.html` | (launcher) | — | — | **UNTRACKED** — no commit |
| — | Prototype ZIP | `Mobile_Design/principal_app_prototype.zip` | Principal | — | packaged copy | — |
| — | READMEs | `Mobile_Design/README*.md` (773 lines total) | all | — | design docs | — |
| — | Screenshots | `Screenshots/*.png` (48 PNG) | all | — | visual evidence | — |

## 2. PRS requirements implemented (per prototype, from reports/READMEs)
- **Student** (§15.2 routes): login, OTP, home (ID status flow, quick actions, attendance, notices, events,
  transport, today timetable), digital ID card (watermarked, PDF+share, signed link), QR verify (public,
  signed token, no raw DB id), vCard (.vcf, privacy-flagged), reprint requests (class-scoped), attendance
  (calendar + percentage), notices, timetable, profile (5 sections, **Aadhaar/mobile masked**, photo workflow),
  documents (permission-controlled, Always/Authorised/Restricted). C42 rooted-device notice.
- **Teacher** (A–J): classes/roster (assigned only), attendance entry, proof review, student detail,
  corrections, reprints, verification, notifications, timetable, profile. Class scoping shown.
- **Principal** (A–L): dashboard, teachers/members, data roster, proofs (approval), reports, transport,
  attendance, complaints (SLA + escalation to Super Admin), staff management (**deactivate-staff** = C66 scope).
- **Driver** (A–H): dashboard, profile, vehicle, route+map, trip lifecycle (GPS), boarding pickup/drop,
  incident report, notifications.
- **Vendor FE** (A–J): dashboard, profile, assigned schools+detail, student collection list+form,
  photo capture (async AI checks), completion, notifications. C35/C73 restrictions encoded.
- **Staff**: staff role surfaces (member management, receipts, alerts).

## 3. Missing / unauthorized features

| ID | Finding | Evidence | Classification |
| --- | --- | --- | --- |
| PR-1 | **role_hub.html is untracked** (no git commit) — an unauthorized launcher page | `git status` shows `?? role_hub.html` | Unauthorized/untracked |
| PR-2 | **No Principal or Staff prototype report** — only READMEs; the other 4 roles have numbered reports | `Reports/Phase1/` has 01–04 only | Documentation gap |
| PR-3 | **No report/spec for `school_id_dashboard.html`** (Web dashboard) beyond screenshots | no numbered report | Documentation gap |
| PR-4 | README headers still say **"ADR-002 Flutter is PROPOSED, NOT owner-approved"** — stale after the 21 Nov approval | `README.md` line 5 | Stale wording (must be reconciled) |
| PR-5 | Prototypes are **mock data only** — no real student/school data (correct, compliant) | reports confirm mock | Compliant (no violation) |
| PR-6 | **No prototype covers** Public eCommerce, Vendor portal (Main/Sub), Designer, Admin/Super Admin portal, production/QC — M6+ surfaces have no UI prototype | inventory | Coverage gap (not a violation) |

## 4. Permission compliance (audited)
- **No permission violation found.** `deactivate-staff` in the Principal app is within **C66** (Principal may
  suspend/deactivate Teachers & Staff in own school, never another Principal or Super Admin). "Escalation to
  Super Admin" is a complaint SLA per **C56**. Mock receipts/transport alerts are data, not actions.
- Sensitive-field handling is compliant: **Aadhaar/mobile masked**; QR uses a signed token, not a raw DB id.
- **Open items correctly flagged, not resolved** (per the "flag, don't resolve" rule): vCard parent-phone
  privacy review (§15.4), QR public-field privacy approval (§15.4). These need owner/DPO approval.

## 5. Suitability for reuse
| Prototype | Reuse verdict | Reason |
| --- | --- | --- |
| Student, Teacher, Principal, Driver, Vendor FE, Staff | **Conditionally reusable** as the mobile UI design reference — maps 1:1 to Flutter (ADR-002 now approved) | Design fidelity high (Material You, responsive, browser-verified); but **no owner approval yet**, and the framework is Flutter-now-approved so the design is reusable, the HTML is not production code |
| School ID-card dashboard | **Reusable** as the school web dashboard design reference | Matches §15/§14 school surfaces |
| Role hub | **Not reusable as-is** — untracked, undocumented | Requires owner decision + documentation |
| Prototype ZIP / screenshots | **Evidence only** | Not implementation artifacts |

## 6. Recommendation (proposed — NOT approved)
- **Do not delete, overwrite or merge any prototype** (owner instruction).
- **Do not assume the prototypes were owner-approved** — they were built on the parallel M3 track; a separate
  owner decision is required before any is reused as the production UI source.
- Reconcile the stale "Flutter PROPOSED" wording in the READMEs after the owner confirms (or this review).
- Add Principal + Staff + dashboard reports and document role_hub before any reuse.

## 7. Non-finality
Audit only. No prototype was deleted, overwritten or merged. No owner approval is implied.
