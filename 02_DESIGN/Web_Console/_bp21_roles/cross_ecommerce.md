22. Public e-commerce / customer orders
The public storefront (if deployed) lets customers browse products, enquire for school / custom orders, place an order and track it. Behind it, orders follow a controlled assignment chain: Super Admin assigns a Main Vendor, the Main Vendor may route to an authorised Sub Vendor.
22.1 Customer-facing screens
Screen
Content
Key behaviour
Storefront home / catalog
Product categories, featured products, search, filters.
Responsive; product cards with price (if public) or “Request quote”.
Product detail
Images, specification, options (size, material, quantity tiers), price, add to cart or request quote.
Options validate against product catalogue.
School / custom order enquiry
Form: school name, contact, product, approximate quantity, deadline, message, attachments.
Creates an enquiry (not an order) routed to Super Admin.
Cart / request
Items, quantities, notes; edit or remove.
Persisted for signed-in users; session-based for guests.
Checkout — customer details
Name, mobile, email, delivery address, GSTIN (optional).
Validation as in F4 / F2; GSTIN 15 characters.
Checkout — payment
Advance or full payment through configured gateway or offline payment with proof upload.
Order is created as Order received; payment verification follows.
Order confirmation
Order ID, summary, expected next steps.
Email / SMS confirmation.
Track order
Milestone timeline only; link in notifications.
No internal production tasks or remarks shown.
My orders
Order history, invoices, support ticket link.
Signed-in customers only.
22.2 Customer-visible milestones
Customer sees
Internal state(s) that map to it
Who triggers
Order received
New order created
System
Payment verified
Advance / payment verified
Super Admin / authorised finance
Assigned
Main Vendor assigned (and Sub Vendor routed, if any)
Super Admin / Main Vendor
In production
Job In Production
PM (print start)
Dispatched
Dispatch recorded
PM / vendor
Delivered
Delivery confirmed
Customer / vendor confirmation
APPROVED RULE (carried from v1.0): Customer-visible tracking exposes milestones only; internal production tasks, staff remarks and restricted financial / vendor details remain private.
22.3 Admin and vendor screens
Screen
Content
Who
New orders / pending assignment queue
Columns: order ID, customer, items, payment status, age, delivery state / PIN, suggested Main Vendor. Actions: Assign Main Vendor, Verify payment, Hold.
Super Admin
Payment / advance verification
Proof viewer, gateway reference, amount vs order total.
Super Admin / authorised finance
Assigned order details
Permission-based view of items, delivery details and milestones; price visibility toggled by permission.
Main Vendor, Sub Vendor (routed)
Route to Sub Vendor
Picker limited to authorised Sub Vendors of that Main Vendor.
Main Vendor
Customer communication
Customer-visible messages vs internal notes.
Super Admin, vendor roles
Admin controls
Assignment, price / payment visibility controls, payment verification, order audit, exceptions (cancel / refund / address change).
Super Admin
22.4 Order states
Order received → Payment verified → Assigned (Main Vendor) → Routed (Sub Vendor, optional) → In production → Dispatched → Delivered → Closed; exception states: On Hold, Cancelled, Refund pending (to confirm).
22.5 QA focus
A customer can never see another customer’s order by changing the order ID.
Customer tracking never leaks vendor names, prices to vendors, staff remarks or internal task data.
Assignment to a Sub Vendor directly by Super Admin is not offered.
Payment mismatches (underpaid / duplicate reference) are flagged in the verification queue.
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