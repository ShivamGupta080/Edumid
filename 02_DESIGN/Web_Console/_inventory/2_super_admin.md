# Super Admin — 245 functions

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
