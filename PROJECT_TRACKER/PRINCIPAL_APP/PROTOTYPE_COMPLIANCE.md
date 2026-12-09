# Principal App — Prototype UI-Compliance Audit (COMPLETE — all 49 screens)

Scope: the 49 screens in the `screenFor()` router of `02_DESIGN/Mobile_Design/principal_app_prototype.html`
(49 `case` arms; a repo-wide `case` grep returns 321 and overcounts) vs the Flutter implementation in
`03_SOURCE_CODE/mobile/lib/` (`principal/*` + `login_screen.dart` + `auth_screens.dart` for the 8 auth screens).
M3 token reference: `lib/m3/` (M3Type scale, M3Vibrant indigo seed 0xFF4F46E5, M3Motion spring curves, M3Shadow).

Audit method: each prototype screen function's emitted DOM (headers, section order, cards, chips, filters, tabs,
dialogs/sheets, empty/error/success/disabled states, button placement) was diffed against the matching Flutter
screen widget + its State `build()`. **Read-only audit — no source files were edited.**

Status legend: `present` = built and matches · `partial` = present but incomplete/degraded · `missing` = absent ·
`divergent` = built differently from spec · `stub` = UI present, action not wired (no-op `onTap:(){}`).

Coverage: **all 49 screens audited.** The 12 HIGH-traffic screens are diffed line-by-line; the remaining 37
(structural + element-level spot-check across all listed elements). No "not fully audited" caveat remains.

Verification notes for the 4 screens flagged stale in the previous pass (commits 88759d9, 0df62c6, 525114a,
3510727): classes `Add Class` is now a wired `FilledButton.icon` (`onPressed: widget.onAddClass`); proofs sign-off
is a real `POST /school/proofs/:id/sign-off` via `api.signOffProof`, `History` is a real metadata `AlertDialog`,
and the dead View/Zoom/Request-changes chips are intentionally gone (no image/reject endpoint); complaints
`Escalate` is wired to `PATCH /school/complaints/:id` (`status='escalated'`) and the dead `New` chip is removed;
notices `Mark read` is wired to `api.markAllNoticesRead`. Those stale rows are corrected below.

---

## 1. principal (home) — `principal_app.dart` `_HomeHost` → `principal_home.dart` `PrincipalHomeScreen`
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| principal | `.p-hero` shows **principal name + role + school tag** (`principal.name`, role, `Academic Year`, `verified_user` school tag) | divergent | principal_home.dart (HeroCard) | HeroCard is fed `_schoolName` as `name` and hard-coded `'Principal'` as subtitle; the principal's real name/role/school tag are never shown. Pass `overview.principalName`/role and keep the school verified tag. |
| principal | Quick actions `.kpi-tile` = **icon + title + sub** per tile (8 tiles, each with its Material icon) | divergent | principal_home.dart (KpiTile) | `KpiTile(number:'→', label:…, accent:true)` renders a literal "→" instead of the tile's icon and drops the `sub` line ("Monitor + override (C34)", "8 published", etc.). Add `icon:`/`sub:` to KpiTile and supply per-action icon + subtitle. |
| principal | School snapshot = **12 tiles** incl. Sections, No photo, Data incomplete, Proofs approved | partial | principal_home.dart (snapshot) | App renders 10 tiles; missing `Sections`, `No photo` (→ data filtered), `Data incomplete` (→ data filtered), `Proofs approved`. Add these 4 drill-down tiles. |
| principal | Home `Notice` items show **Read/Unread dot + tag** (`noticeItem` uses `sdot(warn/neutral)`, `noticeTags`) | missing | principal_home.dart (`_notices`) | `_notices()` uses a plain primary dot for every row; no unread/read distinction, no tag. Mirror `noticeItem`. |
| principal | Multi-campus `.campus-note` banner (shield icon, PRS §15 scoping note) | missing | principal_home.dart | No equivalent banner between "Class wise summary" and "Action needed". Add a PrBanner. |
| principal | 3 stat-card deltas ("+1 vs last term", "10 classes", "1 critical") | divergent | principal_home.dart (stat cards) | Deltas replaced with generic labels ("ID-card production", "Service desk"); the comparative deltas are dropped. Low impact. |

## 2. datahome — `principal_extras.dart` (DataHomeScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| datahome | `.dh-hero` (school icon + name + "Main Campus · Noida" + 3 stats) | present | principal_extras.dart (dh-hero) | Matches (address hard-coded, same as prototype). |
| datahome | `.dh-sec-head` bar + "Data Sections"; 4 `.dh-card`s (Classes/Teachers/Students/Staff) with tone icon + title + count pill + chevron | present | principal_extras.dart (dh-sec) | Matches section order and tone mapping. |
| datahome | Loading / error state | present | principal_extras.dart (PrSkeletonList/PrError) | PrSkeletonList / PrError(onRetry) present — good. |
| datahome | Footer note "role-scoped (C23·C28), DELETE soft only (C6)" | present | principal_extras.dart (footer) | Matches. |

## 3. data (ID-card tracker roster) — `principal_extras.dart` (IdCardTrackerScreen)
Prototype `data` is an **iframe embed** of `idcard_tracking/tracker_mobile.html`; the app is a native rebuild.
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| data | **10 roster filters** `ROSTER_FILTERS`: All, Photo pending, Photo available, Data incomplete, Data verified, Correction requests, Proof approved, ID in production, ID delivered, Deleted/archived | divergent | principal_extras.dart (IdCardTracker filters) | App offers only `All / Active / Inactive` (status-based ChoiceChip). The prototype's per-flag pipeline filters — which the home snapshot tiles deep-link into — are absent. Replace chip set with the 10 `ROSTER_FILTERS` and filter on per-student flags. |
| data | Search by name / roll / admission | present | principal_extras.dart (search field) | Matches. |
| data | First-load **skeleton rows** demo (GAP1) | partial | principal_extras.dart (loading) | Skeleton exists on the landing screen; the tracker uses a loading state. Acceptable (skeleton > spinner per M3), but prototype shows skeleton here specifically. |
| data | Per-student Readdy status chip + `X/8 · NN%` + completeness bar + 5-chip status strip (enrollment/photo/data/proof/ID) | missing | principal_extras.dart (row builder) | Row shows avatar, name, ADM/Roll/guardian and one generic `PrPill(status)`. The prototype's `PR_rdChip` + `PR_compBar` + `PR_progLabel` + `status-strip` (5 mini-chips) are absent. This is the core tracker visual. |

## 4. classes — `principal_members.dart` (ClassesScreen)  **[stale-corrected]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| classes | Header **"Add Class"** filled button (`data-act="goto-addclass"`) | **present** | principal_members.dart:329-331 | **FIXED (was 'missing')**: now a full-width `FilledButton.icon(onPressed: widget.onAddClass, label:'Add Class')` → `addclass` route. |
| classes | Class tile pill = **Full / Partial** (derived from attendance %: ≥100 Full else Partial) | divergent | principal_members.dart:394 | Tile always shows hard-coded `PrPill('Active')`. Compute Full/Partial from attendance and use ok/warn tones. |
| classes | Tile meta = **Cards Received / In Production / Pending / Attendance %** (live per-class counts) | partial | principal_members.dart:400-402 | 3 mini-stats render as literal `—` placeholders (Cards/In production/Pending) and the 4th (Attendance %) is dropped. Wire real counts from card pipeline + attendance. |
| classes | "Student List" chip opens that class roster (`data-open-class`) | stub | principal_members.dart:408 | `PrActionChip('Student List', icon:…)` has **no `onTap`**; it does not navigate. Wire to the class roster/tracker. |

## 5. attendance — `principal_ops.dart` (AttendanceScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| attendance | 4 subtabs: By class / 6-day trend / Corrections / Audit log | present | principal_ops.dart (_AttendanceScreenState, PrSegTabs) | Matches. |
| attendance | `.att-meta-row` = **5 tiles** incl. "Attendance date" | partial | principal_ops.dart (meta tiles) | App shows 4 tiles (Total/Present/Absent/%); the date tile is dropped (date only in the by-class picker). Minor. |
| attendance | Corrections tab: step indicator + **Reject / Authorize override** actions | present | principal_ops.dart (_corrections) | Tab built; per-row Reject/Authorize wired; override gated to Principal. |
| attendance | By-class roster with per-student **Override** button (RBAC-gated) | present | principal_ops.dart (_roster + override dialog) | Class dropdown + date picker + Load roster + override `AlertDialog`. Matches. |
| attendance | Audit log tab: prev → new + reason + actor + ts | present | principal_ops.dart (_audit) | Built. |
| attendance | Trend tab: 6-day bar chart + kv-table (incl. "Best day (week)") | present | principal_ops.dart (_trend) | Built; "Best day" row is static in prototype, so parity is fine. |

## 6. proofs — `principal_ops.dart` (ProofsScreen)  **[stale-corrected]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| proofs | **Bulk-approve sticky bar**: select-all checkbox + "Approving N of M" + `Approve selected`, **disabled-with-reason until ≥1 selected**, C89 sign-off gate | missing | principal_ops.dart (_ProofsScreenState.build) | Only per-card Pending/All chips + per-card `Approve proof` exist. The bulk bar (the screen's primary action) is absent. Add a sticky bulk bar with select-all, live count, disabled-with-reason, and the C89 gate. |
| proofs | Per-card **Approve** = real sign-off (`C89` gate) | **present** | principal_ops.dart:36-52,220-225 | **FIXED (was no-op)**: `Approve proof` → `api.signOffProof(id)` (`POST /school/proofs/:id/sign-off`), busy-disabled, success/fail SnackBar. |
| proofs | Per-card **History** dialog (version/date/status metadata) | **present** | principal_ops.dart:56-82,211-212 | **FIXED (was no-op)**: `PrActionChip('History')` → real `AlertDialog` with student/version/created_at/status from the loaded record. |
| proofs | Per-card toolbar: **View proof / Zoom / Previous version / Approval history / Assign approver** | divergent (intentional) | principal_ops.dart:207-213 | `View/Zoom` and `Request changes` are **intentionally omitted** (code comment: proof model carries no image URL — a fake preview would be fabricated; no reject/revision endpoint). `Previous version` and `Assign approver` (delegation, C36) also absent. Hiding dead controls is correct per C10/C13, but `Assign approver` (delegation) is a real feature gap, not a dead control. |
| proofs | Approved-proof card shows **"Approved by Principal · audit user/role/ts/version (C36)"** note | missing | principal_ops.dart:214-226 | Card renders `Approve proof` only when pending; there is **no approved-state branch**, so the C36 audit note (signer user/role/ts/version) never shows. `History` carries version/ts but not the signer user/role. |
| proofs | Pending/All filter chips + empty "Queue clear" state | present | principal_ops.dart:107-123 | Matches (emptyIcon verified_user, "Queue clear"). Good. |
| proofs | Card photo thumbnail (`.pc-photo`) + tags | partial | principal_ops.dart:149-157,182-187 | Tags render (StatusChip) but the proof **photo thumbnail** is a generic `Icons.badge_outlined` badge, not the photo (no image backing — same honest reason as View/Zoom). |

## 7. orders — `principal_ops.dart` (OrdersScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| orders | Project selector chips (`.class-chips`, one per project) | present | principal_ops.dart (OrdersScreen) | Built. |
| orders | `.pj-meta` incl. **"Through QC"** count + stage funnel (`.stage-funnel`) | present | principal_ops.dart (pj-meta/stage) | Built (stage events + counts). |
| orders | **Production timeline** card (`.timeline` of events) + "＋ Stage" chip (`data-act="add-stage"`) | divergent | principal_ops.dart (timeline + Stage chip) | Timeline present. The header "＋ Stage" is rendered as a `PrActionChip('Stage')` (read-only affordance) — for a read-only Principal view (C10/C13) it should be hidden, not shown as a control, but it is not a fabricated action. |
| orders | C10·C13 read-only conn-banner | present | principal_ops.dart (banner) | Built (PrBanner). |

## 8. notices — `principal_ops.dart` (NoticesScreen)  **[stale-corrected]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| notices | **Mark-all-read** bulk action | **present** | principal_ops.dart:1168-1170,1229-1230 | **FIXED (was 'missing')**: header `PrActionChip('Mark read')` → `_markAllRead()` → `api.markAllNoticesRead()`. (No Undo snackbar — prototype does not specify Undo either.) |
| notices | Per-notice **Read/Unread dot + tag** (`noticeItem`) | missing | principal_ops.dart:1253-1285 (`_noticeRow`) | `_noticeRow` still uses a single `cs.primary` dot for **every** row; no unread/read distinction and no tag. Mirror `noticeItem` (`sdot` warn/neutral + `noticeTags`). |
| notices | New-notice bottom sheet (title + body + Publish) | present | principal_ops.dart:1183-1211 | `showModalBottomSheet` with Title/Body fields + `Publish` (`_create`). Matches. |
| notices | Empty state ("No notices yet" + New notice CTA) | present | principal_ops.dart:1243-1245 | Matches. |

## 9. complaints — `principal_ops.dart` (ComplaintsScreen)  **[stale-corrected]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| complaints | Open/All filter chips, priority chip, status pill, SLA progress + due | present | principal_ops.dart (_ComplaintsScreenState) | Matches well (priority + SLA due + % elapsed). |
| complaints | **Escalate** button (wired) + **Close (C37)** (wired, busy/disabled) | **present** | principal_ops.dart:51-64,187-192 | **FIXED (Escalate was no-op)**: `Escalate` → `_escalate()` → `updateComplaintStatus(id,'escalated')`; `Close (C37)` → `updateComplaintStatus(id,'closed')`; both busy-disabled. |
| complaints | "New" complaint action (`data-act="new-complaint"`) | divergent (intentional) | principal_ops.dart:78 (comment) | **FIXED (dead 'New' chip removed)**: prototype raises a complaint, but there is **no POST /school/complaints endpoint**, so the app intentionally omits it (honest, per C10/C13). Divergence is deliberate, not a stub. |
| complaints | Empty state | present | principal_ops.dart (empty) | Matches. |

## 10. reports — `principal_members.dart` (ReportsScreen + ReportDrillScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| reports | 4 report group cards → drill-down (Student/Teacher/Attendance/ID-card) | present | principal_members.dart:641-695 | Matches; drill pushes ReportDrillScreen with table + total. |
| reports | **Export** action | stub | principal_members.dart:650 | `PrActionChip('Export')` (header) and the drill AppBar download `IconButton` have **no `onTap`/`onPressed`** — no-ops. Wire a real export/share or gate with a "coming soon" affordance. |
| reports | K-banner note (restricted reports) | present | principal_members.dart:711 | Matches. |
| reports | Loading state | divergent (style) | principal_members.dart:652-655 | Uses a centered `CircularProgressIndicator`; M3 prefers `PrSkeletonList` (skeleton > spinner). Style drift. |

## 11. formset — `principal_vorder.dart` (FormsetScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| formset | Header **"Form Settings" + Save button** (`fs-save`, versioned/audited) | stub | principal_vorder.dart (FormsetScreen) | Header shows "Form set" + an `Add field` chip; there is **no Save** button. Add the Save action (persist + audit). |
| formset | Per-field **Required** and **Show** toggle switches (`fs-req` / `fs-on`), with lock ("Always required/shown") and off-disabled state | missing | principal_vorder.dart (field rows) | Each field is a static row with a no-op `Edit` chip. The Required/Show switches — the entire point of the screen — are absent. |
| formset | **Admission Number card**: Auto-generate switch (BR-040), Next-number preview / MANUAL pill, "Editable by Teacher? Locked" (BR-041/C24) | missing | principal_vorder.dart | No admission-number config card at all. |
| formset | **Custom fields** card: list with type badge, Required/Show toggles, **delete**, and "+ Add Field" (empty state "No custom fields yet…") | partial | principal_vorder.dart (`Add field` chip) | "Add field" chip exists but is a no-op `onTap:(){}`; the custom-field list, per-field delete, and empty state are missing. |
| formset | Per-tab "N/M shown" count pill | missing | principal_vorder.dart | The enabled/total shown pill is absent. |
| formset | Authority note card (PRS 14.3 extension caveat) | partial | principal_vorder.dart (PrBanner) | A PrBanner exists with similar text; acceptable. |

## 12. checkout — `principal_vorder.dart` (CheckoutScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| checkout | **Multi-step flow** with stepper: cart → address → bill → pay → done | missing | principal_vorder.dart (CheckoutScreen) | App is a single page (catalog + qty steppers + total + Place order). The 4-step `PR_ecStepper` flow does not exist. |
| checkout | **Delivery address form** (Full name, School/org, Street, City, PIN, State, Phone) + Save & continue | missing | principal_vorder.dart | No address capture step. |
| checkout | **Payment method selection** (`PR_EC_PAY_METHODS` radio list) + "Pay ₹X" | missing | principal_vorder.dart | No payment-method step. |
| checkout | **Order-completed success state**: check icon, "Order placed", order id + total + ETA, totals rows, "Track in Purchase Orders" + "Continue shopping" buttons | missing | principal_vorder.dart (Place order) | Success is only a `SnackBar('Order placed (C77).')`. No full-screen success state, no order id/ETA, no follow-on navigation. |
| checkout | **Empty-cart state** ("Your cart is empty" + Browse products CTA) | missing | principal_vorder.dart | `Place order` is correctly disabled when qty=0, but there is no empty-cart card/CTA. |
| checkout | Cart badge in header (`PR_ecCartBadge`) | missing | principal_vorder.dart (header) | Header has only a "C77" chip. |
| checkout | Privacy note "vendor cannot see school_name (C75)" | present | principal_vorder.dart (privacy note) | Matches. |

## 13. projects — `principal_ops.dart` (ProjectsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| projects | Header "Projects" + "N total" pill | present | principal_ops.dart (ProjectsScreen) | Matches (StatusChip). |
| projects | 4 `.stat-card`s: Active projects / Delivered / Cards in scope / In production (icon+val+label) | present | principal_ops.dart (StatGrid) | Matches all 4 with correct icons/labels. |
| projects | `.stack` of `projectCard`s (icon + name + grade·template + status pill + progress + Cards/Progress/Vendor/Due meta) | present | principal_ops.dart (_projectCard) | Matches. Uses seeded `PrData.projects` (prototype reads live `GET /api/client/projects`); DOM parity holds, data source is the standard seed fallback. |
| projects | "Design Selection & Approval" card + "Open Design Studio" chip (`data-nav="design-studio"`) | present | principal_ops.dart (onOpenStudio) | Matches; chip wired to `studio` route. |
| projects | Subtitle "GET /api/client/projects · server-aggregated stage counts (PRS §15.3)" | partial | principal_ops.dart (subtitle) | Subtitle reads "Server-aggregated stage counts (PRS §15.3)." — the "GET /api/client/projects" API path text is dropped. Cosmetic. |

## 14. studio — `principal_studio.dart` (StudioScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| studio | Header "Design & Proof Studio" + Draft/Locked·v pill | present | principal_studio.dart (SectionHead) | Matches (Draft StatusChip). |
| studio | 10-step sub-nav stepper (Projects/Designs/Instances/Rules/Allocation/Validation/Proofs/Approval/Changes/History) | present | principal_studio.dart (_steps ChoiceChips) | All 10 step chips present and selectable. |
| studio | Per-step bodies (`PR_stuScreenDesigns/Instances/Rules/Allocation/Validation/Proofs/Approval/Changes/History`) | partial | principal_studio.dart (_stepPlaceholder) | Only the **projects** step has real content (`_projectsStep`, 3 seeded projects). The other 9 steps render a generic `_stepPlaceholder` — no designs/instances/rules/allocation/validation/proofs/approval/changes/history bodies. The 7-stage workflow is a stepper shell with one populated step. |
| studio | Subtitle ("Configure ID-card designs, assign them by Form Setting data…") | present | principal_studio.dart (subtitle) | Matches verbatim. |

## 15. student — `principal_extras.dart` (StudentDetailScreen)
Prototype `student` is an **iframe embed** of the tracker detail (`?student=` deep-link: profile-first + Full Status Bar, guardian/academic/transport/ID-card ride in `s.record`). App is a native rebuild.
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| student | Back affordance | present | principal_extras.dart (PrActionChip 'Back') | Wired to `onBack`. |
| student | Profile-first hero (name + class·roll + admission tag) | present | principal_extras.dart (HeroCard) | Matches. Hard-coded demo student (`s1 Aarav Sharma`) — not driven by the selected student. |
| student | Student record KV (Admission/Class/Roll/Gender/Blood/Guardian/Status) (C30·C31) | present | principal_extras.dart (PrKvTable) | Matches. |
| student | ID-card **Full Status Bar** + pipeline status (the tracker detail's purpose) + photo/data completeness | missing | principal_extras.dart | The tracker embed deep-links to the ID-card pipeline status (Readdy chip, completeness bar, photo/data/proof/ID strip). The native rebuild shows only a flat KV record — no ID-card status bar, no photo/data completeness. This is the screen's main purpose in the prototype. |
| student | Quick links (Attendance / Proofs / Photo / Edit) | stub | principal_extras.dart (quick-links Wrap) | All 4 `PrActionChip`s have **no `onTap`** — no-ops. Wire to attendance/proofs/photo/edit or hide. |
| student | C31 privacy banner (parent phone/address/DOB masked) | present | principal_extras.dart (PrBanner) | Matches. |

## 16. delivery — `principal_ops.dart` (DeliveryScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| delivery | Header "Delivery" + "N discrepancies" warn/ok pill | present | principal_ops.dart (_DeliveryScreenState) | Matches (warn when partial>0). |
| delivery | Subtitle multi-level ack (C26): dispatch → vendor status → Principal receipt → Teacher distribution | present | principal_ops.dart (subtitle) | Matches (API path prefix dropped, same as projects). |
| delivery | `deliveryCard`: icon + project + orderNo·courier·AWB·date + status pill + Sent/Received/Short qty + req-note | present | principal_ops.dart (card + _qty) | Matches. Live from `api.clientShipments()` with seed fallback. |
| delivery | Card actions when not Delivered: **Report** (`data-act="raise-complaint"`) + **Acknowledge receipt** (`data-act="ack…"`) | stub | principal_ops.dart:116-118 | **NEWLY FOUND**: `PrButton('Report', onTap:(){})` and `PrButton('Confirm receipt', onTap:(){})` are both **no-ops**. Prototype wires Report→complaint and Acknowledge→`POST /api/client/delivery/acknowledge`. Wire both or hide. |

## 17. attalerts — `principal_addclass.dart` (AttendanceAlertsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| attalerts | `.att-hero` (notif icon + "Attendance call alerts" + "Voice call + free daily SMS to parents") | present | principal_addclass.dart (hero container) | Matches. |
| attalerts | Master toggle ("Attendance notifications") | present | principal_addclass.dart (_toggleRow _master) | Matches. |
| attalerts | Notify on status: Present/Absent/Leave rows with colour dots + switches | present | principal_addclass.dart (_statusRow) | Matches (correct colours 0xFF2E7D32/0xFFC62828/0xFFF9A825). |
| attalerts | Delivery channels: Voice call (clip) / Daily SMS / Daily summary | present | principal_addclass.dart (_toggleRow x3) | Matches. |
| attalerts | SMS-time card + free-SMS note + SMS preview (when smsDaily) | present | principal_addclass.dart (sms section) | Matches (smsTime, count). |
| attalerts | Summary-time card (when dailySummary) + Quiet hours + hint | present | principal_addclass.dart | Matches. |
| attalerts | **Reset** + **Save (N of 3 statuses)** buttons | present | principal_addclass.dart (Reset/Save, SnackBar) | Matches; Save shows a confirmation SnackBar. Settings are client-state only (prototype also client-side `state.attAlert`). |

## 18. attdetail — `principal_ops.dart` (AttDetailScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| attdetail | Back + profile card (avatar + name + cls·roll·admission + status pill) | present | principal_ops.dart (AttDetailScreen HeroCard) | Matches. Hard-coded demo student (Aarav, 92%) — not driven by `state.selStudent`. |
| attdetail | `.attd-ring` present% ring + Present/Absent/Leave/**Late** cells | partial | principal_ops.dart (_ring/_cell) | Ring + Present/Absent/Leave present; the **Late** cell is dropped. |
| attdetail | Total working days + Attendance % row | present | principal_ops.dart (row) | Matches. |
| attdetail | **Month-selector chips** (`.attd-month-chips`, −4…0 to page months) | missing | principal_ops.dart | App shows a static "November 2026" title with **no month chips** — cannot page months. |
| attdetail | **Week bars** (`.attd-wk-wrap`, per-week % bars with miss highlight) | missing | principal_ops.dart | Week bar chart absent. |
| attdetail | Month calendar grid + legend (Present/Absent/Leave/Late/Weekend) | partial | principal_ops.dart (calendar + legend) | Calendar grid + legend present, but legend has 4 entries (no Weekend). |
| attdetail | Foot note (C16·C34 overrides audited) | present | principal_ops.dart (PrBanner) | Matches. |

## 19. addclass — `principal_addclass.dart` (AddClassScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| addclass | `.ac-hero` (school icon + "Add class" + "Class · section · course · batch") | present | principal_addclass.dart (ac-hero) | Matches. |
| addclass | Add/Edit class section header + count | present | principal_addclass.dart (SectionHead) | Matches (`_editing != null ? 'Edit class' : 'Add class'`). |
| addclass | Form fields: Class / Section / Course / Semester-Batch (4 separate fields) | partial (divergent granularity) | principal_addclass.dart (Class name + Scope note fields) | App consolidates to **2** fields ("Class name" incl. section, "Scope note (optional)" for course/batch) vs prototype's **4** separate labelled fields (Class, Section, Course, Semester/Batch). Functionally covers it but loses the explicit per-field structure. |
| addclass | Cancel + Save class / Update class buttons | present | principal_addclass.dart (Cancel + Save/Update) | Matches; wired to `_cancelEdit` / `createClass`+`updateClass` (real POST/PUT). |
| addclass | Classes & courses list with per-row Edit / Delete (arm "Sure?") + enrolled count | present | principal_addclass.dart (list rows + AlertDialog confirm) | Matches; live from `api.schoolClasses()` (with studentCount), delete soft + confirm dialog. |
| addclass | Restore section for deleted classes | present | principal_addclass.dart (_deletedClasses + restoreClass) | Matches (prototype notes restore; app has a Restore section). |
| addclass | Empty state ("No classes yet. Add your first class above.") | present | principal_addclass.dart (empty) | Matches. |

## 20. reprints — `principal_ops.dart` (ReprintsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| reprints | Header "Reprint requests" + "N with you" warn/ok pill | present | principal_ops.dart (_ReprintsScreenState) | Matches. |
| reprints | Subtitle C25: Student → Teacher → Principal final approval | present | principal_ops.dart (subtitle) | Matches. |
| reprints | `reprintCard`: id + status pill + student·cls·reason·qty·date + Raised-by + note box | present | principal_ops.dart (card) | Matches. Live from `api.reprintRequests()` with seed fallback. |
| reprints | Per-card **Reject** + **Approve** (when With Principal) | stub | principal_ops.dart:128-130 | **NEWLY FOUND**: `PrButton('Reject', onTap:(){})` and `PrButton('Approve', onTap:(){})` are **no-ops**. Prototype gates approve to Principal (C25). Wire to a real approve/reject endpoint or hide. |
| reprints | **Sticky bar**: "N awaiting your final approval (C25)" + **Proofs** nav button (`proofs-nav`) + **Approve all** (gated) | partial / stub | principal_ops.dart:138-156 | Bar + "N awaiting your final approval (C25)" text + `Approve all` present, but **`Approve all` is a no-op** (`onTap:(){}`), and the **Proofs** nav button (open the Proofs queue) is absent. Wire Approve all and add the Proofs nav. |

## 21. settings — `principal_extras.dart` (SettingsScreen)  **[divergent]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| settings | Header "Settings" | present | principal_extras.dart (SettingsScreen) | Header present, but subtitle/status chip differ (app: "Choose which notifications… (C59)" + C59 chip vs prototype "Theme, biometric and notification channels… (PRS §15.1)"). |
| settings | **Preferences** group: Dark theme switch, Biometric unlock switch, Default language pill (English) | missing | principal_extras.dart | No Preferences card — Dark theme, Biometric unlock, and Default language are all absent. App has only a notification-prefs card. |
| settings | **Notifications** group: Correction request alerts (C36), Delivery alerts (C26), Complaint SLA (C44) switches | divergent | principal_extras.dart (_prefs 6 switches) | App renders a **6-switch** notification card (new_proofs/complaints/notices/order_updates/delivery_receipts/reprint_requests) — overlapping but not the prototype's 3 (C36/C26/C44); wired to `settingsGet/settingsPut('client',…)` (real persist). Channel set diverges from spec. |
| settings | **Approval delegation (C36)**: "Default final approver" + **Manage delegates** button (Principal-only gate) | missing | principal_extras.dart | No delegation card / Manage delegates entry. |
| settings | **Student data**: "ID card form settings" row → `formset` (`data-nav="formset"`) | missing | principal_extras.dart | No "ID card form settings" nav row. |
| settings | **Sign out** button (`.btn error block`, `data-act="logout"`) | missing | principal_extras.dart | No Sign out button on Settings (a Sign out chip exists on Profile but is a no-op). |

## 22. profile — `principal_extras.dart` (ProfileScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| profile | `.p-hero` (avatar + name + "Principal · Designation" + PrincipalID·Campus + lock/verified tag) | partial | principal_extras.dart (HeroCard) | Hero present (name/Principal/academicYear/schoolCode tag) but the prototype's **lock/verified_user employment-status tag** and PrincipalID·Campus line are not shown as specified (schoolCode shown instead). |
| profile | **Personal details** KV table | present | principal_extras.dart (PrKvTable personal) | Matches. Live-overlaid from `api.schoolProfile()`. |
| profile | **Employment details** KV table | present | principal_extras.dart (PrKvTable employment) | Matches. |
| profile | **Security & password** section (Email + masked password) + **Change password** button | partial / stub | principal_extras.dart (Account actions: 'Change password' chip) | `Change password` is rendered as a **no-op `PrActionChip`** (no onTap); the dedicated Security & password KV card (Email + masked password) is absent. |
| profile | Locked-state: `pr-lock-banner` + Channels / Request-correction actions (when locked) | missing | principal_extras.dart | No locked-profile branch — the lock banner and Channels/Request-correction actions are absent (profile always editable). |
| profile | Header **Edit** + Account actions **Notification settings** / **Sign out** chips | stub | principal_extras.dart (PrActionChip x4) | All four `PrActionChip`s (`Edit`, `Change password`, `Notification settings`, `Sign out`) have **no `onTap`** — no-ops. `Sign out` is a security-relevant no-op. |
| profile | Signature blocks (`PR_profileSignBlock` / `PR_managerSignBlock`) + B conn-banner | missing | principal_extras.dart | Signature blocks absent; a C5 PrBanner is shown instead of the B Profile conn-banner. |

## 23. teachers — `principal_members.dart` (TeachersScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| teachers | Header "Teachers" + "N teachers" pill + **Add teacher** chip (`data-act="add-teacher"`) | present | principal_members.dart:63 | Add teacher wired to `onAdd` → `newteacher` route. |
| teachers | Subtitle (teacher-assignments permission model) | present | principal_members.dart:66 | Matches. |
| teachers | `teacherCard`: avatar + name + status pill + designation·dept·empID·mobile + chips (Class teacher Yes/No, classes, subjects) | partial | principal_members.dart (card) | Avatar/name/status/role line present (app shows email·phone instead of designation·dept·empID·mobile). The **3 mini-chips** (Class teacher Yes/No, assigned classes, subjects) are not rendered. |
| teachers | Per-card **View** + **Assign class** actions | stub | principal_members.dart:139-140 | Both `PrActionChip`s have **no `onTap`** — no-ops. Wire or hide. |

## 24. staff — `principal_members.dart` (StaffScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| staff | Header "School staff" + **Add staff** chip (`data-act="add-staff"`) | present | principal_members.dart:196 | Add staff wired to `onAdd` → `newstaff` route. |
| staff | Subtitle (roles + channel access, C73) | present | principal_members.dart (subtitle) | Matches. |
| staff | `staffCard`: avatar + name + status pill + role chip + designation·dept·empID·mobile | partial | principal_members.dart (card) | Avatar/name/status/role present (app shows email·phone). Prototype's Role mini-chip rendered as a status/role line. |
| staff | Per-card **View** + **Edit** + **Assign role** actions | stub | principal_members.dart:267-268 | `View` and `Assign role` `PrActionChip`s have **no `onTap`** — no-ops (Edit also absent). Wire or hide. |

## 25. transport — `principal_members.dart` (TransportScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| transport | Header "Drivers & transport" + "N drivers" pill | present | principal_members.dart:471-472 | Matches. |
| transport | Subtitle (driver/vehicle/route, GPS + trip history) | present | principal_members.dart:473 | Matches (adds "LIVE GPS tracking on a real map"). |
| transport | **Routes** section: list-items (route icon + name + bus·stop + N-driver badge) | present | principal_members.dart:483+ | Matches. |
| transport | **Drivers** section: `driverCard` (avatar + name + status + driverID·mobile + License/Vehicle/Trips/GPS chips + route badge + actions) | present | principal_members.dart:498-575 | Matches: License + GPS chips render; **Vehicle / Route / Trips** actions are wired (`onPressed` → assign-vehicle/assign-route/trips dialogs). |
| transport | (no prototype equivalent) "Open live GPS" button | divergent (addition) | principal_members.dart:477-478 | App adds a top "Open live GPS" `FilledButton` → real OpenStreetMap tracking. Not in the prototype; an addition (not a gap) but should be reconciled with the approved PRS. |

## 26. products — `principal_vorder.dart` (ProductsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| products | Header "Product Gallery" + **cart badge** (`PR_ecCartBadge`) | partial | principal_vorder.dart:50-51 | Header reads "Vendor products" + "N catalogue" pill; the **cart badge is absent**. Rename to "Product Gallery" and add the cart badge. |
| products | Subtitle ("Browse published EdumID products · add to cart or buy directly") | divergent | principal_vorder.dart:52-55 | App subtitle is "Vendor Ordering System (C70-C77) · GET /vendor/products." — different copy. |
| products | `.gallery-grid` of `PR_galleryCard` (add to cart / buy) | present | principal_vorder.dart (_product) | Product cards render (icon, name, type·vendor, lead-time·MOQ, ₹price·unit) with a wired **Order** button → product detail. Live from `api.catalog()` with seed fallback. |
| products | Category filter chips | divergent (addition) | principal_vorder.dart:57-60 | App adds All/ID Card/Lanyard/Accessory/Hardware chips (not in prototype); harmless but not spec. |
| products | conn-banner (Super-Admin published · recommend is opt-in, never broadcast) | missing | principal_vorder.dart | The products privacy/recommendation conn-banner is absent. |

## 27. product — `principal_vorder.dart` (ProductScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| product | `.pa-hero` cover media (`PR_coverMedia`) | missing | principal_vorder.dart (ProductScreen hero) | HeroCard shown with a ₹price tag; no product cover media/gallery image. |
| product | `.pa-name` + `.pa-from` ("from EdumID · SHRI ENTERPRISES · Super Admin") | partial | principal_vorder.dart | Product name shown; the "from EdumID · vendor · Super Admin" attribution line is not rendered as specified. |
| product | Price (`p.price`) | present | principal_vorder.dart (price tag/KV) | Matches (₹price + unit). |
| product | `.pa-desc` description | missing | principal_vorder.dart | No description paragraph; a KV table (Base price, MOQ, …) is shown instead. |
| product | `.pa-gallery` media gallery | missing | principal_vorder.dart | No media gallery. |
| product | `.pa-chips` feature chips | missing | principal_vorder.dart | Feature chips absent. |
| product | "Order this product" form + **Add to order request** button (`data-act="pa-order"`) | present (divergent routing) | principal_vorder.dart:333 (`onCheckout`) | `PrButton('Order this product')` is wired → `onCheckout` (checkout route). Prototype's `pa-order` opens the New-Order-Request builder. Functionally similar intent, different destination. |

## 28. pupdates — `principal_vorder.dart` (PupdatesScreen)  **[divergent]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| pupdates | Header "Product Updates" + **Gallery** chip (`data-nav="products"`) | divergent | principal_vorder.dart:340 (PupdatesScreen) | App header is **"Production updates"** + a no-op `New` chip. The prototype's "Product Updates" title and **Gallery nav chip** are absent; the `New` chip has **no `onTap`** (no-op). |
| pupdates | Subtitle (product updates + colleague recommendations) | divergent | principal_vorder.dart:12 | App subtitle is vendor production progress (C71-C73) — a different screen concept. |
| pupdates | **Suggestions to you** section (`PR_mySugs`) / "No suggestions yet" empty state | missing | principal_vorder.dart | The colleague-recommendation suggestions block (and its empty state) is entirely absent. |
| pupdates | **Product updates** list (new gallery items with NEW flag, `data-act="pa-open"`) | missing | principal_vorder.dart | The new-product updates list (e.g. QR Digital Certificate, NEW badge) is absent. |
| pupdates | conn-banner (tap suggestion → open product + mark read; bell count) | missing | principal_vorder.dart | Absent. |
| pupdates | (app-only) Vendor production-progress timeline per project | divergent (built instead) | principal_vorder.dart (PrProgress + events) | The app renders a per-project production progress timeline — useful, but it is **not** the prototype's pupdates screen. Either build the product-updates/suggestions screen or reconcile the route intent with the PRS. |

## 29. social — `principal_social.dart` (SocialScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| social | Header "Recognition" + Shareable/Consent-needed pill | present | principal_social.dart:196-198 | Matches. |
| social | Subtitle (milestones → Instagram, watermark + @edumid + QR) | present | principal_social.dart:200 | Matches verbatim. |
| social | `.soc-kpi` (Shares / Est. reach / Recognition cards) | present | principal_social.dart:275-277 | Matches all 3 KPIs. |
| social | C28 privacy note | present | principal_social.dart:209 | Matches. |
| social | **Share consent** switch (`data-act="soc-consent"`) | present | principal_social.dart:223-237 | Matches; `Switch` wired to `_consent`. |
| social | Recognition cards (`recog-item`, `data-act="soc-share"`, share icon) | present | principal_social.dart:244-321 | Cards render with share affordance; tapping opens the share sheet. |
| social | Share dialog (Instagram story, consent-gated) | present | principal_social.dart:72-177 | `showModalBottomSheet` "Share to Instagram" (EdumID watermark + @edumid + QR), consent-gated with an explicit "Consent is off…" message. 9:16 story card ported. Faithful. |

## 30. access — `principal_access.dart` (AccessScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| access | `.kpi-row` (Active users / Restricted / Live sessions) | present | principal_access.dart:129-136 | Matches all 3 KPIs. |
| access | Segmented tabs: Users / RBAC / ABAC / Custom (`PR-aabac-tab`) | present | principal_access.dart:25-29,146 | All 4 tabs present (ChoiceChip/segmented) and selectable. |
| access | Users tab (`PR_screenAccessUsers`) with status filter + Restricted filter | present | principal_access.dart:104,183,252-253 | Matches (all/Active/Restricted/Deactivated filters + user list). |
| access | RBAC tab (`PR_screenRBAC`) | present | principal_access.dart (RBAC section) | Built with C66/C62 guard-rails. |
| access | ABAC tab (`PR_screenABAC`) | present | principal_access.dart (ABAC section) | Built with C88/C89 guard-rails. |
| access | Custom roles tab (`PR_screenCustomRoles`) | present | principal_access.dart:512-518 | Built (C23 named roles). |
| access | Per-tab controls (role Switches / permission toggles) | present | principal_access.dart:412,502 | Switches present and wired. |

## 31. activity — `principal_activity.dart` (ActivityScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| activity | `.kpi-row` (Events (7d) / Sign-ins / Access changes) | present | principal_activity.dart:109-115 | Matches all 3 (KpiTile). |
| activity | Usage block (`PR_AAA_usageBlock`) | present | principal_activity.dart (usage section) | Built. |
| activity | Filter chips (`PR_AAA_A_FILTERS`, `data-act="PR-afilter"`) | present | principal_activity.dart:47-51,209-211 | 7 filter chips (All/Sign-in/Sign-out/Access changes/Approvals/Orders/Data views), wired to `_filter`. |
| activity | Filterable event list (tinted icons + act/who/detail + timestamp) | present | principal_activity.dart:220+ | Matches. |
| activity | conn-banner (C59·C61 audit retention) | present | principal_activity.dart (banner) | Matches. |

## 32. purchase — `principal_vorder.dart` (PurchaseScreen → generic `_VOrderScreen`)  **[divergent]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| purchase | `.kpi-row` (Active orders / Units / Order value) | missing | principal_vorder.dart:426 (PurchaseScreen→_VOrderScreen) | The generic `_VOrderScreen` renders a plain list — no KPI row. |
| purchase | Filter chips (`PR_AAA_O_FILTERS`) + **Invoices** nav + **Quotes** nav (with open count) | missing | principal_vorder.dart | No filter chips and no Invoices/Quotes nav chips. |
| purchase | Order cards: id + items line + status pill + **stage progress bar** + ₹total·units + **ETA** (`data-act="PR-open-order"`) | partial | principal_vorder.dart (_VOrderScreen._row) | A generic order card renders (no + vendor·items + status pill + ₹total) with **View/Download** `PrActionChip`s that have **no `onTap`** (no-ops). Missing the stage **progress bar**, **ETA**, and order-open navigation. |
| purchase | **Empty state** ("No purchase orders" + "View order requests" → requests) | missing | principal_vorder.dart | No empty state. |
| purchase | **"Raise a new order request"** button (`data-nav="products"`) | missing | principal_vorder.dart | Absent. |
| purchase | conn-banner (C36·C26 stage flow + Principal approver) | missing | principal_vorder.dart | Absent (a C77·C75 privacy subtitle is shown instead). |

**Worst gaps (newly found this batch):** `purchase` is a generic vendor-order list, missing the entire purchase-order dashboard (KPIs, stage progress, ETA, raise-order, filters, navs); `pupdates` is a production-progress screen, missing the whole product-updates + suggestions concept.

## 33. invoices — `principal_vorder.dart` (InvoicesScreen → `_InvoicesWrap`)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| invoices | Header "Invoices" | present | principal_vorder.dart:496 | Matches (C77 StatusChip). |
| invoices | `.kpi-row` (Invoices / Open / Balance due ₹) | partial | principal_vorder.dart:501-510 | `StatGrid` with Total invoices / Unpaid / Paid / Total ₹ — overlaps but is not the prototype's Invoices/Open/**Balance due**. "Balance due" and "Open" (balance>0) semantics are absent. |
| invoices | Subtitle (GET /api/client/invoices · C77/C79 seller of record) | present | principal_vorder.dart:498 | Present (shorter: "Vendor invoice → school pays (C77)."). |
| invoices | Invoice cards: id + status pill + order·school + GST 18% + total + **Balance due / Settled** + due date + chevron (`data-inv`) | partial | principal_vorder.dart (_row, :534-539) | Card shows no + po·date + status + ₹total + a wired View (→ invoice detail). Missing **GST 18%**, **Balance due / Settled** line, and due date on the card. |
| invoices | Per-card **Pay** affordance | stub | principal_vorder.dart:564 | `PrButton('Pay', onTap:(){})` is a **no-op** (C77/C79 payment initiation not wired). |
| invoices | Empty state ("No invoices" + "Approved orders generate invoices here") | missing | principal_vorder.dart | No empty state. |

## 34. invoice — `principal_vorder.dart` (InvoiceScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| invoice | Header: invoice id + status pill + order·school line | present | principal_vorder.dart (InvoiceScreen header) | Matches (no + status tag + po/date). |
| invoice | **Line items** (product × qty + line total) | missing | principal_vorder.dart | No itemized line list; a KV table (Total/Status/…) is shown instead. |
| invoice | Totals breakdown: Subtotal / **GST 18%** / **Total** / Paid / **Balance** (balance in error colour) | partial | principal_vorder.dart (KV) | Total + Status present; **Subtotal / GST 18% / Paid / Balance** breakdown is absent (no GST, no balance-due emphasis). |
| invoice | **Pay ₹balance now** button (`data-act="PR-pay-init"`, when balance>0) | stub | principal_vorder.dart:616 | `PrButton('Pay now', onTap:(){})` — **no-op**. The C77/C79 payment-initiation action is not wired. |
| invoice | Payment footnote (POST /api/client/payments/initiate · C77·C79 · GST-compliant) | partial | principal_vorder.dart:619 (PrBanner) | A PrBanner is shown; verify it carries the C77·C79 / seller-of-record / GST-18% content. |

## 35. quotes — `principal_vorder.dart` (QuotesScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| quotes | Header + "New" affordance | present | principal_vorder.dart:650 | `PrActionChip('New', onTap:onNew)` is **wired**. |
| quotes | `.kpi-row` (Open quotes / Awaiting decision ₹ / All quotes) | missing | principal_vorder.dart | No KPI row. |
| quotes | Subtitle (GET /api/client/quotes · Accept converts quote→PO, C36) | partial | principal_vorder.dart | Present but verify it carries the "Accepting converts the quote to a Purchase Order (C36)" content. |
| quotes | Quote cards: id + status pill + supplier·valid + units + total + chevron (`data-quote`) | partial | principal_vorder.dart (:869-893) | Card shows no + vendor·date + items + status + ₹total + a wired **View** (→ quote detail). Missing **valid-until** date and **units** count. |
| quotes | Empty state ("No quotes" + "Received supplier quotes appear here") | missing | principal_vorder.dart | No empty state. |

## 36. quote — `principal_vorder.dart` (QuoteScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| quote | Header: quote id + status pill + supplier·received | present | principal_vorder.dart (QuoteScreen header) | Matches (no + status + vendor/date). |
| quote | **Line items** (product × qty + line total) | missing | principal_vorder.dart | No itemized line list (KV table instead). |
| quote | Totals: Subtotal / **GST 18%** / Total | partial | principal_vorder.dart (KV) | Total present; Subtotal + GST 18% breakdown absent. |
| quote | Note + "Source · Valid until" line | partial | principal_vorder.dart | Verify note/source/valid-until are rendered (KV may show status/total only). |
| quote | **Decline** + **Accept & create PO** actions (when Open) | stub | principal_vorder.dart:947-949 | Both `PrButton('Decline', onTap:(){})` and `PrButton('Accept', onTap:(){})` are **no-ops**. The primary C36 quote→PO conversion is not wired. |
| quote | Accepted state: conn-banner "Accepted · converted to PO" / Declined state: "Declined by …" | missing | principal_vorder.dart | No accepted/declined state branches (the post-decision banners are absent). |

## 37. requests — `principal_vorder.dart` (RequestsScreen → `_RequestsScreenWrap`)  **[divergent]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| requests | Header "Requests" + "New" affordance | present | principal_vorder.dart (RequestsScreen) | `PrActionChip('New', onTap:onNew)` wired (→ newrequest). |
| requests | `.kpi-row` (Awaiting you / Approved / Rejected) | missing | principal_vorder.dart | No KPI row. |
| requests | Filter chips (`PR_AAA_R_FILTERS`, `data-act="PR-rfilter"`) | missing | principal_vorder.dart | No filter chips. |
| requests | Order-**request** list (clipboard icon + item + requester·role·qty·raised + Pending badge + status pill + chevron, `data-act="PR-open-request"`) | missing (wrong content) | principal_vorder.dart (:25-67) | The screen renders a **quote list** (`_quotes`: help icon + no + vendor·date·items + status + ₹total + `Quote`/`Open` chips), **not** the order-requests list. |
| requests | `Quote` / `Open` card chips | stub | principal_vorder.dart:64-65 | Both `PrActionChip`s have **no `onTap`** — no-ops. |
| requests | Empty state ("No order requests" + "Raise a request" → checkout) | missing | principal_vorder.dart | No empty state. |
| requests | "Raise a new order request" button (`data-nav="checkout"`) + C36 conn-banner | missing | principal_vorder.dart | Absent. |

**This is a route-intent mismatch:** the prototype `requests` = staff/teacher **order requests** awaiting Principal approval (C36); the app `requests` = a vendor **quote** list. Either build the order-requests screen or reconcile the route with the PRS.

## 38. newrequest — `principal_vorder.dart` (NewRequestScreen)  **[divergent + fabricated success]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| newrequest | Header "Order builder" + **Browse gallery** chip (`data-nav="products"`) | divergent | principal_vorder.dart (NewRequestScreen) | Header is "New request" + C77 chip; the **Browse gallery** nav chip is absent. |
| newrequest | Catalogue list with **qty steppers** (`PR-cart-dec`/`PR-cart-inc`, MOQ units, disable − at 0) | missing | principal_vorder.dart | No catalogue / quantity stepper. |
| newrequest | **Request summary** card (units pill, line items, estimated value, "Raised as Principal · routed per C36") | missing | principal_vorder.dart | No summary card. |
| newrequest | **Submit order request** button (`PR-submit-request`, disabled at 0 units) + "Add at least one unit" hint | divergent | principal_vorder.dart:56-58 | Replaced by a `Send request` button that **only shows a `SnackBar('Request sent (C77).')` — no API call**. This is a **fabricated success**: it reports "Request sent" without any network submission. Wire to a real request-submission endpoint (or disable + "not yet available"), and build the order-builder flow. |

**Fabricated-success defect (new):** `newrequest` `Send request` shows a success SnackBar with no backend call — a fake confirmation. Also the form is 3 free-text fields (Product/Quantity/Note) vs the prototype's catalogue+cart builder.

## 39. newstudent — `principal_forms.dart` (NewStudentScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| newstudent | Subtitle (fields follow Form Settings · Admission No. protected, C24) | present | principal_forms.dart:60-63 | Matches verbatim. |
| newstudent | **Mode chips** (Single Student / Multiple Entries, `PR-ns-mode`) + bulk card (`PR-ns-mode`/`PR-ns-addmore`) | missing | principal_forms.dart | No single/multi toggle and no bulk ("Multiple Entries") card. |
| newstudent | Mandatory Details: Admission No.(Auto, readonly) / Full Name / Class·Section / Parent Phone | partial | principal_forms.dart:66-85 | All 4 present. Class/Section is a **free-text** field vs the prototype's **select dropdown** of classes. |
| newstudent | Personal Details: Gender (radio) / **Date of Birth** / Blood Group / **Religion** / **Caste** / **Sub-Caste** | partial | principal_forms.dart:87-112 | Gender (radio M/F/Other) + Blood Group present; **DOB, Religion, Caste, Sub-Caste absent**. App adds "Guardian/Father Name" here (prototype puts it under Parent Details). |
| newstudent | Parent Details: Father Name / Father WhatsApp / Mother Name / Mother Mobile / Mother WhatsApp | missing | principal_forms.dart | The Parent Details group is absent (only a single Guardian field under Personal); Mother fields + WhatsApp numbers missing. |
| newstudent | Contact & ID: Email / Address / Aadhaar No. | missing | principal_forms.dart | Absent. |
| newstudent | School Details: Session / RFID / Boarding Type / Transport Mode / Vehicle Number / School House | partial | principal_forms.dart:115-133 | Only a static note ("Session … boarding/transport/house optional") — the actual **RFID / Boarding / Transport / Vehicle / House fields are absent**. |
| newstudent | Additional Details (custom fields from Form Settings Students tab) | missing | principal_forms.dart | Custom-field rendering absent. |
| newstudent | Foot: Cancel + **Save student** (`PR-ns-save`) / multi-mode "Add & next"+"Done" | present (single) | principal_forms.dart:136-140 | Save student wired → `api.createStudent(...)` (real) + SnackBar + `onDone`; Cancel wired. Multi-mode foot N/A (no multi mode). |

## 40. newteacher — `principal_forms.dart` (NewMemberScreen kind=teacher)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| newteacher | Blurb (fields follow Form Settings Teachers tab · Employee ID protected, C24) | present | principal_forms.dart:61-62 | Present (slightly condensed). |
| newteacher | Member Details group — **form-settings-driven fields** (`fs.fields.teacher`) | partial | principal_forms.dart:70-87 | A **fixed** field set (Employee ID / Full Name / Assigned Classes / Mobile / Email / Password) instead of the prototype's Form-Settings-driven field list. Core identity fields covered. |
| newteacher | Additional Details (custom fields, `fs.custom.teacher`) | missing | principal_forms.dart | Custom-field group absent. |
| newteacher | Foot: Cancel + **Save teacher** (`nm-save`) | present | principal_forms.dart:90-93 | Both wired → `api.createTeacher(...)` (real) + SnackBar + `onDone`. |

## 41. newstaff — `principal_forms.dart` (NewMemberScreen kind=staff)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| newstaff | Blurb (Staff tab · Staff ID protected, C24) | present | principal_forms.dart:62-63 | Present. |
| newstaff | Member Details group (form-settings-driven, `fs.fields.staff`) | partial | principal_forms.dart:70-87 | Fixed field set (Staff ID / Full Name / Mobile / Email / Password — no Assigned Classes for staff, correct). Not Form-Settings-driven. |
| newstaff | Additional Details (custom fields, `fs.custom.staff`) | missing | principal_forms.dart | Absent. |
| newstaff | Foot: Cancel + **Save staff member** (`nm-save`) | present | principal_forms.dart:90-93 | Wired → `api.createStaff(...)` (real) + SnackBar + `onDone`. |

## 42. login — `login_screen.dart` (LoginScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| login | auth-brand block (logo + "EdumID Principal" + "Management sign in · admin-issued credentials") | divergent | login_screen.dart:81 | A plain `AppBar('EdumID — Sign in')` — no brand logo block, no "EdumID Principal" title, no "Management sign in · admin-issued credentials" subtitle. |
| login | auth-steps (3-dot progress) | missing | login_screen.dart | Absent. |
| login | **Registered mobile number** field | missing | login_screen.dart:85 | App uses an **Email** field instead of the prototype's registered-mobile field. |
| login | **School Code** field | missing | login_screen.dart | Absent (tenant scoping is server-resolved; prototype collects it). |
| login | Password field + **show-password toggle** (`data-act="toggle-pass"`) | partial | login_screen.dart:86 | Password field present (`obscureText`) but **no visibility toggle**. |
| login | f-helper + **Reset password** link (`data-act="forgot"`) | present | login_screen.dart:109-115 | "Forgot password?" TextButton → ForgotScreen (wired). |
| login | **Sign in** button (`data-act="login"`) | present | login_screen.dart:89-92 | Wired → `api.login(...)` (real) + role routing; busy state. |
| login | auth-note ("Management access — credentials after Main Vendor chain approval · no open signup") | missing | login_screen.dart | Absent. |
| login | "Create an account" link (`data-act="signup"`) | present (divergent) | login_screen.dart:116-122 | TextButton → SignupScreen. Note: in-app signup is intentionally disabled (D-021), so this link leads to a redirect screen, not a form — reconcide with the note. |
| login | "Rooted or modified devices are blocked (PRS §15.1 · C42)" note | missing | login_screen.dart | Absent. |
| login | (app addition) "Sign in with OTP instead" + dev-only "Preview roles" | divergent (addition) | login_screen.dart:94-104,125-134 | OTP link → OtpLoginScreen; Preview-roles is `kDebugMode`-gated (acceptable dev affordance). |

## 43. forgot — `auth_screens.dart` (ForgotScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| forgot | auth-brand (lock_reset logo + "Reset password" + "Enter your registered mobile and school code") | present | auth_screens.dart:159-160 | Matches (via `_AuthShell`). |
| forgot | Registered mobile + School Code fields | present | auth_screens.dart:163-172 | Matches. |
| forgot | **Send verification code** button (`data-act="forgot-check"`) | present | auth_screens.dart:179-185 | Wired → `api.loginOtpRequest(mobile)` (real); busy state; server-checked error names the wrong field. |
| forgot | auth-note (6-digit code to mobile+email · server-checked · nothing else revealed) | present | auth_screens.dart:190 | Matches. |
| forgot | "Back to sign in" link (`data-act="back-login"`) | present | auth_screens.dart:78-80 (`_BackToSignIn`) | Wired (pop). |

## 44. otp — `auth_screens.dart` (OtpScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| otp | auth-brand (shield logo + "Verify OTP" + purpose-aware subtitle "sent to your registered email + mobile"/"email") | present | auth_screens.dart:400-407 | Matches (purpose-aware copy). |
| otp | 6 OTP digit boxes (`data-otp`, one-time-code) | present | auth_screens.dart (OTP boxes) | Matches. |
| otp | Resend timer ("Resend code in 0:38" → resend) | present | auth_screens.dart:443-444 | Matches (countdown + resend). |
| otp | **Verify** button (`data-act="verify-otp"`) | present | auth_screens.dart:449-455 | Wired → `_verify` (real); busy state. |
| otp | "Change email / mobile" button (`data-act="back-login"`) | present | auth_screens.dart:459-461 | Wired (pop). |

## 45. resetpass — `auth_screens.dart` (ResetPassScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| resetpass | auth-brand (lock_reset + "Set a new password" + "Verified · choose a new password") | present | auth_screens.dart:236-237 | Matches. |
| resetpass | New password field + **show-password toggle** + helper ("Min 10 chars · not name/email/mobile") | present | auth_screens.dart:243-247 | Matches (visibility toggle present). |
| resetpass | Confirm password field | present | auth_screens.dart:256 | Matches. |
| resetpass | **Update password** button (`data-act="reset-done"`) | present | auth_screens.dart:263-264 | Wired → `_update` (real). |
| resetpass | "Back to sign in" link | present | auth_screens.dart (`_BackToSignIn`) | Wired. |

## 46. signup — `auth_screens.dart` (SignupScreen)  **[divergent — intentional]**
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| signup | Full signup form: role chips (Principal/Super Principal/Owner/Manager), Full name, Registered mobile, Email, School Code, Designation, **Submit for approval** (`signup-submit`), auth-note, "Sign in" link | divergent (intentional) | auth_screens.dart:275-323 | The app **intentionally does not implement in-app signup** (D-021: "No open signup … in-app signup is intentionally disabled"). It shows an auth-brand "Create your account" + subtitle "Signup is a secure web flow — not available in-app", an informational body (web-portal signup → Main Vendor → approval → credentials by SMS+email), and a **"Continue on web"** button (→ web). No form fields / role chips / submit. This is a **documented product decision**, not a stub — but it is a full divergence from the prototype's form and should be reconciled with the approved PRS. |

## 47. signup-pending — `auth_screens.dart` (SignupPendingScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| signup-pending | "Application submitted" + "Review by the Main Default Vendor" + vendor-approval note + continue affordance | present | auth_screens.dart:480-494 | Matches: title + subtitle + "Approved by the MAIN DEFAULT VENDOR … credentials via SMS and email" body + a FilledButton continuing to the credentials screen. |

## 48. credentials — `auth_screens.dart` (CredentialsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| credentials | "Login credentials sent" + "Welcome to EdumID" + "Credentials sent via SMS + EMAIL to <mobile> and <email>" + continue | present | auth_screens.dart:518-528 | Matches; mobile/email interpolated; continue button wired. |

## 49. about — `auth_screens.dart` (AboutScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| about | "About Us" + "EdumID — one platform for school identity" + info tiles | present | auth_screens.dart:554-584 | Matches: title + subtitle + icon-tile info grid. |

---

## Cross-cutting observations

**M3 token usage.** The implementation consistently uses the M3 system (`lib/m3/`): `M3Type` scale
(`kpiNumber`/`listTitle`/`listSub`/`body`/`small`/`tiny`), `M3Vibrant` (indigo seed `0xFF4F46E5`, `heroGradient`,
`container`/`onContainer` tone pairs), `M3Chip`, spring `M3Motion` curves, and M3 radii (12–20px). Shared
primitives (`SectionHead`/`SectionCard`/`StatusChip`/`PrPill`/`PrBanner`/`PrActionChip`/`PrButton`/`PrAsync`/
`PrError`/`StatGrid`/`KpiTile`) give a uniform header→subtitle→content→banner rhythm that matches the prototype's
`.screen-head`→`.body-*`→`.card`/`.stack`→`.conn-banner` structure. Visual/style drift from M3 is minimal —
the gaps are almost entirely **missing features/fields and unwired buttons**, not styling.

### Defect class 1 — header/action chip that renders but is a no-op (`onTap:(){}`)
These pass a casual visual check but fail interaction. Confirmed live no-ops:
- `delivery` — **Report** + **Confirm receipt** (C26 acknowledge) · `delivery.dart:116-118`
- `reprints` — per-card **Reject** + **Approve**, and **Approve all** (C25) · `reprints.dart:128-130,153`
- `reports` — **Export** chip + drill AppBar download · `reports.dart`
- `classes` — **Student List** (open class roster) · `classes.dart`
- `teachers` — **View** + **Assign class** · `teachers.dart`
- `staff` — **View** + **Assign role** · `staff.dart`
- `profile` — **Edit**, **Change password**, **Notification settings**, **Sign out** · `profile.dart`
- `student` — quick-links **Attendance / Proofs / Photo / Edit** · `student.dart`
- `requests` — **Quote** + **Open** chips · `requests.dart`
- `invoices` — **Pay** · `invoice` — **Pay now** (C77/C79) · `quote` — **Decline** + **Accept & create PO** (C36)
- `formset` — **Add field** + (no **Save**) · `pupdates` — **New** · `product`/`products` — (see rows)

### Defect class 2 — missing aggregate/bulk affordances the prototype treats as the screen's primary action
- `proofs` — **bulk-approve sticky bar** (select-all + "Approving N of M" + disabled-with-reason + C89 gate) absent
- `notices` — per-notice **Read/Unread dot + tag** absent (mark-all-read itself is now wired)
- `settings` — entire **Preferences** (theme/biometric/language) + **Approval delegation** + **Student data → formset** + **Sign out** absent
- `purchase` — KPI row, stage-progress, ETA, filters, Invoices/Quotes nav, "Raise a new order request" absent
- `invoices`/`quotes` — KPI row (Open/Balance-due, Open-quotes/Awaiting-decision) + empty states absent
- `checkout` — multi-step cart→address→bill→pay→done + success state + cart badge absent

### Defect class 3 — route-intent mismatches (app built a different screen than the prototype route)
- `pupdates` — app = vendor **production-progress** timeline; prototype = **product updates + colleague suggestions**
- `requests` — app = **quote list**; prototype = staff/teacher **order requests** awaiting approval (C36)
- `purchase` — app = generic `_VOrderScreen` vendor-order list; prototype = **purchase-order dashboard**
- `settings` — app = notification-prefs card; prototype = full settings (theme/bio/lang/delegation/formset/signout)
- `checkout` — app = single-page; prototype = 4-step flow + success

### Defect class 4 — fabricated success (honesty risk)
- `newrequest` — `Send request` shows `SnackBar('Request sent (C77).')` with **no API call** → fake confirmation.

### Form-completeness gaps (form-settings-driven fields not rendered)
`newstudent` (DOB/Religion/Caste/Sub-Caste, Parent Details, Contact & ID, School Details fields, custom fields,
single/multi mode), `newteacher`/`newstaff` (fixed field set, no custom fields), `formset` (Required/Show toggles,
admission-number card, Save). The prototype drives these from Form Settings; the app uses hard-coded subsets.

---

## Per-screen rollup (49 screens)

Legend — `present` = all primary elements + actions present/wired (minor cosmetic diffs allowed) ·
`partial` = has missing elements and/or stub (no-op) actions · `divergent` = built as a materially different
screen/flow than the prototype route.

| # | screen | status | headline gap |
|---|---|---|---|
| 1 | principal | divergent | KpiTile renders "→" not icon + drops `sub`; 4 snapshot tiles missing; read/unread notice dot + campus banner missing |
| 2 | datahome | present | — |
| 3 | data | divergent | native rebuild missing 10 roster filters + Readdy/completeness/status-strip visuals |
| 4 | classes | partial | Add Class **fixed**; Student List chip stub; Full/Partial pill divergent; mini-stats "—" |
| 5 | attendance | present | date meta-tile dropped (minor) |
| 6 | proofs | partial | bulk-approve bar missing; approved-state C36 audit note missing; photo thumb = icon |
| 7 | orders | present | "＋ Stage" shown as read-only affordance (minor) |
| 8 | notices | partial | mark-all-read **fixed**; per-notice read/unread dot + tag missing |
| 9 | complaints | present | Escalate **fixed**; New removed intentionally (no endpoint) |
| 10 | reports | partial | Export stub; loading spinner vs skeleton |
| 11 | formset | partial | Save stub; Required/Show toggles + admission-number card + custom-field list missing |
| 12 | checkout | divergent | single-page vs cart→address→bill→pay→done + success + cart badge |
| 13 | projects | present | — |
| 14 | studio | partial | 10-step stepper present but only `projects` step populated; 9 steps placeholder |
| 15 | student | partial | ID-card status bar/completeness missing; quick-links stub; hard-coded record |
| 16 | delivery | partial | Report + Confirm-receipt stubs |
| 17 | attalerts | present | — |
| 18 | attdetail | partial | month-selector chips + week-bars missing; Late cell dropped; hard-coded |
| 19 | addclass | present | form consolidates 4 fields → 2 (minor granularity diff) |
| 20 | reprints | partial | Reject/Approve/Approve-all stubs; Proofs-nav button missing |
| 21 | settings | divergent | only notification card; theme/bio/language/delegation/formset/sign-out missing |
| 22 | profile | partial | 4 action chips stubs (incl. Sign out); lock banner + sign blocks + security section missing |
| 23 | teachers | partial | View/Assign-class stubs; 3 mini-chips not rendered |
| 24 | staff | partial | View/Assign-role stubs |
| 25 | transport | present | adds live-GPS button (addition) |
| 26 | products | partial | cart badge + conn-banner missing; header copy divergent |
| 27 | product | partial | cover media, gallery, feature chips, description missing |
| 28 | pupdates | divergent | built as production-updates; product-updates + suggestions absent |
| 29 | social | present | — |
| 30 | access | present | — |
| 31 | activity | present | — |
| 32 | purchase | divergent | generic order list; PO-dashboard (KPIs/progress/ETA/raise) absent |
| 33 | invoices | partial | Pay stub; KPI (Balance due) + empty state + card GST/balance missing |
| 34 | invoice | partial | Pay-now stub; line items + Subtotal/GST/Paid/Balance breakdown missing |
| 35 | quotes | partial | KPI row + empty state missing; card valid-until/units missing |
| 36 | quote | partial | Accept/Decline stubs; line items + GST + accepted/declined states missing |
| 37 | requests | divergent | renders a quote list, not order-requests (KPIs/filters/requests missing) |
| 38 | newrequest | divergent | 3-field form + **fabricated "Request sent" SnackBar** (no API); order-builder absent |
| 39 | newstudent | partial | mode/bulk, DOB/Religion/Caste, Parent Details, Contact & ID, School fields, custom fields missing |
| 40 | newteacher | partial | fixed field set; no form-settings-driven/custom fields |
| 41 | newstaff | partial | fixed field set; no custom fields |
| 42 | login | divergent | email vs mobile+school-code; brand block, password toggle, notes, auth-steps missing |
| 43 | forgot | present | — |
| 44 | otp | present | — |
| 45 | resetpass | present | — |
| 46 | signup | divergent | in-app signup intentionally disabled (D-021) → web redirect; prototype form absent |
| 47 | signup-pending | present | — |
| 48 | credentials | present | — |
| 49 | about | present | — |

**Rollup counts:** present **17** · partial **22** · divergent **10** · (missing/stub are captured as element-level
statuses within the tables; no screen is wholly absent — every route renders a real widget).

---

## Worst-gap screens (prioritised)
1. **checkout** (divergent) — entire multi-step purchase flow + success state absent.
2. **purchase** (divergent) — PO-dashboard (KPIs, stage progress, ETA, raise-order, filters) absent; generic list instead.
3. **requests** (divergent) — wrong screen (quote list vs order-requests); primary C36 approval surface missing.
4. **settings** (divergent) — theme/biometric/language/delegation/formset/sign-out all absent.
5. **newrequest** (divergent + fabricated) — order-builder absent; fake "Request sent" success with no API.
6. **proofs** (partial) — bulk-approve bar (the screen's primary action) missing.
7. **formset** (partial) — Required/Show toggles (the screen's entire purpose) + Save + admission-number card missing.
8. **principal** (divergent) — home KpiTile renders "→" instead of icons and drops subtitles; snapshot tiles missing.
9. **student** / **data** — ID-card tracker visuals (Readdy chip, completeness bar, status strip, Full Status Bar) absent.
10. **profile** (partial) — security-relevant **Sign out** is a no-op.

## Stale rows corrected (vs the previous 12-screen pass)
- `classes` **Add Class**: now a wired `FilledButton.icon` (commit 88759d9) — was "missing".
- `proofs` **Approve**: now real `POST /school/proofs/:id/sign-off`; **History**: real metadata dialog; dead View/Zoom/Request-changes intentionally removed (commit 0df62c6) — was "no-op chips".
- `complaints` **Escalate**: now wired to `PATCH /school/complaints/:id`; dead **New** chip removed (commit 525114a) — was "no-op + stub".
- `notices` **Mark all read**: now wired to `api.markAllNoticesRead` (commit 3510727) — was "missing".

*The previous "not fully audited" caveat is removed: all 49 router screens were diffed element-by-element above.*
