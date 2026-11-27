5. Shared record screens
These record screens appear in several roles. Each role chapter links back here and lists only role-specific differences. Header actions follow the rule that the primary action is the next logical workflow step for the viewer; everything else goes under “More”.
5.1 Student record
Tab
Content
Visible to
Overview
Square photo (with status chip), name, admission number, class/section, completeness meter (% of mandatory fields and photo), data status, photo status, verification status, proof status, open correction badge, project and academic year.
All roles with student access
Profile details
Grouped fields: Identity (name, admission number, DOB, gender, blood group), Academic (class, section, roll number, house), Contact (address, mobile, email), Transport (mode, route/stop where configured), Custom project fields. Locked fields show a lock and reason.
Principal, Teacher (approved fields only), Field Executive (fields enabled for collection), Vendor roles (read), Super Admin
Parent / guardian
Father, mother, guardian names, primary and alternate mobile, email, relationship; link status to parent account (Linked / Invite sent / Not linked).
Principal, Teacher (per permission), Super Admin, Vendor roles (read)
Photos
Original, processed result, retake history, AI processing status and attempts, quality indicators, capture source (Field Executive / Teacher / Parent / Student / Bulk import), capture date.
Principal, Teacher, Field staff (own captures), vendor roles per permission, Super Admin
Card / proof
Assigned design (and which rule matched), proof version, proof status, approved version and approver, print-ready indicator, order and dispatch status for this student’s card.
Principal, Teacher (assigned class), Designer (read), vendor roles, Student / Parent (approved version only)
Verification
Verification history: submitted, verified, returned (with reason), Verify & Lock events with user and time.
Principal, Teacher (assigned class), vendor roles (read), Super Admin
Corrections
Open and closed correction requests with requester, field, current vs proposed value, reason, evidence, decision, decided by.
Principal, Teacher, requester, vendor roles (read), Super Admin
Activity / audit
Standard audit trail (section 4.9).
Principal, Super Admin, vendor roles (scoped)
Notes
Internal notes and client-visible messages (4.8).
Staff roles; client-visible items to school roles
Student record — header actions
Action
Who
Condition and result
Edit
Principal, Teacher*, Field Executive*, Super Admin, vendor roles*
Record not Verified & Locked. Opens edit form with field-level permissions. Admission Number is non-editable for Teachers.
Capture / replace photo
Principal, Teacher*, Field Executive (mobile)
Opens square capture / upload. Replaces active photo; previous photo kept in history; re-queues AI processing.
Submit for verification
Editor of the record
Mandatory fields and photo present. Status Draft → Submitted → Pending Verification.
Verify
Teacher (assigned class), Principal
Status Pending Verification → Verified (not yet locked if two-step is configured).
Return for correction
Teacher, Principal
Reason required. Status → Correction Required; owner notified.
Verify & Lock
Teacher (assigned class), Principal
Ends ordinary editing. Subsequent changes go through correction request / controlled unlock.
Request correction
Principal, Teacher, Parent, Student (where enabled), Field Executive (via Incomplete queue)
Opens form F5; routed to approver per section 24.
Soft-delete
Principal (any student in school, approved workflow), vendor roles within approved scope
Reason required; removes active photo and derivatives; retains record data; reversible via Restore.
Restore
Role that soft-deleted, or higher scope
Record returns with its previous status; photo must be recaptured if derivatives were removed.
Permanent delete
Super Admin only
Via deletion-approval queue with type-to-confirm; blocked if linked to a confirmed order unless exception approved.
APPROVED RULE (carried from v1.0): Platform-wide permanent student deletion is Super Admin-only. Permitted role-level soft-deletion retains record data while removing the active photo and derivatives according to approved policy. Admission Number is not editable by Teachers. Verify & Lock ends ordinary editing.
5.2 School / client record
Tab
Content
Visible to
Overview
School name and code, status chip, assigned vendor (or “Unassigned”), principal and primary contact, active projects, total students, data completion %, orders in progress, open tickets.
Super Admin, Primary Owner, assigned vendor roles, Principal (own)
Profile
Legal and display name, board, type, address, city, state, PIN, phone, email, logo, GSTIN (if any), UDISE+ code (if any), campus / location details.
Same + Accountant (billing fields)
Contacts
Principal and authorised contacts with role, mobile, email, preferred channel, approver flag (proof approval delegate).
Same
Campuses / locations
Independent campus or location records linked by reference only; no assumed parent–child hierarchy.
Same
Projects
All projects by academic year with status, progress, proof status and order status.
Same
Vendor history
Assignment and reassignment history with dates, actor and reason.
Super Admin, Primary Owner, Main Vendor (own)
Documents
Agreements, onboarding forms, GST certificate, authorisation letters; version and uploader.
Super Admin, assigned vendor roles; Principal (own, selected types)
Communication
Internal notes and client-visible messages; ticket links.
Staff roles
Activity / audit
Standard audit trail.
Super Admin, Primary Owner, vendor roles (scoped)
Header action
Who
Result
Assign / reassign vendor
Super Admin; Main Vendor can request reassignment
Opens assign dialog; reassignment requires reason and shows impact on open projects and orders (workflow 24.2).
Create project
Super Admin, Main Vendor*, Sub Vendor (if permitted)
Opens project setup wizard (F3).
Activate / suspend / put on hold / archive
Super Admin
Reason required; suspended school blocks new orders and shows banner to vendor roles.
Edit profile
Super Admin, assigned vendor roles*, Principal (change request)
Principal edits go through Profile change request approved by Super Admin or vendor.
5.3 Project record
Tab
Content
Visible to
Overview
Project name, school, academic year, status, scope/products, overall progress ring, milestone timeline, deadline and SLA, proof status, lock state, order status.
All project roles
Scope & setup
Products (student cards, teacher cards, staff cards, driver cards, other), class range, custom fields, photo specification, data-collection window, assigned vendor / Sub Vendor.
Super Admin, vendor roles, Principal (read)
Data collection
Class-wise table: students, with photo, incomplete, submitted, pending verification, locked; field executive assignments and last activity.
Super Admin, vendor roles, Principal, Teacher (assigned classes)
Design & proof
Design selected or “Design Not Selected”, rule list, unmatched students count, proof version, review status, approver, lock state, version history.
Principal, Super Admin, vendor roles (view or action as permitted), Designer (assigned)
Orders
Print orders created for the project, with status and locked quantity.
Principal, vendor roles, Super Admin, Accountant (billing view)
Staff & assignments
Field Executives, Designers, Production Manager, Teachers assigned to this project.
Super Admin, vendor roles, Principal
Milestones
Planned vs actual dates and owner; overdue highlight.
All project roles
Activity / audit & Notes
Standard.
Staff roles
Header action
Who
Condition and result
Edit setup
Super Admin, Main Vendor*
Not editable for locked products once an order is confirmed.
Select / change design
Principal; Super Admin / vendor with permission
Only valid until proof is Approved and Locked; changing design after approval creates a new proof version needing fresh approval.
Lock project proof
Principal (or delegated approver) on final approval; Super Admin override
Project-scoped; records approver, role, time and proof version.
Reopen proof
Super Admin, or Principal with approval per policy
Reason required; new proof version; previous approvals marked superseded.
Archive / close
Super Admin, Main Vendor*
All orders closed or cancelled; confirm dialog.
APPROVED RULE (carried from v1.0): Project design assignment is not considered applicable until a design is selected and assignment rules are defined. Proof review, lock and approval are project-scoped.
5.4 Vendor record
Tab
Content
Visible to
Overview
Vendor name, code, type (Main / Sub), status, parent Main Vendor, active clients, projects, SLA performance, last activity.
Super Admin, Primary Owner, Main Vendor (own and Sub Vendors), Sub Vendor (own)
Profile & contacts
Legal / trade name, PAN, GSTIN, address, service area, contact persons, capabilities.
Same
Documents / KYC
Uploaded documents with type, expiry, verification status and verifier.
Super Admin, Primary Owner; vendor sees own
Hierarchy
Main Vendor → Sub Vendors tree with status; click-through to Sub Vendor.
Super Admin, Primary Owner, Main Vendor
Clients & projects
Schools and projects assigned.
Same
Staff & roles
Production Managers, Field Executives and other users under this vendor.
Super Admin, vendor (own)
Performance / SLA
On-time collection, proof turnaround, production on-time %, rework %, ticket SLA.
Super Admin, Primary Owner, Main Vendor (own and Sub Vendors)
Activity / audit
Standard.
Super Admin, Primary Owner
Header action
Who
Result
Approve / reject / request information
Super Admin
Application review (see chapter 8).
Issue / validate / revoke vendor code
Super Admin, Primary Owner
Revocation uses type-to-confirm and lists impact.
Activate / suspend / archive
Super Admin, Primary Owner
Reason required; suspended vendors cannot receive new assignments; in-flight work is listed.
Assign schools / projects
Super Admin (to Main Vendor); Main Vendor (to Sub Vendor)
Assign dialog with scope selection.
5.5 Print order record
Tab
Content
Visible to
Overview
Order ID, school, project, products, locked quantity, status chip, production owner, vendor priority, SLA, dispatch progress, timeline.
Principal, vendor roles, Super Admin, PM
Items
Line items by product and class/group with quantities; lock icon after confirmation.
Same; amounts by permission
Billing
Rates, taxes, totals, invoice link, payment status.
Super Admin*, Main Vendor*, Accountant, Principal (own billing view as permitted)
Proof & files
Approved proof version, print-ready package status, file readiness.
Principal, Designer, PM, vendor roles
Production
Job status, schedule, operator tasks, QC result, quantity produced.
PM, vendor roles, Super Admin; Principal sees milestones only
Dispatch & delivery
Batches, partial dispatch, courier / tracking (if integrated), received quantity, discrepancies.
Principal, vendor roles, PM, Super Admin
Corrections / reprints
Correction and reprint requests linked to this order with status and decision.
Principal, vendor roles, PM, Super Admin
Activity / audit & Notes
Standard.
Staff roles
Header action
Who
Condition and result
Submit for confirmation
Principal / vendor creator
Draft → Awaiting Confirmation; checks proof approved and locked.
Confirm order
Authorised confirmer per workflow (Principal / vendor / Super Admin)
Awaiting Confirmation → Confirmed; locks product, quantity and billing; creates production job.
Hold / Cancel
Super Admin, Main Vendor*
Reason required; cancel is blocked once printing has started unless exception approved.
Request correction / reprint
Principal, vendor roles, PM (initiate and track)
Opens F9; approval by Vendor / Admin.
Confirm delivery
Principal / school-authorised user
Records received quantity and discrepancies.
APPROVED RULE (carried from v1.0): Confirmed print orders lock product, quantity and billing. Controlled corrections / reprints follow the approved workflow.
5.6 Proof review screen
Proof review is a dedicated, focused screen rather than a tab because approvers need to look at real student cards at scale.
Zone
Specification
Header
Project, proof version, status chip (Preview / Review / Correction / Approved / Locked), approver of record, due date, and a banner “Changes after approval require fresh approval”.
Left panel — navigator
Filter by class, section, design rule, status (Not reviewed / Flagged / OK), search by name or admission number. Counts by class. Shows “Unmatched to any rule: n” in red until zero.
Centre — card preview
Front and back at print aspect ratio with bleed/trim guides toggle. Zoom 50–300%. Next / previous student. Real student data and square photo are shown (not sample data) once Actual preview is enabled.
Right panel — checks
Auto checks: text overflow, missing photo, photo quality, unmatched rule, long-name truncation, missing mandatory field. Each check links to the offending student.
Reviewer actions
Flag student (with comment), mark reviewed, request correction (reason, optional annotation on card), add overall comment.
Footer — decision
Approve proof, Reject, Request correction. Approve is enabled only when unmatched = 0, no unresolved critical checks, and reviewer has approval rights. Approval dialog shows version number, student count and records approver, role, time.
Delegation indicator
Shows “Delegated approver: [name]” when the Principal has delegated final approval.
Version history drawer
Each version: created by, date, change summary, status, approver. Compare two versions side by side.
APPROVED RULE (carried from v1.0): Principal is default school-wide proof approver and may delegate final approval to selected school users. Approval records approver, role, time and proof version; a changed proof requires fresh approval.
5.7 Production job record
Tab / zone
Content
Header
Job ID, order, project, quantity, vendor priority (read-only for PM), schedule, status chip, SLA.
Specification
Locked order specification, card size and material, print files and readiness checklist, special instructions.
Tasks
Operator tasks with machine, assigned operator, target quantity, progress, status.
Execution log
Start print, pause / resume (with reason), issues, quantities produced, waste/defect record (if configured).
Quality control
QC checklist, inspector, pass / fail per batch, defect reasons, photos.
Reprints
Reprint requests and outcomes.
Dispatch
Packing details and dispatch batches.
Activity / audit
Standard.