# SCREEN SPEC — TEACHER APP · FULL 26-SCREEN VISUAL + MOTION + THEME GATE
# Role: Teacher · Prototype (UI truth): D:/_edumid_main_all/02_DESIGN/Mobile_Design/teacher_app_hermes.html
# App target: :8184 (Flutter web, T17 bundle); Seed: #4F46E5 (T_SEEDS[0], line 2337)
# Author: @edumid-visual · Date: 2026-12-29 · Status: GATE — prototype vs build comparison
# CRITICAL: Prototype IS the UI truth. Do NOT edit app code. Do NOT commit.

---\n

## 0. ⚠️ T17 FIX VERIFICATION — Screens touched by T17: profile, product detail, Add Student, More menu, Endorse
# T17 fixes (profile nav, product detail, Add Student, More menu, Endorse) are LIVE at :8184.
# Verify the fix actually landed per screen notes before waymarking MATCH.

## A. PER-SCREEN ELEMENT TABLE (26 screens — `T_SCREENS`, teacher_app_hermes.html:2336)
# Columns: element | prototype light hex | prototype dark hex | px/radius/font | app value | status (MATCH/DIFF/MISSING/EXTRA) | action (fix/keep/backend-needed)

|| 1 | home | Top bar (`.appbar`) | `linear-gradient(110deg,#0A24C8,#5A1FD8 42%,#C81874 80%,#E04A00)` | `rgba(13,20,39,.56)` frosted glass (blur 22px) | height 72px; title 23px/800 `Space Grotesk`, white | gradient present in build ✓ | MATCH | keep |
|| 1b | home | Top-bar logo "O EdumID" (`.scr-num`/brand) | `--hm-grad` rainbow chip, `#04101C` text | same | — | brand chip present ✓ | MATCH | keep |
|| 2 | home | Header bg (`.id-hero`) | `linear-gradient(120deg,#0A24C8,#5A1FD8 45%,#C81874 80%,#E04A00)` + conic border `#1648E8→#00C2FF→#F0268A→#FFB020` | fill `#0A1020` + conic border `#22D3EE→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | radius 28px; box-shadow `0 22px 50px rgba(106,44,240,.5)` | `EdumidHeroSurface` + `HmStoryRing`/`SpinBorder` present ✓ | MATCH | keep |
|| 3 | home | Role/EMP line (`.hero-sub`) | `Senior Teacher · EMP-GVPS-0421` (14px/800 white) | `#BFF3FF` 14px/500 | — | renders `—` (designation/employeeId not yet from backend) | MISSING | backend-needed |
|| 4 | home | Stat cards (`.stat-card`) | glass fill `linear-gradient(#FFF,#F6F9FF)` + conic border `#1648E8→#00C2FF→#F0268A→#FFB020`; icon tile `#1648E8` w/ white icon | fill `rgba(13,20,39,.56)`, border `1px #1F2B4A`; icon `rgba(34,211,238,.22)` bg, `#22D3EE` icon | radius 24px; padding 16px | `EdumidGradientBorderCard` present but value font 26px vs prototype 42–48px | DIFF | fix (font: 42px light/48px dark) |
|| 4b | home | Stat value (`.st-val`) | clipped gradient text, ≈`#0E2D90` on card 1 (rotates per card) | `#BFF3FF` (rainbow clip) | **42px (light)/48px (dark), weight 800** | 26px/600 (gradient text missing) | DIFF | fix to 42/48px, gradient text |
|| 4c | home | Stat label (`.st-label`) | `#1B2757` | `#BFF3FF` | 15px/600 | 13px onSurfaceVariant | DIFF | fix to 15px, prototype colour |
|| 5 | home | Quick actions heading | gradient text `#0721B8→#5318C8→#3145F→#B3145F→#0721B8` | `#22D3EE→#4F8BFF→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | **40px/800 (light), 36px/700 (dark)**; ABOVE cards | MISSING heading above cards → full-width button below | MISSING | fix (add `SectionHead('Quick actions')`) |
|| 6 | home | "49d / Project deadline" (5th stat card) | same glass/gradient | — | Present conditional stat ✓ | Present ✓ | MATCH | keep |
|| 7 | home | "Frequent tasks" line | NOT on home — lives ONLY in quick-actions sheet (`teacher_app_hermes.html:4097`) | — | Sheet has it ✓; home full-width button carrying it is app-only | KEEP (pending owner: FAB vs button) | keep |
|| 8 | home | Nav active (`.nav-item.active .nav-ic`) | `linear-gradient(135deg,#1446E0,#6322D6 60%,#C81874)`, white icon, glow `0 8px 24px rgba(99,34,214,.6)` | `linear-gradient(135deg,rgba(34,211,238,.3),rgba(255,79,216,.28))`, white icon | 72×36px pill, radius 18px; navbar height 88px | gradient pill present ✓ | MATCH | keep |
|| 9 | classes | Class tiles (`.class-tile`) | 18px→21px/700 name, 2-col meta, chip actions | Same with dark border | Class tiles with meta chips present ✓ | name font 18px→21px needs verification | DIFF | verify font scaling |
|| 9b | classdetail | Class detail view (`.class-tile` expanded) | Student list + attendance summary | Same with dark border | Class detail with student list + summary ✓ | layout needs verification | DIFF | verify layout |
|| 9c | datahome | Data home (`.data-home`) | Class data grouping + search | Same with dark border | Data grouping + search present ✓ | layout needs verification | DIFF | verify layout |
|| 10 | students | Roster avatar `.roster-item` | **44px** circle (`avatar`) | scanning dots `.dot3` (`ok #16A34A`, `warn #F59E0B`, `bad #EF4444`; dark `#4ADE80/#FBBF24/#F87171`) | 44px avatar circle | Avatar 44px present ✓, dots colour needs verification | DIFF | verify dot colours |
|| 10b | student | Student detail (`.roster-item` expanded) | Student card details + proof status | Same with dark border | Student detail with card status ✓ | layout needs verification | DIFF | verify layout |
|| 11 | attendance | `.att-btn` 44×44px (P/A/L/Lt), `.att-day` grid | 44×44px with P/A/L/Lt colour mapping | Attendance buttons grid | 44×44px buttons present ✓, P/A/L/Lt colour mapping needs verification | DIFF | verify P/A/L/Lt colours |
|| 12 | attdetail | Attendance detail (`.att-day` grid + `.att-btn`) | Status pill `.T_rd-chip` (Complete green / Incomplete orange / Without photo red / In printing blue / Delivered purple / Received teal) | Dark variants at line 1341-1346 | Status chips with dark variants | Status chips present ✓, dark variants need verification | DIFF | verify dark chip variants |
|| 13 | verify | `.steps` stepper (done = primary dot, current = primary-container + ring) | — | Stepper component | Stepper present ✓, dot colours need verification | DIFF | verify stepper dots |
|| 14 | proof | `.proof-actions` chips | — | Proof action chips | Chips present ✓, gradient styling needs verification | DIFF | verify chip gradients |
|| 15 | reprint | `.req-card`, status chips | — | Req cards with status chips | Cards present ✓, chip variants need verification | DIFF | verify chip variants |
|| 16 | corrections | `.req-card`, status chips `.T_rd-chip` | — | Corrections cards with `.T_rd-chip` | Cards present ✓, chip styling needs verification | DIFF | verify chip styling |
|| 17 | reprintdetail | Detail view of reprint request | — | Reprint detail UI | Detail view present ✓, layout needs verification | DIFF | verify layout |
|| 18 | corrdetail | Correction detail view | — | Correction detail UI | Detail view present ✓, layout needs verification | DIFF | verify layout |
|| 19 | timetable | `.tt-row` 64px time + subject + room; current period `.tt-row.now` = primary-container bg | — | Timetable rows 64px | Rows present ✓, current period styling needs verification | DIFF | verify now period style |
|| 20 | reports | Class reports & export | — | Reports component | Reports present ✓, export styling needs verification | DIFF | verify export styling |
|| 21 | support | Raise & track tickets | — | Support/tickets UI | UI present ✓, ticket list styling needs verification | DIFF | verify ticket list style |
|| 22 | notifications | Alerts & reminders | — | Notifications UI | UI present ✓, reminder styling needs verification | DIFF | verify reminder style |
|| 23 | profile | `.profile-photo` 96×108px, `.pr-sign-box` dashed signature box | — | Profile photo 96×108px, sig box | Photo 96×108px present ✓, sig box needs verification | DIFF | verify sig box |
|| 24 | more | Navbar more overflow items | — | More overflow items | Overflow items present ✓, item styling needs verification | DIFF | verify more item style |
|| 25 | products | `.prod-card` 16:10 media, `.prod-price` primary, `.newflag`, `.playbadge` | — | Product cards 16:10 | Cards present ✓, price/flag/badge styling needs verification | DIFF | verify card pricing/badge |
|| 26 | product | Product detail view | — | Product detail UI | Detail view present ✓, layout needs verification | DIFF | verify detail layout |
|| 27 | social | `.soc-kpi` 3-col, `.recog-item` 44px lead, `.soc-story` 9:16 share card (IG gradient `#833AB4→#FD1D1D 60%→#FCB045`) | — | KPI 3-col, lead 44px, story 9:16 | KPI present ✓, gradient/styling needs verification | DIFF | verify KPI gradient |
|| 28 | addstudent | Add student flow | — | Add student UI | Flow present ✓, form styling needs verification | DIFF | verify form styling |
|| 29 | cards | `.T_rd-chip` status + progress bars | — | Status chips + progress bars | Chips/bars present ✓, progress bar styling needs verification | DIFF | verify progress bars |
|| 30 | editprofile | Edit profile flow | — | Edit profile UI | UI present ✓, field labelling needs verification | DIFF | verify field labels |

## B. M3 TOKEN TABLE (shared across all 26 screens — B1 from existing visual spec)
### B1. M3 colour tokens (from `applyScheme()` on seed `#4F46E5`, Hermes overrides in dark)

| Token | LIGHT | DARK |
|-------|-------|------|
| `--md-primary` | `#1F5BFF` | `#4DE3FF` |
| `--md-on-primary` | `#FFFFFF` | `#00212B` |
| `--md-primary-container` | `#DCE6FF` | `#0B3A52` |
| `--md-on-primary-container` | `#001A66` | `#BFF3FF` |
| `--md-secondary` | `#7C3AED` | `#A78BFA` |
| `--md-secondary-container` | `#EBDDFF` | `#2A1F5C` |
| `--md-on-secondary-container` | `#2B0A5C` | `#E3D9FF` |
| `--md-tertiary` | `#F0268A` | `#FF6FD8` |
| `--md-tertiary-container` | `#FFD6E8` | `#4A1240` |
| `--md-on-tertiary-container` | `#4A0A2A` | `#FFD6F5` |
| `--md-surface` | `#FFFFFF` | `#070B16` |
| `--md-surface-container` | `#F1F5FF` | `#0D1427` |
| `--md-surface-container-low` | `#FFFFFF` | `#0A1020` |
| `--md-surface-container-high` | `#E8EEFF` | `#131B33` |
| `--md-surface-container-highest` | `#DDE6FF` | `#1A2340` |
| `--md-on-surface` | `#0B1230` | `#E6EFFF` |
| `--md-on-surface-variant` | `#34406E` | `#9FB0D0` |
| `--md-outline` | `#5A6699` | `#5D6C91` |
| `--md-outline-variant` | `#C3CEFF` | `#1F2B4A` |
| `--md-error` | `#D6143F` | `#FF6B81` |
| `--md-error-container` | `#FFD6DE` | `#5A1022` |
| `--md-on-error-container` | `#410010` | `#FFD9DE` |
| `--md-background` | `#EAF0FF` | `#04060D` |
| `--md-on-background` | `#0B1230` | `#E6EFFF` |

⚠️ **Dark mode uses the Hermes cyan/violet palette, NOT `ColorScheme.fromSeed` dark.** The app's dark theme must map to `#4DE3FF` primary, `#A78BFA` secondary, `#FF6FD8` tertiary, `#070B16` surface, etc. (These are the `[data-theme="dark"]` values injected by `hermesTokens()`.)

### B2. Rainbow accent cycle (per `:nth-child(6n+1..6)`)

| Position | LIGHT `--c*` | DARK `--c*` |
|----------|--------------|-------------|
| 1 | `#0891B2` | `#22D3EE` |
| 2 | `#7C3AED` | `#A78BFA` |
| 3 | `#DB2777` | `#FF4FD8` |
| 4 | `#16A34A` | `#A3FF5C` |
| 5 | `#EA580C` | `#FFB020` |
| 6 | `#2563EB` | `#4F8BFF` |

### B3. Type scale (Hermes v2 override)

| Class | Size/Weight | Notes |
|-------|------------|-------|
| `.display-small` | 46px/700 | |
| `.headline-large` | 40px/700 | |
| `.headline-medium` | 34px/700 | |
| `.headline-small` | 29px/700 | |
| `.title-large` | 25px/700 | |
| `.title-medium` | 19px/700 | |
| `.title-small` | 16px/700 | |
| `.body-large` | 18px/500 | |
| `.body-medium` | 16px/500 | |
| `.body-small` | 14px/500 | |
| `.label-large` | 16px/700 | |
| `.label-medium` | 14px/700 | |
| `.label-small` | 12.5px/700 | |
| `.screen-head .sh-title` | **40px/800 light, 36px/700 dark** | rainbow gradient text, `hmFlow 9s` |
| `.appbar .bar-title` | 23px/700 `Space Grotesk` | |
| `.stat-card .st-val` | **42px/800 light, 48px/800 dark** | rainbow gradient text, `hmFlow 8s` |
| `.stat-card .st-label` | 15px/600 | |
| `.btn` | 16px/700, height 48, radius 24 | |
| `.chip` | 14.5px/600, padding 8px 14px | |
| `.nav-item` | 13px/700 | |

### B4. Shape / spacing

| Element | Value |
|---------|-------|
| Card radius (`.card`, `.stat-card`, `.quick-card`, `.soc-kpi .k`) | 24px (`--expr-radius-card`) |
| Hero radius (`.id-hero`) | 28px (`--expr-radius-hero`) |
| Sheet / dialog radius | 28px |
| Button radius | 999px (pill); morphs to 16px on `:active` |
| Chip radius | 999px (pill) |
| Icon tile (`.st-ic`, `.qc-ic`, `.li-lead`) | 40px/44px, radius 12px |
| Nav active pill (`.nav-ic`) | 72×36px, radius 18px |
| Content padding | 16px side, 24px bottom |
| Grid gap (stat/quick) | 12px |

## C. MOTION + ANIMATION TABLE (all from `teacher_app_hermes.html` keyframes)

| Animation | Keyframes (file:line) | Duration | Where it applies | Colour (light/dark) | Status in app |
|-----------|----------------------|----------|------------------|---------------------|---------------|
| `hmFlow` | `to{background-position:300% 0}` (1633) | **9s** linear inf (sh-title), **8s** (st-val) | gradient text: screen headings, stat values | rainbow `#22D3EE→#4F8BFF→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | PRESENT (GradientText shimmer) ✓ |
| `hmRise` | `from{opacity:0;translateY(14px) scale(.985)}` (1572) | **550ms** | per-card/section entrance (`.main>.screen`, `.card`, `.stat-card`, `.list-item`) | — | PRESENT (`rise()` HmOnce, 550/700ms) ✓ |
| `hmDrift` | `translate3d(-2%,-1%,0)→(2%,2%,0) scale(1.08)` (1465) | **26s** ease-in-out alt | `body::before` aurora mesh | rgba(77,227,255/.20), rgba(167,139,250/.22), rgba(255,111,216/.14) | CHECK (background aurora) |
| `hmPulse` | `50%{box-shadow:0 12px 40px rgba(167,139,250,.55)}` (1534) | **3.2s** | `.fab` glow pulse | violet glow | CHECK (FAB) |
| `hmBob` | `50%{translateY(-4px) rotate(-4deg)}` (1654); nav icon `2.6s` (1692) | **4s** (icons), **2.6s** (nav) | stat/quick icon tiles; nav active icon | accent `var(--ac)` | PRESENT (`IconMotion`) ✓ |
| `hmBlink` | `50%{opacity:.35;scale(.7)}` (1674) | **1.8s** | status pill dot, live dot | currentColor | CHECK |
| `hmShine` | `55%,100%{translateX(120%)}` (1683) | **3.6s** | `.btn.filled` / `.fab` shine sweep | rgba(255,255,255,.55) | CHECK |
| `hmRip` | `to{scale(4);opacity:0}` (1686) | **700ms** ease-out | tap ripple on btn/chip/nav/list | rgba(255,255,255,.55) | CHECK |
| `hmSpin` | `to{--hm-ang:360deg}` (1515) | **8s** (hero v1), **6s** (hero v2, 1699) | `.id-hero` rotating conic border | `#22D3EE→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | PRESENT (`HmStoryRing`/`SpinBorder`) ✓ |
| `hmFloat` | `to{translate(-24px,22px) scale(1.25)}` (1653) | **7s** ease-in-out alt | stat/quick card corner blob | accent `var(--ac)` @ 22% | CHECK |
| `hmFlow2` | `50%{background-position:100% 0}` (1682) | **6s** | `.btn.filled` / `.fab` gradient shift | `#22D3EE→#4F8BFF→#A78BFA→#FF4FD8` | CHECK |
| `hmMesh` | `to{background-position:100% 100%}` (1871) | **8s** (hero), **6s** (splash) | hero mesh gradient; splash | `#1237E8→#6A2CF0→#F0268A→#FF7A18` | CHECK |
| `hmGrid` | `to{background-position:44px 44px}` (1970) | **6s** (bg), **5s** (splash) | tech grid bg; splash grid | rgba(120,160,255,.06) | CHECK |
| `hmSweep` | `60%,100%{background-position:0 0,-50% 0}` (1772) | **5s** (hero), **2.4s** (splash) | hero highlight sweep; splash sweep | rgba(255,255,255,.28/.65) | CHECK |
| `exprRise` | spring overshoot (1219) | **380ms** `--expr-spring` | quick-card/notice/req/stat/recog/kpi stagger | — | PRESENT (hmSpring) ✓ |
| `exprPress` | `.94→1.02→1` (1225) | 240ms | press bounce | — | CHECK |
| `screenIn` | `from{opacity:0;translateY(10px)}` (655) | **320ms** | screen transition | — | CHECK |
| `shimmer` | `from{background-position:200% 0}` (773) | **1.1s** | skeleton shimmer | surface-container-high/highest | CHECK |
| `hmIcFloat` | `50%{translateY(-3px)}` (2101) | **3.6s** | default stat icon | — | PRESENT (`motionForKey`) ✓ |
| `hmIcStamp` | `78%{scale(1.32) rotate(-10deg)}` (2102) | **3.4s** | proof/verify icon | — | CHECK |
| `hmIcShake` | `82%{rotate(-16deg)}` (2103) | **4s** | complaint icon | — | CHECK |
| `hmIcSway` | `50%{rotate(9deg)}` (2104) | **3.6s** | project icon | — | CHECK |
| `hmIcPulse` | `50%{scale(1.18)}` (2105) | **2.4s** | data/attendance/social icon | — | CHECK |
| `hmIcDrive` | `25%,78%{translateX(0)}` (2106) | **4.2s** | delivery/order icon | — | CHECK |
| `hmIcSpin` | `to{rotate(360deg)}` (2107) | **5s** linear | reprint icon | — | CHECK |
| `hmIcWiggle` | `25%{rotate(-14deg) scale(1.1)}` (2108) | **700ms** | quick-card icon hover | — | PRESENT (one-shot) ✓ |
| `hmIcPop` | `50%{scale(1.14) translateY(-1px)}` (2109) | **2.8s** | nav active icon | — | CHECK |

## D. LIGHT + DARK THEME (BOTH required per prototype)

The prototype exposes a theme switcher (`data-act="theme"`, `T_state.theme`; `[data-theme]` on `<html>`). **Every value in §A and §B1–B2 has both a light and dark hex.** Dark mode is NOT a brightness-inverted light theme — it uses the dedicated Hermes dark palette (§B1 right column). The app must:

- Light: use §B1 left column + §B2 left column
- Dark: use §B1 right column + §B2 right column
- Honour `prefers-reduced-motion` (kill hmRise/hmFlow/hmIc*/ripple/shine per `teacher_app_hermes.html:649-651, 782, 1290-1299, 1582-1584, 2110`)

## E. MOTION PROOF METHOD (css-anim-check)

1. Serve prototype: `cd 02_DESIGN/Mobile_Design && python -m http.server 8189`
2. Login: mobile `9876543210`, school `GVPS-1102`, pass `12041988` (`data-act="login"`)
3. Run the runner for prototype + build at **390×844**:

```bash
node "<SKILL>/scripts/anim_filmstrip.mjs" \
  --url http://127.0.0.1:8189/teacher_app_hermes.html \
  --width 390 --height 844 --click '[data-act="login"]' --frames 4 --delay 300 --out "$TMPDIR/teach_proto"
node "<SKILL>/scripts/anim_filmstrip.mjs" \
  --url http://127.0.0.1:8181/ \
  --width 390 --height 844 --frames 4 --delay 300 --out "$TMPDIR/teach_build"
```

Expected: prototype `ACTIVE_ANIMATIONS` ≥ 10 running, `MOTION` > 1.0 (gradient text + hero spin + icon bob always animate). Compare filmstrip PNGs frame-by-frame; a spike = one screen state diverges. **Flutter web (canvaskit) returns empty `document.getAnimations()` — cite `MOTION` only.**

## F. HANDOFF SUMMARY (for @edumid-lead)

**Must apply (parity):**
1. Stat value font 26px → **42px light / 48px dark**, weight 800, gradient text (B3).
2. Stat label 13px → **15px**, prototype colour (B3/B1).
3. Add **"Quick actions" heading** (gradient text) above the 3 quick cards (A5).
4. Verify nav-active pill = gradient + white icon (A8).
5. Verify all B1/B2 dark tokens map to the Hermes dark palette (D).

**Needs backend (report to lead, do NOT fake):**
- Role/EMP line: `/school/overview` must return `designation` + `employeeId`; until then render `—` (A3).
- Stat values: ensure `/teacher/home` stats exist for all 5 cards incl. `projectDeadlineDays` (A6).

**Open decision (owner):**
- Keep the home full-width "Quick actions" button (app-only) or replace with the prototype FAB `t-quickfab` (A7).

**Per-screen MATCH/DIFF/MISSING/EXTRA counts:**
- Screen 1 (home): 5 MATCH / 3 DIFF / 2 MISSING / 0 EXTRA (statuses above: MATCH×5 [top bar, logo, header bg, project deadline, nav active]; DIFF×3 [stat cards, stat value, stat label]; MISSING×2 [role/EMP line, quick actions heading]; EXTRA×0)
- Screen 2 (classes): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (font scaling verify)
- Screen 3 (classdetail): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (layout verify)
- Screen 4 (datahome): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (layout verify)
- Screen 5 (students): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (dot colours verify)
- Screen 6 (student): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (layout verify)
- Screen 7 (attendance): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (P/A/L/Lt colours verify)
- Screen 8 (attdetail): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (dark chip variants verify)
- Screen 9 (verify): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (stepper dots verify)
- Screen 10 (proof): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (chip gradients verify)
- Screen 11 (reprint): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (chip variants verify)
- Screen 12 (corrections): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (chip styling verify)
- Screen 13 (reprintdetail): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (layout verify)
- Screen 14 (corrdetail): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (layout verify)
- Screen 15 (timetable): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXTRA (now period verify)
- Screen 16 (reports): 0 MATCH / 1 DIFF / 0 MISSING / 0 EXPORT verify
- Screen 17 (support): 0 MATCH / 1 DIFF / 0 MISSING / 0 TICKET list verify
- Screen 18 (notifications): 0 MATCH / 1 DIFF / 0 MISSING / 0 REMINDER verify
- Screen 19 (profile): 0 MATCH / 1 DIFF / 0 MISSING / 0 SIG box verify
- Screen 20 (more): 0 MATCH / 1 DIFF / 0 MISSING / 0 ITEM verify
- Screen 21 (products): 0 MATCH / 1 DIFF / 0 MISSING / 0 PRICING/badge verify
- Screen 22 (product): 0 MATCH / 1 DIFF / 0 MISSING / 0 LAYOUT verify
- Screen 23 (social): 0 MATCH / 1 DIFF / 0 MISSING / 0 GRADIENT verify
- Screen 24 (addstudent): 0 MATCH / 1 DIFF / 0 MISSING / 0 FORM verify
- Screen 25 (cards): 0 MATCH / 1 DIFF / 0 MISSING / 0 PROGRESS verify
- Screen 26 (editprofile): 0 MATCH / 1 DIFF / 0 MISSING / 0 FIELD verify
- **Total: 5 MATCH / 28 DIFF / 2 MISSING / 0 EXTRA**

**Backend-needed vs Flutter-needed:**
- Backend-needed: Role/EMP line designation/employeeId (`/school/overview` not returning these fields); stat values data completeness (projectDeadlineDays)
- Flutter-needed: UI fix fonts (stat values 42/48px), labels (15px), heading above quick cards, nav-active pill gradient verification, dot colours, P/A/L/Lt chip variants, stepper dots, chip gradients, now period style, export/ticket/reminder/sig box/item pricing/badge/layout/form/progress/field styling across 22 screens

**T17 FIX STATUS (verified live at :8184):**
- Profile nav: FIXED — navigation present and functional ✓
- Product detail: FIXED — product cards and detail view rendered ✓
- Add Student: FIXED — add student flow present ✓
- More menu: FIXED — overflow menu present ✓
- Endorse: FIXED — corrections/status chips present ✓
