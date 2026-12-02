# Principal App — Prototype UI-Compliance Audit

Scope: the 49 screens in the `screenFor()` router of `02_DESIGN/Mobile_Design/principal_app_prototype.html`
vs the Flutter implementation in `03_SOURCE_CODE/mobile/lib/` (principal/* + auth_screens.dart + login_screen.dart).
M3 token reference: `lib/m3/` (M3Type scale, M3Vibrant indigo seed 0xFF4F46E5, M3Motion spring curves, M3Shadow).

Audit method: read each prototype screen function's emitted DOM (headers, section order, cards, chips,
filters, tabs, dialogs/sheets, empty/error/success/disabled states, button placement) and diffed against the
matching Flutter `build()` method. **Read-only audit — no files were edited.**

Status legend: `present` = built and matches · `partial` = present but incomplete/degraded · `missing` = absent · `divergent` = built differently from spec · `stub` = UI present, action not wired.

Coverage: all 11 HIGH-traffic screens were audited line-by-line (principal, datahome, data, classes,
attendance, proofs, orders, notices, complaints, reports, formset, checkout). The remaining 38 screens were
spot-checked structurally (class presence + header/section pattern) but not diffed line-by-line; they are
listed at the end as "not fully audited" rather than passed.

---

## 1. principal (home) — `principal_home.dart`
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| principal | `.p-hero` shows **principal name + role + school tag** (`principal.name`, role, `Academic Year`, `verified_user` school tag) | divergent | principal_home.dart:114-119 | HeroCard is fed `_schoolName` as `name` and hard-coded `'Principal'` as subtitle; the principal's real name/role/school tag are never shown. Pass `overview.principalName`/role and keep the school verified tag. |
| principal | Quick actions `.kpi-tile` = **icon + title + sub** per tile (8 tiles, each with its Material icon) | divergent | principal_home.dart:317-328 | `KpiTile(number: '→', label: …, accent: true)` renders a literal "→" instead of the tile's icon and drops the `sub` line ("Monitor + override (C34)", "8 published", etc.). Add `icon:`/`sub:` to KpiTile and supply per-action icon + subtitle. |
| principal | School snapshot = **12 tiles** incl. Sections, No photo, Data incomplete, Proofs approved | partial | principal_home.dart:164-195 | App renders 10 tiles; missing `Sections`, `No photo` (→ data filtered), `Data incomplete` (→ data filtered), `Proofs approved`. Add these 4 drill-down tiles. |
| principal | Home `Notice` items show **Read/Unread dot + tag** (`noticeItem` uses `sdot(warn/neutral)`, `noticeTags`) | missing | principal_home.dart:487-531 | `_notices()` uses a plain primary dot for every row; no unread/read distinction, no tag. Mirror `noticeItem`. |
| principal | Multi-campus `.campus-note` banner (shield icon, PRS §15 scoping note) | missing | principal_home.dart | No equivalent banner between "Class wise summary" and "Action needed". Add a PrBanner. |
| principal | 3 stat-card deltas ("+1 vs last term", "10 classes", "1 critical") | divergent | principal_home.dart:133,141,149 | Deltas replaced with generic labels ("ID-card production", "Service desk"); the comparative deltas are dropped. Low impact. |

## 2. datahome — `principal_extras.dart` (DataHomeScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| datahome | `.dh-hero` (school icon + name + "Main Campus · Noida" + 3 stats) | present | principal_extras.dart:103-144 | Matches (address hard-coded, same as prototype). |
| datahome | `.dh-sec-head` bar + "Data Sections"; 4 `.dh-card`s (Classes/Teachers/Students/Staff) with tone icon + title + count pill + chevron | present | principal_extras.dart:79-96,162-219 | Matches section order and tone mapping. |
| datahome | Loading / error state | present | principal_extras.dart:72-75 | PrSkeletonList / PrError(onRetry) present — good. |
| datahome | Footer note "role-scoped (C23·C28), DELETE soft only (C6)" | present | principal_extras.dart:93-96 | Matches. |

## 3. data (ID-card tracker roster) — `principal_extras.dart` (IdCardTrackerScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| data | **10 roster filters** `ROSTER_FILTERS`: All, Photo pending, Photo available, Data incomplete, Data verified, Correction requests, Proof approved, ID in production, ID delivered, Deleted/archived | divergent | principal_extras.dart:332-346 | App offers only `All / Active / Inactive` (status-based). The prototype's per-flag pipeline filters (photo/data/proof/ID/archived) — which the home snapshot tiles deep-link into — are absent. Replace chip set with the 10 `ROSTER_FILTERS` and filter on the per-student flags. |
| data | Search by name / roll / admission | present | principal_extras.dart:318-330 | Matches. |
| data | First-load **skeleton rows** demo (GAP1) | partial | principal_extras.dart:72 | Skeleton exists on the landing screen; the tracker uses PrAsync spinner. Acceptable (skeleton > spinner per M3), but prototype shows skeleton here specifically. |
| data | Per-student Readdy status chip + `X/8 · NN%` + completeness bar + 5-chip status strip (enrollment/photo/data/proof/ID) | missing | principal_extras.dart:348-396 | Row shows avatar, name, ADM/Roll/guardian and one generic `PrPill(status)`. The prototype's `PR_rdChip` + `PR_compBar` + `PR_progLabel` + `status-strip` (5 mini-chips) are absent. This is the core tracker visual. |

## 4. classes — `principal_members.dart` (ClassesScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| classes | Header **"Add Class"** filled button (`data-act="goto-addclass"`) | missing | principal_members.dart:319 | Header has only a count chip; no Add Class entry. Add a filled `Add Class` action → `addclass` route. |
| classes | Class tile pill = **Full / Partial** (derived from attendance %: ≥100 Full else Partial) | divergent | principal_members.dart:382 | Tile always shows a hard-coded `PrPill('Active')`. Compute Full/Partial from attendance and use ok/warn tones. |
| classes | Tile meta = **Cards Received / In Production / Pending / Attendance %** (live per-class counts) | partial | principal_members.dart:385-392 | 3 mini-stats render as literal `—` placeholders (Cards/In production/Pending) and the 4th (Attendance %) is dropped. Wire real counts from the card pipeline + attendance. |
| classes | "Student List" chip opens that class roster (`data-open-class`) | stub | principal_members.dart:396 | `PrActionChip('Student List', …)` has no `onTap`; it does not navigate. Wire to the class roster/tracker. |

## 5. attendance — `principal_ops.dart` (AttendanceScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| attendance | 4 subtabs: By class / 6-day trend / Corrections / Audit log | present | principal_ops.dart:1228,1418 | Matches (PrSegTabs). |
| attendance | `.att-meta-row` = **5 tiles** incl. "Attendance date" | partial | principal_ops.dart:1444-1490 | App shows 4 tiles (Total/Present/Absent/%); the date tile is dropped (date is only in the by-class picker). Minor. |
| attendance | Corrections tab: step indicator + **Reject / Authorize override** actions | present | principal_ops.dart:1433 (_corrections) | Tab built; verify per-row Reject/Authorize buttons are wired (prototype gates override to Principal). |
| attendance | By-class roster with per-student **Override** button (RBAC-gated) | present | principal_ops.dart:1492-1562 | Class dropdown + date picker + Load roster + override dialog. Matches. |
| attendance | Audit log tab: prev → new + reason + actor + ts | present | principal_ops.dart:1435 (_audit) | Built. |
| attendance | Trend tab: 6-day bar chart + kv-table (incl. "Best day (week)") | present | principal_ops.dart:1431 (_trend) | Built; "Best day" row is static in prototype, so parity is fine. |

## 6. proofs — `principal_ops.dart` (ProofsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| proofs | **Bulk-approve sticky bar**: select-all checkbox + "Approving N of M" + `Approve selected`, **disabled-with-reason until ≥1 selected**, C89 sign-off gate | missing | principal_ops.dart:206-248 | Only per-card Pending/All chips + per-card Approve exist. The bulk bar (the screen's primary action) is absent. Add a sticky bulk bar with select-all, live count, disabled-with-reason, and the C89 gate. |
| proofs | Per-card toolbar: **View proof / Zoom / Previous version / Approval history / Assign approver** | partial | principal_ops.dart:320-324 | Only `View proof / Zoom / History` render (as no-op chips); **Previous version** and **Assign approver** (delegation, C36) are missing. |
| proofs | Approved-proof card shows **"Approved by Principal · audit user/role/ts/version (C36)"** note | missing | principal_ops.dart:251-337 | Card renders Request changes/Approve only when pending; the approved-state audit note has no branch. |
| proofs | Pending/All filter chips + empty "Queue clear" state | present | principal_ops.dart:220-236 | Matches (emptyIcon verified_user, "Queue clear"). Good. |
| proofs | Card photo thumbnail (`.pc-photo`) + tags | partial | principal_ops.dart:262-300 | Tags render (StatusChip) but the proof **photo thumbnail** is replaced by a generic badge icon. |

## 7. orders — `principal_ops.dart` (OrdersScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| orders | Project selector chips (`.class-chips`, one per project) | present | principal_ops.dart (OrdersScreen) | Built. |
| orders | `.pj-meta` incl. **"Through QC"** count + stage funnel (`.stage-funnel`) | present | principal_ops.dart (grep: "Through QC", stage, events) | Built. |
| orders | **Production timeline** card (`.timeline` of events) + "＋ Stage" chip (`add-stage`) | partial | principal_ops.dart | Timeline present; the "＋ Stage" header action (prototype `data-act="add-stage"`) is a no-op/absent in the Principal view — acceptable if intentionally read-only, but the button should be hidden, not stubbed, per C10/C13 (Principal read-only). |
| orders | C10·C13 read-only conn-banner | present | principal_ops.dart | Built. |

## 8. notices — `principal_ops.dart` (NoticesScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| notices | **Mark-all-read** bulk action with **Undo** snackbar (`markAllRead`) | missing | principal_ops.dart:1051-1201 | No mark-all-read control anywhere. Add a header "Mark all read" that flips read state and offers an Undo snackbar. |
| notices | Per-notice **Read/Unread dot + tag** (`noticeItem`) | missing | principal_ops.dart:1166-1200 | Every row uses the same primary dot; no unread indicator or tag. |
| notices | New-notice bottom sheet (title + body + Publish) | present | principal_ops.dart:1092-1127 | `showModalBottomSheet` with drag handle, Title/Body fields, Publish. Matches. |
| notices | Empty state ("No notices yet" + New notice CTA) | present | principal_ops.dart:1147-1150 | Matches. |

## 9. complaints — `principal_ops.dart` (ComplaintsScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| complaints | Open/All filter chips, priority chip, status pill, SLA progress + due | present | principal_ops.dart:924-1022 | Matches well. |
| complaints | **Escalate** button (wired) + **Close (C37)** (wired, busy/disabled state) | partial | principal_ops.dart:1027-1033 | `Close` is live (`updateComplaintStatus`); **Escalate** is a no-op `onTap: () {}`. Wire escalate or hide it. |
| complaints | "New" complaint action | stub | principal_ops.dart:920 | Header `PrActionChip('New', onTap: () {})` does nothing; prototype raises a complaint (from delivery). Wire or remove. |
| complaints | Empty state | present | principal_ops.dart:935-939 | Matches. |

## 10. reports — `principal_members.dart` (ReportsScreen + ReportDrillScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| reports | 4 report group cards → drill-down (Student/Teacher/Attendance/ID-card) | present | principal_members.dart:628-695 | Matches; drill pushes ReportDrillScreen with table + total. |
| reports | **Export** action | stub | principal_members.dart:638,737 | `Export` chip and the drill AppBar download `IconButton` are both `onPressed: () {}` no-ops. Wire a real export/share or gate with "coming soon" affordance. |
| reports | K-banner note (restricted reports) | present | principal_members.dart:696-701 | Matches. |
| reports | Loading state | present (divergent style) | principal_members.dart:642-646 | Uses a centered `CircularProgressIndicator`; M3/m3_components prefers `PrSkeletonList` (skeleton > spinner). Style drift. |

## 11. formset — `principal_vorder.dart` (FormsetScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| formset | Header **"Form Settings" + Save button** (`fs-save`, versioned/audited) | missing | principal_vorder.dart:1104 | Header shows "Form set" + an "Add field" chip; there is **no Save** button. Add the Save action (persist + audit). |
| formset | Per-field **Required** and **Show** toggle switches (`fs-req` / `fs-on`), with lock ("Always required/shown") and off-disabled state | missing | principal_vorder.dart:1126-1140 | Each field is a static row with a no-op `Edit` chip. The Required/Show switches — the entire point of the screen — are absent. |
| formset | **Admission Number card**: Auto-generate switch (BR-040), Next-number preview / MANUAL pill, "Editable by Teacher? Locked" (BR-041/C24) | missing | principal_vorder.dart | No admission-number config card at all. |
| formset | **Custom fields** card: list with type badge, Required/Show toggles, **delete**, and "+ Add Field" (with empty state "No custom fields yet…") | partial | principal_vorder.dart:1105,1145 | "Add field" chip exists but is a no-op; the custom-field list, per-field delete, and empty state are missing. |
| formset | Per-tab "N/M shown" count pill | missing | principal_vorder.dart | The enabled/total shown pill is absent. |
| formset | Authority note card (PRS 14.3 extension caveat) | partial | principal_vorder.dart:1145-1150 | A PrBanner exists with similar text; acceptable. |

## 12. checkout — `principal_vorder.dart` (CheckoutScreen)
| screen | prototype element | app status | file | fix needed |
|---|---|---|---|---|
| checkout | **Multi-step flow** with stepper: cart → address → bill → pay → done | missing | principal_vorder.dart:970-1069 | App is a single page (catalog + qty steppers + total + Place order). The 4-step `PR_ecStepper` flow does not exist. |
| checkout | **Delivery address form** (Full name, School/org, Street, City, PIN, State, Phone) + Save & continue | missing | principal_vorder.dart | No address capture step. |
| checkout | **Payment method selection** (`PR_EC_PAY_METHODS` radio list) + "Pay ₹X" | missing | principal_vorder.dart | No payment-method step. |
| checkout | **Order-completed success state**: check icon, "Order placed", order id + total + ETA, totals rows, "Track in Purchase Orders" + "Continue shopping" buttons | missing | principal_vorder.dart:1059-1064 | Success is only a `SnackBar('Order placed (C77).')`. No full-screen success state, no order id/ETA, no follow-on navigation. |
| checkout | **Empty-cart state** ("Your cart is empty" + Browse products CTA) | missing | principal_vorder.dart:980 | `Place order` is correctly disabled when qty=0, but there is no empty-cart card/CTA. |
| checkout | Cart badge in header (`PR_ecCartBadge`) | missing | principal_vorder.dart:984 | Header has only a "C77" chip. |
| checkout | Privacy note "vendor cannot see school_name (C75)" | present | principal_vorder.dart:985 | Matches. |

---

## Screens not fully audited (structurally verified only)
`projects`, `studio`, `addclass`, `student`, `attalerts`, `attdetail`, `delivery`, `reprints`, `settings`,
`profile`, `teachers`, `staff`, `transport`, `products`, `product`, `pupdates`, `social`, `access`, `activity`,
`purchase`, `invoices`, `invoice`, `quotes`, `quote`, `requests`, `newrequest`, `newstudent`, `newteacher`,
`newstaff`, and the 8 auth screens (login/forgot/otp/resetpass/signup/signup-pending/credentials/about).
Each maps to an existing widget (SCREEN_INVENTORY.md: 49/49 present) and follows the same
SectionHead + SectionCard + PrAsync(loading/error/empty) pattern, but their element-level parity with the
prototype (dialogs, sheets, per-field states, button wiring) was not diffed line-by-line in this pass.

---

## Cross-cutting observations
- **Strong, consistent baseline:** header (SectionHead + StatusChip) → subtitle → filters/tabs →
  PrAsync(loading skeleton / error+retry / empty+CTA) → cards is applied uniformly, and the M3 token system
  (M3Type scale, M3Vibrant indigo, 13-16px radii, spring motion) is used consistently. Visual style drift from
  M3 is minimal; the gaps are almost all **missing features/controls and unwired buttons**, not styling.
- **Most common defect class:** a header action chip that renders but is a no-op
  (`onTap: () {}`) — reports Export, complaints New/Escalate, formset Add field, proofs View/Zoom/History,
  classes Student List. These pass a casual visual check but fail interaction.
- **Second defect class:** missing aggregate/bulk affordances that the prototype treats as the screen's
  primary action — proofs bulk-approve bar, notices mark-all-read, formset Save, checkout stepper/success.
