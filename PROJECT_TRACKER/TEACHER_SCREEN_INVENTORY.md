# Teacher app — screen inventory (one by one)

Prototype: `02_DESIGN/Mobile_Design/teacher_app_hermes.html` (920,799 B, 26 Dec 2026 16:12).
Measured live from the prototype's own dispatcher (`T_screenFor(id)`) on :8190.

**26 screens · 114 cards · 144 buttons · 218 per-screen animation entries.**

| # | Screen | Cards | Buttons | Fields | Animations | Status |
|---|---|---|---|---|---|---|
| T1 | home | 14 | 10 | 0 | 21 | BUILT |
| T2 | classes | 2 | 8 | 0 | 8 | BUILT |
| T3 | classdetail | 0 | 7 | 0 | 2 | **NOT BUILT** |
| T4 | datahome | 2 | 2 | 0 | 2 | BUILT |
| T5 | students | 0 | 0 | 0 | 0 | IFRAME (tracker) |
| T6 | student | 0 | 0 | 0 | 0 | IFRAME (tracker) |
| T7 | attendance | 0 | 6 | 0 | 5 | BUILT |
| T8 | attdetail | 0 | 0 | 0 | 2 | BUILT |
| T9 | verify | 7 | 9 | 1 | 9 | BUILT |
| T10 | proof | 6 | 12 | 0 | 16 | BUILT |
| T11 | reprint | 8 | 8 | 0 | 16 | BUILT |
| T12 | corrections | 6 | 7 | 0 | 14 | BUILT |
| T13 | reprintdetail | 6 | 2 | 0 | 14 | BUILT |
| T14 | corrdetail | 6 | 2 | 0 | 12 | BUILT |
| T15 | timetable | 5 | 5 | 0 | 7 | BUILT |
| T16 | reports | 10 | 1 | 0 | 12 | BUILT |
| T17 | support | 4 | 1 | 2 | 15 | BUILT |
| T18 | notifications | 2 | 8 | 0 | 4 | BUILT |
| T19 | profile | 5 | 5 | 0 | 10 | BUILT |
| T20 | more | 14 | 13 | 0 | 17 | BUILT |
| T21 | products | 0 | 11 | 0 | 5 | IFRAME (tracker) |
| T22 | product | 0 | 11 | 0 | 5 | IFRAME (tracker) |
| T23 | social | 9 | 9 | 0 | 7 | BUILT |
| T24 | addstudent | 7 | 4 | 39 | 7 | BUILT |
| T25 | cards | 1 | 1 | 0 | 6 | BUILT |
| T26 | editprofile | 0 | 2 | 8 | 2 | **NOT BUILT** |

## Not built yet

### T3 · classdetail — NOT BUILT
- heading: Filter by Status
- cards: none
- buttons (7): All StudentsView all students in this class1[cd-filter] · Without PhotoStudents without photo4[cd-filter] · Incomplete DataMissing required details4[cd-filter] · Ready to PrintLocked & sent for print0[cd-filter] · In PrintingCurrently in the print pipeline1[cd-filter] · DeliveredID cards delivered2[cd-filter] · Missing Fields Summary[cd-missing]
- fields: 0
- animations: screenIn×1, exprRise×1

### T26 · editprofile — NOT BUILT
- heading: —
- cards: none
- buttons (2): Change Photo[ep-photo] · Save Profile[ep-save]
- fields: 8
- animations: screenIn×1, exprRise×1

## App-only screens (no prototype row)

myvcard, noticenew, qrscan, smssend, statusfilter, tracker

---

## Owner's per-screen animation docs — round 2 (added 26 Dec 2026, 19:31)

Prototype re-synced: `teacher_app_hermes.html` **938,698 B** md5 `ab39589806354616` (was 920,799 B `b1e426bd63e0`). Same **26 T-screens + 5 auth** screens; `@keyframes` still **77**, animation rules **123** — the growth is markup/styling, not new keyframes.

New source of truth for animation detail: the owner's **37 browser-sampled docs** (`teacher_app_animations/`: `00_README`, `01_global`, `02_keyframes`, `03_flutter_guide`, `10_login`…`42_cards`). They give duration / delay / repeats / easing per element plus hover-press-focus state — measured in headless Chromium 390×844 light theme, sampled to 4.2 s. Kept at `_visual_audit/teacher_md_inventory.json`; rendered page `_visual_audit/TEACHER_SCREENS_ONE_BY_ONE.html` (**211,146 B**).

**Totals from the docs: 514 buttons/cards/fields · 705 animation entries · 47 unique animation keys** (previous CSS-parse audit said 114 cards / 144 buttons / 218 entries — the docs count every labelled element and every matching rule, hence the jump).

| T | screen | items | page anims | per-item anims | total | unique keys | looping | one-time ends |
|---|---|---|---|---|---|---|---|---|
| 01_global | 01_global | 9 | 28 | 12 | 40 | 19 | — | — |
| A1 | login | 7 | 5 | 3 | 8 | 6 | 4 | 1.46s |
| A2 | forgot | 4 | 5 | 2 | 7 | 6 | 4 | 1.46s |
| A3 | signup | 6 | 5 | 2 | 7 | 6 | 4 | 1.46s |
| A4 | otp | 8 | 4 | 2 | 6 | 6 | 4 | 1.22s |
| A5 | resetpass | 5 | 5 | 3 | 8 | 6 | 4 | 1.46s |
<<<<<<< Updated upstream
| T1 | home | 20 | 15 | 69 | 84 | 34 | 74 | 2.9s |
=======
| T1 | home | 20 | 15 | 62 | 77 | 33 | 74 | 2.9s |
>>>>>>> Stashed changes
| T2 | classes | 17 | 14 | 19 | 33 | 20 | 16 | 1.46s |
| T3 | classdetail | 16 | 9 | 11 | 20 | 13 | 9 | 1.46s |
| T4 | datahome | 9 | 9 | 10 | 19 | 13 | 9 | 1.46s |
| T5 | students | 6 | 8 | 10 | 18 | 14 | 10 | 1.46s |
| T6 | student | 7 | 12 | 11 | 23 | 18 | 10 | 1.5s |
| T7 | attendance | 13 | 13 | 19 | 32 | 18 | 12 | 1.46s |
<<<<<<< Updated upstream
| T7 scan | attendance-scan | 14 | 15 | 17 | 32 | 20 | 14 | 1.46s |
| T7 manual | attendance-manual | 54 | 20 | 21 | 41 | 23 | 33 | 1.46s |
| T8 | attdetail | 12 | 13 | 15 | 28 | 18 | 7 | 1.5s |
| T9 | verify | 28 | 13 | 17 | 30 | 17 | 11 | 1.48s |
| T10 | proof | 14 | 13 | 8 | 21 | 16 | 9 | 1.5s |
| T11 | reprint | 14 | 14 | 22 | 36 | 18 | 14 | 1.57s |
| T13 | reprintdetail | 15 | 14 | 18 | 32 | 20 | 15 | 1.75s |
| T12 | corrections | 13 | 14 | 16 | 30 | 17 | 10 | 1.48s |
| T14 | corrdetail | 15 | 14 | 18 | 32 | 20 | 14 | 1.75s |
| T15 | timetable | 12 | 14 | 8 | 22 | 17 | 10 | 1.46s |
| T16 | reports | 13 | 12 | 12 | 24 | 17 | 9 | 1.75s |
| T17 | support | 11 | 14 | 14 | 28 | 18 | 12 | 1.46s |
| T18 | notifications | 17 | 9 | 9 | 18 | 13 | 7 | 1.46s |
| T19 | profile | 9 | 10 | 6 | 16 | 12 | 8 | 1.66s |
| T26 | editprofile | 16 | 9 | 6 | 15 | 10 | 7 | 1.46s |
| T24 | addstudent | 55 | 9 | 34 | 43 | 15 | 16 | 1.84s |
| T20 | more | 21 | 9 | 56 | 65 | 31 | 65 | 2.02s |
| T21 | products | 16 | 14 | 10 | 24 | 15 | 10 | 1.46s |
| T22 | product | 13 | 12 | 12 | 24 | 14 | 10 | 1.46s |
| T23 | social | 17 | 15 | 10 | 25 | 18 | 12 | 1.46s |
| T25 | cards | 8 | 12 | 6 | 18 | 15 | 9 | 1.46s |

_T numbers follow the prototype dispatcher order (T1 home … T26 editprofile). `attendance-scan` / `attendance-manual` are states of T7, not separate screens; `global`/`keyframes` are app-wide docs. Counts include JavaScript-driven rows labelled `WAAPI hop`._
=======
| T7 scan | attendance-scan | 14 | 15 | 16 | 31 | 19 | 14 | 1.46s |
| T7 manual | attendance-manual | 54 | 20 | 20 | 40 | 22 | 33 | 1.46s |
| T8 | attdetail | 12 | 13 | 12 | 25 | 17 | 7 | 1.5s |
| T9 | verify | 28 | 13 | 14 | 27 | 16 | 11 | 1.48s |
| T10 | proof | 14 | 13 | 8 | 21 | 16 | 9 | 1.5s |
| T11 | reprint | 14 | 14 | 19 | 33 | 17 | 14 | 1.57s |
| T13 | reprintdetail | 15 | 14 | 15 | 29 | 19 | 15 | 1.75s |
| T12 | corrections | 13 | 14 | 14 | 28 | 16 | 10 | 1.48s |
| T14 | corrdetail | 15 | 14 | 15 | 29 | 19 | 14 | 1.75s |
| T15 | timetable | 12 | 14 | 7 | 21 | 16 | 10 | 1.46s |
| T16 | reports | 13 | 12 | 10 | 22 | 16 | 9 | 1.75s |
| T17 | support | 11 | 14 | 12 | 26 | 17 | 12 | 1.46s |
| T18 | notifications | 17 | 9 | 7 | 16 | 12 | 7 | 1.46s |
| T19 | profile | 9 | 9 | 6 | 15 | 11 | 8 | 1.66s |
| T26 | editprofile | 16 | 9 | 6 | 15 | 10 | 7 | 1.46s |
| T24 | addstudent | 55 | 9 | 29 | 38 | 14 | 16 | 1.84s |
| T20 | more | 21 | 9 | 49 | 58 | 30 | 65 | 2.02s |
| T21 | products | 16 | 14 | 10 | 24 | 15 | 10 | 1.46s |
| T22 | product | 13 | 12 | 11 | 23 | 13 | 10 | 1.46s |
| T23 | social | 17 | 15 | 9 | 24 | 17 | 12 | 1.46s |
| T25 | cards | 8 | 12 | 5 | 17 | 14 | 9 | 1.46s |

_T numbers above follow the prototype dispatcher order (T1 home … T26 editprofile). `attendance-scan` / `attendance-manual` are states of T7, not separate screens; `global`/`keyframes` are app-wide docs._
>>>>>>> Stashed changes

**New in this round (not in the earlier audit):**
- `22_attendance-scan` (14 items) and `23_attendance-manual` (54 items) — Attendance has **two documented modes**; treat them as states of T7, not new T-screens.
- Animation modes: **Full / Lite / Ultra / system reduce-motion**. The prototype downgrades itself below **42 fps → Lite**, below **24 fps → Ultra**. Lite keeps icon loops but drops heavy background/card loops; Ultra drops motion, blur and shadow.
- Flutter surface named by the docs: `MotionScope(mode:)`, `ScreenEnter`, `RiseIn`, `CardEnter(index:)`, `Pressable`.
- Explicitly **not ported** to Flutter (docs' own list): aurora canvas, mouse tilt + spotlight, gradient text shimmer, scroll progress line, FPS-based mode switching. Shine sweeps, flow lines and splash logo are approximations; the embedded Students tracker keeps its own animations.
- Dark theme is **not** documented by the docs — many effects exist only in light theme.

## Dark theme (round 3 docs, added 26 Dec 2026)

Prototype unchanged (`teacher_app_hermes.html` 938,698 B md5 `ab39589806354616` — no re-sync needed). New docs: `04_dark_theme.md` + a **section 4 "Dark theme"** on 33 screen files. Light-theme sections are byte-identical to round 2.

**Totals: 129 dark new/changed animation rows · 180 light-only effects that stop in dark · 8 distinct dark animation keys** (`exprRise`, `hmBlink`, `hmDrift`, `hmFlow`, `hmFlow2`, `hmPulse`, `hmRise`, `hmSpin`).

| screen | dark new/changed | light only | dark keys used |
|---|---|---|---|
| login | 2 | 1 | hmDrift, hmFlow2 |
| forgot | 2 | 1 | hmDrift, hmFlow2 |
| signup | 2 | 1 | hmDrift, hmFlow2 |
| otp | 2 | 1 | hmDrift, hmFlow2 |
| resetpass | 2 | 1 | hmDrift, hmFlow2 |
| home | 9 | 16 | exprRise, hmRise, hmDrift, hmFlow, hmFlow2, hmPulse, hmSpin |
| classes | 5 | 8 | hmBlink, hmDrift, hmFlow, hmFlow2, hmPulse |
| classdetail | 1 | 5 | hmDrift |
| datahome | 3 | 5 | hmDrift, hmFlow2, hmPulse |
| students | 3 | 5 | hmDrift, hmFlow2, hmPulse |
| student | 3 | 5 | hmDrift, hmFlow2, hmPulse |
| attendance | 2 | 7 | hmDrift, hmFlow |
| attendance-scan | 4 | 8 | hmRise, hmDrift, hmFlow, hmFlow2 |
| attendance-manual | 4 | 9 | hmRise, hmDrift, hmFlow, hmFlow2 |
| attdetail | 4 | 4 | hmRise, hmDrift, hmFlow2, hmPulse |
| verify | 8 | 7 | hmRise, hmDrift, hmFlow, hmFlow2, hmPulse |
| proof | 2 | 3 | hmDrift, hmFlow2 |
| reprint | 4 | 5 | hmRise, hmDrift, hmFlow, hmFlow2 |
| reprintdetail | 7 | 8 | hmRise, hmDrift, hmFlow2, hmPulse |
| corrections | 6 | 5 | hmRise, hmBlink, hmDrift, hmFlow, hmFlow2, hmPulse |
| corrdetail | 6 | 8 | hmRise, hmDrift, hmFlow2, hmPulse |
| timetable | 3 | 5 | hmRise, hmDrift, hmFlow |
| reports | 4 | 6 | hmRise, hmDrift, hmFlow |
| support | 8 | 6 | hmRise, hmBlink, hmDrift, hmFlow, hmFlow2, hmPulse |
| notifications | 5 | 5 | hmRise, hmDrift, hmFlow2, hmPulse |
| profile | 1 | 4 | hmDrift |
| editprofile | 3 | 3 | hmDrift, hmFlow2, hmPulse |
| addstudent | 5 | 5 | hmRise, hmDrift, hmFlow2, hmPulse |
| more | 4 | 14 | hmRise, hmDrift, hmSpin |
| products | 2 | 5 | hmDrift, hmFlow |
| product | 5 | 4 | hmRise, hmDrift, hmFlow2, hmPulse |
| social | 3 | 5 | hmRise, hmDrift, hmFlow |
| cards | 5 | 5 | hmRise, hmDrift, hmFlow, hmFlow2, hmPulse |

**What dark changes, in plain terms**
- Cards **rise 550 ms (`hmRise`)** instead of the light theme's spring (`hmSpring`).
- Light background grid (`hmGrid`), app-bar colour shift (`hmBar`) and shimmer (`hmSweep3`) **do not run** in dark.
- Dark **adds**: FAB glow pulse (`hmPulse` + `hmFlow2` on `button.fab.t-quickfab`), a spinning border on the profile hero (`hmSpin`), gradient text/numbers (`hmFlow`), and a moving gradient on filled buttons.
- Background blobs drift slower in dark (home: 26 s vs 18 s light).

**Flutter mapping (docs' own table)**
| Dark effect | Use |
|---|---|
| Card rise | `CardEnter` (picks the theme itself) |
| FAB glow | `LightOnly(light: fab, dark: GlowPulse(child: fab))` |
| Profile hero border | `SpinBorder(child: hero)` |
| Gradient headings / numbers | `GradientText('Title')`, `GradientText('42', seconds: 8)` |
| Filled-button gradient (6 s) | `MeshGradient(child: button)` (approx, 8 s) |
| Light-only effects | wrap in `LightOnly(light: effect, dark: plainWidget)` |

Only `CardEnter` and `StoryRing` adapt to the theme by themselves; dark hover styles and colours are **not** in the Dart files.

**Parser bug found & fixed this round:** animation rows whose selector carries a repeat count — `div.stat-card.tap` (×5) — were being skipped by the table regex (the `(×N)` sits outside the backticks). Corrected: light entries **705 → 860**, home dark rows **4 → 9**, which matches `04_dark_theme.md` (6 new + 3 changed). Audit page rebuilt: `_visual_audit/TEACHER_SCREENS_ONE_BY_ONE.html` (**384,891 B**).
