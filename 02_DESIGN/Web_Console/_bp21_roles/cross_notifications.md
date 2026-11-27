23. Notifications, approvals and audit (cross-role)
23.1 Notification catalogue
Type
Trigger
Recipients (default)
Deep link
Student / photo collection
Collection assigned, due soon, overdue, completed
Field Executive, vendor, Principal
Assignment / class progress
Data correction
Request raised, decided, returned
Requester, Principal / Teacher, vendor
Correction detail
Verification
Records submitted, returned, locked
Teacher, Principal
Verification workspace
Proof review / approval
Preview ready, correction requested, approved, locked, superseded
Principal, delegate, Designer, vendor
Proof review screen
Order confirmation
Order submitted, confirmed, held, cancelled
Principal, vendor, Accountant
Order record
Production milestones
Job ready, printing started, QC pass / fail, completed
Vendor, PM; Principal (milestones only)
Order timeline
Dispatch / delivery
Dispatched, partial dispatch, delivery awaiting confirmation, discrepancy
Principal, vendor, Super Admin
Delivery batch
Payment / invoice
Invoice issued, payment received, verified, rejected, overdue
Accountant, payer, vendor
Invoice / payment
Support ticket
Created, replied, assigned, resolved
Requester, owner
Ticket detail
SLA / escalation
SLA near breach, breached, escalated
Owner, lead, Super Admin
Ticket / task
Assignment changes
School / project / task assigned or removed
Affected user, vendor
Assignment
AI-processing result
Photo Failed / Needs Review / Success summary
Photo owner, Super Admin
AI queue / photo
Vendor onboarding
Application submitted, more information needed, decision
Applicant, Super Admin
Application
Security
New device login, permission change, export
User, Primary Owner / Super Admin
Audit entry
23.2 Notification controls
Read / unread, mark all read, filter by type and date, bulk delete from list (audit retains the event).
Preferences: per type, channel (in-app, email, SMS / WhatsApp where integrated); mandatory notifications (security, approvals) cannot be switched off.
Every notification deep-links to the affected record; out-of-scope links open the permission-denied state.
Batching: collection and AI results are batched into digests (for example every 30 minutes) to avoid noise.
23.3 Approval centre
A single place listing everything awaiting the signed-in person’s decision, available from the header task center and from a dedicated menu for approver roles.
Approval type
Raised by
Decided by
Decision screen
Outcome and side-effects
Proof approval
Designer submit / system
Principal or delegated approver
Proof review screen
Approved → Locked (project); records approver, role, time, version; order creation unlocks
Payment approval / verification
Payer, Accountant, customer
Authorised finance / Super Admin
Payment verification queue
Invoice balance updated; order released where relevant
Vendor application
Applicant
Super Admin
Application review
Vendor code issued, invite sent
Assignment approval
Sub Vendor / Main Vendor / system rule
Super Admin or Main Vendor (per level)
Assignment dialog
Scope updated; notifications
Reprint approval
PM, Principal, vendor
Vendor / Admin
Reprint request detail
Linked reprint job created
Correction / exception approval
Teacher, Principal, Parent, Student
Role-dependent (Teacher / Principal / Super Admin)
Correction detail
Record updated or request rejected with reason
Permanent deletion
Principal / vendor / system
Super Admin only
Deletion approvals
Record permanently removed per policy
Profile change
School / vendor
Super Admin / vendor
Change request detail
Profile updated
23.4 Audit trail
Fields: who, role, action, record, timestamp, before / after (when appropriate), reason / approval.
Depth by role: platform audit for Primary Owner and Super Admin; scoped audit tabs for vendors and school roles; no audit for students, parents, drivers.
Events always audited: logins, permission changes, status transitions, approvals, exports, soft-delete / restore, permanent deletion, assignment changes, locks / unlocks.
Audit entries are immutable and cannot be deleted from the UI.
24. Status and workflow catalogue
Statuses and labels must be used exactly as written here in lists, chips, filters, reports and notifications. The first lines of each workflow come from the approved v1.0 status chains; transitions, actors and side-effects are design proposals unless marked.
24.1 Vendor application
Draft → Submitted → Pending Review → Approved / Rejected / Need More Information → Active (after assignment / activation).
From → To
Actor
Condition / guard
Side-effects
Draft → Submitted
Applicant / Super Admin (Add Vendor)
Mandatory fields, documents, declaration
Notification to Super Admin queue
Submitted → Pending Review
System / reviewer
Reviewer assigned or opens it
SLA clock starts
Pending Review → Approved
Super Admin
Documents verified; no duplicate PAN / GSTIN
Vendor code issued; invite sent
Pending Review → Rejected
Super Admin
Reason required
Applicant notified
Pending Review → Need More Information
Super Admin
Items listed
Applicant notified; clock paused
Need More Information → Submitted
Applicant
Requested items supplied
Back to review queue
Approved → Active
Super Admin / system
Assignment or activation done
Vendor can operate
24.2 School onboarding and vendor assignment / reassignment
New → Pending Assignment → Assigned → Setup → Active → On Hold / Archived.
From → To
Actor
Condition / guard
Side-effects
New → Pending Assignment
System
School created without vendor
Appears in assignment queue
Pending Assignment → Assigned
Super Admin (or default routing rule)
Vendor active and in service area
Vendor notified
Assigned → Setup
Vendor
Project creation started
—
Setup → Active
Vendor / Super Admin
Project active, classes configured
School dashboard enabled
Active → On Hold / Archived
Super Admin
Reason required; open orders listed
New orders blocked while On Hold
Reassignment (sub-flow)
Main Vendor requests; Super Admin decides
Reason; impact review of open projects, orders, field staff
History entry; old vendor loses scope; new vendor gains it; notifications
24.3 Student data
Draft → Submitted → Pending Verification → Correction Required → Verified & Locked.
From → To
Actor
Condition / guard
Side-effects
Draft → Submitted
Editor (Field Executive, Teacher, Principal, import)
Mandatory fields present
Photo AI queued if new photo
Submitted → Pending Verification
System
Automatic
Teacher / Principal queue
Pending Verification → Correction Required
Teacher / Principal
Reason required
Owner notified; record editable
Correction Required → Submitted
Editor
Corrections made
Back to verification
Pending Verification → Verified & Locked
Teacher (assigned class) / Principal
No blockers
Ordinary editing ends; eligible for proof
Verified & Locked → (controlled change)
Per correction workflow
Approved correction request
New proof version if card data affected
24.4 Data correction request (proposed)
From → To
Actor
Condition / guard
Side-effects
Submitted → In Review
System
Routed to Teacher / Principal / Super Admin by field and state
Approver notified
In Review → Approved
Approver
Evidence where required
Record updated; audit; if locked, field-level unlock and re-verify
In Review → Rejected
Approver
Reason required
Requester notified
Approved → Applied
System
Edit applied
Proof version bumped if needed
24.5 Photo AI
Queued → Processing → Success / Failed / Needs Review.
From → To
Actor
Condition / guard
Side-effects
Queued → Processing
System
Worker available
—
Processing → Success
System
Quality checks pass
Processed derivative stored; original untouched
Processing → Failed
System
Error or no face found after retries
Alert in AI queue; owner notified
Processing → Needs Review
System
Low confidence or conflicting checks
Review task for owner / Super Admin
Needs Review → Success
Reviewer
Accept processed or Use original
Decision audited
Failed / Needs Review → Queued
Super Admin* / owner
Retry or new photo
New attempt counted
24.6 Proof
Design Not Selected → Rule / Assignment Setup → Preview → Review → Correction → Approved → Locked (project scope).
From → To
Actor
Condition / guard
Side-effects
Design Not Selected → Rule / Assignment Setup
Principal / authorised user
Design selected
—
Rule / Assignment Setup → Preview
Principal; Designer
Rules defined; unmatched = 0 for actual preview
Designer notified
Preview → Review
Designer
Validation passed; submitted
Approvers notified
Review → Correction
Principal / delegate / reviewer
Comments or flagged students
Designer task created
Correction → Review
Designer
Resubmitted as new version
Approvers notified
Review → Approved
Principal or delegated approver
No unresolved critical checks
Records approver, role, time, version
Approved → Locked
System
Project-scope lock on final approval
Order creation unlocked; Production-ready files enabled
Locked → Correction (reopen)
Super Admin / Principal per policy
Reason; creates new version
Previous approval marked Superseded; fresh approval required
24.7 Print order
Draft → Awaiting Confirmation → Confirmed → In Production → Partially Dispatched / Dispatched → Delivered → Closed; optional On Hold / Cancelled.
From → To
Actor
Condition / guard
Side-effects
Draft → Awaiting Confirmation
Creator
Proof Approved / Locked; quantities valid
Confirmer notified
Awaiting Confirmation → Confirmed
Authorised confirmer
Acknowledges lock
Product, quantity, billing locked; production job created; invoice task
Confirmed → In Production
Production Manager (print start)
Start-print preconditions met
Operators can begin tasks; milestone to school
In Production → Partially Dispatched / Dispatched
PM / vendor
QC-passed quantity available
Dispatch record; school notified
Dispatched → Delivered
Principal / vendor confirmation
Received quantity recorded
Discrepancy path if mismatch
Delivered → Closed
System / vendor
No open reprint or billing exception
Order archived
Any → On Hold
Super Admin / Main Vendor*
Reason
SLA paused; notifications
Any (before print start) → Cancelled
Super Admin / Main Vendor*
Reason; later stages need exception approval
Invoice adjustment task
24.8 Production job (proposed)
Not Ready → Ready → Scheduled → Printing → QC → Completed → Ready to Dispatch. Printing maps to the order status In Production.
From → To
Actor
Condition / guard
Side-effects
Not Ready → Ready
System
Order Confirmed, files handed off, checklist complete
Appears in PM queue
Ready → Scheduled
PM
Within vendor priority
Planner updated
Scheduled → Printing
PM only
Start-print preconditions
Operator tasks enabled
Printing → QC
Operator / PM
Target quantity reported
QC task
QC → Completed
PM
QC pass
Quantity produced recorded
QC → Reprint requested
PM
QC fail
Reprint request raised
Completed → Ready to Dispatch
System
Quantity available
Dispatch queue
24.9 Reprint request (proposed)
From → To
Actor
Condition / guard
Side-effects
Draft → Submitted
PM / Principal / vendor
Reason, quantity, evidence
Approver notified
Submitted → Approved
Vendor / Admin
Cost responsibility decided
Linked reprint job created
Submitted → Rejected
Vendor / Admin
Reason required
Requester notified
Approved → Completed
PM
Reprint QC pass
Dispatch of reprint batch
24.10 Delivery
Pending Dispatch → Partially Dispatched → Dispatched → Partially Delivered / Delivered → Confirmed; exception statuses where needed.
From → To
Actor
Condition / guard
Side-effects
Pending Dispatch → Partially Dispatched / Dispatched
PM / vendor
Dispatch record valid
Tracking / notification
Dispatched → Partially Delivered / Delivered
Carrier update or school
Received quantity
—
Delivered → Confirmed
Principal / authorised school user
Confirmation form
Order can Close
Any → Exception
School / vendor
Discrepancy, damage, undelivered
Ticket auto-created (optional); exception queue
24.11 Support ticket
Open → Assigned → In Progress → Pending User / Pending Internal → Escalated → Resolved → Closed (reopen where permitted).
From → To
Actor
Condition / guard
Side-effects
Open → Assigned
System / lead
Routing rule or manual
Owner notified
Assigned → In Progress
Owner
First action
First-response SLA satisfied
In Progress → Pending User
Owner
Waiting for requester
Resolution clock paused
In Progress → Pending Internal
Owner
Waiting for another team
Task to team
Any → Escalated
Owner / system on SLA risk
Reason / target
Lead notified
In Progress → Resolved
Owner
Resolution summary
Requester asked to confirm
Resolved → Closed
System / requester
No reply in N days or confirmed
—
Resolved / Closed → Open (reopen)
Requester / staff
Within reopen window
SLA restarts
24.12 Invoice and payment (proposed)
From → To
Actor
Condition / guard
Side-effects
Invoice: Draft → Issued
Accountant / authorised
Lines and tax complete
Number assigned; PDF generated
Invoice: Issued → Overdue
System
Past due date with balance
Reminder notifications
Invoice: Issued / Overdue → Paid
System
Verified payments ≥ total
Receipt generated
Payment: Recorded → Pending Verification
Accountant / payer
Proof attached where required
Verification queue
Payment: Pending Verification → Verified / Rejected
Authorised verifier
Reason on reject
Invoice balance updated; notification
24.13 Public e-commerce order
From → To
Actor
Condition / guard
Side-effects
Order received → Payment verified
Super Admin / authorised finance
Payment proof / gateway success
Customer milestone
Payment verified → Assigned
Super Admin
Main Vendor chosen
Main Vendor queue; customer milestone
Assigned → Routed (optional)
Main Vendor
Authorised Sub Vendor chosen
Sub Vendor queue
Assigned / Routed → In production → Dispatched → Delivered
Vendor / PM
As per production and delivery workflows
Customer milestones only
24.14 Student soft-delete and permanent deletion
From → To
Actor
Condition / guard
Side-effects
Active → Soft-deleted
Principal (school), vendor roles within scope
Reason required
Active photo and derivatives removed; record data retained
Soft-deleted → Active (restore)
Authorised role
Reason
Photo recapture may be required
Soft-deleted → Permanent deletion requested
Authorised role / system policy
Reason
Enters Super Admin queue
Requested → Permanently deleted
Super Admin only
Type-to-confirm; linked-order check
Platform-wide removal; audit retained