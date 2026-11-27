3. Global shell (common UI)
The shell is the part of the product that is identical for every web role: header, sidebar, task center, notifications, search and profile menu. The mobile app has a separate shell (section 3.7). Role chapters only change the sidebar content and the dashboard.
3.1 Layout and breakpoints
Breakpoint
Layout
Behaviour
≥ 1280 px (desktop)
Fixed left sidebar (expanded, 260 px), top header 56 px, content max-width 1440 px
Detail screens may open a right-hand drawer (480 px) for quick view without losing list position
768–1279 px (tablet)
Sidebar collapses to icon rail (72 px); expands as overlay on tap
Touch targets ≥ 44 px; tables switch to card rows below 900 px where more than 7 columns; PM / Operator screens use the tablet layout in section 26.2
< 768 px (mobile web)
Sidebar becomes full-screen menu opened from header; content single column
Lists become cards; filters open in bottom sheet; primary action becomes sticky bottom button
3.2 Top header
Element
Behaviour
Shown to
Logo / home
Returns to role landing screen; never resets scope context
All
Context switcher
Dropdown with typeahead: Vendor / School / Project / Academic year. Only permitted scopes are listed. Selected context appears as a chip under the page title. Switching context keeps the person on the same screen type where possible; otherwise returns to dashboard with a toast “Context changed to …”.
Roles with more than one possible scope
Global search
Single input (shortcut “/”). Results grouped by entity: Students, Schools, Projects, Orders, Tickets, Vendors, Staff. Searchable keys: name, admission number, school code, vendor code, order ID, ticket ID, invoice number, mobile/email (permission-controlled). Shows only permitted entities. Recent searches (last 5) shown on focus.
All web roles
My Tasks
Opens task center (3.4). Badge = tasks assigned to me + pending approvals.
All except Student / Parent / Driver
Notifications
Bell with unread count (99+ cap). Dropdown lists latest 10; each deep-links to the affected record. Footer links: Mark all read, View all.
All
Help & Support
Help articles, announcements, raise ticket, contact
All
Profile menu
My profile, preferences (language, time zone, notification channels), change password, active sessions (if policy enabled), logout
All
3.3 Sidebar
Items are role-aware and permission-aware. If a person lacks permission to every submenu in a menu, the menu is hidden. If they can see the menu but not a submenu, the submenu is hidden (not disabled).
Menus with queues show count badges (for example Print Orders → Awaiting Confirmation 4). Badges refresh every 60 seconds and on notification receipt.
Active menu and submenu are highlighted; the breadcrumb in the content header mirrors them.
Sidebar groups: Operate (dashboard, projects, students, orders, production), Manage (schools, vendors, staff), Insights (reports), Admin (finance, settings, audit). Group labels are shown only when more than one group is visible.
Users can collapse the sidebar; the preference persists per user and device.
3.4 Universal task center
The task center is a drawer (desktop) or full page (tablet/mobile web) that aggregates work across modules so nobody has to hunt through menus.
Tab
Contains
Sort
Assigned to me
Tasks explicitly assigned to the signed-in person (verification batch, correction to resolve, artwork, production task, ticket)
SLA due ascending, then priority
Pending approvals
Items waiting for this person’s decision (proof approval, payment verification, vendor application, reprint request, deletion approval)
Age descending
Due today
Anything with due date or SLA due today
Due time ascending
Overdue
Anything past its due date or SLA
Overdue duration descending
Recently updated
Records the person touched or follows that changed in the last 7 days
Updated descending
Follow-up reminders
Reminders the person set on a record or that the system set (for example incomplete data revisit)
Reminder date ascending
Task card anatomy: task type icon, title, linked record (clickable), requester, age, SLA chip (Due in 3 h / Overdue 1 d), priority chip, and one primary action (Open / Approve / Start). Tasks can be snoozed once for 24 hours unless marked mandatory.
3.5 Common record actions
Action
Behaviour
Control
View / Edit
Edit appears only when the person has edit permission and the record is not locked. Locked records show a lock icon with the reason (for example “Verified & Locked”).
Role + record state
Activity / audit trail
Opens the Activity tab (section 4.9)
Role-dependent depth
Files and attachments
Upload, preview, download, delete (own uploads only unless admin). Max size and types shown before upload.
Role + record state
Internal note / customer-visible message
Composer with an explicit toggle; internal notes are visually distinct (section 4.8)
Role; clients never see internal notes
Print / export
Formats offered depend on permission; every export writes an audit entry
Permission
Soft-delete / restore
Requires reason; shows what is removed (active photo and derivatives) and what is retained (record data)
Authorised roles only
Request approval / correction
Opens the correction or approval dialog (4.4)
Role + record state
3.6 Notification bell and center
Dropdown shows type icon, one-line message, record reference, time (relative), unread dot.
Notification center page: filters by type, read/unread and date; bulk mark read; preferences link.
Every notification has a deep link to the affected record or filtered queue; if the person no longer has scope, the destination shows the permission-denied state (4.10), not a blank page.
Channels (in-app, email, SMS/WhatsApp where integrated) are configured in preferences within the limits set by platform settings.
3.7 Mobile app shell
Element
Specification
Navigation
Bottom tab bar with 4–5 tabs (role-specific). Active tab filled icon + label. Back navigation via top-left arrow or OS gesture.
Top app bar
Screen title, sync status icon (Synced / Syncing / Pending n / Error), overflow menu, contextual action (for example Filter).
Offline banner
Persistent amber banner “You are offline. Changes are saved on this device and will sync automatically.” Dismisses when connectivity returns and sync completes.
Pull to refresh
On all lists. Shows last-synced time.
Permissions prompts
Camera, storage and location prompts appear with a plain-language rationale screen before the OS prompt; denial leads to a recovery screen with “Open settings”.
Session
Secure token storage; biometric unlock optional; auto-lock after inactivity per platform security policy.