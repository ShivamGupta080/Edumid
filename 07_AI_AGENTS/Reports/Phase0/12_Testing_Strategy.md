# EDUMID — TESTING STRATEGY

> Phase 0 deliverable · 21 Nov 2026 · Source: PRS §8.1 (phase acceptance), §8.2 (decision-linked scenario tests), §25 (additional scenarios), §22 (print engine), §14 modules.

## Test types and when they run

| Type | Scope | Modules | Runs at |
| --- | --- | --- | --- |
| Unit | Single function/service, mocks | Backend, finance rules, state machines | Each task |
| Integration | API + DB + queue together | Identity, projects, orders, finance | Each milestone |
| Permission / isolation | Cross-tenant IDs, role grants | All | §8.2 tenancy |
| Security | Injection, XSS, auth bypass, file upload, QR enumeration | Security | §8.1, M9 |
| E2E | Full workflows (import→proof→order→prod→delivery) | Core path | M5, M9 |
| Photo pipeline | Match, crop 1:1, AI queue, Needs Review | Photos/AI | M4 |
| Print engine | PDF render, chunking, fonts, DPI, checksum | Production | M8 |
| Performance | PageSpeed, 10k PDF <8s, 50k cards/day | Public, production | §8.1 |
| UAT | Client/Principal/Teacher/Vendor flows | All | M9 |
| Regression | Re-run on every change | All | Continuous |

## Decision-linked scenario tests (from PRS §8.2) — the authoritative acceptance set

| Area | Test the system must pass |
| --- | --- |
| Tenancy | No data when any endpoint receives another tenant's client/project/student ID; Sub Vendors never see parent/sibling data |
| Sign-up | No access until Main Vendor approval + Super Admin role assignment; invalid/suspended vendor codes error, no fallback |
| Production authority | Only Production Manager starts printing + marks Ready for Dispatch; unreleased/unpaid orders blocked |
| Deletion | Soft delete removes photo + derivatives but keeps data; only Super Admin deletes permanently; Main Vendor delete of Sub Vendor student becomes a request |
| Photos | 1:1 output; originals never altered; no-face/multi-face → Needs Review; single failure doesn't stop batch |
| Locking | Ordinary edits blocked after Verify & Lock; change request + revised proof afterwards |
| Proof | Fresh approval for every revised version; user/role/timestamp/version recorded |
| Payments | Never Successful without server-verified confirmation; duplicate callbacks ignored; no production without verified advance, no dispatch without balance |
| Invoices | Issued invoice never overwritten; linked to orders/payments/deliveries; credit notes reference original |
| Sessions & MFA | 15-min tokens; 365-day school-side logins; revoke on change/suspension; mandatory MFA roles |
| Offline | No duplicate records on sync; conflicts flagged; never silently overwrite server data |
| Rooted devices | Login + protected features blocked |
| Recovery | Restore within RTO 4h / RPO 15 min in monthly test |
| Delivery | Order stays open until every quantity accounted for + discrepancies resolved |

## Additional scenarios (PRS §25)

| Scenario | Expected |
| --- | --- |
| PM assignment | Unassigned manager sees nothing; assigned sees assigned vendors; removal revokes at once |
| Admission Number | Teacher cannot edit; wrong record deactivated + corrected with audit trail |
| Teacher class scope | Unassigned teacher = empty roster; assigned = mapped classes only |
| Reprint accounting | Approved reprint adds billable quantity, student count unchanged |
| QR security | Token not enumerable; only approved fields; revoked/invalid fail safely |
| Large project | 50,000+ records browsed/grouped/previewed without crash |
| Staff separation | Staff account cannot call Teacher roster/attendance endpoints |
| Persistence | Tasks/settings/proofs/production/reports survive logout/refresh/other user |

## Phase acceptance (PRS §8.1)
- Code review passed; documented; no console errors.
- PageSpeed > 90; PDF < 8 s for 10,000 records (documented test env).
- Cross-browser: last 2 versions Chrome/Firefox/Safari/Edge; mobile on iPhone 12, Galaxy S21, iPad.
- Security audit passed, no SQLi/XSS.
- Client sign-off on functional requirements.

## Print engine tests (PRS §22)
- Validate required fields, photo resolution, embedded fonts, approved template version; list failures per record.
- Chunk-split across worker pool; retry a failed chunk without restarting job.
- Deterministic assembly; bookmarks, crop marks, colour bars, ICC applied; checksum in render manifest.
- Resume/regenerate from last generated page at chunk boundaries.
- Pre-flight report: missing photos, overflow text, low-res images, font substitution.
- Performance profile recorded before measuring (server, software, card design, output, procedure, reporting).

## Module → test-type map

| Module | Unit | Integration | Permission | Security | E2E | Perf |
| --- | --- | --- | --- | --- | --- | --- |
| Identity/tenancy | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Projects/students | ✓ | ✓ | ✓ | | ✓ | |
| Photos/AI | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Design/proofs | ✓ | ✓ | ✓ | | ✓ | |
| Orders/production | ✓ | ✓ | ✓ | | ✓ | |
| QC/reprint | ✓ | ✓ | | | ✓ | |
| Delivery | ✓ | ✓ | ✓ | | ✓ | |
| Finance | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Complaints/tasks | ✓ | ✓ | ✓ | | ✓ | |
| Notifications | ✓ | ✓ | | | ✓ | |
| Mobile | ✓ | ✓ | ✓ | ✓ | ✓ | |
| Public site | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Print engine | ✓ | ✓ | | ✓ | | ✓ |
| Reports | ✓ | ✓ | ✓ | | | |

## Rules
- A test may never be reported passed unless actually executed and verified (knowledge-base rule).
- Tests live with the code, run in CI at every milestone; regression suite runs on every change.
- Test data is synthetic only — never real student/Aadhaar/financial data.
