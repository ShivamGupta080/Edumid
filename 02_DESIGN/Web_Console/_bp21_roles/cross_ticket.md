21. Support ticket system (all roles)
One ticket UI serves every role. What changes is scope (you see only tickets you raised or are assigned / authorised to see) and the internal-only controls available to platform and vendor staff.
21.1 Ticket screens
Screen
Content
Primary actions
Ticket dashboard
Tiles: Open, Pending user, Pending internal team, Escalated, Resolved, Closed, SLA due today, Overdue. Each opens the filtered list.
Open list, Create ticket
Create ticket
Form F14. Linked records auto-filled when raised from a record (for example “Raise ticket” on an order).
Submit, Save draft
Ticket list
Search, filters, status, priority, assigned team / owner, SLA clock, created / updated.
Open, Assign*, Bulk update*
Ticket detail
Conversation thread (customer-visible replies and internal notes distinct), attachments, assignment, escalate, resolve / reopen, audit trail, linked entity card.
Reply, Add internal note, Assign, Escalate, Resolve, Reopen
21.2 Ticket list specification
Columns
Ticket ID, subject / category, requester, linked entity, priority, status, owner, SLA due, age, last update
Filters
Status, priority, category, owner, team, linked school / project / order, SLA state (due today, overdue, breached), date range
Default sort
SLA due ascending for staff; last update descending for requesters
Bulk actions (staff)
Assign, Change priority, Merge duplicates, Close resolved
Requester view
Simplified list: ticket ID, subject, status, last update, with “Reply needed” chip
21.3 Ticket detail specification
Zone
Specification
Header
Ticket ID, subject, status chip, priority chip, SLA clock (first response and resolution), owner.
Thread
Chronological messages with author role; internal notes have amber background and “Internal” badge; attachments inline.
Composer
Reply (customer-visible) and Internal note tabs; canned responses (staff); attach files; “Reply & set Pending User”.
Right rail
Requester, linked school / project / order with deep links, category, assignment (team and person), tags, related tickets.
Actions
Assign, Escalate (with reason and target), Resolve (with resolution summary), Reopen (where permitted, within a reopen window), Close.
Audit
Assignment changes, status changes, escalation, priority changes.
21.4 Statuses, SLA and escalation
Statuses: Open → Assigned → In Progress → Pending User / Pending Internal → Escalated → Resolved → Closed. Reopen is allowed where permitted.
SLA clocks: first response and resolution, calculated on configured business hours and calendars; clock pauses in Pending User and resumes on reply.
SLA chips: green (> 50% time left), amber (≤ 50%), red (overdue). Breach raises an escalation notification to the owner’s lead.
Auto-close: Resolved tickets close automatically after a configured number of days without reply.
21.5 Admin configuration
Area
Configurable items
Categories
Category list, default team and default priority per category, required linked-entity per category
Priority definitions
Priority names, descriptions and default SLA targets
Routing
Rules by category, role, vendor, school, keyword
SLA business hours / calendars
Working hours, holidays, time zone, per-team calendars
Escalation rules
Trigger (time, priority, keyword), target role, notification channel
Response / resolution targets
Per priority and category
21.6 Role differences
Role
Can see
Special controls
Primary Owner / Super Admin
All tickets
Routing, SLA, escalation, analytics, merge
Main Vendor / Sub Vendor
Own and scoped tickets
Create, reply, escalate within scope
Principal / Teacher / school staff
Own tickets and school-linked tickets (Principal)
Create, reply
Support Executive
Authorised tickets and linked records (read-only unless granted)
Assign, reply, internal note, escalate, resolve; no access to finance or student edit
Field Executive, Designer, PM, Accountant, Driver
Own tickets
Create (where configured), reply
Student / Parent
Own tickets only where enabled
Create, reply; no internal notes
Public customer
Own order tickets
Create, reply
APPROVED RULE (carried from v1.0): Internal notes must be clearly separated from client-visible notes. Show SLA due / overdue, priority, task owner, next action and age wherever a queue is operationally important.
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