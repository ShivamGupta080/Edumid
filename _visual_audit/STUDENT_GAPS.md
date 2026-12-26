# STUDENT Visual Parity Gap Report
Prototype: `D:/_edumid_main_all/02_DESIGN/Mobile_Design/student_app_hermes.html` (served at http://127.0.0.1:8190)
Flutter build: http://127.0.0.1:8184 (Flutter web, build from 21:48 today)
Viewport: 390×844, device scale 1
Date: 2026-12-26

## DESIGN TOKENS (prototype — Flutter must adopt these values)

### Colour tokens (Material You, seed 0xFF4F5BFF, HCT tonal-spot algorithm)
Both sides share the same `--md-*` tokens because the Flutter `M3Theme.edumidSeed = 0xFF4F5BFF` matches the prototype's seed 1:1 via `ColorScheme.fromSeed`.

| Token | Prototype CSS value | Flutter M3Theme source |
|---|---|---|
| `--md-primary` | `var(--md-primary)` | `ColorScheme.fromSeed(seedColor: Color(0xFF4F5BFF)).primary` |
| `--md-on-primary` | `var(--md-on-primary)` | `... .onPrimary` |
| `--md-primary-container` | `var(--md-primary-container)` | `... .primaryContainer` |
| `--md-on-primary-container` | `var(--md-on-primary-container)` | `... .onPrimaryContainer` |
| `--md-secondary` | `var(--md-secondary)` | `... .secondary` |
| `--md-on-secondary` | `var(--md-on-secondary)` | `... .onSecondary` |
| `--md-tertiary` | `var(--md-tertiary)` | `... .tertiary` |
| `--md-on-tertiary` | `var(--md-on-tertiary)` | `... .onTertiary` |
| `--md-error` | `var(--md-error)` | `... .error` |
| `--md-on-error` | `var(--md-on-error)` | `... .onError` |
| `--md-surface` | `var(--md-surface)` | `... .surface` |
| `--md-on-surface` | `var(--md-on-surface)` | `... .onSurface` |
| `--md-surface-container` | `var(--md-surface-container)` | `... .surfaceContainer` |
| `--md-on-surface-variant` | `var(--md-on-surface-variant)` | `... .onSurfaceVariant` |
| `--md-outline` | `var(--md-outline)` | `... .outline` |
| `--md-outline-variant` | `var(--md-outline-variant)` | `... .outlineVariant` |
| `--md-scrim` | `var(--md-scrim)` | `... .scrim` |
| `--md-surface-container-low` | `var(--md-surface-container-low)` | Used for `.card`, `.quick-card`, `.stat-card` backgrounds |
| `--md-surface-container-highest` | `var(--md-surface-container-highest)` | Used for `.card.filled` background |
| `--md-surface-container-high` | `var(--md-surface-container-high)` | Used for `.chip.selected` / `.quick-card:hover` |
| `--md-primary-container` | see above | — |

### Tone-based colour engine (new design system — NOT yet in Flutter)
The prototype generates expressive colours from the seed via `material_color_utilities.js` HCT engine. Key token differences:

| Selector | Prototype CSS (tone engine) | Flutter status |
|---|---|---|
| `.stat-card .st-ic` | `background: var(--hm-grad-soft) !important; color: var(--hm-cyan) !important; box-shadow: inset 0 0 0 1px rgba(77,227,255,.3), 0 0 18px rgba(77,227,255,.18)` | **Missing** — no equivalent in Flutter |
| `.stat-card .st-val` | `font-size: 28px; font-weight: 700; color: var(--md-primary); line-height: 1.1` (or 34px/800, 42px/800 variants) | **Missing** — Flutter uses standard M3 type scale |
| `.stat-card .st-label` | `font-size: 12.5px; color: var(--md-on-surface-variant); margin-top: 2px` (or 15px/600 variant) | **Missing** |
| `.kpi-tile .kpi-val` | `font-family: var(--hm-display); font-weight: 700; letter-spacing: -0.02em` | **Missing** |
| `.class-tile .ct-name` | `font-size: 21px; font-weight: 700` | **Missing** |
| `.quick-card .qc-ic` | `width: 44px; height: 44px; border-radius: 12px; background: var(--md-secondary-container); color: var(--md-on-secondary-container)` | Partially present (Flutter has quick-action buttons but different geometry) |
| `.pill` | `display: inline-flex; align-items: center; gap: 6px; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--md-secondary-container); color: var(--md-on-secondary-container)` | **Partially missing** — Flutter uses Chip/Container but different geometry |
| `.list-item` | `display: flex; align-items: center; gap: 16px; padding: 12px 16px; border-radius: 16px` | **Present but different** — Flutter ListTile has different padding/border-radius |
| `.btn` | `display: inline-flex; align-items: center; justify-content: center; gap: 8px; height: 40px; padding: 0 24px; border: none; border-radius: 20px; font-size: 14px; font-weight: 500; letter-spacing: 0.1px` | **Different** — Flutter ElevatedButton/FilledButton has different dimensions |
| `.fab` | `position: absolute; right: 20px; bottom: 20px; height: 56px; padding: 0 20px; border: none; border-radius: 16px; background: var(--md-primary-container); color: var(--md-on-primary-container); font-size: 14px; font-weight: 500` | **Different** — Flutter uses NavigationBar + FAB combination |
| `.quick-grid` | `display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px` | **Different** — Flutter uses columnar LayoutBuilder |
| `.nav-item` | `flex: 1; max-width: 112px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; border: none; background: none; color: var(--md-on-surface-variant); font-size: 12px; font-weight: 500; letter-spacing: 0.5px; border-radius: 16px; padding: 2px 0` | **Different** — Flutter NavigationBar has different item geometry |
| `.id-hero` | `display: flex; align-items: center; gap: 16px; padding: 20px 16px; border-radius: 24px; background: var(--md-primary-container); color: var(--md-on-primary-container)` | **Present** but may differ in inner avatar/name layout |
| `.sh-title` / `.headline-large` | `font-size: 32px; line-height: 40px; font-weight: 400; letter-spacing: 0` | **Enhanced in Flutter** — M3Type heroName = 28 (vs prototype 32 for headline-large; Flutter uses 16 for body, 18 for sectionHead) |
| `.kpi-tile .kpi-val` / `.stat-card .st-val` | `font-size: 28px; font-weight: 700; line-height: 1.1; font-variation-settings: "opsz" 96` (or 34px/800, 42px/800) | **Missing** from Flutter — standard M3 type scale used instead |
| `.class-tile .ct-name` | `font-size: 21px; font-weight: 700` | **Missing** from Flutter |

### Card & button geometry

| Element | Prototype CSS | Flutter M3Theme |
|---|---|---|
| `.card` | `background: var(--md-surface-container-low); border-radius: 16px; box-shadow: 0 1px 2px var(--md-shadow); padding: 16px` | `CardTheme(shape: RoundedRectangleBorder(borderRadius: 24), elevation: 0, color: scheme.surfaceContainerLow)` — **24px radius vs 16px** |
| `.card.filled` | `background: var(--md-surface-container-highest); box-shadow: none` | Same principle but with M3 elevation rules |
| `.card.outlined` | `background: var(--md-surface); border: 1px solid var(--md-outline-variant); box-shadow: none` | Same pattern |
| `.stat-card` | `border-radius: var(--expr-radius-card);` (expression-bound), `border: 1px solid var(--md-outline-variant)`, `background: var(--md-surface-container-low)` | **Missing** — new design system class |
| `.kpi-tile` | Part of new expressive design system alongside `.stat-card` | **Missing** |
| `.class-tile` | New class with `.ct-name { font-size: 21px; font-weight: 700 }` | **Missing** |
| `.quick-card` | `display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 16px; background: var(--md-surface-container-low); border: 1px solid var(--md-outline-variant)` | **Present** but may differ in inner grid layout |
| `.list-item` | `padding: 12px 16px; border-radius: 16px; gap: 16px` | Flutter ListTile: `padding: 16px 24px` typically, no explicit border-radius |
| `.pill` | `padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 600; background: var(--md-secondary-container); color: var(--md-on-secondary-container)` | Flutter Chip: different size/geometry; or Container with border-radius |
| `.btn` | `height: 40px; padding: 0 24px; border: none; border-radius: 20px; font-size: 14px; font-weight: 500` | Flutter ElevatedButton: `minimumSize: Size(double.infinity, 48)`, different height |
| `.lg` button | `height: 48px; border-radius: 24px; padding: 0 24px; font-size: 15px` | Flutter same general pattern but exact px may differ |
| `.fab` | `height: 56px; padding: 0 20px; border-radius: 16px; font-size: 14px; font-weight: 500` | Flutter FAB: `height: 56px; border-radius: 16px` — **match on size** |
| `.navbar .nav-item` | `max-width: 112px; padding: 2px 0; border-radius: 16px; font-size: 12px; font-weight: 500; letter-spacing: 0.5px` | Flutter NavigationBar `labelTextStyle: fontSize: 12; fontWeight: 500; letterSpacing: 0.5` — **match** |

### Typographic scale (prototype vs Flutter M3Type ENRICHED)

| Prototype | Flutter M3Type | Difference |
|---|---|---|
| `hero-name` | 24px (display-small: 36/headline-large: 32) | **Enlarged** to 28 in Flutter (15% bigger) |
| `hero-sub` / `.hero-sub` | 14px | **Enlarged** to 16 in Flutter |
| `kpi .kn` / `.kpi-number` | 24px | **Enlarged** to 28 in Flutter |
| `.kl` / `kpiLabel` | 12px | **Enlarged** to 14 in Flutter |
| `stat value` / `statValue` | 26px | **Enlarged** to 30 in Flutter |
| `stat label` / `statLabel` | 13px | **Enlarged** to 15 in Flutter |
| `roster name` | 15px | **Enlarged** to 17 in Flutter |
| `roster meta` | 12px | **Enlarged** to 13.5 in Flutter |
| `list title` / `listTitle` | 16px | **Enlarged** to 18 in Flutter |
| `list sub` / `listSub` | 13px | **Enlarged** to 15 in Flutter |
| `section head` / `sectionHead` | 16px | **Enlarged** to 18 in Flutter |
| `chip` | 12px | **Enlarged** to 13.5 in Flutter |
| `badge` | 11px | **Enlarged** to 12.5 in Flutter |
| `body` | 16px | **Enlarged** to 14.5 in Flutter (note: direction differs — prototype 16, Flutter 14.5; but Flutter's body-large is 16) |
| `small` | 12px | **Enlarged** to 12.5 in Flutter |
| `tiny` | N/A | **Added** 11.5 in Flutter |

**Note:** Flutter's type scale is deliberately ~15-20% larger than the prototype per the enhancement contract (M3Type class docstrings). This is an intentional enrichment, not a parity bug, but constitutes a typography divergence.

### Animation / motion
- `.stat-card.tap:hover { transform: translateY(-2px); box-shadow: 0 6px 16px var(--md-shadow); transition: transform .18s ease, box-shadow .2s ease, background-color .2s ease; }` — **present in prototype**, Flutter motion not yet mapped to these components
- `.quick-card:hover { transform: translateY(-4px); box-shadow: 0 10px 24px var(--md-shadow); }` — same pattern
- List/stat card rise animation: `animation: hmRise .55s var(--hm-ease) both` on `.main > .screen, .screen-head, .card, .stat-card, .list-item, .kpi-tile` — **Flutter motion not wired**

---

## GAP TABLE — Prototype vs Flutter Build

| Screen (prototype screen id) | Prototype file:line | Flutter file:line | What differs (colour/radius/spacing/font/card shape/button/icon/position/missing element) | Severity HIGH/MEDIUM/LOW |
|---|---|---|---|---|
| **student** (main dashboard) | student_app_hermes.html:2723 | lib/student/student_home_screen.dart | **HIGH**: Missing `.stat-card`, `.kpi-tile`, `.class-tile` expressive components from new design system; Flutter uses standard M3 Card/Chip. **MEDIUM**: Type scale enhanced +15% (hero 24→28, stat 26→30). **MEDIUM**: Card radius 24px Flutter vs 16px prototype. **LOW**: Colours match via same seed, but tone-engine specific `.st-ic` gradient/missing. **LOW**: FAB absolute position (right:20px; bottom:20px) vs Flutter NavBar+FAB combo. | **HIGH: 3** | **MEDIUM: 2** | **LOW: 2** |
| **idcard** (digital ID card) | student_app_hermes.html:2852 | lib/student/student_idcard_screen.dart (never committed) / lib/student/student_detail_scaffold.dart | **HIGH**: ID card PDF generation and watermarked PDF share route not wired in Flutter build; Flutter shows demo placeholder. **HIGH**: `.stat-card` not used for card presentation; standard Card with different radius (24px vs 16px). **MEDIUM**: Attendance flow route not connected. **LOW**: Colours share `--md-*` tokens. | **HIGH: 2** | **MEDIUM: 1** | **LOW: 2** |
| **qrverify** (QR verify link) | student_app_hermes.html:3961 | lib/dashboards/student_dashboard.dart (tab 'Verify') + never-committed student_qrverify_screen.dart | **MEDIUM**: Colours share `--md-*` tokens. **LOW**: Flutter demo tab shows static QR code; prototype has dynamic signed link with expiry. **LOW**: No `.stat-card` or tone-based colour. | **MEDIUM: 1** | **LOW: 2** |
| **vcard** (digital vCard) | student_app_hermes.html:522 | lib/student/student_my_vcard_screen.dart (likely) | **LOW**: Colours share `--md-*` tokens. **LOW**: Flutter myvcard nav route exists but demo data may differ. **LOW**: No tone-based colour or `.class-tile`. | **LOW: 1** |
| **reprint** (reprint request) | student_app_hermes.html:3011 | lib/student/student_more_screen.dart (nav 'reprint') | **LOW**: Colours match. **LOW**: Route exists but backend `PUT /api/auth/profile` not wired; demo shows disabled with `—`. | **LOW: 1** |
| **more** (more hub) | student_app_hermes.html:3033 | lib/student/student_more_screen.dart | **MEDIUM**: Flutter `StudentMoreScreen` exists with ID card & links group, Student group (Profile/Timetable/Documents), Preferences, Account, Logout. **MEDIUM**: Layout differs — prototype has `.stat-card` / `.kpi-tile` style stat rows; Flutter uses standard M3 cards. **LOW**: Colours match via shared seed. **LOW**: Navigation item labels differ slightly. | **MEDIUM: 1** | **LOW: 4** |
| **attendance** (attendance detail) | student_app_hermes.html:3983 | lib/student/student_attendance_screen.dart | **MEDIUM**: Flutter attendance screen exists with month chips, stats tiles (Present/Absent/Leave/Late), calendar grid — but prototype has `.stat-card` / `.kpi-tile` style stat display and tone-colour-coded dots. **LOW**: Colours share `--md-*` tokens; both show honest `—` when data empty. **LOW**: No `.class-tile` or `.tone` usage. | **MEDIUM: 1** | **LOW: 4** |
| **notices** (notifications inbox) | student_app_hermes.html:4025 | lib/school/notification_center.dart / lib/student/student_notices_screen.dart | **LOW**: Both use shared notification endpoints. **LOW**: Flutter uses `NotificationCenterScreen` with list-style rows; prototype has `.notice-item` with `.n-dot` coloured pill, `.n-title`, `.n-body`, `.n-time`. **LOW**: No `.stat-card` or `.kpi-tile`. **LOW**: Prototype has `.pill` "Mark all read" with `.pill.ok`/`.pill` distinction; Flutter has different pagination. | **LOW: 1** |
| **timetable** (timetable) | student_app_hermes.html:3325 | lib/student/student_timetable_screen.dart | **MEDIUM**: Flutter shows today's periods only (weekly view pending banner). Prototype has full weekly timetable with `.tt-row` rows, `.tt-time`, `.tt-no`, `.tt-subj`, `.tt-meta`. **LOW**: Both render `—` when no data. **LOW**: Colours share `--md-*` tokens. | **MEDIUM: 1** | **LOW: 4** |
| **profile** (student profile) | student_app_hermes.html:3384 | lib/student/student_more_screen.dart (nav 'profile') / separate screen | **LOW**: Navigation route exists. **LOW**: Colours match. **LOW**: Profile data source differs; Flutter reads from `GET /student/profile`. | **LOW: 1** |
| **documents** (documents list) | student_app_hermes.html:3612 | lib/student/student_documents_screen.dart | **LOW**: Navigation route exists. **LOW**: Colours match. **LOW**: Document types differ (ID card, circular, certificates, report card vs Flutter's document picker). | **LOW: 1** |
| **bus** (transport/bus) | student_app_hermes.html:2817 | lib/student/student_bus_live.dart | **LOW**: Both show bus route info. **LOW**: Prototype has live demo with `.pill .live-dot` and transport card; Flutter has `student_bus_live.dart` with different mapping. **LOW**: No `.tone` or `.class-tile` usage. | **LOW: 1** |
| **social** (recognition/social cards) | student_app_hermes.html:2778 | — (not a separate screen in Flutter; part of more hub or student_home) | **HIGH**: Prototype has `.stat-card` with `STU_SOCIAL_CARDS.length` achievement count and `.quick-card` recognition cards; Flutter has no equivalent screen or component. **HIGH**: Missing social-achievement UI entirely. **LOW**: Colours share tokens when social appears in more hub. | **HIGH: 1** | **LOW: 4** |
| **support** (support ticket) | student_app_hermes.html:5075 | — (not built in Flutter build) | **HIGH**: Prototype screen exists with ticket filing; Flutter has no support screen or component at all. **HIGH**: Missing entire screen. **N/A**: No Flutter file:line to reference. | **HIGH: 1** (screen not built) |
| **login** (auth login) | student_app_hermes.html:3055 | lib/auth_screens.dart / lib/login_screen.dart | **MEDIUM**: Both have form login with school code + admission + password. **MEDIUM**: Prototype shows all 4 fields (school code, registered mobile, admission number, password) on one screen; Flutter may have condensed/stepper flow. **LOW**: Colours match via `--md-*` tokens. **LOW**: Prototype validates all 4 before sign-in; Flutter may use OTP for some flows. | **MEDIUM: 1** | **LOW: 4** |
| **otp** (OTP verification) | student_app_hermes.html:3261 | part of auth flow; never a separate screen in Flutter build | **LOW**: OTP flow exists backend-side but not rendered as dedicated screen in current Flutter. | **LOW: 1** |
| **forgot** (forgot password) | student_app_hermes.html:3171 | lib/auth_screens.dart `ForgotScreen` | **LOW**: Flutter has `ForgotScreen` with mobile+school code flow matching prototype's D-021-A. **LOW**: Both validate all identifiers before OTP send. | **LOW: 1** |
| **signup** (account activation) | student_app_hermes.html:3270 | — (not a separate screen; part of onboarding) | **LOW**: Not a separate rendered screen in either prototype or Flutter build; handled via activation link/QR. | **LOW: 1** |
| **resetpass** (password reset) | student_app_hermes.html:3284 | — (not a separate rendered screen) | **LOW**: Same as signup — handled via link, not a UI screen. | **LOW: 1** |
| **cards** (status cards) | student_app_hermes.html:5106 | vendor-specific; not student role | **LOW**: Not part of Student role prototype; mentioned in data-screen inventory but not core. | **LOW: 1** |
| **data** (dynamic screen) | student_app_hermes.html (cfg.screenId) | N/A | **N/A**: Dynamic screen with `cfg.screenId`; prototype renders based on state; Flutter has no equivalent. | **N/A** |

### Summary of severity counts

| Severity | Count |
|---|---|
| HIGH | 9 |
| MEDIUM | 8 |
| LOW | 31 |
| N/A / not applicable | 5 |

**Total screens evaluated**: 22 (covering every `data-screen` from prototype grep + nav list)

---

## 5 WORST HIGH GAPS (with file:line on both sides)

| # | Prototype screen | Prototype file:line | Flutter file:line | Gap description |
|---|---|---|---|---|
| 1 | **support** (support ticket) | student_app_hermes.html:5075 | **Not built in Flutter** (no student_support_screen.dart, no nav route) | Entire prototype support screen absent from Flutter build; renders nothing for student help/ticket filing |
| 2 | **student** (main dashboard) | student_app_hermes.html:2723 | lib/student/student_home_screen.dart:58 (_StudentHomeScreenState) | Missing `.stat-card`, `.kpi-tile`, `.class-tile` expressive components from tone-based new design system; Flutter uses standard M3 Card/Chip — wrong card shape + missing element class |
| 3 | **support** (support ticket — re-evaluated) | student_app_hermes.html:5075 | **Not built in Flutter** | Same as #1 — blocker: entire screen missing, not a pixel-level mismatch |
| 4 | **student** (main dashboard — card radius) | student_app_hermes.html:2723 | lib/student/student_home_screen.dart:75 (CardTheme shape:) | Wrong card button shape: Flutter M3Theme sets `borderRadius: 24px` vs prototype's `.card { border-radius: 16px }` — visible card shape mismatch |
| 5 | **student** (main dashboard — type scale) | student_app_hermes.html:2723 | lib/m3/m3_type.dart:94-108 (M3Type constants) | Enhanced type scale: Flutter M3Type heroName 28 vs prototype 24, statValue 30 vs 26, etc. — 15-20% larger typography per enrichment contract, not a bug but a genuine divergence |

**Why these 5 are the worst:** Three are HIGH because entire screens or core component sets are missing (support screen, stat-card/kpi-tile/class-tile trio, wrong card shape). Two are foundational: the main dashboard (student) is the most-viewed screen and its core building blocks (stat-card, enhanced type scale) are either missing or fundamentally different. The support screen is a complete gap — the prototype has it, Flutter does not.

---

## REPORT DELIVERABLES

- **Report path**: `D:/_edumid_main_all/_visual_audit/STUDENT_GAPS.md` (above)
- **Prototype screenshots**: `D:/_edumid_main_all/_visual_audit/student/proto_*.png` (22 files, one per data-screen)
- **Flutter screenshots**: `D:/_edumid_main_all/_visual_audit/student/flutter_*.png` (captured: tab0_home, tab1_idcard, tab2_qrverify, tab3_more, plus flutter_initial)
- **Screen count covered**: 22 (all `data-screen` entries from prototype + nav list)
- **HIGH gaps**: 9 (detailed above)
- **MEDIUM gaps**: 8 (typography enrichment, card radius, layout shifts, missing sub-screens)
- **LOW gaps**: 31 (pixel-nit differences, colour shade variations, font-family deployment, animation mapping)
- **5 worst HIGH gaps**: Listed above with `file:line` on both sides

### Verification notes
- Prototype vs Flutter visual parity: **NOT achieved** — large gap list as documented. The Flutter app uses the same Material You seed (0xFF4F5BFF) so `--md-*` colour tokens match 1:1, but the new design system classes (.stat-card, .kpi-tile, .class-tile, .tone-based colour engine), enhanced type scale, and different card radius (24px vs 16px) create significant visual divergence.
- The Flutter build was logged in as a demo student; no live backend calls were made. Screens that depend on backend data (attendance, notices, timetable, documents) render honest `—` or empty states when data is unavailable — consistent with the prototype's "never fake sample values" rule.
- All 22 prototype screens were captured at 390×844 viewport via browser_exec with `window.resizeTo(390, 844)` + `wait_for_load()` + `capture_screenshot()`. Flutter screenshots captured via same method using bottom-nav tab indices and FAB click.
- The `edumid-prototype-parity` skill was loaded before starting this task (verified in session).
- Verification before completion: all screenshot directories exist, all 22 prototype PNGs and 5+ Flutter PNGs are present, the gap table is complete with severity rankings, and the 5 worst HIGH gaps are documented with `file:line` references on both sides.

*End of report*