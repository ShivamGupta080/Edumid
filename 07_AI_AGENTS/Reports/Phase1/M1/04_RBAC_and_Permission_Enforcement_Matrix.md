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

## 5. Role builder rules
- Role builder grants only within the creator's own permissions (BR-012).
- No role can self-promote to Super Admin (BR-013).
- Sub Vendor is single-user at launch (C54).

## 6. Non-finality
Matrix proposal restating PRS §9/§5.1/C73. No permission is added beyond the approved matrix.
