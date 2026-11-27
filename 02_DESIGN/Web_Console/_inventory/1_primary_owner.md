# Primary Owner (Platform Owner) — 195 functions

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
