# EDUMID — M1 RBAC & PERMISSION ENFORCEMENT MATRIX

> M1 implementation specification · 21 Nov 2026 · **Planning only — no code.**
> Source: PRS §9 (permission reference, authoritative), §5.1 (access/device), §14.13, C73, BR-012/013.

## 1. Principle
The permission matrix is **PRS §9** (32 actions) restated. A cell "not granted" means no approved
decision gives the role that action — developers must not add it. Admin cannot grant beyond its own
permissions (BR-012); no self-promotion to Super Admin (BR-013).

## 2. Access & device matrix (PRS §5.1 / C73)
| Role | Platform | Scope |
| --- | --- | --- |
| Super Admin / Admin staff | Web | Whole platform; MFA mandatory; cannot exceed granting user's perms |
| Main Vendor / Vendor Admin | Web + mobile | Own data, view-only Sub Vendor data, own staff; MFA mandatory |
| Sub Vendor | Web + mobile | Own clients/projects only; single user at launch |
| Production Manager / Machine Operator | Web or tablet | Assigned vendors only; no finance/margin |
| Designer, Accountant | Web | Assigned projects or billing only |
| Field Photographer / Data Collector, Sales Person | Mobile (Sales also web) | Assigned schools/projects |
| Principal, Teacher, School Staff | Web + mobile | Own school; Teachers see assigned classes only |
| Student, Parent | Mobile | Own record only |
| Public registered user, guest | Web | Own orders and saved designs |

## 3. Permission enforcement (every protected action)
1. **Permission key** (e.g. `student.soft_delete`) checked server-side before data access.
2. **Scope check** — vendor/client/project/assignment, from the verified token + server relationships.
3. **Deny before touch** — no partial read; unauthorised collections return empty, never another tenant's rows.
4. **Audit** if the action is sensitive.
5. **No frontend-only authorization** (AGENTS.md hard rule).

## 4. Key permission keys by module (derived from PRS §9 — do not add beyond §9)
| Module | Permission keys |
| --- | --- |
| Vendor onboarding | vendor.approve, vendor.assign_role, vendor.set_default |
| Tenancy | client.transfer, staff.create, role.grant |
| Students | student.edit, student.soft_delete, student.perm_delete, student.lock |
| Proofs | proof.approve, proof.review, proof.delegate |
| Orders | quote.send, quote.accept, order.confirm, order.release |
| Production | prod.start (PM only), stage.update, qc.disposition, ready_dispatch (PM only) |
| Dispatch | courier.record, delivery.ack, distribution.ack |
| Finance | invoice.issue, refund.approve, wallet.topup, period.close, payout.approve |
| Complaints | complaint.close, complaint.reopen, complaint.escalate |
| Reports | report.view_scoped |
| Settings | system.settings, secrets.manage |

### Missing §9 keys — add (MR-11)
| Action | Permission key | Source |
| --- | --- | --- |
| Assign a Production Manager | pm.assign | C47 |
| Set reprint rates | reprint.rate | C57 |
| View Sub Vendor billing and margins (commercial only) | vendor.billing.view | C27, C83 |
| Suspend / deactivate a school | school.suspend, school.deactivate | C65, C63 |
| Suspend a school user | user.suspend | C66 |

### Lifecycle & scope rules (MR-9, MR-10)
- **C66 suspension scoping:** Principal suspends Teachers/Staff in **own school only**; never another Principal or a Super Admin; Teachers suspend nobody.
- **C62–C65 lifecycle:** school suspension (C65) and permanent deactivation (C64) are **Super Admin only**; Principal can only request deactivation (C63).

### §9 full enumeration (1:1 — resolves C-4)
The matrix restates ALL 32 PRS §9 actions. A "not granted" cell means no approved decision gives the role
that action — developers must not add it.
| # | Action | Who can do it | Limits |
| --- | --- | --- | --- |
| 1 | Approve a vendor application | Linked Main Vendor; Super Admin (override) | Super Admin alone assigns the final role (C2, C41) |
| 2 | Appoint or remove a Super Admin | Primary Owner | No Super Admin can transfer ownership alone (C1) |
| 3 | Set the Default Vendor | Super Admin | New registrations only (C52) |
| 4 | Transfer client ownership | Super Admin | Audited (C53) |
| 5 | Create vendor staff | Main Vendor (own staff); Super Admin (internal + Admins) | Sub Vendor is single-user at launch (C54) |
| 6 | Soft-delete a student | Teacher (assigned classes); Principal (any in school); Sub/Main Vendor (own scope) | Photo erased; Main Vendor cannot soft-delete a Sub Vendor's students (C6, C39) |
| 7 | Permanently delete a student | Super Admin only | Platform-wide, audited (C6) |
| 8 | Edit student data | Authorised users before Verify & Lock; Teacher in assigned classes | Admission Number protected; later changes by change request (C7, C24) |
| 9 | Approve a proof | Principal; delegates chosen by the Principal | Teachers review own classes but cannot approve unless delegated (C36) |
| 10 | Send a quote | Vendor or Sub Vendor | Acceptance is a separate step (C18) |
| 11 | Accept or reject a quote | Authorised school representative | Locks pricing; does not create a Print Order (C18) |
| 12 | Confirm a Print Order | Vendor or Sub Vendor | After checking products, quantities, configuration, billing terms (C18) |
| 13 | Release an order to production | Vendor or authorised Vendor Admin | Payment eligibility must pass first (C13, C18) |
| 14 | Queue and start printing | Production Manager only | Operators assist but cannot start (C13) |
| 15 | Run lamination, cutting, assembly, packing | Operators assigned to that stage by the PM | Unassigned operators cannot update stages (C45) |
| 16 | Record a QC failure and disposition | Production Manager or authorised QC Inspector | Rework, Reprint, Scrap or Hold (C31) |
| 17 | Mark Ready for Dispatch | Authorised Production Manager | Only QC-approved, packed quantities (C46) |
| 18 | Record courier and tracking | Authorised dispatch staff | Partial dispatch tracked separately (C46) |
| 19 | Confirm receipt at school | Principal | Full or partial (C26) |
| 20 | Confirm card distribution | Teacher | Own classes (C26) |
| 21 | Approve a reprint (school side) | Principal | Student requests go through the Teacher first (C25) |
| 22 | Approve a refund | Super Admin (any amount); Main Vendor (own direct, within limits) | Sub Vendor submits; Accountant processes but cannot approve own (C70) |
| 23 | Close a complaint | Principal (school-level); Super Admin (escalated) | Complainant confirms resolution first (C37) |
| 24 | Reopen a complaint | Complainant or school rep within 7 d; Super Admin after | History and SLA kept (C56) |
| 25 | Suspend a school | Super Admin | Data preserved, restorable (C65) |
| 26 | Permanently deactivate a school | Super Admin | Principal can only request it (C63) |
| 27 | Suspend a school user | Super Admin (any); Principal (Teachers/Staff own school) | Principal cannot suspend another Principal or Super Admin (C66) |
| 28 | Assign a Production Manager | Super Admin; authorised Main Vendor within hierarchy | Removal revokes access at once (C47) |
| 29 | Set reprint rates | Super Admin (defaults); Main Vendor within limits | Sub Vendor uses its Main Vendor's rates (C57) |
| 30 | View Sub Vendor billing and margins | Main Vendor (commercial only); Super Admin | Never Sub Vendor internal expenses (C27, C83) |
| 31 | Close a financial period | Super Admin; Main Vendor (own); Sub Vendor if enabled | Corrections only by adjustment entries (C85) |
| 32 | Approve payouts | Super Admin (platform); Main Vendor (own Sales Persons, within limits) | Only verified, eligible funds (C71, C77) |

## 5. Role builder rules
- Role builder grants only within the creator's own permissions (BR-012).
- No role can self-promote to Super Admin (BR-013).
- Sub Vendor is single-user at launch (C54).

## 6. Non-finality
Matrix proposal restating PRS §9/§5.1/C73. No permission is added beyond the approved matrix.
