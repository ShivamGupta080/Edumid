# Production Manager — 63 functions

## Production Manager — TOTAL: 63 functions

### Dashboard
1. [Dashboard] Ready jobs tile — count; opens Production Queue › Ready.
2. [Dashboard] Scheduled today tile — jobs scheduled today; opens Schedule › Today.
3. [Dashboard] Printing tile — jobs In Production; opens Production Queue › Printing.
4. [Dashboard] QC pending tile — opens Print Execution › QC.
5. [Dashboard] Dispatch ready tile — QC-passed, undispatched; opens Dispatch › Ready.
6. [Dashboard] Reprint requests tile — opens Reprints › Pending.
7. [Dashboard] Overdue tile — opens Production Queue › Overdue.
8. [Dashboard] Dashboard screen — assigned vendor/project jobs, vendor priority, ready-to-print queue.
### Production Queue
9. [Production Queue] Open queue — table/card toggle; job record (5.7).
10. [Production Queue] View order quantities & locked specs — locked data + print-file readiness.
11. [Production Queue] View vendor priority (read-only) — lock icon + 'Set by vendor' tooltip.
12. [Production Queue] Filter queue — status, priority, school, machine, SLA, today/week.
13. [Production Queue] Sort queue — vendor priority, rank, SLA due.
14. [Production Queue] Tablet card layout — status/SLA chip + swipe actions.
15. [Production Queue] Row: Open.
 16. Row: Schedule.
 17. Row: Start printing.
 18. Row: Record issue.
### Start printing guard
19. [Print Execution] Preconditions panel — button enabled when all rows green.
20. [Print Execution] Failing-precondition rows — explanation + link.
21. [Print Execution] Start confirmation dialog — Confirmed → In Production; operators see startable tasks.
22. [Print Execution] Request-to-vendor priority link — since vendor priority not PM-editable.
### Schedule / Planner
23. [Schedule] Open planner — day/week grid by machine + unscheduled jobs.
24. [Schedule] Drag job onto machine/day slot — within vendor priority.
25. [Schedule] Priority-order rule — lower-ahead-of-higher needs reason; warning chip.
26. [Schedule] View capacity — operator + machine availability.
### Print Execution
27. [Print Execution] Job setup checklist — must complete before Start printing.
28. [Print Execution] Tick checklist item.
 29. Attach photo to checklist item.
30. [Print Execution] Pause — reason required.
 31. Resume — reason required.
 32. Record issue — reason required.
33. [Print Execution] Record status & quantity — counters + waste/defect log.
34. [Print Execution] QC form — sample size, checklist, pass/fail, defect reasons, photos.
35. [Print Execution] QC Pass.
 36. QC Fail — prompts reprint for failed qty.
37. [Print Execution] Complete production — qty produced vs ordered; variance needs note.
### Task Management
38. [Task Mgmt] Open task list — machine/operator status + completion.
39. [Task Mgmt] Create task from job — machine, target qty, instructions.
40. [Task Mgmt] Assign Machine Operator.
 41. Reassign task.
 42. Operator board.
 43. Mark task complete.
### Reprints
44. [Reprints] Create reprint request (F9) — reason + evidence.
45. [Reprints] Track approval status.
46. [Reprints] Approved reprint → linked job at vendor priority.
47. [Reprints] Identify defects (QC or post-dispatch).
### Dispatch
48. [Dispatch] Ready-to-dispatch list — QC-passed, packing details.
49. [Dispatch] Create dispatch (F10) — batch/partial, quantity validation.
50. [Dispatch] Open dispatch record — delivery progress/status.
51. [Dispatch] Enforce quantity rule — dispatched ≤ QC-passed minus already dispatched.
52. [Dispatch] Post-dispatch status — Partially/Dispatched; school notified milestone only.
### Reports & Support
53. [Reports] Job throughput.
 54. SLA.
 55. Defects/reprints.
 56. Dispatch report (all Export).
57. [Support] Raise ticket — linked to a job.
### Workflows
58. [Workflow] Print job lifecycle — Ready → setup → start → execute → QC → dispatch.
59. [Workflow] PM starts printing (PM-only).
 60. PM runs QC (pass→complete, fail→reprint).
61. [Workflow] PM creates dispatch batches.
 62. Reprint flow — defect→F9→approve→linked job.
### QA
63. [QA] Start gate — disabled with reasons until preconditions pass; ≥48px targets; audit user/time/reason; no priority control.

---
