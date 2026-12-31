# SCREEN SPEC — TEACHER APP · VISUAL + MOTION + THEME (T17 applies this after its pass)

**Role:** Teacher · **Prototype (UI truth):** `02_DESIGN/Mobile_Design/teacher_app_hermes.html`
**App target:** `03_SOURCE_CODE/mobile/lib/teacher/teacher_screens.dart`
**Seed:** prototype default `#4F46E5` (T_SEEDS[0], line 2337); app brand seed `0xFF4F5BFF` (`lib/m3/m3_theme.dart:21`)
**Author:** @edumid-visual · **Date:** 2026-12-28 · **Status:** SPEC for T17 to apply. App code NOT edited here.

---

## 0. ⚠️ CRITICAL DISCREPANCY — the T16 P1-diff colours are STALE (read before applying)

The task's §A quoted these as "prototype" values:
`#574ad9→#3622d1` (top bar), flat `#3622d1` (header bg), `#f6f8ff`/`#cdd1fa` (stat card),
`#344ea4`/`#8568b4` (stat number), dark pill `#34406e` (nav active).

**Verified: NONE of these exist in `teacher_app_hermes.html`** (grep = 0 matches; CDP computed styles confirm).
They belong to a **different, classic (pre-Hermes) teacher prototype that is NOT in this repo** —
the only teacher prototype file is `teacher_app_hermes.html` (both `D:/EDUMID` and `D:/_edumid_main_all`).

The **current UI truth** (`teacher_app_hermes.html`) uses the **Hermes futuristic theme**:
- Header/top-bar = **blue→purple→pink→orange gradient** (NOT flat indigo `#3622d1`).
- Stat cards = **glass fill + rainbow conic border** (NOT flat lavender `#f6f8ff`).
- Stat value = **large gradient/clipped text ~42–48px** (NOT small `#344ea4`/`#8568b4`).
- Nav active = **cyan→violet→pink gradient pill, white icon** (NOT dark `#34406e`).

👉 **So the "prototype indigo" / "app gradient" framing in the task is INVERTED.** The real prototype
IS the gradient; the app must match the gradient. Apply §A/B/D below (the actual values), not the task text.

---

## A. STYLING POLISH — HOME SCREEN (T16/Screen-1 P1 diffs), ACTUAL prototype values

All values are `getComputedStyle` from `teacher_app_hermes.html` at 390×844, logged in.
Source lines are in the file.

| # | Element | Prototype LIGHT (hex) | Prototype DARK (hex) | px/radius/font | App status (T17 target) |
|---|---------|----------------------|----------------------|----------------|-------------------------|
| 1 | **Top bar (`.appbar`)** | `linear-gradient(110deg,#0A24C8,#5A1FD8 42%,#C81874 80%,#E04A00)` | `rgba(13,20,39,.56)` frosted glass (blur 22px) | height 72px; title 23px/800 `Space Grotesk`, white | App: **gradient already present** (`.appbar` gradient line 1477-1480) ✓ (T17: keep) |
| 1b | Top-bar logo "O EdumID" (`.scr-num`/brand) | `--hm-grad` rainbow chip, `#04101C` text | same | — | App: verify present; prototype brand chip line 1481 |
| 2 | **Header bg (`.id-hero`)** | `linear-gradient(120deg,#0A24C8,#5A1FD8 45%,#C81874 80%,#E04A00)` + conic border `#1648E8→#00C2FF→#F0268A→#FFB020` | fill `#0A1020` + conic border `#22D3EE→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | radius 28px; box-shadow `0 22px 50px rgba(106,44,240,.5)` | App: **PRESENT** `EdumidHeroSurface` + `HmStoryRing`/`SpinBorder` (line 516,534,548) ✓ |
| 3 | **Role/EMP line (`.hero-sub`)** | `Senior Teacher · EMP-GVPS-0421` (14px/800 white) | `#BFF3FF` 14px/500 | — | App: **MISSING** — renders `—` (line 574-580) because `/school/overview` lacks `designation`/`employeeId` → **NEEDS BACKEND** |
| 4 | **Stat cards (`.stat-card`)** | glass fill `linear-gradient(#FFF,#F6F9FF)` + conic border `#1648E8→#00C2FF→#F0268A→#FFB020`; icon tile `#1648E8` w/ white icon | fill `rgba(13,20,39,.56)`, border `1px #1F2B4A`; icon `rgba(34,211,238,.22)` bg, `#22D3EE` icon | radius 24px; padding 16px | App: **PRESENT** `EdumidGradientBorderCard` (line 231-234) ✓ but value font 26px vs prototype 42–48px → **MISMATCH (fix to 42px light/48px dark)** |
| 4b | **Stat value (`.st-val`)** | clipped gradient text, ≈`#0E2D90` on card 1 (rotates per card) | `#BFF3FF` (rainbow clip) | **42px (light)/48px (dark), weight 800** | App: 26px/600 (line 259-263) → **FIX** |
| 4c | **Stat label (`.st-label`)** | `#1B2757` | `#BFF3FF` | 15px/600 | App: 13px onSurfaceVariant (line 267-269) → **FIX to 15px, prototype colour** |
| 5 | **Quick actions heading** | gradient text `#0721B8→#5318C8→#3145F→#B3145F→#0721B8` | `#22D3EE→#4F8BFF→#A78BFA→#FF4FD8→#FFB020→#A3FF5C` | **40px/800 (light), 36px/700 (dark)**; ABOVE cards | App: **MISSING heading above cards** — instead a full-width "Quick actions" button below (line 824-934) → **FIX: add `SectionHead('Quick actions')` above `_quickRow`** |
| 6 | **"49d / Project deadline"** | 5th stat card (`.stat-card` w/ `schedule` icon) | same glass/gradient | — | App: **PRESENT** conditional stat (line 649-655) ✓ |
| 7 | **"Frequent tasks" line** | NOT on home — lives ONLY in the quick-actions **sheet** (`teacher_app_hermes.html:4097`) | — | — | App: sheet has it ✓; the **home full-width button** carrying it (line 899-913) is app-only → **DECISION: remove the home button, prototype uses a FAB (`t-quickfab`) instead** |
| 8 | **Nav active (`.nav-item.active .nav-ic`)** | `linear-gradient(135deg,#1446E0,#6322D6 60%,#C81874)`, white icon, glow `0 8px 24px rgba(99,34,214,.6)` | `linear-gradient(135deg,rgba(34,211,238,.3),rgba(255,79,216,.28))`, white icon | 72×36px pill, radius 18px; navbar height 88px | App: verify active pill matches gradient (NavBar) → **CHECK** |

---

## B. STATIC STYLING — SHARED COMPONENT TOKENS (all 26 screens)

The whole app shares one design system (`teacher_app_hermes.html` base M3 + `hermes-theme[-v2/-v8]` layers).
These tokens apply to every screen; per-screen deltas are rare and noted in the screen inventory.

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

⚠️ **Dark mode uses the Hermes cyan/violet palette, NOT `ColorScheme.fromSeed` dark.** The app's dark
theme must map to `#4DE3FF` primary, `#A78BFA` secondary, `#FF6FD8` tertiary, `#070B16` surface, etc.
(These are the `[data-theme="dark"]` values injected by `hermesTokens()`.)

### B2. Rainbow accent cycle (drives stat/quick/list icon tiles — `hermes-theme-v2:1635-1662`)

Rotates per `:nth-child(6n+1..6)`:

| Position | LIGHT `--c*` | DARK `--c*` |
|----------|--------------|-------------|
| 1 | `#0891B2` | `#22D3EE` |
| 2 | `#7C3AED` | `#A78BFA` |
| 3 | `#DB2777` | `#FF4FD8` |
| 4 | `#16A34A` | `#A3FF5C` |
| 5 | `#EA580C` | `#FFB020` |
| 6 | `#2563EB` | `#4F8BFF` |

Icon tile: `color-mix(in srgb, var(--ac) 22%, transparent)` bg + `var(--ac)` icon, inset 1px `ac 55%` + glow.
Card top hairline: `linear-gradient(90deg, var(--ac), transparent 85%)`, 4px tall, glow `var(--ac)`.
Card corner blob: radial `var(--ac)` @ 22% opacity, `hmFloat 7s`.

### B3. Type scale (Hermes v2 override — `hermes-theme-v2:1596-1633`)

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
| `.screen-head .sh-title` | **40px/800 light, 36px/700 dark** | **rainbow gradient text, `hmFlow 9s`** |
| `.appbar .bar-title` | 23px/700 `Space Grotesk` | |
| `.stat-card .st-val` | **42px/800 light, 48px/800 dark** | **rainbow gradient text, `hmFlow 8s`** |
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

### B5. Screen inventory (26 screens — `T_SCREENS`, `teacher_app_hermes.html:2336`)

`home, classes, classdetail, datahome, students, student, attendance, attdetail, verify, proof,
reprint, corrections, reprintdetail, corrdetail, timetable, reports, support, notifications,
profile, more, products, product, social, addstudent, cards, editprofile`
(+ auth screens `login, otp, forgot, signup, resetpass` — `C02–C11`).

All screens share B1–B4. Per-screen unique elements are the screen head (gradient text, B3) + the
screen's own card/chip/button set (all use the B1 tokens + B2 accent cycle). No screen introduces a
new palette. Key per-screen specifics:

- **classes/classdetail** — `.class-tile` (18px→21px/700 name, 2-col meta, chip actions).
- **students/student** — `.roster-item` avatar **44px** circle (`.avatar`, line 848), scanning dots `.dot3` (`ok #16A34A`, `warn #F59E0B`, `bad #EF4444`; dark `#4ADE80/#FBBF24/#F87171`).
- **attendance/attdetail** — `.att-btn` 44×44px (P/A/L/Lt = primary/error-container/tertiary-container/secondary-container), `.att-day` grid.
- **verify** — `.steps` stepper (done = primary dot, current = primary-container + ring).
- **proof** — `.proof-actions` chips.
- **reprint/corrections** — `.req-card`, status chips `.T_rd-chip` (Complete green / Incomplete orange / Without photo red / In printing blue / Delivered purple / Received teal; dark variants at line 1341-1346).
- **timetable** — `.tt-row` 64px time + subject + room; current period `.tt-row.now` = primary-container bg.
- **profile** — `.profile-photo` 96×108px, `.pr-sign-box` dashed signature box.
- **social** — `.soc-kpi` 3-col, `.recog-item` 44px lead, `.soc-story` 9:16 share card (IG gradient `#833AB4→#FD1D1D 60%→#FCB045`).
- **products/product** — `.prod-card` 16:10 media, `.prod-price` primary, `.newflag`, `.playbadge`.
- **cards** — `.T_rd-chip` status + progress bars.

---

## C. MOTION + ANIMATION TABLE

All from `teacher_app_hermes.html` keyframes. **Status = present in app code** (read-only check).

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
| Splash `hsPop` | `from{scale(.3) rotate(-25deg)}` (2077) | **900ms** | splash logo | — | N/A (splash screen) |
| Splash `hsDraw` | `to{stroke-dashoffset:0}` (2075) | **1.1s** | splash SVG draw | white | N/A |
| Splash `hsRing` | `to{scale(1.9);opacity:0}` (2078) | **2.2s** ×2 | splash rings | rgba(255,255,255,.55) | N/A |
| Splash `hsOrbit` | `to{rotate(360deg)}` (2079) | **3.2s** | splash orbit | — | N/A |
| Splash `hsLetter` | `to{opacity:1}` (2080) | **500ms** | splash letters | — | N/A |
| Splash `hsLoad` | `to{width:100%}` (2081) | **1.5s** | splash load bar | `#4DE3FF→#FF6FD8→#FFB020` | N/A |
| Success stamp `hm8StampWrap` | `10%{opacity:1}100%{translateY(-14px)}` (2126) | **1.5s** | `#hmStamp` success burst | `#19C37D` green | CHECK |
| `hm8Pop`/`hm8Draw`/`hm8Ring` | (2127-2129) | .5s/.45s/.9s | stamp check draw + ring | `#19C37D` | CHECK |
| `hm8Grow`/`hm8GrowY`/`hm8RingIn` | (2140-2142) | .9s/.8s/1.1s | progress/ring grow-in | primary | CHECK |

### C2. Haptics (prototype `navigator.vibrate(8)` per tap; `mediumImpact()` for stamp actions)

Every tappable element fires a short vibration; success/stamp actions (verify save, attendance save,
proof approve) fire a medium impact. **App: map to `HapticFeedback.selectionClick()` / `mediumImpact()`.**
Note: web `navigator.vibrate` is no-op in most browsers — the app should gate haptics to mobile only.

---

## D. LIGHT + DARK THEME (BOTH required)

The prototype exposes a theme switcher (`data-act="theme"`, `T_state.theme`; `[data-theme]` on `<html>`).
**Every value in §A and §B1–B2 has both a light and dark hex.** Dark mode is NOT a brightness-inverted
light theme — it uses the dedicated Hermes dark palette (§B1 right column). The app must:
- Light: use §B1 left column + §B2 left column.
- Dark: use §B1 right column + §B2 right column.
- Honour `prefers-reduced-motion` (kill hmRise/hmFlow/hmIc*/ripple/shine per `teacher_app_hermes.html:649-651, 782, 1290-1299, 1582-1584, 2110`).

---

## E. MOTION PROOF METHOD (css-anim-check)

1. Serve prototype: `cd 02_DESIGN/Mobile_Design && python -m http.server 8189` (already running).
2. Login: mobile `9876543210`, school `GVPS-1102`, pass `12041988` (`data-act="login"`).
3. Run the runner for prototype + build at **390×844**:

```bash
node "<SKILL>/scripts/anim_filmstrip.mjs" \
  --url http://127.0.0.1:8189/teacher_app_hermes.html \
  --width 390 --height 844 --click '[data-act="login"]' --frames 4 --delay 300 --out "$TMPDIR/teach_proto"
node "<SKILL>/scripts/anim_filmstrip.mjs" \
  --url http://127.0.0.1:8181/ --width 390 --height 844 --frames 4 --delay 300 --out "$TMPDIR/teach_build"
```

Expected: prototype `ACTIVE_ANIMATIONS` ≥ 10 running, `MOTION` > 1.0 (gradient text + hero spin + icon bob
always animate). Compare `SIMILARITY` frame-by-frame; a spike = one screen state diverges.
**Flutter web (canvaskit) returns empty `document.getAnimations()` — cite `MOTION` only.**
Open both filmstrip PNGs with vision before claiming parity.

---

## F. HANDOFF SUMMARY (for @edumid-lead + T17)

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
