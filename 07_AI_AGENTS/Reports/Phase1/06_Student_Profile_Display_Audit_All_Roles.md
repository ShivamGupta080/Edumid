# Student-Profile Display Audit — All Web + Mobile Users

Date: 29 Nov 2026 · Read-only audit (no code changed except the tracker RBAC gate already committed)
Scope: where a student's profile DISPLAYS, user-wise, with screen numbers. PRS/PII compliance checked per surface.

## Summary
Every role app/console surfaces the student profile in a PRS-correct way. **No PII violation found**:
- Student & Parent are strictly read-only (C28 — own record, no edit/send-print/mark-received).
- Vendor / Sub-Vendor / Admin / PM / Super Admin / Staff consoles all **withhold parent phone, address, DOB** (PRS C28 minimal PII). Vendor is granted parent NAME only.
- Mark Received stays a school-app action; web consoles render it informational (never a button).
- Driver app has NO full-profile screen (PRS §14.13 — identification + emergency fields only).

## Mobile role apps (10 student-facing)

| Role | App | Roster / entry | Full profile surface | PII / PRS note |
|---|---|---|---|---|
| Student | student_app_prototype | S1 (own hero card) | **S10** profile | C28 own-record only, read-only |
| Parent | parent_app_prototype | P9 wards | **P10** ward-dash Details | C28 read-only, pick-a-child |
| Teacher | teacher_app_prototype | T4 students (iframe → tracker_mobile) | **T5** (iframe tracker detail) + T7 verify | C24 edit own classes, C26 confirm distribution |
| Principal | principal_app_prototype | PR5 data roster | **PR6** student | Full school record; parent address/contact + national ID/income/fee stripped (DTO projection, C28) |
| Staff | staff_app_prototype | ST4 students | **ST5** student | C26 receipt verification / mark-received |
| Vendor FE | vendor_fe_app_prototype | V5 students | **V6** collect form | C73 capture photo/data only |
| Driver | driver_app_prototype | D4 students | — (no full profile) | PRS §14.13 |
| Super Principal | super_principal_app_prototype | SP7 data | **SP8** student | C6 permanent-delete approval; MAY mark-received |
| Vice Principal | vice_principal_app_prototype | VP5 data | **VP6** student | Edit; MAY mark-received |
| School Coordinator | school_coordinator_app_prototype | SC5 data | **SC6** student | Edit (assigned); MAY mark-received |

Non-student-facing mobile: designer_app (card design — 1 profile-field hit, design context only), operator_app (0), role_hub.html (nav hub).

## Web consoles (10 user roles)

| Role | Console | Student surface (route) | PII compliance |
|---|---|---|---|
| Main Vendor | vendor_console | `student` detail → "Profile" tab (`VN_detailStudent`) | parent NAME only; phone/address/DOB withheld server-side (PRS C28) ✓ |
| Sub Vendor | sub_vendor_console | `student` detail (`SV_detailStudent`) — masked | adm/roll/class/school only; "PII Masked — no real student PII stored" ✓ |
| Admin | admin_console | `student` drill (`AD_drillStudent`) | identifiers + minimal PII; parent phone/address/DOB withheld (PRS §4) ✓ |
| Super Admin | super_admin_console | no student PII (aggregates/status only) | counts + production status only; no names/photos/class lists ✓ |
| Production Manager | production_manager_console | `student` detail (`PM_detailStudent`) | adm + name + class ONLY (C73); no parent/DOB/address ✓ |
| Staff | staff_console | `stf-student` detail (`STF_detailStudent`) | no parent phone/address/DOB on staff record; accountant sub-view = billing identifiers only (C28) ✓ |
| Staff Dataclerk | staff_dataclerk_console | bulk import / photo-match (Adm No → Roll No) | minimal; no dedicated profile detail ✓ |
| Staff Designer | staff_designer_console | bulk import / photo-match | minimal ✓ |
| Staff Operator | staff_operator_console | bulk import / photo-match | minimal ✓ |
| Staff Accountant | staff_accountant_console | bulk import / photo-match | billing identifiers only (adm, name, class, qty — C28) ✓ |

Non-user-facing web: ecommerce_storefront.html (public order page), index.html (console hub).

## Findings / observations
1. **Tracker RBAC gate (this session):** `tracker_mobile.html` now embeds `?role=<role>` + `?scope=<cls,cls>`. Verified:
   - student/parent → 0 action buttons, per-card "View-only (C28)" note; teacher → Edit + Send Print + Mark Received + Request Edit; staff → Edit + Mark Received + Request Edit; vendor → Send Transit + Mark Delivered (7 cards view-only); principal → + Lost & Reprint (C25); super principal → delete + Send Print + Mark Received + Request Edit; standalone → full access (backward compatible).
   - `?scope=5A,5B` correctly filters the roster (normalized class match) and the header chip shows `ROLE · scope`.
   - The detail sheet actions are gated by the same `can()`; the live renderer is the T4-compact override (`V.compactCardHTML`), which was the one that had to be gated (the earlier base renderer is overridden, so gating only it would have silently kept the old ungated buttons).
2. **PR6 (Principal) verified live:** name / class & section / roll / admission (protected C24) / DOB / blood / father / mother render; parent address & contact NOT rendered (consistent with C28 — parent fields are the withheld PII). "National ID, income, fee balance, vendor margins stripped server-side (DTO projection)".
3. **Driver app** intentionally has no full profile — transport staff get identification + emergency fields only (PRS §14.13). Don't build a profile screen there.
4. **4 staff variants** (dataclerk/designer/operator/accountant) share one codebase; none has a dedicated student-profile detail — students surface only through the bulk-import / photo-match tables.

## Verified in browser
- tracker_mobile.html: all 10 roles + scope filters + detail sheet (student/teacher/vendor).
- principal_app_prototype.html: PR5 → PR6 full profile render.
- Web consoles: source-level PII-gate verification (no phone/address/DOB rendered anywhere a vendor/admin/PM/staff surface).
