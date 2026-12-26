# VISUAL PARITY REPORT — Flutter Teacher build vs `teacher_app_hermes.html` prototype

**Date:** 2026-12-24 · **Role:** Teacher · **Mode:** READ-ONLY visual audit (no code edits, no build, no deploy)
**Build:** `D:/_edumid_main_all/03_SOURCE_CODE/mobile` (Flutter web, served on `:8184` via `build/web`)
**Prototype:** `D:/EDUMID/02_DESIGN/Mobile_Design/teacher_app_hermes.html` (T_SCREENS, sections A–J)

---

## 1. Live-build status (blocker for pixel side-by-side)

`:8184` serves the generic Flutter web shell (`index.html` = multi-role `EdumIdApp`). The role is resolved at runtime by `restoreSession()` → `RoleRouter.homeFor(role)` (`lib/role_router.dart:52`), which returns `TeacherApp(api)` only for the `teacher` role. With no teacher session on `:8184`, the shell lands on `LoginScreen` (`lib/main.dart:104,182`), so the teacher screens (hero, nav, more-sheet, cards, proof, notifications) are **not directly browsable on :8184 without authenticating as teacher**. A live pixel-perfect side-by-side in the browser was therefore not possible.

This report is instead a **code-grounded visual comparison**: every claim below is backed by exact `file:line` evidence in the Flutter teacher widgets vs the prototype HTML screen functions. Text/label/structure/color-token differences are reported exactly; pixel deltas were not measurable (no rendered teacher build available).

---

## 2. Screen-number mapping — MISMATCH (HIGH)

The app-bar screen-number pill is the most visible per-screen identity. Flutter and the prototype number screens differently, and they disagree on *which* screen is which number.

**Flutter `_screens`** (`lib/teacher/teacher_app.dart:49-58`), 0-based, badge `'Sp' + index` (`:148`, `:338`):

| index | screen | Flutter badge |
|---|---|---|
| 0 | home | Sp0 |
| 1 | classes | Sp1 |
| 2 | datahome | Sp2 |
| 3 | students | Sp3 |
| 4 | student | Sp4 |
| 5 | attendance | Sp5 |
| 6 | attdetail | Sp6 |
| 7 | verify | Sp7 |
| 8 | proof | Sp8 |
| 9 | reprint | Sp9 |
| 10 | corrections | Sp10 |
| 11 | reprintdetail | Sp11 |
| 12 | corrdetail | Sp12 |
| 13 | timetable | Sp13 |
| 14 | reports | Sp14 |
| 15 | support | Sp15 |
| **16** | **cards** | **Sp16** |
| **17** | **notifications** | **Sp17** |
| 18 | profile | Sp18 |
| 19 | more | Sp19 |
| 20 | products | Sp20 |
| 21 | product | Sp21 |
| 22 | social | Sp22 |
| 23 | addstudent | Sp23 |

**Prototype `T_SCREENS`** (`teacher_app_hermes.html:2290`), badge `'T' + (i+1)` (`T_scrBadge`, `:3985-3987`):

| index | screen | Prototype badge |
|---|---|---|
| 15 | support | T16 |
| **16** | **notifications** | **T17** |
| 17 | profile | T18 |
| ... | ... | ... |
| **23** | **cards** | **T24** |

**Visual gap (HIGH):**
- **Cards screen:** Flutter pill reads `Sp16`; prototype reads `T24` (`teacher_app.dart:49-58` vs `teacher_app_hermes.html:2290,3985-3987`). An 8-position shift.
- **Every screen:** Flutter uses `SpN` (0-based) vs prototype `T(N+1)` (1-based) — the pill *text* never matches exactly, even where the number coincidentally coincides (notifications: Flutter `Sp17` vs prototype `T17`).
- The context claim "screen numbers Sp0-Sp23 match prototype T_SCREENS exactly" is **not supported by code** for `cards` (Flutter index 16 vs prototype index 23).

---

## 3. Bottom nav + appbar

**Flutter nav** (`teacher_app.dart:61-67`): 5 destinations — home, classes, datahome, attendance, `__more` (More sheet). Rendered by `AppScaffold` → `NavigationBar` + `AppBar` (`lib/m3/m3_scaffold.dart:132-201`): `ScreenNumBadge` + title + `EdumidNotificationIcon` bell badge.

**Prototype nav** (`T_NAV`, `teacher_app_hermes.html:2270-2274`): home, classes, datahome, attendance, more — `.navbar` `.nav-item`s with `.nav-ic` + label, active pill (`.nav-item.active .nav-ic`, `:138-143`). Appbar `T_appbar` (`:2639-2645`): back button + `bar-title` (`scr-num` + title + `bar-sub`) + `bar-actions` (bell `T_bell` with `.badge`, `:2646-2649`).

**Gaps:**
- **Screen-number pill text** differs (`SpN` vs `T(N+1)`) — see §2 (HIGH).
- **Appbar subtitle:** Flutter `titleFor` (`teacher_app.dart:296-326`) → e.g. home `('Home', 'Green Valley Public School')`; prototype `T_metaFor` (`:3960-3982`) → home `{t:'EdumID Teacher',s:school}`, classes `{t:'My Classes',s:'Assigned · 10A, 10B'}`. Similar structure, different copy (MEDIUM).
- Flutter caps nav at 5 and overflows into a More **bottom sheet**; prototype shows 5 `.nav-item`s inline in `.navbar` (structurally equivalent, visual styling differs: Flutter M3 `NavigationBar` vs prototype `.nav-item` pills) (LOW).
- Flutter appbar has no visible back button on detail screens unless `actions` passed; prototype adds back `icon-btn` on student/attdetail/product/social/addstudent/reprintdetail/corrdetail (`T_metaFor`, `:3991`). Minor (LOW).

---

## 4. More-sheet / More screen

**Flutter `_moreSheet`** (`teacher_app.dart:74-88`), 13 items:
`products, social, verify, proof, reprint, corrections, timetable, reports, support, **cards**, **notifications**, profile, myvcard`
(`cards` sits between `support` and `notifications` — matches prototype `:2286`). Plus teacher-only `myvcard` ("My Digital V-Card") appended after `profile`. Rendered by `AppScaffold._openMore` → plain bottom-sheet `ListTile`s (`m3_scaffold.dart:76-129`), **no hero header**.

**Prototype `T_MORE`** (`:2276-2289`): `products, social, verify, proof, reprint, corrections, timetable, reports, support, cards, notifications, profile` (identical order through `profile`, no `myvcard`). Full `T_screenMore` screen (`:3612-3622`) has an `.id-hero` header (avatar + name + designation + school pill) + `.card flat` list of `list-item`s + Sign-out row.

**Gaps:**
- Flutter more-sheet adds `myvcard` tile not in prototype `T_MORE` — extra teacher-only lane (LOW).
- Flutter more-sheet is a **plain bottom sheet without the `.id-hero` header**; prototype `more` screen is a full screen with hero header (`:3616-3618`). Different visual weight for the "More" entry point (MEDIUM).
- Order/labels otherwise match exactly (`cards` between support and notifications ✓).

---

## 5. Hero (home screen)

**Prototype `T_screenHome`** (`teacher_app_hermes.html:2689-2738`): `.id-hero` with 64px `profile-photo` (`T_teacherPhotoSvg`), `greet` ("Good evening ..."), `hero-name` ("Priya Verma"), `hero-sub` ("Senior Teacher · EMP-GVPS-0421"), `hero-tag` (verified icon + school). Then `.day-progress` (progress bar + "X/Y classes · N attendance pending"), `.stat-grid` (2-col), `.quick-row` (6 quick cards), two-col timetable + notifications.

**Flutter `TeacherHomeScreen._hero`** (`teacher_screens.dart:563-653`): `EdumidHeroSurface`, 64px circle avatar with **initials** (`m3Initials(_liveName)`), `greet`, `_liveName` (renders `\u2014` because designation/employeeId are **not** carried by `/school/overview` — C28), hero-sub renders `\u2014` (NOT "Senior Teacher · EMP-GVPS-0421"), verified chip + `_liveSchool` (`\u2014`).

**Gaps:**
- **Hero sub-line:** Flutter renders `—` (honest dash); prototype shows `Senior Teacher · EMP-GVPS-0421`. Purely a **data gap** (`/school/overview` doesn't carry designation/employeeId — C28), but visually the hero sub differs (`teacher_screens.dart:617-621` vs `teacher_app_hermes.html:2711`) (MEDIUM).
- Hero avatar: Flutter initials-in-circle vs prototype `T_teacherPhotoSvg` — different visual treatment, same 64px size (LOW).
- Day-progress, stat-grid, quick-row, timetable/notifications two-col: structure matches prototype (`:2713-2737` vs `teacher_screens.dart:655-550`). Stat cards use `EdumidGradientBorderCard` + rotating `valueColor` (`teacher_screens.dart:212-269`) vs prototype `.stat-card` glass + `--hm-grad-soft` icon chip (`:797-808`) — broadly equivalent M3 tone rotation (LOW).

---

## 6. Cards screen — "Receive cards"

**Prototype `cardsScreen`** (`teacher_app_hermes.html:5507`, `window.HP_cards=cardsScreen` at `:5508`): `.screen-head` "Receive cards" + `.card outlined hp-cards` containing `batchPanel()` (`:5505`): card rows via `cardList()` (`:5501-5504`) with per-card "Mark received" / "Mark full batch received" (`hp-b hp-p`) buttons, driven by card `stage` (stage 4 = delivered). Falls back to `<p>No cards sent to print yet.</p>`.

**Flutter `TeacherCardsScreen`** (`teacher_screens.dart:3199-3228`): `SectionHead("Receive cards")` + sub text + `SectionCard` with `PrEmpty("No cards sent to print yet", "Received cards appear here once delivered.")` — **empty state only**.

**Gap (HIGH):** Flutter renders **only the empty state**; it has no card-list UI, no `stage`-driven rows, and no "Mark received" / "Mark full batch received" buttons. The prototype shows card rows + action buttons when cards exist (`teacher_app_hermes.html:5501-5507`). Flutter's comment (`teacher_screens.dart:3196-3197`) admits "no card-delivery endpoint in the teacher contract" — so this is a **data/endpoint gap manifesting as missing UI**, but visually the screen is an empty card vs a populated card list (HIGH).

---

## 7. Proof screen — "Proof Review"

**Prototype `T_screenProof`** (`teacher_app_hermes.html:3162-3181`): screen-head "Proof Review" + `.pill warn` (N pending). Per proof: `.card req-card` with `li-lead` (badge icon, `--md-error-container`), `req-id` (`version · class-sec`) + `T_pill(status)`, `req-meta` (`name · Adm adm · card`), then a full **`.idcard` CR80 preview** (`T_cardFront`, `:2676-2686` — school, photo, fields, QR, signature), then Photo/QR/Data labels, then `.proof-actions`: **Open** (chip assist), **Approve** (`.btn filled` + check), **Reject** (`.btn outlined`), **Request Correction** (chip assist). Empty: `check_circle` + "No proofs pending" + "Go to data verification".

**Flutter `TeacherProofScreen.build`** (`teacher_screens.dart:2910-2942`) + `_proofCard` (`:2944-3048`) + `_cr80Preview` (`:3051-3163`): screen-head "Proof Review" + `StatusChip` pending. Per proof: `SectionCard` with badge icon (`errorContainer`, 44px), `version · classes` + `PrPill(status)`, `projectName`, `createdAt · cards`, then **mini `_cr80Preview`** (230px, navy header `ED` + school, small field rows, QR placeholder icon), then `Wrap` of action chips: **Open** (`PrActionChip`), **Approve** (`PrButton filled` + check), **Reject** (`PrButton outlined` + close), **Flag issue** (`PrActionChip` + flag), **Request Correction** (`PrActionChip` + priority_high) (`:3029-3044`). Empty: `PrEmpty("No proofs pending", ...)` + "Go to data verification".

**Gaps:**
- **Flutter adds "Flag issue"** (`:3038-3040`, `Icons.flag_outlined`) which the prototype **does not have** (prototype has Open/Approve/Reject/Request Correction only). Extra action, not a missing piece (LOW).
- **CR80 preview richness:** Prototype shows the **full id-card front** (`T_cardFront`: school, photo, name, class/section, roll, admission, blood group, QR, principal signature) inline in the proof card. Flutter shows a **compact mini-preview** (230px, navy header, tiny 6.5–7.5px fields, QR placeholder icon) (`_cr80Preview`, `teacher_screens.dart:3051-3163`). Visually much less detailed (MEDIUM).
- Proof meta differs: prototype `name · Adm · card`; Flutter `projectName · createdAt · cards` (`:2947-2955` vs `:3166-3168`) (LOW).

---

## 8. Notifications screen

**Prototype `T_screenNotifications`** (`teacher_app_hermes.html:3527-3546`): screen-head "Notifications" + (mark-all-read chip OR "All read" pill), body text, optional "Suggested to you" section, then `.card flat` with "Suggested to you & product updates" list-item, then `.card flat` `.notif-day Today` + `notif-item` list (`n-ic`, `n-title`, `n-body`, `n-time`, + mark-read icon-btn if unread).

**Flutter `TeacherNotificationsScreen`** (`teacher_screens.dart:3452-3527`): shared `NotificationCenterScreen` with header `TeacherPush.callAlertsTile(api)`, empty "No notifications yet", and `_suggestions` (`:3532-3578`) → honest-block "Suggested colleague / backend ask … not yet exposed" + disabled "Connect" button.

**Gap:** Prototype renders a real `notif-item` list with times + mark-read buttons; Flutter delegates to `NotificationCenterScreen` (not fully inspected here) and shows an honest-block suggestions card instead of live suggestions (`teacher_screens.dart:3530-3531`). Flutter also adds a **call-alerts header tile** (`TeacherPush.callAlertsTile`) the prototype notifications screen lacks (LOW–MEDIUM). Full pixel diff requires reading `NotificationCenterScreen` and a live build.

---

## 9. Summary of visual gaps (HIGH → LOW)

| # | Screen | Gap | Severity | Evidence (Flutter → Prototype) |
|---|---|---|---|---|
| 1 | All (appbar pill) | Screen-number badge differs; cards = `Sp16` (Flutter) vs `T24` (prototype); prefix `Sp` vs `T` everywhere | HIGH | `teacher_app.dart:49-58,148,338` → `teacher_app_hermes.html:2290,3985-3987` |
| 2 | Cards | Flutter = empty state only; no card rows / "Mark received" / batch actions | HIGH | `teacher_screens.dart:3199-3228` → `teacher_app_hermes.html:5501-5507` |
| 3 | Hero (home) | Hero sub = `—` (honest dash) vs `Senior Teacher · EMP-GVPS-0421` (data gap, C28) | MEDIUM | `teacher_screens.dart:617-621` → `teacher_app_hermes.html:2711` |
| 4 | Proof | Flutter mini CR80 preview vs prototype full id-card `T_cardFront` | MEDIUM | `teacher_screens.dart:3051-3163` → `teacher_app_hermes.html:2676-2686` |
| 5 | More | Flutter more-sheet has no `.id-hero` header; prototype more screen is full hero screen | MEDIUM | `teacher_app.dart:74-88`/`m3_scaffold.dart:76-129` → `teacher_app_hermes.html:3612-3622` |
| 6 | Notifications | Prototype shows notif-item list + mark-read; Flutter honest-block suggestions + call-alerts tile | LOW–MEDIUM | `teacher_screens.dart:3452-3578` → `teacher_app_hermes.html:3527-3546` |
| 7 | Proof | Flutter adds "Flag issue" action not in prototype | LOW | `teacher_screens.dart:3038-3040` → `teacher_app_hermes.html:3171-3174` |
| 8 | More | Flutter adds `myvcard` tile not in prototype `T_MORE` | LOW | `teacher_app.dart:86-87` → `teacher_app_hermes.html:2276-2289` |
| 9 | Appbar | Subtitle copy differs (`Green Valley Public School` vs `EdumID Teacher`/role line) | LOW | `teacher_app.dart:296-326` → `teacher_app_hermes.html:3960-3982` |
| 10 | Hero | Avatar: initials-in-circle vs `T_teacherPhotoSvg` | LOW | `teacher_screens.dart:582-590` → `teacher_app_hermes.html:2708` |

---

## 10. What's verified vs what's left

**Verified (code-grounded):**
- `cards` route exists in Flutter at `_screens[16]` → `TeacherCardsScreen` (`teacher_app.dart:52,252`), matching context ("cards at index 16" on the Flutter side).
- `api` passed to `TeacherProofScreen` (`teacher_app.dart:227`).
- Flag + correction buttons wired in proof screen (`teacher_screens.dart:3038-3044`).
- `_moreSheet` order places `cards` between `support` and `notifications` (`teacher_app.dart:83-86`), matching prototype `T_MORE` (`:2286`).

**Not verified (needs a teacher session / live build):**
- Pixel-perfect side-by-side on `:8184` — teacher screens unreachable without a teacher login session (RoleRouter → `TeacherApp` only after auth; `:8184` shell → `LoginScreen`).
- Exact color/spacing/opacity deltas (e.g., hero gradient, stat-card glow, chip tints) — require rendering both side by side at 390×844.
- Notifications screen full diff — `NotificationCenterScreen` not inspected; no live build.

**Recommended next step:** authenticate `:8184` as `teacher@demo.edumid` (per seed-demo credentials) and capture teacher home / cards / proof / notifications screenshots against `teacher_app_hermes.html` served on `:8199` for pixel confirmation, prioritizing gaps #1 and #2 (HIGH).
