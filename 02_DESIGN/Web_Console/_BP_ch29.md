29. QA and acceptance checklists
29.1 Screen-state checklist (apply to every major screen)
State
Acceptance check
Loading / skeleton
Skeleton matches layout; no layout jump when data arrives.
Normal data
Numbers, dates, currency and statuses formatted per section 4.11.
Empty state with next action
Clear sentence and one primary action (or who can act).
Search no results
Offers Clear filters; keeps search text.
Validation errors
Inline and summary; focus moves to first error; input preserved.
Permission denied / scope mismatch
Explains reason safely; no data leak; navigation back.
Network / offline
Banner, pending-sync indicators, retry; actions needing server are disabled with reason.
Save success / unsaved changes
Toast with link; guard on navigation.
Confirmation for critical actions
Correct dialog type (confirm, reason, type-to-confirm).
Audit / activity
Event appears with who, role, time and reason.
Responsive layout
Works at 375, 768, 1024, 1440 px; no horizontal page scroll.
Accessibility
Keyboard operable, labels, focus order, contrast, screen-reader announcements for async changes.
Pagination / large data
Server-side; stable sort; handles 100,000+ rows without freezing.
Export / print
Visible only with permission; file respects filters; audit entry written.
29.2 Scope-isolation test pack
#
Test
Expected
S1
Sub Vendor A searches for a school assigned to Sub Vendor B
No result; no hint of existence
S2
Sub Vendor opens a Main Vendor direct client by URL
Permission-denied; security event logged
S3
Main Vendor opens a Sub Vendor project
Visible with view-only banner; no edit or delete controls
S4
Teacher opens a class they are not assigned to
Permission-denied; not listed in filters
S5
Parent switches child ID in URL
Permission-denied
S6
Field Executive tries web login
Blocked with message to use mobile app
S7
Designer tries mobile app login
Blocked (web-only)
S8
Accountant opens an order outside authorised scope
Permission-denied
S9
Customer changes order ID in tracking URL
Permission-denied
S10
Principal opens another school’s student
Permission-denied; not searchable
29.3 Cross-role end-to-end scenarios
Scenario
Steps across roles
Expected result
E2E-1 New school to delivered cards
Super Admin approves vendor → assigns school → Main Vendor creates project and Field Executives → Field captures data and photos → AI processes → Teacher verifies → Principal Verify & Lock → Principal selects design and rules → Designer prepares proof → Principal approves and project locks → Principal creates and confirms order → Accountant invoices → PM starts printing, Operators execute, QC → PM dispatches → Principal confirms delivery → Order Closed
Every status change appears in audit and notifications; each role only sees its own scope; Parent / Student see milestones only
E2E-2 Correction after approval
Parent requests correction on a locked student → Principal approves → record updated → proof version bumped → Principal re-approves → order unaffected if not confirmed
Previous approval shows Superseded; fresh approval required
E2E-3 Reprint
PM finds defects in QC → creates reprint request → Vendor approves → linked job printed → dispatched
Priority from vendor preserved; audit of approver
E2E-4 Public order
Customer orders → payment verified → Super Admin assigns Main Vendor → Main Vendor routes to Sub Vendor → production → dispatch → delivered
Customer sees milestones only; Sub Vendor sees only routed order
E2E-5 Permanent deletion
Principal soft-deletes student → request to Super Admin → Super Admin approves with type-to-confirm
Record removed; audit retained; blocked if in confirmed order unless exception
E2E-6 Vendor suspension
Super Admin suspends a vendor with open jobs
Open work listed; new assignments blocked; schools notified per policy
29.4 Performance and usability targets (proposed)
List screens: first meaningful render < 2 s for 50 rows at the 95th percentile; filter application < 1 s.
Field capture loop: shutter to preview < 1 s on mid-range devices.
Proof review: next / previous student < 500 ms (prefetch).
Dashboard tiles: refresh within 60 seconds of a source change.
Bulk operations on up to 5,000 records run as background jobs with progress and a result report.