# Support Ticket System (all roles) — 61 functions

# 21. Support ticket system (all roles) — complete function inventory (cross_ticket.md)

## 21.1 Ticket screens — Ticket dashboard
1. [Ticket dashboard] View Open tile count; open filtered list.
2. [Ticket dashboard] View Pending user tile; open filtered list.
3. [Ticket dashboard] View Pending internal team tile; open filtered list.
4. [Ticket dashboard] View Escalated tile; open filtered list.
5. [Ticket dashboard] View Resolved tile; open filtered list.
6. [Ticket dashboard] View Closed tile; open filtered list.
7. [Ticket dashboard] View SLA due today tile; open filtered list.
8. [Ticket dashboard] View Overdue tile; open filtered list.
9. [Ticket dashboard] Open ticket list from dashboard.
10. [Ticket dashboard] Create ticket from dashboard.

## 21.1 Ticket screens — Create ticket
11. [Create ticket] Fill Form F14 to create a ticket.
12. [Create ticket] Auto-filled linked records when raised from a record (e.g. "Raise ticket" on an order).
13. [Create ticket] Submit ticket.
14. [Create ticket] Save draft.

## 21.1 / 21.2 Ticket list
15. [Ticket list] Search tickets.
16. [Ticket list] Filter by status, priority, category, owner, team, linked school / project / order, SLA state, date range.
17. [Ticket list] View columns — ID, subject / category, requester, linked entity, priority, status, owner, SLA due, age, last update.
18. [Ticket list] Open a ticket from the list.
19. [Ticket list] Assign ticket from list (staff).
20. [Ticket list] Bulk update (staff).
21. [Ticket list] Bulk assign (staff).
22. [Ticket list] Bulk change priority (staff).
23. [Ticket list] Bulk merge duplicates (staff).
24. [Ticket list] Bulk close resolved (staff).
25. [Ticket list] View requester simplified list — ID, subject, status, last update.
26. [Ticket list] See "Reply needed" chip in requester view.

## 21.3 Ticket detail
27. [Ticket detail] View header — ID, subject, status chip, priority chip, SLA clock (first response + resolution), owner.
28. [Ticket detail] View chronological thread with author role.
29. [Ticket detail] See internal notes with amber background and "Internal" badge.
30. [Ticket detail] View inline attachments.
31. [Ticket detail] Reply — customer-visible message.
32. [Ticket detail] Add internal note (internal-only tab).
33. [Ticket detail] Use canned responses (staff).
34. [Ticket detail] Attach files in composer.
35. [Ticket detail] Reply & set Pending User.
36. [Ticket detail] View right rail — requester, linked school / project / order deep links, category, assignment, tags, related tickets.
37. [Ticket detail] Assign ticket (team and person).
38. [Ticket detail] Escalate with reason and target.
39. [Ticket detail] Resolve with resolution summary.
40. [Ticket detail] Reopen where permitted, within reopen window.
41. [Ticket detail] Close ticket.
42. [Ticket detail] View audit trail — assignment, status, escalation, priority changes.
43. [Ticket detail] Open linked entity card.

## 21.4 Statuses, SLA and escalation
44. [SLA] View status flow — Open, Assigned, In Progress, Pending User / Internal, Escalated, Resolved, Closed (reopen where permitted).
45. [SLA] SLA clocks pause in Pending User and resume on reply (business hours / calendars).
46. [SLA] See SLA chips — green >50% left, amber ≤50%, red overdue.
47. [SLA] Breach raises escalation notification to owner's lead.
48. [SLA] Auto-close resolved tickets after configured days without reply.

## 21.5 Admin configuration
49. [Admin config] Configure categories — list, default team, default priority, required linked entity.
50. [Admin config] Configure priority definitions — names, descriptions, default SLA targets.
51. [Admin config] Configure routing rules by category, role, vendor, school, keyword.
52. [Admin config] Configure SLA business hours / calendars — hours, holidays, time zone, per-team.
53. [Admin config] Configure escalation rules — trigger (time / priority / keyword), target role, channel.
54. [Admin config] Configure response / resolution targets per priority and category.

## 21.6 Role differences (scope / special controls)
55. [Role diff] Primary Owner / Super Admin — all tickets; routing, SLA, escalation, analytics, merge.
56. [Role diff] Main Vendor / Sub Vendor — own and scoped tickets; create, reply, escalate in scope.
57. [Role diff] Principal / Teacher / school staff — own + school-linked tickets; create, reply.
58. [Role diff] Support Executive — authorised tickets + linked records (read-only unless granted); assign, reply, internal note, escalate, resolve; no finance / student edit.
59. [Role diff] Field Executive, Designer, PM, Accountant, Driver — own tickets; create (where configured), reply.
60. [Role diff] Student / Parent — own tickets where enabled; create, reply; no internal notes.
61. [Role diff] Public customer — own order tickets; create, reply.

TOTAL Support ticket system: 61 functions

---
