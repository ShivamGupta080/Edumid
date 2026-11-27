# EdumID — Complete Function Inventory

Source: EdumID_UI_Blueprint_v2.1_Drilldown_All_Roles.docx (128-page blueprint).
One line per function, every role — menu items, dashboard tiles (+drill target), screens, row-actions, buttons/dialogs, forms, workflow steps. Nothing omitted.

| # | Role | Functions |
|---|---|---|
| 1 | Primary Owner (Platform Owner) | 195 |
| 2 | Super Admin | 245 |
| 3 | Main Vendor | 188 |
| 4 | Sub Vendor | 100 |
| 5 | Production Manager | 63 |
| 6 | Machine Operator | 27 |
| 7 | Accountant / Billing Clerk | 56 |
| 8 | Principal / School Administrator | 179 |
| 9 | Teacher | 74 |
| 10 | Field Executive / Photographer / Data Collector | 97 |
| 11 | Designer / Pre-Press | 83 |
| 12 | Student | 36 |
| 13 | Parent / Guardian | 27 |
| 14 | Driver | 24 |
| 15 | Support Ticket System (all roles) | 61 |
| 16 | Public E-commerce / Customer Orders | 44 |
| 17 | Notifications, Approvals & Audit (cross-role) | 35 |
| | **GRAND TOTAL** | **1534** |

---

## 1. Primary Owner (Platform Owner) — 195 functions

# Primary Owner (Platform Owner) — Function Inventory

## Operations / Oversight
1. [Dashboard] View Platform KPI tiles — headline tiles with 7-day trend; active vendors, schools, projects, orders, tickets, SLA breaches.
2. [Dashboard] Change KPI date range — re-scopes the platform KPI trend period.
3. [Dashboard] Drill into a KPI tile — opens the matching filtered list with removable filter chip.
4. [Dashboard] Open Pending Super Admin actions queue — items past age threshold (e.g. vendor applications >3 days).
5. [Dashboard] Open a pending action item — view the awaiting-decision record.
6. [Dashboard] Nudge Super Admin — remind the assigned admin an item is overdue.
7. [Dashboard] View Exception alerts feed — AI failures, delayed orders, breached SLAs, security incidents.
8. [Dashboard] Open an exception alert — inspect the platform health exception.
9. [Dashboard] Acknowledge an exception alert — mark the alert as seen/handled.

## Admin — Super Admin Management
10. [Super Admin Management] View Super Admin directory — list with status, permission template, last login, open workload.
11. [Super Admin Management] Filter Super Admin directory — by status, template, appointed date, last login >30 days.
12. [Super Admin Management] View a Super Admin profile — Overview / Permissions / Activity / Appointment history tabs.
13. [Super Admin Management] Edit a Super Admin's permissions — open the permission editor for that admin.
14. [Super Admin Management] Deactivate a Super Admin — open reason-required deactivation dialog.
15. [Super Admin Management] Reset invitation — re-send an outstanding Super Admin invitation.
16. [Super Admin Management] Appoint Super Admin — form with permission template + module scope; sends invite after re-auth.
17. [Appoint form] Save draft — store an unfinished appointment for later.
18. [Appoint form] Re-authenticate to confirm appointment — password/OTP required before the invite is sent.
19. [Permission editor] Apply a permission template — prefill module x action grid from a template.
20. [Permission editor] Toggle module x action rights — set View/Create/Edit/Approve/Soft-delete/Export per module.
21. [Permission editor] Review rights diff — see added/removed rights before saving.
22. [Permission editor] Save permission changes — reason + re-authentication; writes audit entry.
23. [Permission editor] Reset editor — discard unsaved permission adjustments.
24. [Permission editor] Confirm permanent-deletion right — extra confirmation for the flagged sensitive right.
25. [Deactivate dialog] Select deactivation reason — Left org / Role change / Security / Other.
26. [Deactivate dialog] Reassign open tasks — reassign or release all open approvals and tickets.
27. [Deactivate dialog] Confirm deactivation — revokes all sessions and sets status Inactive.
28. [Appointment history] View appointment timeline — appointments, changes, removals with actor and reason.
29. [Appointment history] Filter appointment history — narrow the timeline entries.
30. [Appointment history] Export appointment history* — permission-controlled export (itself audited).
31. [Super Admin activity] View a Super Admin's activity — audit-filtered logins, approvals, exports, deletions.
32. [Super Admin activity] Filter activity by action type — narrow to a specific action class.
33. [Super Admin activity] Open an activity record — inspect the linked audit record.

## Vendor Management
34. [Vendor Management] View vendor directory — list with Main/Sub hierarchy toggle (flat or tree).
35. [Vendor Management] Open a vendor — view the vendor record.
36. [Vendor Management] Activate / Suspend a vendor — lifecycle status change.
37. [Vendor Management] Assign a vendor — initiate assignment from the directory.
38. [Vendor Management] View vendor applications — status tabs Submitted/Pending Review/Need More Info/Approved/Rejected.
39. [Vendor Management] Open an application (read) — decisions are Super Admin's unless delegated.
40. [Vendor Management] View pending-approval applications — those past the decision age threshold.
41. [Vendor Management] Escalate a pending application — raise overdue decisions.
42. [Vendor Management] Reassign reviewer — move an application to another reviewer.
43. [Vendor code management] Issue a vendor code* — create a new registration code.
44. [Vendor code management] Validate a code — check a code's validity.
45. [Vendor code management] Revoke a code — type-to-confirm revocation.
46. [Vendor hierarchy] View Main/Sub tree — counts of schools and projects per node.
47. [Vendor hierarchy] Expand a hierarchy node — reveal child vendors.
48. [Vendor hierarchy] Open a vendor from tree — go to that vendor's record.
49. [Default Vendor assignment] View schools awaiting vendor — unassigned queue.
50. [Default Vendor assignment] Edit routing rules — by state, service area, capacity.
51. [Default Vendor assignment] Assign / Reassign a school — place a school with a vendor.
52. [Vendor profile] View vendor record — standard vendor record (5.4) with contacts and documents.
53. [Vendor profile] Request vendor update — ask the vendor to refresh its record.
54. [Vendor lifecycle] Suspend a vendor — with impact summary.
55. [Vendor lifecycle] Reactivate a vendor — restore an inactive vendor.
56. [Vendor lifecycle] Archive a vendor — remove from active operation.
57. [Vendor performance] View vendor scorecards — on-time collection, proof turnaround, production, rework, ticket SLA.
58. [Vendor performance] Compare vendors — side-by-side scorecards.
59. [Vendor performance] Export scorecard* — permission-controlled export.

## Client & School Management
60. [Client & School] View all schools/clients — standard list, status tabs, vendor column.
61. [Client & School] Filter schools — narrow by status etc.
62. [Client & School] Export school list* — permission-controlled export.
63. [Client & School] Open a school application — review incoming application.
64. [Client & School] Assign a school application — route it for onboarding.
65. [Client & School] View unassigned schools — Pending Assignment with age and suggested vendor.
66. [Client & School] Assign vendor to unassigned school — place the school with a vendor.
67. [Client & School] View vendor-linked schools — schools grouped by vendor.
68. [Client & School] Reassign a vendor-linked school — move to another vendor.
69. [Client & School] View school profile/contacts — standard school record (5.2).
70. [Client & School] View campus/location records — campuses as independent records.
71. [Client & School] Suspend a school — lifecycle action.
72. [Client & School] Run vendor reassignment for a school — reassignment workflow.
73. [Client & School] View school documents/history/audit — tabs on the school record.

## Project & Order Oversight
74. [Project Oversight] View all projects — list with progress and proof columns.
75. [Project Oversight] Open a project record — full project view (5.3).
76. [Project Oversight] Filter projects by vendor/status — narrow the list.
77. [Order Oversight] View confirmed orders — pre-filtered orders list.
78. [Order Oversight] View order exceptions tab — holds, cancel requests, reprints.
79. [Order Oversight] Open an order — inspect the order record.
80. [Order Oversight] Approve an order exception* — permission-controlled exception approval.
81. [Dispatch] View dispatch/delivery status — dispatch list and undelivered/discrepancy view.
82. [Dispatch] Escalate a delivery issue — raise a delayed/undelivered item.

## Production Oversight
83. [Production] View cross-vendor production queues — read-only with SLA colouring.
84. [Production] Open a production job — inspect the job.
85. [Production] Filter production queue — narrow by vendor/status.
86. [Production] View Production Manager directory — PMs by vendor with workload.
87. [Production] View SLA / delayed jobs — exception-focused list and charts.
88. [Production] View reprint exception reports — exception reports.
89. [Production] Export SLA/exception report* — permission-controlled export.

## Support & SLA
90. [Support] View platform ticket inbox — tickets across the platform (ch.21).
91. [Support] Assign a ticket — route to an owner.
92. [Support] Escalate a ticket — raise priority/escalation path.
93. [SLA] View SLA policies/calendars — policy list and live breach tiles.
94. [SLA] Edit an SLA policy* — permission-controlled policy change.
95. [SLA] View today/overdue/breached SLA — live breach view.
96. [SLA] View branch/vendor/school SLA reporting — charts and tables by vendor and school.
97. [SLA] View ticket analytics — support analytics.
98. [SLA] Export SLA/ticket report* — permission-controlled export.

## Finance & Billing (restricted)
99. [Finance] View vendor financial overview — read-only unless finance permission granted.
100. [Finance] View invoices / payment status — invoice list.
101. [Finance] Open an invoice — invoice detail.
102. [Finance] Export finance summary* — permission-controlled export.
103. [Finance] Verify e-commerce payment* — permission-controlled verification.
104. [Finance] Edit GST/tax settings* — permission-controlled tax oversight.
105. [Finance] Configure invoice numbering* — permission-controlled numbering config.
106. [Finance] View financial audit — restricted audit of finance actions.
107. [Finance] Filter financial audit — narrow finance actions.
108. [Finance] Export financial audit* — permission-controlled export.

## Platform Settings
109. [Settings] View role templates / permissions — template list and editor.
110. [Settings] Edit a role template — adjust template rights.
111. [Settings] Publish a role template — make template changes effective.
112. [Settings] View notification types / channels — notification catalogue.
113. [Settings] Edit default Vendor routing rules — rule editor.
114. [Settings] Test a routing rule — enter a school state and see routed vendor.
115. [Settings] Edit SLA configuration — platform SLA config.
116. [Settings] Edit product catalog / pricing governance — catalogue governance.
117. [Settings] Edit GST / HSN / SAC settings — configuration with effective dates.
118. [Settings] Add a GST/HSN/SAC entry — add new code entry.
119. [Settings] Edit academic-year / class settings — configuration lists.
120. [Settings] Add academic-year / class setting — new effective-dated entry.
121. [Settings] Edit AI pipeline settings (where exposed) — parameters with guard-rails.
122. [Settings] Revert AI pipeline setting — roll back to prior value.
123. [Settings] View AI pipeline change history — parameter change log.
124. [Settings] Edit security / session / device settings — approved policy only.

## Analytics & Reports
125. [Analytics] View platform performance dashboard — date and vendor filters.
126. [Analytics] View vendor performance report — vendor analytics.
127. [Analytics] View client onboarding report — onboarding analytics.
128. [Analytics] View project completion report — completion analytics.
129. [Analytics] Drill down into a report — open the underlying detail.
130. [Analytics] Export a report* — permission-controlled export.
131. [Reports] View production/dispatch report — standard report page (8.4 catalogue).
132. [Reports] View SLA / ticket analytics report — standard report page.
133. [Reports] View finance report — standard report page.
134. [Reports] View AI / photo processing report — standard report page.
135. [Reports] View audit / security report — standard report page.
136. [Reports] Schedule a report* — permission-controlled scheduling.
137. [Reports] Export a standard report* — permission-controlled export.

## Audit & Security
138. [Audit] View platform audit logs — who, role, action, record, time.
139. [Audit] Filter audit logs — by date/user/role/action/entity/vendor/school/result.
140. [Audit] Export audit log* — permission-controlled; the export is itself audited.
141. [Audit] View login / session records — session history.
142. [Audit] View permission-change audit — pre-filtered view.
143. [Audit] View deletion / restore events — pre-filtered view.
144. [Audit] View export logs — pre-filtered view.
145. [Audit] View security incidents — incidents with status and owner.
146. [Audit] Open a security incident — inspect the incident.
147. [Audit] Assign a security incident — give it an owner.

## Help / Content
148. [Help/Content] Create help article / announcement — content manager for in-product help.
149. [Help/Content] Publish content — make an article/announcement live.
150. [Help/Content] Schedule an announcement — publish later.
151. [Help/Content] Target an announcement by role — choose the audience role.
152. [Help/Content] View release notes — release notes content.
153. [Help/Content] View/raise support ticket — in-product support entry.

## Dashboard tiles (drill-down)
154. [Tile] Active vendors — opens Vendor directory with Status = Active.
155. [Tile] Vendor applications — opens Vendor applications with Pending Review.
156. [Tile] Unassigned schools — opens the unassigned schools queue.
157. [Tile] Active schools / clients — opens All schools with Active.
158. [Tile] Active projects — opens All projects with Active.
159. [Tile] Orders confirmed — opens Confirmed orders.
160. [Tile] In production — opens Production queues.
161. [Tile] Dispatch / delayed — opens Dispatch oversight with Delayed.
162. [Tile] SLA today / overdue — opens Support & SLA Due today/Overdue.
163. [Tile] Open tickets / escalations — opens Ticket inbox Open/Escalated.
164. [Tile] AI queue — read-only link to Super Admin AI queue (Failed/Needs Review sub-counts).
165. [Tile] Finance overview (restricted) — opens Vendor financial overview.
166. [Tile] Platform health — opens Exception alerts feed.

## Key screens & controls
167. [Super Admin directory] View row details — columns incl. appointed by/on, open tasks, actions.
168. [Super Admin directory] Default sort by name — ascending name order.
169. [Permission editor] "Modified from template" indicator — shows deviation from base template.
170. [Permission editor] Effect timing banner — active sessions get "Your permissions changed. Refresh."
171. [Audit log] Open detail drawer — before/after values, reason, approval reference, linked record.
172. [Scorecard] Set scorecard date range — choose reporting period.
173. [Scorecard] Filter by vendor type — Main vs Sub.
174. [Scorecard] Drill into a metric — opens the underlying list (e.g. reprints for this vendor).

## Forms & dialogs (additional controls)
175. [Appoint form] Enter full name — 2-80 characters, required.
176. [Appoint form] Enter email — unique; invitation link sent here.
177. [Appoint form] Enter mobile — 10 digits; OTP at first login.
178. [Appoint form] Choose permission template — required dropdown.
179. [Appoint form] Set module scope — optional multi-select restriction.
180. [Appoint form] Add reason/note — stored in appointment history.
181. [Deactivate dialog] Review open tasks list — read-only list with reassign picker.
182. [Deactivate dialog] Session handling notice — all sessions revoked on confirmation.

## Workflows
183. [Workflow] Appoint a Super Admin — details > template/scope > review rights > re-auth > invite sent (Invited).
184. [Workflow] Super Admin first login — sets credentials, verifies mobile, status Active.
185. [Workflow] Deactivate a Super Admin — reason + reassign tasks > confirm > sessions revoked (Inactive).
186. [Workflow] Deactivation notification — notice to remaining Super Admins and Primary Owner.

## Permissions & restrictions
187. [Restriction] Permanent student deletion is view-only — Primary Owner sees audit, cannot execute (Super Admin-only).
188. [Restriction] Cannot bypass operational workflow restrictions — e.g. cannot start printing (PM-only).
189. [Restriction] Cannot edit confirmed print orders — locked once confirmed.
190. [Restriction] Cannot see finance/security detail without permission — menu hidden; direct URL permission-denied.

## Screen states & QA
191. [QA] Re-authentication prompt on privileged changes — cancelled prompt leaves no partial change.
192. [QA] Last-admin safeguard — blocks removal of last Super Admin who can edit permissions.
193. [QA] Audit completeness — every appointment/permission change/deactivation logged with before/after.
194. [QA] Tile drill-down correctness — each tile opens filtered list with correct chip and matching count.
195. [QA] Restricted finance menu hidden — without permission, direct URL shows permission-denied, not data.

TOTAL Primary Owner: 195 functions

---

## 2. Super Admin — 245 functions

# Super Admin — Function Inventory

## Dashboard
1. [Dashboard] View platform KPI tiles — SLA-first ordering, overdue first, permission-aware.
2. [Dashboard] Open a tile queue — drill to the filtered list behind a tile.
3. [Dashboard] View Queues summary — cards for applications, assignment, onboarding, tickets, orders, AI, payments.
4. [Dashboard] Open a queue from summary — go to that queue.
5. [Dashboard] Assign a queue item to me — self-assign work.

## Vendor Management
6. [Vendor] Add Vendor (F1) — save-as-draft; sends onboarding invite to vendor admin.
7. [Vendor] Save vendor draft — keep an unfinished F1.
8. [Vendor] Submit vendor form — send the onboarding invite.
9. [Vendor] Review application split view — summary + documents left, checklist + decision right.
10. [Vendor] View applicant summary — type, legal name, contacts, service area, capabilities, experience.
11. [Vendor] View application documents — per-document status Pending/Verified/Rejected/Expired.
12. [Vendor] Run PAN/GSTIN/IFSC format checks — automated format validation.
13. [Vendor] See duplicate-vendor warning — flag on the decision panel.
14. [Vendor] Add reviewer notes (internal) — internal-only comment.
15. [Vendor] Approve application — issues vendor code; optionally assigns schools.
16. [Vendor] Enter/confirm vendor code on approve — generated or validated, unique.
17. [Vendor] Assign initial schools at approval — optional typeahead.
18. [Vendor] Reject application — reason required; message sent to applicant.
19. [Vendor] Request More Information — items + message + optional due date.
20. [Vendor] Assign a reviewer — route the application.
21. [Vendor] View vendor directory — standard list with hierarchy toggle.
22. [Vendor] Open a vendor — view vendor record.
23. [Vendor] Suspend a vendor — status change from directory.
24. [Vendor] Export vendor list* — permission-controlled export.
25. [Vendor] Bulk-notify vendors — announcement to selected vendors.
26. [Vendor] Toggle list/hierarchy view — flat list or tree.
27. [Vendor] Edit vendor profile — vendor record (5.4).
28. [Vendor] Assign schools to a vendor — from the vendor record.
29. [Vendor] Issue vendor code — generate a registration code.
30. [Vendor] Edit permitted code details — edit allowed code fields.
31. [Vendor] Activate a code — enable a code.
32. [Vendor] Deactivate a code — disable a code.
33. [Vendor] Regenerate a code (if supported) — reissue.
34. [Vendor] View code usage history — application ID, applicant, result, routing.
35. [Vendor] Revoke a code — type-to-confirm with impact list.
36. [Vendor] Configure default vendor routing — enable/disable, default vendor, fallback queue.
37. [Vendor] Set authorised reviewers / notification recipients — routing config.
38. [Vendor] Set escalation period / reassignment permissions — routing config.
39. [Vendor] Assign Main/Sub Vendor — assignment dialog showing capacity and load.
40. [Vendor] View vendor hierarchy tree — Main to Sub Vendor.
41. [Vendor] Expand hierarchy node — reveal children.
42. [Vendor] Open onboarding checklist — documents verified, code issued, users created, first school.
43. [Vendor] Tick a checklist item* — mark an onboarding step done.
44. [Vendor] Open a document from checklist — inspect the uploaded document.
45. [Vendor] Activate a vendor — from the record tab.
46. [Vendor] Verify a document — mark a KYC document verified.

## School & Client Management
47. [School] Add school/client (F2) — create a school record.
48. [School] Save / Submit school form — persist the school.
49. [School] Review school applications — incoming with source and age.
50. [School] Convert application to school — turn an application into a record.
51. [School] View pending-assignment queue — schools awaiting vendor with suggestion and capacity.
52. [School] Assign school to suggested vendor — accept the rule suggestion.
53. [School] Assign school to another vendor — override suggestion.
54. [School] Override suggested vendor — with reason.
55. [School] Bulk-assign selected schools to one vendor — bulk action.
56. [School] Hold a school in queue — park an unassigned school.
57. [School] Open school — view record (5.2).
58. [School] Edit school — update record.
59. [School] Suspend a school — status change.
60. [School] View independent campus records — campuses as separate records.
61. [School] Reassign a school (authorised) — reason-required with impact list of projects/orders.
62. [School] Upload school documents — documents tab.
63. [School] View school history/audit — audit tab.

## Projects
64. [Projects] Create project (F3 wizard) — start a new project.
65. [Projects] View project list — progress, proof status, order status, deadline.
66. [Projects] Open a project — view project record.
67. [Projects] Filter project list — narrow by status etc.
68. [Projects] Export project list* — permission-controlled export.
69. [Projects] Edit project setup / academic year — setup tab.
70. [Projects] Edit products / scope — not editable for locked products post-confirmation.
71. [Projects] View data-collection progress — class-wise progress and field staff activity.
72. [Projects] Open a class — drill into class data.
73. [Projects] Nudge vendor — remind vendor on collection progress.
74. [Projects] Open design assignment rules — rule view.
75. [Projects] Open proof — review proof status.
76. [Projects] Lock a project (authorised) — reason dialog.
77. [Projects] Reopen a project (authorised) — reason dialog.
78. [Projects] Assign project staff — staff assignment.
79. [Projects] Archive a project — lifecycle action.

## Student & Staff Data
80. [Students] Search student directory — platform-wide search with scope filters.
81. [Students] Open a student record — student detail (5.1).
82. [Students] Filter student directory — scope filters.
83. [Students] Bulk import students — import wizard (4.5).
84. [Students] Upload import file — step in wizard.
85. [Students] Map import columns — step in wizard.
86. [Students] Confirm import — commit the import.
87. [Students] View incomplete-data queue — counts by school/project.
88. [Students] View missing-photo queue — students missing photos.
89. [Students] View photo capture status — capture state list.
90. [Students] Nudge vendor/school — reminder on incomplete data.
91. [Students] Assign Field Executive — route a collection task.
92. [Students] View AI photo queue — Queued/Processing/Success/Failed/Needs Review with attempt count.
93. [Students] Open AI compare view — original vs processed side-by-side.
94. [Students] Accept processed photo — accept AI result.
95. [Students] Use original photo — keep the untouched original.
96. [Students] Retry a failed photo* — re-run the pipeline.
97. [Students] Escalate a photo issue — raise to exception alert.
98. [Students] Bulk-retry failed photos* — bulk re-run.
99. [Students] Request photo recapture — notifies Field Executive/school.
100. [Students] Bulk-request recapture — for selected students.
101. [Students] View photo reason chips — face not found, low light, blur, multiple faces.
102. [Students] Review data-correction requests — cross-school queue.
103. [Students] Approve a correction request — Super Admin decision.
104. [Students] Reject a correction request — deny.
105. [Students] Return a correction request — send back.
106. [Staff] View teacher/staff/principal/driver directory — read-mostly with role and scope.
107. [Staff] Open a staff record — detail view.
108. [Staff] Deactivate a staff record* — permission-controlled.
109. [Staff] View quality reports — completeness, duplicates, quality failures by school.
110. [Staff] Export quality report* — permission-controlled export.
111. [Deletion] Restore a soft-deleted record — scope-limited restore.
112. [Deletion] View permanent-deletion queue — type-to-confirm approvals.
113. [Deletion] Approve permanent deletion — type-to-confirm admission number.
114. [Deletion] Reject a permanent-deletion request — with reason.
115. [Deletion] Return a deletion request to requester — send back.
116. [Deletion] Review deletion detail — retained data, photos/derivatives, linked orders, confirmed-order warning.

## Design & Proof
117. [Design] View design catalog — gallery with front/back preview, status, product type.
118. [Design] Add a design/template* — permission-controlled.
119. [Design] Retire a design/template* — permission-controlled.
120. [Design] Build design assignment rules (F7) — rule builder with live match counts.
121. [Design] Save design rules — persist the rule set.
122. [Design] Preview samples / real student data — preview toggle.
123. [Proof] View proof review queue — proofs by project and age.
124. [Proof] Review a proof — open proof review screen.
125. [Proof] Approve a proof* — permission-controlled approval.
126. [Proof] View proof version history — prior versions.
127. [Proof] Lock a project proof — project-level lock.
128. [Proof] Reopen a project proof — unlock.
129. [Proof] View approved proof distribution — who received the approved proof.
130. [Proof] Resend approved proof — re-send distribution.

## Print Orders
131. [Orders] View order list with status tabs — Draft through On Hold/Cancelled.
132. [Orders] Open an order — order record (5.5).
133. [Orders] Filter order list — status, vendor, school, project, priority, SLA, date, reprint, hold.
134. [Orders] Export order list* — permission-controlled export.
135. [Orders] Hold an order — place on hold.
136. [Orders] Cancel an order — cancel.
137. [Orders] Request a reprint — initiate reprint.
138. [Orders] View locked-field indicators — product/quantity/billing lock icons.
139. [Orders] Approve a correction/reprint request* — permission-controlled.
140. [Orders] Reject a correction/reprint request — deny.
141. [Orders] View order audit — order audit tab.
142. [Orders] View production from order — production view.
143. [Orders] View invoice from order — invoice view.

## Production
144. [Production] View production queue — cross-vendor with vendor priority and SLA.
145. [Production] Open a job — job record.
146. [Production] Assign Production Manager to vendor (authorised) — PM assignment.
147. [Production] View task details / file readiness — readiness checklist status.
148. [Production] View priority and schedule — vendor-set priority read-only.
149. [Production] View printing status — print state.
150. [Production] View quality control — QC view.
151. [Production] Approve a reprint request* — permission-controlled.
152. [Production] Open a dispatch queue — dispatch view.

## Delivery & Logistics
153. [Delivery] View dispatch records / batches — batches with quantities.
154. [Delivery] Open tracking / courier details — tracking link and partial status.
155. [Delivery] Request delivery confirmation — prompt school/vendor confirmation.
156. [Delivery] Escalate an undelivered/exception item — discrepancy/overdue.
157. [Delivery] Open a ticket from an exception — raise support ticket.

## Support
158. [Support] View open tickets — standard ticket UI (ch.21).
159. [Support] Assign a ticket — route to owner.
160. [Support] Reply to a ticket — internal or customer reply.
161. [Support] Escalate a ticket — escalation path.
162. [Support] Resolve a ticket — close with resolution.
163. [Support] Reopen a ticket — reopen.
164. [Support] View SLA analytics — support SLA analytics.

## Finance (permission-dependent)
165. [Finance] View invoices — invoice list.
166. [Finance] View payment records — payments list.
167. [Finance] Verify a payment (F13) — verification queue.
168. [Finance] Reject a payment — deny verification.
169. [Finance] View vendor billing — per-permission view.
170. [Finance] View e-commerce payments — per-permission view.
171. [Finance] View GST/HSN/SAC config — per-permission view.
172. [Finance] View finance reports — per-permission view.
173. [Finance] Export finance view* — permission-controlled export.

## E-commerce / Public Orders
174. [E-commerce] View public-order pending assignment queue — awaiting Main Vendor assignment.
175. [E-commerce] Assign Main Vendor to a public order — assignment dialog.
176. [E-commerce] Reassign Main Vendor — change the assigned Main Vendor.
177. [E-commerce] Verify payment (if permitted) — restricted panel.
178. [E-commerce] Open an order — order detail.
179. [E-commerce] View customer/price/payment panel — restricted by permission.
180. [E-commerce] Post a customer-visible milestone update — timeline marker.

## Reports
181. [Reports] Open reports catalogue — card grid by category with last run and filters.
182. [Reports] Run a report — execute with filter panel.
183. [Reports] Filter a report — date, vendor, school, project, status.
184. [Reports] Preview a report — table/chart preview.
185. [Reports] Export a report (CSV/XLSX/PDF)* — permission-controlled.
186. [Reports] Schedule a report* — permission-controlled.
187. [Reports] Run a large report as background job — notification + 7-day download link.

## Settings
188. [Settings] Edit users / roles / permissions — within Super Admin's permission.
189. [Settings] Edit notification preferences / templates — template config.
190. [Settings] Edit products / price lists — effective-dated change.
191. [Settings] Edit GST configuration — effective-dated change.
192. [Settings] Edit SLA policy — effective-dated change.
193. [Settings] Edit default routing — effective-dated change.
194. [Settings] Edit academic-year / class configuration — config.
195. [Settings] Edit AI pipeline settings — config.
196. [Settings] Filter audit log — audit view.

## Dashboard tiles (drill-down)
197. [Tile] Open tickets — Support with Open (escalated sub-count).
198. [Tile] Awaiting verification — Student directory with Verification = Pending.
199. [Tile] Active clients — School list with Active.
200. [Tile] Pending vendor applications — Vendor application review with Pending.
201. [Tile] Vendor assignment queue — School & Client with Pending assignment.
202. [Tile] Pending school onboarding — School applications (New/Setup).
203. [Tile] Projects in progress — Project list with Active.
204. [Tile] Orders awaiting confirmation — Print Orders with Awaiting Confirmation.
205. [Tile] Orders in production — Print Orders with In Production.
206. [Tile] Dispatch / delivery pending — Delivery & Logistics with Pending.
207. [Tile] SLA due today / overdue — Support with SLA due/overdue.
208. [Tile] Data / photo collection progress — Projects data-collection progress.
209. [Tile] AI failed / needs review — AI queue Failed/Needs Review.
210. [Tile] Payment verification queue — Finance payment verification.
211. [Tile] Permanent deletion requests — Student & Staff Data deletion approvals.

## Key screens & controls
212. [App review] View SLA chip on old application — amber >3 days.
213. [App review] Blocked approval on duplicate PAN/GSTIN — cannot approve until resolved.
214. [Vendor directory] Filter directory — status, type, state, SLA below target, exceptions, onboarded date.
215. [Vendor directory] Open vendor audit — from row action.
216. [Pending assignment] Open school from queue — row action.
217. [AI queue] View live status-tab counts — Queued/Processing/Success/Failed/Needs Review.
218. [AI queue] Threshold failure alerting — raises platform exception alert.
219. [Deletion] View retained-record warning — if student appears in a confirmed order.
220. [Orders] Default sort by SLA due ascending — SLA-first ordering.
221. [E-commerce] Masked customer view — customer masked as needed.

## Forms & dialogs (additional fields)
222. [Decision dialog] Reject reason options — Incomplete docs, Not eligible, Duplicate, Other.
223. [Decision dialog] Need-info items — multi-select + text of needed documents/details.
224. [Assign dialog] School(s) read-only list — from selected rows.
225. [Assign dialog] Vendor typeahead — active vendors in service area, shows workload.
226. [Assign dialog] Reason field — required for reassignment or override.
227. [Assign dialog] Impact summary — open projects/orders/field staff affected.

## Workflows
228. [Workflow] Onboard a vendor application to active — review > decide > code issued > invite > schools assigned > Active.
229. [Workflow] Add Vendor path — Super Admin initiates F1 instead of an inbound application.
230. [Workflow] Assign a new school to a vendor — New > Pending Assignment > routing proposes > accept/override > Assigned.
231. [Workflow] Handle an AI Needs Review photo — compare > accept/use original/recapture > notify > escalate repeats.
232. [Workflow] Approve a permanent deletion — review > reject/approve (type-to-confirm) > system removes > audit.

## Permissions & restrictions
233. [Restriction] Sole role that can permanently delete a student platform-wide — others only soft-delete.
234. [Restriction] Cannot start printing — PM-only.
235. [Restriction] Cannot edit confirmed order product/quantity/billing — locked post-confirmation.
236. [Restriction] Cannot change vendor-set production priority independently — view only.
237. [Restriction] Cannot see finance without finance permission — permission-gated.
238. [Restriction] Cannot expose internal notes to clients — internal only.
239. [Restriction] All actions audited — cannot bypass audit.
240. [Restriction] Public order cannot be assigned directly to a Sub Vendor — Main Vendor only.

## Screen states & QA
241. [QA] Queue counts match list totals — tile counts equal filtered list; update within 60s.
242. [QA] Duplicate PAN/GSTIN blocks approval — approving issues unique code and triggers invite.
243. [QA] Reassignment impact dialog — lists open projects/orders; updates scope and notifies.
244. [QA] Type-to-confirm stays disabled — until admission number matches exactly.
245. [QA] Restricted template hides menus — direct URLs to hidden screens show permission-denied.

TOTAL Super Admin: 245 functions

---

## 3. Main Vendor — 188 functions

# Main Vendor — Function Inventory

## Dashboard
1. [Dashboard] View operational tiles — schools, Sub Vendors, projects, collection, orders/production, dispatch, tickets, finance.
2. [Dashboard] Open a tile list — drill into the filtered list behind a tile.
3. [Today board] View SLA due today / delayed items — own + Sub Vendor scope, grouped by school.
4. [Today board] Open an item — go to the task/record.
5. [Today board] Nudge Sub Vendor — remind a Sub Vendor of a due item.

## My Vendor Profile
6. [Profile] View business details / contacts / address — read view with edit-by-request.
7. [Profile] Request profile update — legal name/PAN/GSTIN changes go to Super Admin for approval.
8. [Profile] View documents with expiry alerts — expiry-flagged documents.
9. [Profile] Upload a document — add a document.
10. [Profile] Replace a document — swap an existing document.
11. [Profile] View vendor code (read-only) — issued code display.
12. [Profile] View account status banner — suspended state notice.
13. [Profile] Track profile update requests — history with status and reviewer comment.
14. [Profile] Withdraw a profile update request — cancel a pending request.

## Client / School Management
15. [School] Add school/client (F2) — assigned to this vendor on creation.
16. [School] Save school form — persist draft/record.
17. [School] Submit school form — commit the school.
18. [School] View school list within scope — progress and status.
19. [School] Open a school profile — record (5.2).
20. [School] Create project for a school — from the school list/record.
21. [School] Add an independent campus/location — separate campus record.
22. [School] Open a campus record — campus detail.
23. [School] View project history for a school — past projects.
24. [School] View school onboarding checklist — contacts, principal invite, classes, project.
25. [School] Resend onboarding invite — re-send principal invite.
26. [School] Complete an onboarding step — mark checklist step done.
27. [School] Send a client-visible message — communication with school.
28. [School] Add an internal note — internal-only note.
29. [School] Submit school reassignment request — to Super Admin with reason.

## Sub Vendor Management
30. [Sub Vendor] Invite a Sub Vendor — email invitation.
31. [Sub Vendor] Review a Sub Vendor application — incoming application.
32. [Sub Vendor] View Sub Vendor list — status, schools, SLA; record (5.4).
33. [Sub Vendor] Open a Sub Vendor profile — profile/contacts/documents.
34. [Sub Vendor] Assign authorised schools/projects — scope dialog.
35. [Sub Vendor] Remove an authorised school/project — reason required; lists in-flight work.
36. [Sub Vendor] Set per-school Sub Vendor permissions — collect data / view proof / view orders / view finance.
37. [Sub Vendor] View scope overview matrix — Sub Vendors x schools/projects with permission summary.
38. [Sub Vendor] View Sub Vendor performance/SLA — scorecard.
39. [Sub Vendor] Deactivate a Sub Vendor assignment — lifecycle action.
40. [Sub Vendor] Export Sub Vendor data* — permission-controlled export.
41. [Sub Vendor] View Sub Vendor audit — audit trail.
42. [Sub Vendor] View Sub Vendor project (oversight) — view-only banner, no edit controls.

## Projects
43. [Projects] View project list — within own scope.
44. [Projects] Create project (F3 wizard) — authorised creation.
45. [Projects] Edit project configuration — authorised edit.
46. [Projects] Set academic year — setup tab.
47. [Projects] Set products / scope — setup tab.
48. [Projects] Assign Field Executives per class/task — collection assignments.
49. [Projects] View project progress — progress ring and milestones.
50. [Projects] Open proof status — view-only or permitted action.
51. [Projects] Close a project — closure when orders are closed.

## Field Operations
52. [Field] View Field Executive directory — with workload.
53. [Field] Add a Field Executive — create field staff.
54. [Field] Drag-assign a class task — drag task to a Field Executive.
55. [Field] Bulk assign by class — assign a class to an FE.
56. [Field] Reassign a task — with reason.
57. [Field] Deactivate a Field Executive — lifecycle action.
58. [Field] View school/project task board — progress tables.
59. [Field] Open a task — task detail.
60. [Field] Reassign from task board — move a task.
61. [Field] View photo/data collection progress — progress view.
62. [Field] View incomplete records — incomplete list.
63. [Field] View collection activity — activity feed.
64. [Field] View field staff performance cards — per-day captured, rejected %, avg time, revisit rate.
65. [Field] Nudge on incomplete records — reminder.
66. [Field] Export field data* — permission-controlled export.
67. [Field] View mobile field workflow overview — sync status, failed uploads.
68. [Field] Open sync issues — unsynced device / failed uploads.

## Students & Photos
69. [Students] View student directory in scope — standard list.
70. [Students] Open a student record — record (5.1).
71. [Students] View photo collection status — queue limited to scope.
72. [Students] View AI photo review (as permitted) — pipeline status.
73. [Students] Request photo recapture — request a retake.
74. [Students] Accept a photo* — permission-controlled accept.
75. [Students] View incomplete/correction requests — queues.
76. [Students] Open a correction request — detail.
77. [Students] Return a correction request — send back.
78. [Students] View proof / print-ready record — record view.
79. [Students] Soft-delete a record (where permitted) — reason-required.
80. [Students] Restore a soft-deleted record — undo soft-delete.

## Design & Proof
81. [Design] View design catalog — gallery.
82. [Design] Preview a design — front/back preview.
83. [Design] Save design rules* — authorised rule builder.
84. [Proof] View proof status — approved/locked version.
85. [Proof] Open an approved proof — view the approved version.
86. [Proof] Request a proof correction — relay corrections to school.

## Print Orders
87. [Orders] View order list with status tabs — own + Sub Vendor scope.
88. [Orders] Open an order — order record (5.5).
89. [Orders] Hold an order* — permission-controlled.
90. [Orders] Cancel an order* — permission-controlled.
91. [Orders] Approve a reprint request — vendor/admin approval.
92. [Orders] Reject a reprint request — deny.

## Production
93. [Production] View production queue — vendor priority, schedule, PM, status.
94. [Production] Open a job — job detail.
95. [Production] Assign a Production Manager — within vendor hierarchy.
96. [Production] Remove a Production Manager — requires reassignment of active jobs.
97. [Production] View PM worklist — PM workload view.
98. [Production] Set job priority — High/Normal/Low plus rank, reason required.
99. [Production] View priority change history — retained history.
100. [Production] View production reports — throughput, defects.
101. [Production] Export production report* — permission-controlled export.
102. [Production] Approve a reprint request — from production reports/reprint queue.

## Delivery
103. [Delivery] View dispatch batches — batches with quantities.
104. [Delivery] Open a batch — batch detail.
105. [Delivery] Remind school to confirm delivery — confirmation reminder.
106. [Delivery] Handle partial dispatch — partial dispatch view.
107. [Delivery} View delivered orders — closed deliveries.
108. [Delivery] Open a delivery exception — discrepancy queue.
109. [Delivery] Raise a ticket from a delivery exception — support ticket.

## Finance (authorised)
110. [Finance] View client invoices — own scope.
111. [Finance] View payment status — payments list.
112. [Finance] View vendor finance — own vendor finance.
113. [Finance] Open an invoice — detail.
114. [Finance] Export finance data* — permission-controlled export.
115. [Finance] Download a statement per school — statement download.
116. [Finance] View GST invoices / tax details (permission) — tax view.

## Support
117. [Support] View tickets — assigned/open/pending.
118. [Support] Create a ticket — new support ticket.
119. [Support] Reply to a ticket — conversation reply.
120. [Support] View escalations — escalated items.
121. [Support] Escalate a ticket — escalation path.
122. [Support] View ticket history — conversation history.

## Reports
123. [Reports] View school/project performance report — report runner.
124. [Reports] View collection report — report runner.
125. [Reports] View photo/data completion report — report runner.
126. [Reports] Export report* — permission-controlled export.
127. [Reports] View orders/production report — catalogue within scope.
128. [Reports] View delivery report — catalogue within scope.
129. [Reports] View Sub Vendor performance report — catalogue within scope.
130. [Reports] View field staff performance report — catalogue within scope.
131. [Reports] View SLA report — catalogue within scope.
132. [Reports] View finance report — catalogue within scope.

## Settings
133. [Settings] Add a vendor user — PM, Field Executive, accounts staff.
134. [Settings] Edit a vendor user — user detail.
135. [Settings] Edit role permissions — templates within limits.
136. [Settings] Edit products / pricing (authorised) — config.
137. [Settings] Edit notifications — preference config.
138. [Settings] Edit operational preferences — config.
139. [Settings] View vendor audit logs — vendor-level audit.

## Dashboard tiles (drill-down)
140. [Tile] Assigned schools / clients — opens Client/School list (direct).
141. [Tile] Sub Vendors — opens Sub Vendor list with Active.
142. [Tile] Active projects — opens Projects with Active (own + Sub Vendor scope).
143. [Tile] Pending school onboarding — opens Client/School onboarding (New/Setup).
144. [Tile] Field collection progress — opens Field Operations progress.
145. [Tile] Pending proof / school approvals — opens Projects with Proof status = Review.
146. [Tile] Confirmed orders — opens Print Orders with Confirmed.
147. [Tile] Orders in production — opens Production queue.
148. [Tile] SLA due today / delayed — opens Dashboard Today board.
149. [Tile] Dispatch / delivery pending — opens Delivery with Pending.
150. [Tile] Support tickets — opens Support with Open.
151. [Tile] Finance snapshot (authorised) — opens Finance invoices.

## Key screens & controls
152. [Sub Vendor list] Filter list — status, SLA below target, school assigned.
153. [Sub Vendor list] Open scope assignment — row action.
154. [Sub Vendor list] View audit — row action.
155. [Scope dialog] Two-pane picker — available vs assigned schools/projects.
156. [Scope removal] Reason + in-flight work list — data stays with school and Main Vendor.
157. [Field board] View task card — class, students to capture, captured, incomplete, due, assignee.
158. [Field board] Bulk assign by class — assign a whole class.
159. [Field board] View overdue-task alert — overdue flag.
160. [Field board] View unsynced-device alert — no sync >24h.
161. [Field board] View repeated failed-upload alert — failure flag.
162. [Priority control] Reason prompt on priority change — required; audited before/after.
163. [PM removal] Reassignment requirement — active jobs must be reassigned.
164. [School list] Message a school — row action.
165. [School list] Request reassignment — row action.
166. [School list] Bulk-assign Field Executive — bulk action.

## Forms & dialogs
167. [Invite Sub Vendor form] Business name — 2-120 chars, required.
168. [Invite Sub Vendor form] Contact name/mobile/email — email unique.
169. [Invite Sub Vendor form] Service area — multi-select, informational.
170. [Invite Sub Vendor form] Initial scope — schools/projects to assign on acceptance.
171. [Invite Sub Vendor form] Message — included in invitation.
172. [Assign Field Executive dialog] Field Executive typeahead — active mobile users of this vendor only.
173. [Assign FE dialog] School/project/class tasks — multi-select within assigned scope.
174. [Assign FE dialog] Due date — within project collection window.
175. [Assign FE dialog] Note — visible on the mobile task.

## Workflows
176. [Workflow] Bring a Sub Vendor on board — invite/review > accept > profile/docs > assign scope > view-only oversight.
177. [Workflow] Run a field collection campaign — project + window > create FEs + assign tasks > monitor > nudge/reassign > hand over for verification.
178. [Workflow] Route a public order to a Sub Vendor — order assigned by Super Admin > review > route to authorised Sub Vendor or process directly > milestones updated.

## Permissions & restrictions
179. [Restriction] Sub Vendor data view-only — no editing/deletion without an explicit approved action.
180. [Restriction] Cannot start printing — not a vendor capability.
181. [Restriction] Cannot edit confirmed order product/quantity/billing — locked.
182. [Restriction] Cannot see other Main Vendors' data — scope isolated.
183. [Restriction] Cannot verify student data on behalf of school — unless permitted.

## Screen states & QA
184. [QA] Scope isolation — never sees another Main Vendor's schools/Sub Vendors/orders, incl. search and direct URLs.
185. [QA] Oversight banner — Sub Vendor records open with view-only banner, no edit controls.
186. [QA] Scope removal hides school — hidden from Sub Vendor next request; data intact.
187. [QA] Priority change audit — reason required; PM UI shows read-only.
188. [QA] Finance menu limited — only authorised sub-items; export disabled without permission.

TOTAL Main Vendor: 188 functions

---

## 4. Sub Vendor — 100 functions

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

## 5. Production Manager — 63 functions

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

## 6. Machine Operator — 27 functions

## Machine Operator — TOTAL: 27 functions

### Dashboard
1. [Dashboard] Now/Next/Later strip — assigned + upcoming machine tasks.
2. [Dashboard] Assigned tasks tile — opens My Tasks.
3. [Dashboard] In progress tile.
 4. Next task tile.
 5. Issues tile — opens Execution › Issues.
### My Tasks
6. [My Tasks] Open assigned job — read-only spec + approved file ref (no excess student data).
7. [My Tasks] Quantity target & checklist — target counter + setup/end-of-run; Tick.
8. [My Tasks] Header — Job ID, school (name only), product, target qty, status.
9. [My Tasks] Spec panel — card size, material, finish, instructions, file name/version.
10. [My Tasks] Setup checks — file loaded, material loaded, test print OK.
11. [My Tasks] End-of-run checks.
### Execution
12. [Execution] Begin task — only after PM start-print; else 'Waiting for Production Manager to start'.
13. [Execution] Pause — reason.
 14. Add quantity — large stepper, batch logging.
15. [Execution] Report issue — type machine/material/file/quality + photo + note; PM notified.
16. [Execution] Complete task — hand off to PM for QC; all checklist + qty ≥ 1.
### Activity
17. [Activity] Own task history — completed tasks + quantities.
### Workflows
18. [Workflow] Open PM-assigned task.
 19. Complete setup checklist.
 20. Wait for PM start then Begin.
21. [Workflow] Log quantities.
 22. Report issues.
 23. Complete + QC handoff.
### QA
24. [QA] PM gate — Begin disabled until PM start recorded.
25. [QA] Offline tolerance — qty queued, synced later, duplicates prevented.
26. [QA] Readability — contrast ≥ 7:1, arm's-length.
 27. Design — max 3 actions/screen, ≥18px, offline.

---

## 7. Accountant / Billing Clerk — 56 functions

## Accountant / Billing Clerk — TOTAL: 56 functions

### Dashboard
1. [Dashboard] Invoices due tile — due next 7 days; opens Invoices › Due.
2. [Dashboard] Overdue tile — opens Invoices › Overdue.
3. [Dashboard] Payments pending verification tile — opens Payments › Pending.
4. [Dashboard] Paid/unpaid tile — collected vs outstanding.
5. [Dashboard] GST invoice tasks tile — orders needing tax invoice.
6. [Dashboard] Invoices/payments/paid-unpaid summary — ageing; Open list.
7. [Dashboard] Client balances & GST tasks — Open list.
### Invoices
8. [Invoices] Open list — status tabs; detail: lines, tax breakup, payments, PDF preview.
9. [Invoices] Create invoice (F12) — line items + GST computation; Create, Issue.
10. [Invoices] Status tabs — Draft/issued/overdue/paid.
11. [Invoices] Filter — status, client, date, GST type, amount, overdue age.
12. [Invoices] Sort — invoice date desc.
13. [Invoices] Row: Open.
 14. Print.
 15. Download.
 16. Record payment.
 17. Create credit note.
18. [Invoices] Bulk: Download PDFs.
 19. Send reminders.
 20. Export*.
21. [Invoices] Detail header — number, status chip, bill-to, order link.
22. [Invoices] Detail body — HSN/SAC, taxable value, GST rate, CGST+SGST/IGST.
23. [Invoices] Detail tabs — Overview.
24. [Invoices] Detail tabs — Payments.
25. [Invoices] Detail tabs — Adjustments.
26. [Invoices] Detail tabs — Documents.
27. [Invoices] Detail tabs — Activity..
28. [Invoices] Immutability — issued not editable; corrections via credit/debit note.
29. [Invoices] Create credit/debit note — reason required.
30. [Invoices] Print/Download PDF — number + tax details.
### Payments
31. [Payments] Add payment (F13) — proof attachment.
32. [Payments] Verification queue — proof viewer + bank reference.
33. [Payments] Queue columns — invoice/order, payer, amount, method, ref, evidence, date, status.
34. [Payments] Evidence viewer — split view.
35. [Payments] Duplicate-reference warning.
 36. Amount vs outstanding check.
 37. Date plausibility.
38. [Payments] Verify — updates balance + notifies.
 39. Reject — reason; notifies payer.
40. [Payments] Generate receipt — Print, Send.
### GST / Tax
41. [GST/Tax] View GST details — CGST/SGST/IGST, HSN/SAC, per-invoice breakup.
42. [GST/Tax] Tax summary — by rate/type; Export.
### Reports & Support
43. [Reports] Outstanding.
 44. Receipts.
 45. Invoice register.
 46. Tax summary (all Export).
47. [Support] Ticket.
### Workflows
48. [Workflow] Invoice created (Draft) on Confirmed order.
 49. Review lines/tax; Issue.
50. [Workflow] Record payment with proof.
 51. Verifier verifies/rejects.
52. [Workflow] Invoice Paid + receipt when balance = 0.
### QA
53. [QA] Tax correctness — CGST+SGST/IGST, totals to the rupee + rounding line.
54. [QA] Issued immutability.
 55. Duplicate payments blocked/warned.
 56. Scope — no out-of-scope clients.

---

## 8. Principal / School Administrator — 179 functions

## Menu map — Dashboard
1. [Dashboard › School snapshot] Open tile queue — open a metric tile's filtered school-wide list.
2. [Dashboard › Decision strip] Review decision item — top-3 items needing a decision; open it.
3. [Dashboard › Decision strip] Approve decision item — single primary action on a decision item.
4. [Dashboard › Notifications] Open notification — latest project events list.
## Menu map — School Profile
5. [School Profile] View school details — name, address, contact (read view).
6. [School Profile] Edit school details — edit the school record.
7. [School Profile] Upload logo — branding logo used on cards.
8. [Principal / authorised contacts] Add contact — add contact with approver flag.
9. [Campus / location details] View campus record — independent campus, no parent hierarchy.
10. [Profile change requests] Submit change request — sensitive fields (legal name, GSTIN) become requests.
11. [Profile change requests] Track change request — follow request status.
## Menu map — Project Management
12. [Project Management] Open project list — projects / academic years list.
13. [Project Management] Open project detail — project record (section 5.3).
14. [Scope / products] View project scope & products — products and data-collection scope.
15. [Data-collection progress] View collection progress — progress by class, drill-in.
16. [Class-wise progress] Open class — drill to that class's student list.
17. [Project milestones] View milestones — project milestone list with vendor.
18. [Project communication] Message vendor — project messages thread.
## Menu map — Student Management
19. [Student directory] Open student — student profile record (section 5.1).
20. [Student directory] Filter directory — class, section, gender, transport, statuses, completeness.
21. [Class / section roster] View roster — roster view by class.
22. [Add student] Add student — create via form F4.
23. [Bulk import] Import students — import wizard (section 4.5), if permitted.
24. [Student profile] Edit student — edit record and parent / guardian details.
25. [Photo capture / upload] Capture photo — camera capture with square crop.
26. [Photo capture / upload] Upload photo — upload with square crop.
27. [Incomplete records] Open queue — records missing mandatory field or photo.
28. [Correction requests] Open queue — open correction requests for deciding.
29. [Promotion / class progression] Run wizard — academic-year rollover; alumni after Class 12.
30. [Soft-delete student] Soft-delete — reason-required approved workflow.
31. [Soft-delete student] Restore student — restore a soft-deleted record.
32. [Audit / history] View audit tab — student change history.
## Menu map — Data Verification
33. [Pending verification] Verify records — class queues with counts.
34. [Pending verification] Return for correction — send record back with reason.
35. [Verify & Lock] Verify & Lock — lock verified records; ends ordinary editing.
36. [Locked records] View locked list — locked record list.
37. [Verification history] View log — log by user and time.
38. [Verification history] Export history* — export verification log.
## Menu map — Design & Proof
39. [Design catalog] Select design — gallery with front/back previews for the project.
40. [Design assignment rule builder] Save rules — rule criteria (class/gender/transport/custom) and grouping (F7).
41. [Preview / sample data] Preview sample — preview with sample data.
42. [Preview / sample data] Preview actual students — real student proof preview.
43. [Proof review] Approve proof — final school-wide proof approval (section 5.6).
44. [Proof review] Reject proof — reject the submitted proof.
45. [Proof review] Request correction — send proof back for changes.
46. [Delegate final approval] Delegate — assign final approval to school users (delegation form).
47. [Delegate final approval] Revoke delegation — revoke a delegated approver.
48. [Approved version / history] View approved version — version history and lock state.
49. [Approved version / history] Compare versions — compare proof versions.
## Menu map — Teacher Management
50. [Teacher directory] View teacher directory — teacher list.
51. [Teacher directory] Add / invite teacher — create via form F6.
52. [Teacher profile] View teacher profile — teacher record.
53. [Class assignment] Assign classes — class × teacher assignment grid.
54. [Subject / period assignment] Assign subjects — if enabled.
55. [Assigned-class roster] View roster — classes assigned to a teacher.
56. [Permissions] Set permissions — teacher permission template.
57. [Teacher lifecycle] Deactivate teacher — deactivate account.
58. [Teacher lifecycle] Transfer teacher — transfer account.
59. [Teacher audit] View audit — teacher change history.
## Menu map — School Staff
60. [Staff directory] Add staff — create school staff member.
61. [Custom school staff roles] Create role — role builder within allowed permissions.
62. [Role permissions] Set role permissions — permissions for custom role.
63. [Field Photographer / Data Collector] Add & assign to project — mobile-only, project-scoped.
64. [Designer / Pre-Press] Add & assign to project — web-only staff role.
65. [Production Manager / Machine Operator] Add — create in school/vendor setup where applicable.
66. [Accountant / Billing Clerk] Add — create finance staff with limited scope.
67. [Accountant / Billing Clerk] Deactivate — deactivate finance staff.
68. [Staff audit] View audit — staff change history.
## Menu map — Driver / Transport
69. [Driver directory] Add driver — create via F15.
70. [Driver profile] Edit driver — driver record.
71. [Vehicle details] View / edit vehicle — vehicle details if configured.
72. [Transport assignment] Assign driver — assign to route / vehicle.
73. [Bus tracking setup] Configure tracking — show tracking status.
74. [Driver mobile-app overview] View app overview — read-only driver app overview.
75. [Parent / principal tracking access] Configure access — tracking access permissions.
## Menu map — Orders
76. [Print order creation] Create order — F8; disabled until proof Approved & Locked.
77. [Order list] Open order — order list with status tabs.
78. [Draft order] Submit draft — move draft onward.
79. [Awaiting confirmation] Confirm order — locks product, quantity and billing.
80. [Confirmed order view] View confirmed order — locked fields shown.
81. [Production status] Open milestone timeline — milestones only, no internal tasks.
82. [Dispatch] View dispatch — dispatched quantity and status.
83. [Delivery confirmation] Confirm delivery — delivered / closed.
84. [Correction / reprint requests] Request correction/reprint — F9.
85. [Correction / reprint requests] Track request — follow correction/reprint status.
## Menu map — Delivery
86. [Delivery batches] Open batch — batches with expected quantities.
87. [Partial delivery] View partial delivery — partial batch state.
88. [Received quantities] Confirm delivery — F11, enter received quantity.
89. [Discrepancy report] Report discrepancy — mismatch section with evidence upload.
## Menu map — School Communication
90. [Notifications] View notifications — project notifications.
91. [Project messages] Message vendor — client-visible vendor threads.
92. [Vendor communication] View vendor thread — vendor team communication.
93. [Support tickets] Create ticket — support ticket UI.
94. [Announcements] Publish announcement — project-scoped to teachers / parents.
## Menu map — Reports
95. [Class-wise data completion] Run report — completion by class with filter.
96. [Photos report] Run photo report — photo coverage report.
97. [Verification report] Run verification report — verification status.
98. [Proof approvals report] Run proof report — approval status.
99. [Order / delivery report] Run order report — order and delivery status.
100. [Student roster export] Export roster* — permission-gated, audited.
101. [Teacher / staff report] Run staff report — teacher / staff report.
## Dashboard tiles
102. [Tile › Total students] Total students — active students in current project → Student directory.
103. [Tile › With photo] With photo — students with active photo → directory Photo=Yes.
104. [Tile › Without photo] Without photo — students missing photo → directory Photo=No.
105. [Tile › Incomplete records] Incomplete records — missing mandatory field/photo → directory Completeness<100%.
106. [Tile › Verification pending] Verification pending — Pending Verification count → Data Verification › Pending.
107. [Tile › Proof approval pending] Proof approval pending — proofs in Review → Design & Proof › Proof review.
108. [Tile › Proof approved / locked] Proof approved / locked — projects Approved/Locked → Approved version.
109. [Tile › Order status] Order status — orders by status donut → Orders › selected status.
110. [Tile › Cards in production] Cards in production — quantity In Production → Orders › In Production.
111. [Tile › Dispatched / delivered] Dispatched / delivered — quantity dispatched/delivered → Delivery › batches.
112. [Tile › Correction requests] Correction requests — open corrections → Student Management › Corrections.
113. [Tile › Staff / teacher overview] Staff / teacher overview — active teachers and staff → Teacher directory.
114. [Tile › School-wide project progress] School-wide project progress — progress ring per project → selected project.
## Key screens — Student directory
115. [Student directory › Row action] Open row — open student record from a row.
116. [Student directory › Row action] Edit row — edit student from a row.
117. [Student directory › Row action] Capture photo — capture from a row.
118. [Student directory › Row action] Request correction — request correction from a row.
119. [Student directory › Row action] Soft-delete row — soft-delete from a row.
120. [Student directory › Bulk action] Submit for verification — bulk submit selected.
121. [Student directory › Bulk action] Verify — bulk verify selected.
122. [Student directory › Bulk action] Return for correction — bulk return selected.
123. [Student directory › Bulk action] Export* — bulk export selected.
124. [Student directory › Bulk action] Add to follow-up list — add selected to follow-up.
125. [Student directory › Views] Switch view — List / Roster by class / Photo grid (square thumbnails).
## Key screens — Data verification workspace
126. [Verification workspace › Layout] View class list — left panel class/section list with counts.
127. [Verification workspace › Layout] View student cards — centre grid/table with data and photo.
128. [Verification workspace › Layout] View student detail — right panel selected student.
129. [Verification workspace › Per-student] Verify — verify one student.
130. [Verification workspace › Per-student] Return for correction — return one with reason.
131. [Verification workspace › Per-student] Open edit — edit if not locked.
132. [Verification workspace › Bulk] Verify selected — bulk verify.
133. [Verification workspace › Bulk] Verify & Lock selected/class — bulk lock.
134. [Verification workspace › Bulk] Return selected — one common reason.
135. [Verification workspace › Guard] View blockers — list of blockers disabling Verify & Lock.
136. [Verification workspace › Progress] View class progress bar — Pending / Verified / Locked.
## Key screens — Design selection & assignment rules
137. [Design selection › Step 1] Select design(s) — browse catalog, choose one or several.
138. [Design selection › Step 2] Define rules — criteria, order of matching, default design (F7).
139. [Design selection › Step 3] Validate rules — matched/unmatched/conflicting counts; Fix links.
140. [Design selection › Step 4] Preview — sample first, actual students once unmatched = 0.
141. [Design selection › Step 5] Submit — moves project to Preview then Review; notifies Designer/approvers.
## Key screens — Proof approval & delegation
142. [Proof approval] Approve (guarded) — blocked until rules match and critical checks resolved; stores approver/role/time/version.
143. [Delegation form] Set delegate scope & validity — scope, valid from/to, optional condition, reason.
144. [Delegation behaviour] Review as delegate — same screen with "Delegated by [Principal]" banner.
145. [Proof versioning] Handle new proof version — prior approval marked Superseded; fresh approval required.
146. [Project lock] Lock project proof — on final approval; reopen needs reason, creates new version.
## Key screens — Promotion wizard
147. [Promotion wizard › Step 1] Choose academic years — source and target year.
148. [Promotion wizard › Step 2] Map classes — class mapping table and detained exceptions.
149. [Promotion wizard › Step 3] Preview counts — promoted, detained, alumni, new admissions needed.
150. [Promotion wizard › Step 4] Confirm — creates student-year assignments, preserves Verified & Locked.
## Key screens — Print order & delivery
151. [Order creation › Entry] Open Create order — disabled with explanation until proof Locked.
152. [Order creation › Review] Review quantities — default verified students by class; changes need reason.
153. [Order creation › Confirm] Confirm order — dialog states product/quantity/billing locked.
154. [Order tracking] Track milestones & corrections — after confirmation, workflow only.
155. [Delivery confirmation › Columns] Review batch columns — batch, dispatched, date, carrier, status, received, discrepancy.
156. [Delivery confirmation › Action] Confirm delivery (F11) — enter received quantity; mismatch opens discrepancy + evidence.
157. [Delivery confirmation › Partial] Confirm each batch — order Partially Delivered → Delivered when all confirmed.
## Forms and dialogs
158. [Verify & Lock / Return dialog] Review selected students — read-only count + preview with blockers.
159. [Verify & Lock / Return dialog] Choose return reason — Photo issue / Name spelling / Class-section / Guardian / Other.
160. [Verify & Lock / Return dialog] Confirm lock — checkbox "I understand ordinary editing ends after lock."
161. [Delegate form] Select delegates — multi-select active users with proof-review permission.
162. [Delegate form] Set scope & dates — single or all projects; To ≥ From, auto-expires.
163. [Delegate form] Enter reason — optional, recorded in audit.
164. [Add staff / teacher] Choose role — role list with surface badges (Mobile-only / Web-only / Portal-Tablet).
## Workflows
165. [Workflow › Data to locked card] Submit records — collected data → Pending Verification.
166. [Workflow › Data to locked card] Verify / return / lock — Teacher or Principal acts on records.
167. [Workflow › Data to locked card] Feed locked records to proof — locked data drives proof generation.
168. [Workflow › Data to locked card] Request correction for late change — controlled unlock path.
169. [Workflow › Proof to order] Select design & rules — resolve unmatched and conflicts.
170. [Workflow › Proof to order] Review designer proof — Preview → Review.
171. [Workflow › Proof to order] Approve / request correction — Principal or delegate decides.
172. [Workflow › Proof to order] Lock proof & create order — order enabled after lock.
173. [Workflow › Proof to order] Confirm order — locks apply.
## Screen states & QA
174. [QA › Verify & Lock] Confirm edit control removal — after lock Edit disappears for every school role.
175. [QA › Proof version] Confirm Superseded chip — editing locked data triggers new version, invalidates approval.
176. [QA › Delegation expiry] Confirm expiry banner — expired delegation removes approve rights, shows banner.
177. [QA › Order guard] Confirm disabled Create order — explanatory tooltip until proof Locked.
178. [QA › Promotion] Confirm Alumni handling — Class 12 → Alumni, out of active counts, Alumni chip.
179. [QA › Surface rules] Confirm mobile-only field staff — Field Photographer shows "Mobile app only", no web login.
TOTAL principal: 179 functions

---

## 9. Teacher — 74 functions

## Menu map — Dashboard
1. [Dashboard › Assigned classes] Open class card — class cards with student totals and completeness.
2. [Dashboard › Student total] View student total — students in assigned classes.
3. [Dashboard › Task tiles] Open queue — incomplete data, missing photos, pending verification, corrections, proof tasks, deadlines, notifications.
## Menu map — My Classes
4. [My Classes › Roster] View class roster — roster with photo thumbnails, approved fields only.
5. [My Classes] Open student profile — student list / record view.
6. [My Classes › Parent / guardian] View parent details — per-permission view.
7. [My Classes › Completeness] View photo/data completeness — completeness status.
8. [My Classes › Class progress] View class progress — progress bars.
## Menu map — Student Data
9. [Student Data] Edit authorised fields — locked fields read-only; Admission Number always read-only.
10. [Student Data] Save draft — draft local to Teacher until submitted.
11. [Student Data] Submit record — submit edited record.
12. [Student Data › Parent info] View parent information — section hidden if not permitted.
13. [Student Data › Photo] Upload photo — where enabled for the project.
14. [Student Data › Photo] Capture photo — camera capture where enabled.
15. [Student Data] Request correction — raise correction request.
## Menu map — Verification
16. [Verification] Review assigned-class records — class workspace (Principal pattern, class-limited).
17. [Verification] Verify data — verify a record.
18. [Verification] Return for correction — return record with reason.
19. [Verification] Verify & Lock — lock record; ends ordinary editing.
20. [Verification] View locked record — locked record view.
21. [Verification] View verification history — own verification history.
## Menu map — Proofs
22. [Proofs] View assigned-class proof list — proofs limited to assigned classes.
23. [Proofs] Preview ID-card proof — preview card proof.
24. [Proofs] Check student data / photo — verify proof data.
25. [Proofs] Flag issue — flag a proof problem.
26. [Proofs] Submit correction — submit a proof correction.
27. [Proof review status] View status — no final approval control.
## Menu map — Class Operations
28. [Class Operations] Open assigned class records — class records.
29. [Class Operations] Open project collection tasks — tasks for the class.
30. [Class Operations › Follow-up] Follow up incomplete records — incomplete-record list.
31. [Class Operations › Parent communication] Remind — send reminder (configured only).
32. [Class Operations › Parent communication] Message — send message via template if enabled.
## Menu map — Reports
33. [Reports] View class completeness — assigned-class completeness report.
34. [Reports] View missing photos — missing-photo report.
35. [Reports] View verification status — verification status report.
36. [Reports] View correction queue — class correction queue.
37. [Reports] Export* — export class-scoped report.
## Menu map — Profile & Support
38. [Profile & Support] View teacher profile — own profile.
39. [Profile & Support] View class / subject assignments — read-only.
40. [Profile & Support] View notifications — notifications list.
41. [Profile & Support] Create ticket — support ticket.
## Dashboard tiles
42. [Tile › Assigned classes] Assigned classes / sections — count of class-sections → My Classes.
43. [Tile › Student total] Student total — students in assigned classes → Class roster.
44. [Tile › Incomplete data] Incomplete student data — missing mandatory data → My Classes › Incomplete.
45. [Tile › Missing photos] Missing photos — students without active photo → My Classes › Photo = No.
46. [Tile › Pending verification] Pending verification — records in Pending Verification → Verification › Pending.
47. [Tile › Correction requests] Correction requests — open corrections → Student Data › Corrections.
48. [Tile › Proof review tasks] Proof review tasks — items assigned to this Teacher → Proofs › Assigned.
49. [Tile › Project deadlines] Project deadlines — nearest deadlines → Project details.
## Key screens
50. [Class roster › Column] View roster columns — photo, name, admission no, roll, completeness, photo/verification/correction status.
51. [Class roster › Filter] Filter roster — assigned class/section, status filters, completeness range.
52. [Class roster › Row action] Open — open a student row.
53. [Class roster › Row action] Edit (authorised fields) — edit permitted fields.
54. [Class roster › Row action] Request correction — request correction from a row.
55. [Class roster › Row action] Submit for verification — submit a row.
56. [Class roster › Bulk] Submit for verification — bulk submit selected.
57. [Class roster › Bulk] Verify (assigned class) — bulk verify.
58. [Class roster › Bulk] Return for correction — bulk return.
59. [Class roster › Mobile layout] Use mobile card list — thumbnail, completeness chip, primary action.
60. [Student edit › Editable] Edit enabled fields — name spelling, DOB, parent details if permitted.
61. [Student edit › Read-only] View locked fields — Admission Number always, and fields after Verify & Lock.
62. [Student edit › Feedback] View lock icon — locked field shows lock icon with reason.
63. [Student edit › Save] Save draft / Submit — submit validates mandatory fields and photo.
## Workflows
64. [Workflow › Verify a class] Open Verification and select class/section.
65. [Workflow › Verify a class] Scan students with issues — flagged by completeness and quality.
66. [Workflow › Verify a class] Verify clean records — verify.
67. [Workflow › Verify a class] Return others with reason — return.
68. [Workflow › Verify a class] Verify & Lock the verified set — lock.
69. [Workflow › Verify a class] Notify Principal — Principal notified when class fully locked.
## Permissions & QA
70. [Permissions] View authorised data — view and edit authorised fields for assigned classes only.
71. [QA › Class scope] Confirm scope guard — never lists unassigned classes; URL tampering → permission-denied.
72. [QA › Field-level] Confirm Admission Number read-only — on every screen incl. bulk edit and import preview.
73. [QA › Lock behaviour] Confirm edit disabled after lock — tooltip explains correction path.
74. [QA › Mobile web] Confirm mobile usability — usable at 375 px, touch targets ≥ 44 px.
TOTAL teacher: 74 functions

---

## 10. Field Executive / Photographer / Data Collector — 97 functions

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

## 11. Designer / Pre-Press — 83 functions

## Menu map — Dashboard
1. [Dashboard › Assigned projects] Open task card — task cards sorted by deadline and priority.
2. [Dashboard › Artwork tasks] Open artwork task — open artwork task.
3. [Dashboard › Proof files] Open proof to prepare — projects ready for proof generation.
4. [Dashboard › Corrections] Open correction — corrections returned from review.
5. [Dashboard › Deadline / priority] View due soon — tasks due in 48 h.
## Menu map — Assigned Projects
6. [Assigned Projects] Open project list — projects assigned to the Designer.
7. [Assigned Projects] Open project detail — project record.
8. [Design brief] Download brief — card size, bleed, fonts, colour, rule set.
9. [Approved student-data source] View data snapshot — approved data snapshot version.
## Menu map — Artwork & Pre-Press
10. [Design templates] Open template — assigned template gallery for the project.
11. [Variable data placement] Map field — canvas data-field inspector.
12. [Variable data placement] Test sample — student sample selector incl. edge cases.
13. [Photo / data layout check] Check layout — photo / data layout check.
14. [Fonts / bleed / trim / print specs] Adjust spec — spec panel values from brief with warnings.
15. [Generate proof files] Generate — batch generation with progress.
16. [File validation / naming] Validate — validation report.
17. [Submit for review] Submit — moves project to Preview → Review; notifies Principal / approvers.
## Menu map — Corrections
18. [Corrections] Open correction — correction with reviewer comment / annotated card.
19. [Corrections] Mark resolved — resolve a correction.
20. [Corrections] Resubmit — resubmit creates new proof version.
## Menu map — Production-ready Files
21. [Approved / locked proof reference] Open locked proof — read-only link to locked version.
22. [Export package preparation] Build package — package builder (authorised).
23. [Pre-press checklist] Tick checklist — checklist items.
24. [File handoff] Hand off — hand off to Production Manager.
## Menu map — Activity & Support
25. [Activity & Support] View task activity — own activity log.
26. [Activity & Support] Create ticket — help / ticket form.
## Dashboard tiles
27. [Tile › Assigned projects] Assigned projects — projects assigned → Assigned Projects.
28. [Tile › Artwork tasks] Artwork tasks — open artwork tasks → Artwork & Pre-Press › Tasks.
29. [Tile › Proof files to prepare] Proof files to prepare — ready for generation → Generate.
30. [Tile › Correction tasks] Correction tasks — open corrections → Corrections.
31. [Tile › Deadline / priority] Deadline / priority — tasks due in 48 h → Due soon.
## Key screens — Artwork workspace
32. [Artwork workspace › Canvas] Toggle front/back — front / back view.
33. [Artwork workspace › Canvas] Zoom — zoom canvas.
34. [Artwork workspace › Canvas] View rulers — rulers.
35. [Artwork workspace › Canvas] View overlays — bleed / trim / safe-zone overlays.
36. [Artwork workspace › Inspector] View variable fields — name, class, admission no, photo, address, transport, custom.
37. [Artwork workspace › Inspector] Set font — per-field font.
38. [Artwork workspace › Inspector] Set size — per-field size.
39. [Artwork workspace › Inspector] Set fit rule — shrink to fit / truncate / wrap.
40. [Artwork workspace › Sample selector] Pick sample student — incl. stress cases (longest name, no photo, missing optional field).
41. [Artwork workspace › Photo placement] Set mask shape — square or rounded corners.
42. [Artwork workspace › Photo placement] View fallback silhouette — missing-photo fallback flagged in checks.
43. [Artwork workspace › Save] Autosave draft — autosave drafts.
44. [Artwork workspace › Save] Named version on Submit — named versions.
## Key screens — Pre-press validation panel
45. [Validation › Check] Fonts embedded — embedded fonts check.
46. [Validation › Check] Text within safe zone — safe-zone check.
47. [Validation › Check] Bleed present — bleed check.
48. [Validation › Check] Trim size correct — trim size check.
49. [Validation › Check] Photo resolution adequate — target 300 dpi at print size.
50. [Validation › Check] Colour space per spec — colour space check.
51. [Validation › Check] No missing photos — missing-photo check.
52. [Validation › Check] No unmatched rules — unmatched-rule check.
53. [Validation › Severity] View severity — Blocking / Warning (note) / Info.
54. [Validation › Navigation] Jump to failure — click failure to open affected student / element.
55. [Validation › Result] View report attached — validation report attached to proof version.
## Key screens — Corrections & revision history
57. [Corrections list › Column] View columns — ID, student/scope, comment, annotated image, raised by, age, status.
58. [Corrections list › Action] Open in workspace — open correction.
59. [Corrections list › Action] Mark resolved — resolve.
60. [Corrections list › Action] Resubmit — creates new version.
61. [Corrections list › Action] Reply to reviewer — reply.
62. [Version table] View version table — version, creator, date, change summary, status.
## Key screens — Export package builder
63. [Export builder › Prerequisite] Confirm proof Approved / Locked — prerequisite gate.
64. [Export builder › Options] Set output format — per production spec.
65. [Export builder › Options] Set file naming template — naming template.
66. [Export builder › Options] Choose batch scope — class-wise or single batch.
67. [Export builder › Options] Include cut-lines — cut-line toggle.
68. [Export builder › Checklist] Tick checklist — required before Hand off.
69. [Export builder › Result] View package ID — status "Ready for Production Manager"; PM notified.
## Workflows
70. [Workflow › Proof preparation] Open project & read brief/data snapshot.
71. [Workflow › Proof preparation] Set up variable data placement & test samples.
72. [Workflow › Proof preparation] Run validation & fix blocking items.
73. [Workflow › Proof preparation] Generate proof files & submit for review.
74. [Workflow › Proof preparation] Handle corrections & resubmit — until approved.
75. [Workflow › Hand off to production] Confirm proof Approved / Locked.
76. [Workflow › Hand off to production] Build package & complete checklist.
77. [Workflow › Hand off to production] Hand off — readiness shows Ready.
## Permissions & QA
78. [Permissions] Prepare and generate proofs — for assigned projects.
79. [Permissions] Resolve corrections & resubmit — correction workflow.
80. [Permissions] Build production-ready packages — from approved proofs.
81. [QA › Validation gate] Confirm submit disabled — while blocking checks fail; warnings need note.
82. [QA › Version integrity] Confirm new version on resubmit — older versions remain viewable.
83. [QA › Approved gate] Confirm builder locked — export builder unavailable until Approved / Locked.
84. [QA › Large projects] Background proof generation — 5,000+ students with progress and notification.
TOTAL designer: 84 functions

---

## 12. Student — 36 functions

# 18. Student — complete function inventory (12_student.md)

## 18.2 Menu map — Home
1. [Home] View student profile summary — card with photo, name, class.
2. [Home] View single status timeline for the active project.
3. [Home] View latest notifications.
4. [Home] Open status — drill from status card into status detail.
5. [Home] Open notification — open a notification from the home list.

## 18.2 Menu map — My Profile
6. [My Profile] View student details, admission / class details, parent-guardian info (read-only).
7. [My Profile] See locked / non-editable fields labelled as such.
8. [My Profile] Photo preview — view current photo in square frame.

## 18.2 Menu map — Request correction (where enabled)
9. [Request correction] Open F5-simplified correction form from My Profile.
10. [Request correction] Choose field to correct — limited pick-list of fields.
11. [Request correction] Enter proposed correct value.
12. [Request correction] Enter reason for the correction.
13. [Request correction] Attach optional evidence.
14. [Request correction] Submit the correction request.
15. [Request correction] See locked-record explanation when record is Verified & Locked (request routes to school).

## 18.2 Menu map — Photo
16. [Photo] Capture photo via guided square capture with quality checks (if enabled).
17. [Photo] Upload a photo (if enabled).
18. [Photo] Preview captured / uploaded photo.
19. [Photo] Retake photo.
20. [Photo] Submit photo for review.
21. [Photo] View photo status chip — Submitted / Processing / Needs Review / Accepted.

## 18.2 Menu map — ID Card
22. [ID Card] View approved proof preview — front / back (approved version only).
23. [ID Card] Zoom into the approved proof.
24. [ID Card] View data correction requests and their approval status.
25. [ID Card] Raise a data correction request from ID Card.
26. [ID Card] Track a correction request.

## 18.2 Menu map — Order / Card Status
27. [Order / Card Status] View milestone timeline — in production, dispatched, delivery (no internal detail).

## 18.2 Menu map — Help
28. [Help] Contact school / open support ticket where enabled.

## 18.3 Dashboard tiles (each opens a filtered list with removable filter chip)
29. [Dashboard tile] Card status tile — current milestone of active project; opens ID Card / Order status.
30. [Dashboard tile] Proof / correction tile — open correction or approved proof available; opens ID Card.
31. [Dashboard tile] Notifications tile — unread count; opens notification list.

## 18.4 Key screen — Card status timeline
32. [Card status timeline] View 7-milestone vertical timeline — Submitted, Verified, Proof approved, Order confirmed, In production, Dispatched, Delivered.
33. [Card status timeline] See completed steps ticked with date, current step highlighted, next step in one sentence (own status only).

## 18.6 QA / state behaviours
34. [QA] Approved-only proof — a proof in Review is never shown; card tab shows "Your card is being prepared."
35. [QA] Photo upload enforces square 1:1; non-square opens crop tool.
36. [QA] Scope guard — student cannot reach another student's record by changing IDs / deep links.

TOTAL Student: 38 functions

---

## 13. Parent / Guardian — 27 functions

# 19. Parent / Guardian — complete function inventory (13_parent.md)

## 19.2 Menu map — Home
1. [Home] View linked child / children with card project status and alerts.
2. [Home] Switch child via child switcher at top.
3. [Home] Open an alert (correction or photo request).

## 19.2 Menu map — Child Profile
4. [Child Profile] View student details (permissioned), photo preview, parent / guardian details (read-only).
5. [Child Profile] Open Request correction link from the profile.

## 19.2 Menu map — Photo / Data
6. [Photo / Data] Capture photo via guided square capture (if enabled).
7. [Photo / Data] Upload a photo (if enabled).
8. [Photo / Data] Preview photo before submitting for school review.
9. [Photo / Data] Submit photo to school for review.
10. [Photo / Data] Raise F5-simplified data correction request.

## 19.2 Menu map — ID Card
11. [ID Card] View approved proof preview — front / back.
12. [ID Card] Request a correction from ID Card.
13. [ID Card] View status of any correction request.

## 19.2 Menu map — Card Status
14. [Card Status] View milestone timeline — confirmed order, in production, dispatch, delivery.

## 19.2 Menu map — Notifications
15. [Notifications] Open filtered notification feed — project, corrections, delivery updates (push / SMS per preferences).

## 19.2 Menu map — Help
16. [Help] Contact school / open support ticket where enabled.

## 19.3 Dashboard tiles (each opens a filtered list with removable filter chip)
17. [Dashboard tile] Linked children tile — count with status chip per child; opens child switcher.
18. [Dashboard tile] Card project status tile — current milestone; opens Card Status.
19. [Dashboard tile] Alerts tile — photo needed, correction decision, delivery; opens Notifications.

## 19.4 Key screen — Photo upload by parent
20. [Parent photo] Enter parent photo upload — only if project enables it; shows a deadline.
21. [Parent photo] Follow simplified square-capture guidance (plain background, face centred, no cap / glare).
22. [Parent photo] See "Submitted to school" status after submit (teacher / Principal reviews).

## 19.4 Key screen — Correction decision feedback
23. [Correction feedback] View correction decision states — Submitted, In review, Approved / Rejected with reason.
24. [Correction feedback] Receive outcome notification with link back to child's card status.

## 19.6 QA / state behaviours
25. [QA] Multi-child — switching child changes all screens and notifications; no data bleed.
26. [QA] Link security — school unlinking immediately removes parent access.
27. [QA] Privacy — parent screens never show contact details of other parents.

TOTAL Parent / Guardian: 27 functions

---

## 14. Driver — 24 functions

# 20. Driver — complete function inventory (14_driver.md)

## 20.2 Menu map — Dashboard
1. [Dashboard] View assigned route / vehicle card (if enabled) with trip and bus tracking status.
2. [Dashboard] Start trip — big primary control.
3. [Dashboard] End trip — big primary control.
4. [Dashboard] View GPS status and alerts.

## 20.2 Menu map — Profile
5. [Profile] View driver profile, contact details, vehicle / assignment details (read-only; updates via school).

## 20.2 Menu map — Tracking
6. [Tracking] Start location sharing — toggle with permission rationale (per policy / configuration).
7. [Tracking] Stop / pause location sharing.
8. [Tracking] View GPS signal, connectivity and battery-saver indicators.
9. [Tracking] View trip / route status and connectivity — current stop and trip progress.
10. [Tracking] Mark stop.

## 20.2 Menu map — Assigned Students / Route
11. [Assigned Students / Route] View limited assigned route roster with names and stops.
12. [Assigned Students / Route] See emergency / contact fields only when authorised.
13. [Assigned Students / Route] View route updates.

## 20.2 Menu map — Activity
14. [Activity] View tracking history (last 7 days) and trip events.

## 20.2 Menu map — Help
15. [Help] Contact school / create support ticket.

## 20.3 Dashboard tiles
16. [Dashboard tile] Trip status tile — Not started / In progress / Completed; opens Dashboard.
17. [Dashboard tile] Route / assignment tile — current route and vehicle; opens Assigned route.

## 20.4 Key screen — Tracking screen controls and behaviour
18. [Tracking screen] Pause sharing (if policy allows).
19. [Tracking screen] Trigger SOS / help (if configured).
20. [Tracking screen] See "Location is being shared with school and parents" banner while trip active.
21. [Tracking screen] Parent / principal tracking access follows school configuration.

## 20.6 QA / state behaviours
22. [QA] Location policy — no location sent before Start trip or after End trip; background-tracking permission rationale shown.
23. [QA] Offline — location points buffered and sent in order when connectivity returns.
24. [QA] Privacy — roster never includes data beyond what the school authorised.

TOTAL Driver: 24 functions

---

## 15. Support Ticket System (all roles) — 61 functions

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

## 16. Public E-commerce / Customer Orders — 44 functions

# 22. Public e-commerce / customer orders — complete function inventory (cross_ecommerce.md)

## 22.1 Customer-facing screens
1. [Storefront home / catalog] Browse product categories and featured products.
2. [Storefront home / catalog] Search products.
3. [Storefront home / catalog] Filter products.
4. [Storefront home / catalog] See product card price (if public) or "Request quote".
5. [Product detail] View images, specification, options (size, material, quantity tiers), price.
6. [Product detail] Add to cart.
7. [Product detail] Request quote.
8. [Product detail] Options validated against product catalogue.
9. [School / custom order enquiry] Fill enquiry form — school name, contact, product, approximate quantity, deadline, message, attachments.
10. [School / custom order enquiry] Submit enquiry (not an order) routed to Super Admin.
11. [Cart / request] View items, quantities, notes.
12. [Cart / request] Edit cart item.
13. [Cart / request] Remove cart item.
14. [Cart / request] Cart persisted for signed-in users; session-based for guests.
15. [Checkout — customer details] Enter name, mobile, email, delivery address, optional GSTIN (validated as F4 / F2; GSTIN 15 chars).
16. [Checkout — payment] Pay advance or full via configured gateway.
17. [Checkout — payment] Pay offline with proof upload.
18. [Checkout — payment] Order created as Order received; payment verification follows.
19. [Order confirmation] View Order ID, summary, expected next steps; email / SMS confirmation.
20. [Track order] View milestone timeline only (link in notifications; no internal tasks / remarks).
21. [My orders] View order history.
22. [My orders] View invoices.
23. [My orders] Open support ticket link.

## 22.2 Customer-visible milestones (tracking view)
24. [Milestone] Order received — new order created (System).
25. [Milestone] Payment verified — advance / payment verified (Super Admin / authorised finance).
26. [Milestone] Assigned — Main Vendor assigned (and Sub Vendor routed) (Super Admin / Main Vendor).
27. [Milestone] In production — job In Production (PM print start).
28. [Milestone] Dispatched — dispatch recorded (PM / vendor).
29. [Milestone] Delivered — delivery confirmed (customer / vendor).

## 22.3 Admin and vendor screens
30. [New orders / pending assignment queue] View queue — order ID, customer, items, payment status, age, delivery state / PIN, suggested Main Vendor.
31. [New orders queue] Assign Main Vendor (Super Admin).
32. [New orders queue] Verify payment (Super Admin).
33. [New orders queue] Hold order (Super Admin).
34. [Payment / advance verification] View proof, gateway reference, amount vs order total (Super Admin / finance).
35. [Assigned order details] View permission-based items, delivery details, milestones; price visibility toggled by permission (Main / Sub Vendor).
36. [Route to Sub Vendor] Pick authorised Sub Vendor (limited to that Main Vendor's Sub Vendors).
37. [Customer communication] Send customer-visible messages vs internal notes (Super Admin, vendor roles).
38. [Admin controls] Manage assignment, price / payment visibility, payment verification, order audit (Super Admin).
39. [Admin controls] Handle exceptions — cancel / refund / address change (Super Admin).

## 22.4 Order states
40. [Order states] View state chain — Order received, Payment verified, Assigned, Routed (optional), In production, Dispatched, Delivered, Closed; exceptions On Hold, Cancelled, Refund pending.

## 22.5 QA focus
41. [QA] Customer cannot see another customer's order by changing the order ID.
42. [QA] Customer tracking never leaks vendor names, prices to vendors, staff remarks, internal task data.
43. [QA] Super Admin direct assignment to a Sub Vendor is not offered.
44. [QA] Payment mismatches (underpaid / duplicate reference) flagged in verification queue.

TOTAL Public e-commerce / customer: 44 functions

---

## 17. Notifications, Approvals & Audit (cross-role) — 35 functions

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