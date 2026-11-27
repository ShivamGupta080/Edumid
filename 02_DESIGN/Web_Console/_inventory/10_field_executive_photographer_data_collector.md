# Field Executive / Photographer / Data Collector — 97 functions

## Surface & navigation
1. [Surface] Use mobile app only — no web login.
2. [Bottom tabs] Navigate Home — Home tab.
3. [Bottom tabs] Navigate Assignments — Assignments tab.
4. [Bottom tabs] Navigate Capture — Capture tab.
5. [Bottom tabs] Navigate Follow-up — Follow-up tab.
6. [Bottom tabs] Open More — Activity, Help, Profile.
## Menu map — Home
7. [Home › Assigned schools/projects] Open assignment — cards with today's target, progress, overdue badge.
8. [Home › Collection progress] View progress ring — collection progress for school/project.
9. [Home › Sync status] View sync chip — Synced / Pending n / Error.
10. [Home › Sync status] Sync now — trigger background sync.
11. [Home › Alerts] Open alert — due / overdue alert list.
## Menu map — My Assignments
12. [My Assignments] Drill school → project → class — assigned list, each row shows captured / total.
13. [My Assignments] Open class task list — class / section tasks.
14. [My Assignments › Capture queue] View student capture queue — students still to capture, quick search.
15. [My Assignments › Task detail] View task detail — task instructions from vendor.
16. [My Assignments › Task detail] Start capture — begin capturing a student.
## Menu map — Student Capture
17. [Student Capture] Find student — search by name or admission number.
18. [Student Capture] Scan QR / barcode — scan option if configured.
19. [Student Capture] Select student — select assigned student.
20. [Student Capture] Confirm identity — name, class, admission number, existing photo.
21. [Student Capture] Not this student — reject identity match.
22. [Student Capture] Capture 1:1 portrait — square capture with framing guidance.
23. [Student Capture] Retake photo — retake capture.
24. [Student Capture] Capture guardian/student data fields — short form for permitted fields.
25. [Student Capture] Save — save capture locally.
26. [Student Capture] Save & next — save and advance to next student.
## Menu map — Data Collection
27. [Data Collection] Edit student form — sectioned form, only field-enabled fields appear.
28. [Data Collection] Edit parent / guardian details — permitted fields only.
29. [Data Collection] Edit allowed custom fields — project-enabled custom fields.
30. [Data Collection] Review missing-field warnings — summary before submit.
31. [Data Collection] Submit / update — state becomes Submitted → Pending Verification.
## Menu map — Photo Capture
32. [Photo Capture] Camera capture — live preview with square mask and guidance.
33. [Photo Capture] Crop / square preview — crop to square.
34. [Photo Capture] Retake — retake photo.
35. [Photo Capture] Retry upload — retry a failed upload.
36. [Photo Capture › Status] View upload / AI status — Pending upload / Uploaded / Queued / Processing / Success / Failed / Needs Review.
## Menu map — Incomplete / Follow-up
37. [Incomplete / Follow-up] Open incomplete records — reason: no photo, missing field, rejected photo.
38. [Incomplete / Follow-up] Open pending photo capture — pending capture list.
39. [Incomplete / Follow-up] Mark revisit — flag a record for revisit.
40. [Incomplete / Follow-up] Open failed upload / sync — items with error reason.
41. [Incomplete / Follow-up] Open revisit queue — revisit items.
42. [Incomplete / Follow-up] Retry — retry failed item.
43. [Incomplete / Follow-up] Resolve — resolve a follow-up item.
## Menu map — Activity & Help
44. [Activity] Open activity log — submitted records, recent captures, task completion.
45. [Activity] Undo last capture — undo window until synced.
46. [Help] View offline / sync troubleshooting — step-by-step guides.
47. [Help] Create ticket — support ticket (configured).
## Dashboard tiles
48. [Tile › Tasks today] Tasks today — assigned classes due today → My Assignments › Today.
49. [Tile › Assigned students] Assigned students — total in assigned tasks → Student capture queue.
50. [Tile › Capture pending] Capture pending — students without active photo → capture queue No photo.
51. [Tile › Sync errors] Sync errors — failed sync items → Follow-up › Failed upload / sync.
52. [Tile › Follow-up] Follow-up — incomplete / revisit items → Follow-up.
## Key screens — Camera capture
53. [Camera › Frame] View square 1:1 mask — face guide oval, optional rule-of-thirds.
54. [Camera › Live guidance] Follow hints — Move closer / Move back / Face camera / Too dark / Hold steady; green when passed.
55. [Camera › Auto checks] View check result — face detected, centred, brightness, blur, resolution → Pass / Warn / Fail with reason.
56. [Camera › Controls] Shutter — large shutter button (≥ 64 px).
57. [Camera › Controls] Flip camera — switch front/back.
58. [Camera › Controls] Toggle flash — where supported.
59. [Camera › Controls] Toggle grid — grid overlay.
60. [Camera › Controls] Back — exit camera.
61. [Camera › After capture] Adjust square crop — preview crop adjust.
62. [Camera › After capture] Use photo — accept capture.
63. [Camera › After capture] Retake on Fail — fail requires retake unless override with reason.
64. [Camera › Device handling] Grant permission — rationale screen before OS prompt.
65. [Camera › Device handling] View low-storage warning — storage warning.
66. [Camera › Device handling] Recover camera error — "Open settings".
67. [Camera › Stored data] View original — original saved untouched, crop is derivative, AI server-side.
## Key screens — Sync centre
68. [Sync centre › Entry] Open sync centre — tap sync chip in top bar.
69. [Sync centre › Content] View counts & items — Pending / Uploading / Failed; size, age, error.
70. [Sync centre › Actions] Sync now — sync all.
71. [Sync centre › Actions] Retry item — retry one item.
72. [Sync centre › Actions] Retry all — retry all.
73. [Sync centre › Actions] Pause on mobile data — pause uploads.
74. [Sync centre › Actions] Delete local copy — only after confirmed sync.
75. [Sync centre › Network rules] Toggle "Allow mobile data" — in More.
76. [Sync centre › Conflict handling] View locked-record conflict — "Cannot apply – record locked"; capture kept as pending attachment.
## Student capture flow
77. [Capture flow › Step 1] Pick class & search student.
78. [Capture flow › Step 2] Confirm identity — name, class, admission number, existing photo.
79. [Capture flow › Step 3] Capture photo — pass checks, accept.
80. [Capture flow › Step 4] Fill permitted fields — missing-field warnings.
81. [Capture flow › Step 5] Save & next — auto-advance to next uncaptured student in class.
82. [Capture flow › Step 6] Background sync — AI status appears later if surfaced.
## Workflows
83. [Workflow › Daily routine] Open Home on Wi-Fi — tasks and rosters sync.
84. [Workflow › Daily routine] Open assignment & capture — capture students, submit.
85. [Workflow › Daily routine] End-of-day sync — ensure Pending = 0.
86. [Workflow › Daily routine] Review Follow-up — revisits and failed uploads.
87. [Workflow › Daily routine] Supervisor progress — visible on Main / Sub Vendor board.
## Permissions & QA
88. [Permissions] View assigned tasks & rosters — scoped to assignment.
89. [Permissions] Capture photos & submit data — permitted data only.
90. [Permissions] Retry sync & manage follow-up — sync control.
91. [Permissions] Raise help ticket — where configured.
92. [QA › Offline] Work in airplane mode — full capture-to-submit cycle, no duplication.
93. [QA › Square] Confirm 1:1 photos — non-square gallery selections force crop.
94. [QA › Locked record] View locked sync rejection — clear message, capture not lost.
95. [QA › Device] Handle camera denied / storage full / app kill — draft restored.
96. [QA › Battery] Confirm capture loop speed — under 1 s shutter to preview on mid-range.
97. [QA › Surface] Confirm web block — web login shows "Use the EdumID mobile app".
TOTAL field_executive: 97 functions

---
