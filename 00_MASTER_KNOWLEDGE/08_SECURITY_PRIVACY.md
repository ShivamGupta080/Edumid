# EDUMID — SECURITY & PRIVACY REQUIREMENTS

> Populated from the approved security baseline and security decisions.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — this file is populated mechanically from the PRS and is subject to the same change control as the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §5.6, §3.9

---

# 1. Security baseline (PRS §5.6)

### 5.6 Security baseline
- Backend-enforced tenant scope and permissions on every endpoint, with negative tests using cross-tenant IDs.
- TLS everywhere, encryption at rest, hashed passwords, rotating tokens, secrets outside code.
- MFA by role (C60), rooted-device blocking (C42), audit log for every sensitive action, private file storage with signed URLs.
- Demo accounts and token-less sessions removed from production.


# 2. Security, sessions and account lifecycle (PRS §3.9, C58–C66)

### 3.9 Security, sessions and account lifecycle (C58–C66)

In plain words: how the system stays safe, recoverable and under control, and what happens when a school or user must be paused or removed.

Developers must:
- Meet backup targets of RPO 15 minutes and RTO 4 hours, with monthly restore tests.
- Issue 15-minute access tokens with rotating refresh tokens, and revoke sessions on password change, suspension or role change.
- Enforce MFA by role and keep every suspension, deactivation and deletion audited with a recorded reason.
- Keep suspension (temporary, restorable) and deactivation (Super Admin only, data preserved) as separate flows.

| ID | Topic | Final approved rule |
| --- | --- | --- |
| C58 | Backup and disaster recovery | Full backup daily, incremental backups more often. RPO maximum 15 minutes; RTO within 4 hours. Daily backups kept 30 days, monthly backups 12 months. Backups are encrypted, off-site and in a separate location or account. Restore tests monthly. The plan covers the database, student photos, PDFs, designs and production records. Backup access is restricted and audited. The developer validates feasibility and cost before building. |
| C59 | Security and encryption | HTTPS/TLS for all traffic. Encryption at rest for sensitive database fields and stored files. Strong password hashing, never reversible encryption. Secure token generation, storage, expiry and revocation. Keys and secrets kept apart from source code and database records. Backend-enforced role permissions and vendor/school isolation. Audit logging for sensitive operations. Security testing before launch and periodically after. |
| C60 | Multi-factor authentication | Mandatory for Super Admins, Main Vendors and Vendor Admins. Optional or configurable for Sub Vendors and other vendor staff. Available to Principals and school administrators. Methods: authenticator apps and email OTP; SMS OTP may be added. Recovery codes or authorised recovery are required. Enrolment, changes, failed attempts and recovery are audited. Trusted devices have configurable expiry and revocation. |
| C61 | Login sessions | A 365-day persistent login applies only to Principal, Teacher and School Staff. Parent, Student, Main Vendor and Sub Vendor have separate policies. Access token lasts 15 minutes and refreshes automatically in the background; refresh tokens are stored securely and rotated. Password change, account suspension, role change, security incident or manual logout revokes the session. |
| C62 | Inactive accounts | Principal, Teacher and Staff accounts stay active after long periods without login. Inactivity alone never triggers logout or deactivation. Super Admin or an authorised Principal can deactivate accounts; deactivation removes access immediately; reactivation needs authorised approval. All actions audited. |
| C63 | School account deactivation | Only Super Admin can permanently deactivate a school account; the Principal can request it. Deactivation blocks login for Principal, Teachers and Staff immediately. Student records, photos, attendance, ID-card projects, invoices and production history are preserved. Pending transactions and obligations stay accessible to Super Admin. Reactivation needs Super Admin approval. |
| C64 | School data retention and deletion | Deactivated school data is preserved until an authorised deletion decision. Super Admin can start permanent school-data deletion with explicit confirmation and a recorded reason. Financial and legally required audit records are kept as the law requires. Student personal data, photos and documents follow the retention and privacy policy. Backups and temporary copies follow secure-deletion and expiry rules. Every request, approval and completed deletion audited. |
| C65 | School suspension | Super Admin can suspend a school account temporarily without deleting data. Suspension blocks login immediately and can be lifted without full reactivation. Permanent deactivation (C63) stays a separate process. Record reason, start date, optional expiry and restoration history. Suspended users see an account-status message. |
| C66 | Suspending individual school users | Super Admin can suspend any Principal, Teacher or Staff account. A Principal can suspend or deactivate Teachers and Staff in their own school but not another Principal or a Super Admin. Teachers cannot suspend anyone. Suspension revokes sessions and access immediately. Every suspension, reason, approval and restoration audited. |


## Hard rule (from AGENTS.md / .hermes.md)
No real student photos, Aadhaar data, parent phone numbers, financial credentials, production passwords or real school datasets in the agent knowledge base. Use synthetic/test data during development.


---

## Verification
This file is a mechanical population from the authoritative PRS. No requirement was invented and no approved decision was modified. Any change must go through PRS change control (§26).
