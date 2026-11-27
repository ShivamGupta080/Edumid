# Notifications, Approvals & Audit (cross-role) — 35 functions

# 23. Notifications, approvals and audit (cross-role) — complete function inventory (cross_notifications.md)

## 23.1 Notification catalogue (types)
1. [Notification type] Student / photo collection — assigned, due soon, overdue, completed (Field Exec, vendor, Principal).
2. [Notification type] Data correction — request raised, decided, returned (Requester, Principal / Teacher, vendor).
3. [Notification type] Verification — records submitted, returned, locked (Teacher, Principal).
4. [Notification type] Proof review / approval — preview ready, correction requested, approved, locked, superseded (Principal, delegate, Designer, vendor).
5. [Notification type] Order confirmation — submitted, confirmed, held, cancelled (Principal, vendor, Accountant).
6. [Notification type] Production milestones — job ready, printing started, QC pass / fail, completed (Vendor, PM; Principal milestones only).
7. [Notification type] Dispatch / delivery — dispatched, partial dispatch, awaiting confirmation, discrepancy (Principal, vendor, Super Admin).
8. [Notification type] Payment / invoice — issued, payment received, verified, rejected, overdue (Accountant, payer, vendor).
9. [Notification type] Support ticket — created, replied, assigned, resolved (Requester, owner).
10. [Notification type] SLA / escalation — near breach, breached, escalated (Owner, lead, Super Admin).
11. [Notification type] Assignment changes — school / project / task assigned or removed (Affected user, vendor).
12. [Notification type] AI-processing result — photo Failed / Needs Review / Success summary (Photo owner, Super Admin).
13. [Notification type] Vendor onboarding — application submitted, more info needed, decision (Applicant, Super Admin).
14. [Notification type] Security — new device login, permission change, export (User, Primary Owner / Super Admin).

## 23.2 Notification controls
15. [Notification controls] Mark notification read / unread.
16. [Notification controls] Mark all read.
17. [Notification controls] Filter by type and date.
18. [Notification controls] Bulk delete from list (audit retains the event).
19. [Notification controls] Set preferences per type and channel — in-app, email, SMS / WhatsApp.
20. [Notification controls] Mandatory notifications (security, approvals) cannot be switched off.
21. [Notification controls] Deep-link to affected record; out-of-scope links open permission-denied state.
22. [Notification controls] Batching of collection and AI results into digests (e.g. every 30 minutes).

## 23.3 Approval centre
23. [Approval centre] Open single list of everything awaiting the signed-in person's decision (header task center / dedicated menu).
24. [Approval centre] Proof approval — decided by Principal / delegate on proof review screen; Approved to Locked, order creation unlocks.
25. [Approval centre] Payment approval / verification — authorised finance / Super Admin in verification queue; invoice balance updated.
26. [Approval centre] Vendor application — decided by Super Admin on application review; vendor code issued, invite sent.
27. [Approval centre] Assignment approval — Super Admin / Main Vendor (per level) in assignment dialog; scope updated.
28. [Approval centre] Reprint approval — Vendor / Admin on reprint request detail; linked reprint job created.
29. [Approval centre] Correction / exception approval — role-dependent (Teacher / Principal / Super Admin) on correction detail; record updated or rejected with reason.
30. [Approval centre] Permanent deletion approval — Super Admin only in deletion approvals; record permanently removed.
31. [Approval centre] Profile change approval — Super Admin / vendor on change request detail; profile updated.

## 23.4 Audit trail
32. [Audit trail] View audit fields — who, role, action, record, timestamp, before / after, reason / approval.
33. [Audit trail] Depth by role — platform audit (Primary Owner / Super Admin), scoped audit tabs (vendors, school), none for students / parents / drivers.
34. [Audit trail] Always-audited events — logins, permission changes, status transitions, approvals, exports, soft-delete / restore, permanent deletion, assignment changes, locks / unlocks.
35. [Audit trail] Audit entries immutable — cannot be deleted from the UI.

TOTAL Cross-role notifications / approvals / audit: 35 functions

---

# GRAND TOTAL — 1534 functions across 17 role areas
