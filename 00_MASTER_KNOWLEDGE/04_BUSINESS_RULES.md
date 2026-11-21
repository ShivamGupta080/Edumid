# EDUMID — BUSINESS RULES

> Populated from the approved business-rules catalogue.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — this file is populated mechanically from the PRS and is subject to the same change control as the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §18 (BR-001…BR-099)

---

## 18. Business rules catalogue

Each rule has a stable ID so tickets and test cases can refer to it. The last column shows the rule's final standing after the 87 decisions: Active means it stands as written in the draft; Changed or Replaced names the decision that altered it, and the rule is stated in its final form.

### 18.1 Tenancy and access

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-001 | A Sub Vendor cannot create a Sub Vendor. | Active |
| BR-002 | A client has exactly one owning vendor at any time; a separate servicing Vendor is recorded. | Changed (C53) |
| BR-003 | Only Super Admin can transfer a client to another vendor. | Active |
| BR-004 | A Sub Vendor can never read its parent's direct clients or sibling Sub Vendors' data. | Active |
| BR-005 | A Main Vendor views Sub Vendor clients and projects but cannot edit or delete them without Super Admin approval. | Active (C11) |
| BR-006 | Access to a module does not grant create, edit, delete or approve actions in it. | Active |
| BR-007 | A Main Vendor cannot create a client inside a Sub Vendor's profile. | Active |
| BR-008 | Suspending a vendor disables login and changes, keeps data and ownership, and is audited. | Active |
| BR-009 | A Production Manager with no vendor assignment sees no vendor data. | Active |
| BR-010 | Removing a Production Manager assignment revokes access on the next request. | Active; active jobs must be transferred (C47) |
| BR-011 | Admin and Super Admin cannot use the mobile app. | Active |
| BR-012 | An Admin cannot grant permissions beyond their own. | Active |
| BR-013 | No user can promote themselves to Super Admin; only the Primary Owner appoints Super Admins. | Changed (C1) |
| BR-014 | Authorisation is checked on the server for every request, even when the client sends a valid-looking ID. | Active |

### 18.2 Registration and authentication

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-020 | Public sign-up never grants an active role; it creates a pending account. | Active (C2) |
| BR-021 | Mobile OTP and email verification are both required to complete sign-up. | Active |
| BR-022 | Pending users cannot open protected modules. | Active |
| BR-023 | Vendor code is system-generated, unique, starts at mID1008, increments and is never reused. | Active |
| BR-024 | School code is typed by the school, unique, normalised for case and spaces. | Active |
| BR-025 | An unknown or inactive vendor code at sign-up produces an error, not a fallback. | Active |
| BR-026 | A blank vendor code routes the applicant to the Default Vendor. | Active (C52) |
| BR-027 | Super Admin sign-in needs email or OTP verification each time. | Active, plus mandatory MFA (C60) |
| BR-028 | Access tokens last 60 minutes; refresh tokens expire after 90 days of inactivity. | Replaced: 15-minute tokens, 365-day login for school-side roles (C61) |
| BR-029 | Password change, disable or role change revokes sessions. | Active; suspension and incidents also revoke (C61, C66) |
| BR-030 | OTP expires, works once, and has retry and resend limits. | Active |
| BR-031 | A client added by its parent vendor needs no further approval; credentials go by email and SMS. | Active |

### 18.3 Student data

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-040 | Admission Number is unique within a school. | Active |
| BR-041 | A Teacher cannot edit Admission Number; a wrong one is fixed by deactivating and re-adding. | Active (C24) |
| BR-042 | Students are never hard deleted by any role. | Changed: only Super Admin permanently deletes (C6) |
| BR-043 | Soft delete is allowed only while the project is in Draft or Data Collection. | Active; soft delete also erases the photo (C6, C33) |
| BR-044 | After printing starts, the record cannot be edited; a fix is a reprint request. | Changed: staged locking (C7) |
| BR-045 | Photos stay editable until the Teacher sends the record to print and it is printed. | Changed: edits end at Verify & Lock; later photo changes use the change-request flow (C7) |
| BR-046 | An unassigned Teacher sees an empty roster. | Active |
| BR-047 | Teachers add students only in assigned classes and as Form Settings allow. | Active (C24) |
| BR-048 | Duplicates are matched on school and Admission Number, never name alone. | Active |
| BR-049 | Teacher and Staff screens never show national ID, income, fee balance or vendor margin data. | Active (C28) |
| BR-050 | Teacher reprint requests apply only to students of assigned classes. | Active |

### 18.4 Photos

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-060 | Matching tries Admission Number first, then Roll Number inside the chosen class. | Active |
| BR-061 | A photo key that matches two students is applied to neither and flagged. | Active |
| BR-062 | Originals are never overwritten. | Active (C33) |
| BR-063 | One failed image never stops a batch. | Active (C20) |
| BR-064 | Uploads never wait for AI; processing runs on the queue, preferably off-peak. | Active (C20) |
| BR-065 | Photo review decisions are stored with actor and time. | Active (C29) |
| BR-066 | Camera captures sync once even if retried, using an idempotency key. | Active (C43, C68) |
| BR-067 | Processed photos are 1:1 square. | New (C3) |

### 18.5 Proof, order, production

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-070 | Rejecting a proof needs at least one tag and remarks. | Active |
| BR-071 | Proof approval does not create a Print Order. | Active (C18) |
| BR-072 | Production never starts without a confirmed Print Order, released to production and started by the Production Manager. | Active (C13) |
| BR-073 | Approved template versions are immutable; a material change needs a new version and fresh approval. | Active |
| BR-074 | A project can have many Print Orders, each tracked separately. | Active |
| BR-075 | A confirmed order is never silently edited; changes create a new version. | Active |
| BR-076 | Only a QC Inspector or Production Manager can perform QC. | Active |
| BR-077 | Failed QC cards form a linked Reprint Sub-Batch; passing cards continue. | Active; disposition required (C31) |
| BR-078 | Each production stage stores actor, start, end and remarks. | Active (C45) |
| BR-079 | Delivered requires an earlier Dispatched state. | Active |
| BR-080 | A Production Manager marks Delivered only for direct delivery, with receiver name and signature or photo. | Active |
| BR-081 | A reprint adds billable cards and never changes the student count. | Active |
| BR-082 | A Production Manager cannot change approved data or designs or authorise extra quantity. | Active |
| BR-083 | Only the Production Manager starts printing; Print Operators cannot. | New (C13) |
| BR-084 | Proof approval authority defaults to the Principal and may be delegated; every revision needs fresh approval. | New (C36) |

### 18.6 Finance and service

| ID | Rule | Final standing |
| --- | --- | --- |
| BR-090 | Payment is confirmed only by a verified gateway webhook, never by the browser redirect. | Active (C87) |
| BR-091 | The same webhook event must not credit money twice. | Active (C87) |
| BR-092 | Partial payments are supported; default is 50% advance and 50% before dispatch. | Resolved (C82) |
| BR-093 | Reaching the wallet credit limit blocks new orders automatically. | Active (C76) |
| BR-094 | A Main Vendor sees Sub Vendor billing values and margins, not Sub Vendor overhead costs. | Active (C27, C83) |
| BR-095 | A client never sees vendor margins or another client's ledger. | Active |
| BR-096 | Every complaint has a unique number and an assignee. | Active |
| BR-097 | Master catalogue items are only soft deleted. | Active |
| BR-098 | Clients see milestones, not internal tasks. | Active (C51) |
| BR-099 | Task notifications fire on assignment, 72 hours before the due date, and when overdue. | Active |


---

## Verification
This file is a mechanical population from the authoritative PRS. No requirement was invented and no approved decision was modified. Any change must go through PRS change control (§26).
