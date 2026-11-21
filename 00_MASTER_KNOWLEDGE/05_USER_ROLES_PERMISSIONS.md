# EDUMID — USER ROLES & PERMISSIONS

> Populated from the approved permission reference, access/device summary and staff management.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — this file is populated mechanically from the PRS and is subject to the same change control as the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §9, §5.1 (C73), §14.13

---

# 1. Permission reference (PRS §9 — authoritative)

## 9. Who can do what: quick permission reference

This table restates the approved decisions by action. A cell that says "not granted" means no approved decision gives that role the action, so developers must not add it.

| Action | Who can do it | Limits |
| --- | --- | --- |
| Approve a vendor application | Linked Main Vendor; Super Admin (override) | Super Admin alone assigns the final role (Main or Sub Vendor) (C2, C41) |
| Appoint or remove a Super Admin | Primary Owner | No Super Admin can transfer ownership alone (C1) |
| Set the Default Vendor | Super Admin | Affects new registrations only (C52) |
| Transfer client ownership | Super Admin | Audited (C53) |
| Create vendor staff | Main Vendor (own staff); Super Admin (internal staff and Admins) | Sub Vendor is single-user at launch (C54) |
| Soft-delete a student | Teacher (assigned classes); Principal (any student in the school); Sub Vendor and Main Vendor (own scope) | Photo is erased; Main Vendor cannot soft-delete a Sub Vendor's students and must request it (C6, C39) |
| Permanently delete a student | Super Admin only | Platform-wide, audited (C6) |
| Edit student data | Authorised users before Verify & Lock; Teacher in assigned classes | Admission Number is protected; later changes by change request (C7, C24) |
| Approve a proof | Principal; delegates chosen by the Principal | Teachers review their own classes but cannot approve the full proof unless delegated (C36) |
| Send a quote | Vendor or Sub Vendor | Acceptance is a separate step (C18) |
| Accept or reject a quote | Authorised school representative | Locks pricing; does not create a Print Order (C18) |
| Confirm a Print Order | Vendor or Sub Vendor | After checking products, quantities, configuration and billing terms (C18) |
| Release an order to production | Vendor or authorised Vendor Admin | Payment eligibility must pass first (C13, C18) |
| Queue and start printing | Production Manager only | Print Operators assist but cannot start a job (C13) |
| Run lamination, cutting, assembly, packing | Operators assigned to that stage by the Production Manager | Unassigned operators cannot update stages (C45) |
| Record a QC failure and disposition | Production Manager or authorised QC Inspector | Rework, Reprint, Scrap or Hold (C31) |
| Mark Ready for Dispatch | Authorised Production Manager | Only QC-approved, packed quantities (C46) |
| Record courier and tracking | Authorised dispatch staff | Partial dispatch tracked separately (C46) |
| Confirm receipt at school | Principal | Full or partial (C26) |
| Confirm card distribution | Teacher | Own classes (C26) |
| Approve a reprint (school side) | Principal | Student requests go through the Teacher first (C25) |
| Approve a refund | Super Admin (any amount); Main Vendor (own direct clients, within limits) | Sub Vendor submits a request; Accountant processes but cannot approve their own (C70) |
| Close a complaint | Principal (school-level); Super Admin (escalated) | Complainant confirms resolution first (C37) |
| Reopen a complaint | Complainant or school representative within 7 days; Super Admin afterwards | History and SLA kept (C56) |
| Suspend a school | Super Admin | Data preserved, restorable (C65) |
| Permanently deactivate a school | Super Admin | Principal can only request it (C63) |
| Suspend a school user | Super Admin (any); Principal (Teachers and Staff in own school) | Principal cannot suspend another Principal or a Super Admin (C66) |
| Assign a Production Manager | Super Admin; authorised Main Vendor within its hierarchy | Removal revokes access at once (C47) |
| Set reprint rates | Super Admin (defaults); Main Vendor within limits | Sub Vendor uses its Main Vendor's rates (C57) |
| View Sub Vendor billing and margins | Main Vendor (commercial figures only); Super Admin | Never Sub Vendor internal expenses (C27, C83) |
| Close a financial period | Super Admin; Main Vendor (own); Sub Vendor if its Main Vendor enables it | Corrections only by adjustment entries (C85) |
| Approve payouts | Super Admin (platform); Main Vendor (own Sales Persons, within limits) | Only verified, eligible funds (C71, C77) |


# 2. Access & device summary (PRS §5.1, C73)

### 5.1 Access and device summary

| Role | Platform | Scope |
| --- | --- | --- |
| Super Admin / Admin staff | Web | Whole platform; MFA mandatory; Admin permissions cannot exceed the granting user's |
| Main Vendor / Vendor Admin | Web and mobile | Own data, view-only Sub Vendor data, own staff; MFA mandatory |
| Sub Vendor | Web and mobile | Own clients and projects only; single user at launch |
| Production Manager / Machine Operator | Web or tablet | Assigned vendors only; no finance or margin visibility |
| Designer, Accountant | Web | Assigned projects or billing only |
| Field Photographer / Data Collector, Sales Person | Mobile (Sales Person also web) | Assigned schools and projects |
| Principal, Teacher, School Staff | Web and mobile | Own school; Teachers see assigned classes only |
| Student, Parent | Mobile | Own record only |
| Public registered user, guest | Web | Own orders and saved designs |


# 3. Staff management (PRS §14.13)

### 14.13 Staff management
- Super Admin creates internal Admin staff; a Main Vendor creates its functional staff (Designers, Data Clerks, Field Operators, Accountants); a Sub Vendor is single-user at launch (C54).
- Access by channel follows C73: field photographers and data collectors mobile only; designers, pre-press and accountants web only; production floor operators web or tablet.
- Each staff member sees only the screens for their role (photographers see only camera and photo upload).
- School Staff on mobile are separate from Teachers and must not use the Teacher model: gate security (QR or barcode scanner logging timestamped entry and exit, showing photo, admission number, enrolment status and guardian details; visitor and gate passes), transport staff (route manifest, tap-to-board, one-tap guardian call, assigned route only), office clerks (review corrections, capture or replace photos, verify delivery receipt), and a digital staff ID with QR, notifications and assigned tasks for all.


---

## Verification
This file is a mechanical population from the authoritative PRS. No requirement was invented and no approved decision was modified. Any change must go through PRS change control (§26).
