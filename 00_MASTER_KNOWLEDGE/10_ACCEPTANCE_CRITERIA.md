# EDUMID — ACCEPTANCE CRITERIA

> Populated from the approved phase acceptance and scenario tests.
> Authoritative source: `00_MASTER_KNOWLEDGE/01_MASTER_PRS.md` (Final Developer Handoff PRS, 3 Nov 2026). Do not modify — populated mechanically from the PRS.
> Populated by Phase 0.1 Correction Pass · 21 Nov 2026 · Reference: PRS §8.1, §8.2, §25

---

# 1. Phase acceptance (PRS §8.1)

## 8. Acceptance criteria

### 8.1 Phase acceptance (SOW)
- Code review passed; documented and free of console errors.
- Performance benchmarks met: PageSpeed above 90; PDF generation under 8 seconds for 10,000 records, measured against the documented test environment.
- Cross-browser tests on the last two versions of Chrome, Firefox, Safari and Edge; mobile checks on iPhone 12, Galaxy S21 and iPad.
- Security audit passed, with no SQL injection or XSS.
- Client sign-off on functional requirements.

# 2. Scenario tests tied to the decisions (PRS §8.2)

### 8.2 Scenario tests tied to the decisions

| Area | The system must |
| --- | --- |
| Tenancy | Return no data when any endpoint receives another tenant's client, project or student ID; Sub Vendors never see parent or sibling data |
| Sign-up | Keep applicants without access until Main Vendor approval and Super Admin role assignment; reject invalid or suspended vendor codes without falling back to another tenant |
| Production authority | Allow only the Production Manager to start printing and mark Ready for Dispatch; block unreleased or unpaid orders |
| Deletion | Soft delete removes the photo and derivatives but keeps data; only Super Admin deletes permanently; a Main Vendor's delete of a Sub Vendor student becomes a request |
| Photos | Produce 1:1 output, never alter originals, route no-face and multi-face results to Needs Review, retry single failures without stopping a batch |
| Locking | Block ordinary edits after Verify & Lock; require a change request and revised proof afterwards |
| Proof | Require fresh approval for every revised proof version; record user, role, timestamp and version |
| Payments | Never mark Successful without server-verified confirmation; ignore duplicate callbacks; block production without the verified advance and dispatch without the balance |
| Invoices | Never overwrite an issued invoice; link invoices to Print Orders, payments and deliveries; credit notes reference the original invoice |
| Sessions and MFA | Expire access tokens at 15 minutes, keep school-side logins 365 days, revoke on password change or suspension, enforce mandatory MFA roles |
| Offline | Prevent duplicate records on sync, flag conflicts, never overwrite server data silently |
| Rooted devices | Block login and protected features |
| Recovery | Restore from backup within RTO 4 hours and RPO 15 minutes in a monthly test |
| Delivery | Keep orders open until every quantity is accounted for and discrepancies are resolved |

# 3. Additional acceptance scenarios (PRS §25)

## 25. Additional acceptance scenarios from the draft

These add to the decision-linked tests in section 8.2.

| Scenario | Expected result |
| --- | --- |
| Production Manager assignment | An unassigned manager sees nothing; an assigned manager sees only assigned vendors; removal revokes access at once |
| Admission Number | A Teacher cannot edit it; a wrong record is deactivated and a corrected one created with an audit trail |
| Teacher class scope | An unassigned Teacher gets an empty roster; an assigned Teacher sees only mapped classes |
| Reprint accounting | An approved reprint adds billable quantity and leaves the student count unchanged |
| QR security | The token cannot be enumerated; verification shows only approved fields; revoked or invalid tokens fail safely |
| Large project | 50,000+ records can be browsed, grouped and previewed without crashing |
| Staff separation | A Staff account cannot call Teacher roster or attendance endpoints |
| Persistence | Tasks, settings, proofs, production and reports survive logout, refresh and use by another authorised user |


---

## Verification
Mechanical population from the authoritative PRS. No requirement invented; no approved decision modified.
