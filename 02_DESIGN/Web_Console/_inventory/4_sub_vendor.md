# Sub Vendor — 100 functions

# Sub Vendor — Function Inventory

## Dashboard
1. [Dashboard] View assigned schools/projects tiles — tiles and progress by school.
2. [Dashboard] Open a tile list — drill into the filtered list.
3. [Dashboard] View collection progress tile — progress by school.
4. [Dashboard] View incomplete students/photos tile — incomplete counts.
5. [Dashboard] Open a scope queue — pending corrections, proof, orders/production, delivery, tickets, SLA.

## My Profile
6. [Profile] View business/contact details — read view with expiry alerts.
7. [Profile] View documents — documents list.
8. [Profile] View vendor code — issued code.
9. [Profile] Request profile update — submitted to Main Vendor (and Super Admin per policy).
10. [Profile] Submit profile update request — send the request.
11. [Profile] Track profile update request — status follow-up.

## My Schools / Clients
12. [Schools] View assigned school list — only assigned schools; record (5.2).
13. [Schools] Open a school profile — school detail with per-assignment edit rights.
14. [Schools] View school contacts — contact details.
15. [Schools] Open project from school — project list/onboarding.
16. [Schools] View onboarding progress — onboarding checklist.
17. [Schools] Request assignment change — request to Main Vendor with reason.

## Projects
18. [Projects] View assigned projects — project record (5.3) limited by assignment permissions.
19. [Projects] Open project details — project detail.
20. [Projects] View academic year — project academic year.
21. [Projects] View scope / products — project scope.
22. [Projects] View collection progress — progress view.
23. [Projects] View design/proof status — read-only unless action granted.
24. [Projects] View milestones — project milestones.

## Field Operations
25. [Field] View own Field Executive list — field staff for this Sub Vendor.
26. [Field] Add a Field Executive* — permission-controlled creation.
27. [Field] Assign a Field Executive — assign to tasks.
28. [Field] View mobile task overview — tasks for this Sub Vendor.
29. [Field] View collection progress — progress view.
30. [Field] View incomplete records — incomplete list.
31. [Field] View activity feed — collection activity.
32. [Field] Nudge on incomplete records — reminder.

## Students & Photos
33. [Students] View assigned-scope student directory — standard list.
34. [Students] Open a student detail — record view.
35. [Students] View data/photo completeness — completeness state.
36. [Students] View photo capture status — capture queue.
37. [Students] View AI-processing status (where permitted) — pipeline state.
38. [Students] View correction queue — corrections.
39. [Students] Request photo recapture — request a retake.
40. [Students] Soft-delete a record within approved scope — reason-required.

## Design & Proof
41. [Design] View assigned project designs/proofs — per permission.
42. [Design] View proof status — proof state.
43. [Design] Request a proof correction — relay corrections.

## Print Orders
44. [Orders] View own-scope order list — status tabs Awaiting Confirmation through Hold/Cancelled.
45. [Orders] Open an order — order detail.
46. [Orders] Raise a correction/reprint request — decision by Vendor/Admin.

## Production / Delivery
47. [Production] View assigned production status — status view for own orders.
48. [Delivery] View dispatch status — dispatch view.
49. [Delivery] View delivery records — delivery records.
50. [Production/Delivery] Open exception queue (as permitted) — read-only exceptions.
51. [Production/Delivery] Raise a ticket from an exception — support ticket.

## Finance
52. [Finance] View own client billing/payment status — per permission.
53. [Finance] View invoices — invoices.
54. [Finance] View receipts / payment status — receipts.

## Support
55. [Support] Create a ticket — new support ticket.
56. [Support] View my tickets — own tickets.
57. [Support] Reply to a ticket — conversation reply.
58. [Support] View ticket history — replies/history.

## Reports
59. [Reports] View collection report — within own scope.
60. [Reports] View data completeness report — within own scope.
61. [Reports] View orders report — within own scope.
62. [Reports] View production/delivery report — within own scope.
63. [Reports] View SLA report — within own scope.
64. [Reports] Export a report* — permission-controlled export.

## Settings
65. [Settings] Add a permitted user — templates capped by own rights.
66. [Settings] Edit role permissions within limits — cannot grant beyond own rights.
67. [Settings] Edit notifications — preference config.
68. [Settings] View activity log — own activity.

## Dashboard tiles (drill-down)
69. [Tile] Assigned schools / projects — opens My Schools/Projects (active assignments).
70. [Tile] Collection progress — opens Projects with Collection.
71. [Tile] Incomplete students / photos — opens Students & Photos with Incomplete.
72. [Tile] Pending corrections — opens Students & Photos with Corrections.
73. [Tile] Proof status — opens Projects with Proof (authorised view).
74. [Tile] Orders / production — opens Print Orders / Production.
75. [Tile] Delivery pending — opens Delivery records.
76. [Tile] Support tickets — opens Support with My tickets.
77. [Tile] SLA today / overdue — opens Dashboard Today board.

## Key screens & controls
78. [My schools list] Open project from row — row action.
79. [My schools list] Request assignment change — row action.
80. [My schools list] Empty state — "No schools assigned yet. Your Main Vendor will assign schools to you."
81. [My schools list] No vendor/sub-vendor filter shown — scope note enforced.
82. [Incomplete/correction queue] Assign Field Executive — row action.
83. [Incomplete/correction queue] Open student — row action.
84. [Incomplete/correction queue] Mark revisit — row action.
85. [Incomplete/correction queue] Request recapture — row action.
86. [Incomplete/correction queue] Bulk-assign Field Executive — bulk action.
87. [Incomplete/correction queue] Nudge school — bulk action.
88. [Incomplete/correction queue] Filter queue — school, class, missing type, age.

## Workflows
89. [Workflow] Request a change in assignment — open school > request > choose reason (capacity/conflict/other) > Main Vendor approves/rejects.
90. [Workflow] Assignment change approval effect — on approval the school leaves Sub Vendor scope.

## Permissions & restrictions
91. [Restriction] Only assigned schools/projects/data — no Main Vendor direct clients or sibling Sub Vendors.
92. [Restriction] Cannot assign or change schools itself — Main Vendor controlled.
93. [Restriction] Cannot approve reprints or set production priority — Vendor/Admin only.
94. [Restriction] Cannot permanently delete students — Super Admin-only.
95. [Restriction] Cannot start printing — not a Sub Vendor capability.
96. [Restriction] Cannot grant a user a permission it does not itself hold — settings cap.

## Screen states & QA
97. [QA] Search leak prevention — out-of-scope search returns no result, not masked.
98. [QA] Direct URL protection — out-of-scope URL shows permission-denied and logs security event.
99. [QA] Assignment withdrawn refresh — open tabs refresh to permission-denied after removal.
100. [QA] Settings permission cap — cannot grant permissions beyond own held rights.

TOTAL Sub Vendor: 100 functions

---
