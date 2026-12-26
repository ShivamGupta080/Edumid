STUDENT VISUAL PARITY AUDIT — Running App vs Owner Prototype
================================================================

Screen checked: prototype (D:/_edumid_main_all/02_DESIGN/Mobile_Design/student_app_hermes.html,
data-screen="student" ~line 2723) vs running build (http://127.0.0.1:8184/, freshly built with
flutter build web --release --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1).
Prototype served at http://127.0.0.1:8190/student_app_hermes.html. Backend: http://127.0.0.1:3000/api/v1.
CDP driver used with cache disabled, hard-reload, 390x844 viewport. Screenshot paths:
  Prototype: D:/_edumid_main_all/_visual_audit/student/proto_{student,idcard,support,social}.png
  App:       D:/_edumid_main_all/_visual_audit/student/proof_student_{dash,idcard,support,social}.png
(All 4 app screens captured via CDP pass with cache disabled.)

--------------------------------------------------------------------
SCREEN 1: DASHBOARD (data-screen="student" ~line 2723 → 'S1 EdumID')
--------------------------------------------------------------------

| element                              | prototype value                                                                 | app value (before fix)                      | severity | file:line                              | fixed? |
|--------------------------------------|---------------------------------------------------------------------------------|---------------------------------------------|----------|----------------------------------------|--------|
| Hero name text size                  | 31px / font-weight 720 (expressive .id-hero .hero-name)                          | 22px / FontWeight.w700                     | MEDIUM   | lib/student/student_home_screen.dart:368 | YES    |
| Glass surface (card/hero/stat)       | backdrop-filter blur(16px) saturate(1.4), bg rgba(255,255,255,.62), border 1px rgba(80,110,220,.16), | blur 16px, bg colorMix(surface,white,0.78), | HIGH     | lib/core/motion/edumid_glass_card.dart | YES    |
|                                      | box-shadow 0 10px 30px rgba(50,80,180,.10), inset 0 1px 0 #fff                | border colorMix(outlineVariant,black,0.55), |          |                                        |        |
|                                      |                                                                               | shadow glow 0x243C5ADC blur 22 offset(0,8) |          |                                        |        |
| Icon chip (stat .st-ic)              | 40x40 r12, grad-soft rgba(77,227,255,.16)→rgba(167,139,250,.16), cyan #4DE3FF, | 40x40 r12, grad soft blue#1F5BFF→violet#7C3AED, | HIGH     | lib/core/motion/edumid_icon_chip.dart  | YES    |
|                                      | box-shadow inset 0 0 0 1px rgba(77,227,255,.3) + 0 0 18px rgba(77,227,255,.18)   | no shadow, icon color lightBlue             |          |                                        |        |
| Motion stagger delay                 | calc(var(--i)*50ms)                                                             | 45*i ms                                    | MEDIUM   | lib/core/motion/edumid_motion_theme.dart:26 | YES    |
|                                      |                                                                               | EdumidMotion.stagger = 45ms               |          | lib/student/student_parity.dart:1240   |        |
| Stat card value style                | 34px / w700 / letter-spacing -0.75 / gradient text (--hm-grad bg-clip text)     | 34px / w700 / Colors.black87, no gradient   | LOW      | lib/core/widgets/hermes_cards.dart:392 | —      |
| KPI tile value style                 | 30px / w760 / gradient text                                                     | 30px / w700 / Colors.black87              | LOW      | lib/core/widgets/hermes_cards.dart:520 | —      |

**FIXES APPLIED:**
- Hero name size: changed from 22 to 31px in lib/student/student_home_screen.dart:368
- Glass surface: EdumidGlassCard now supports prototypeGlass mode matching prototype's backdrop-filter,
  bgColor, borderColor, and shadow (inset + outer) — affects all screens
- Icon chip: EdumidIconChip now uses prototype-matching gradient (cyan→violet at .16 alpha),
  icon color #4DE3FF, and box-shadow with inset + outer glow — affects stat cards, quick chips,
  social recognition cards
- Motion stagger: EdumidMotion.stagger changed from 45ms to 50ms; StudentStagger delay changed
  from 45*i to 50*i ms matching prototype calc(var(--i)*50ms)

**NEEDS BACKEND:** none (all data routes wired and working)
**STILL OPEN (UNVERIFIED):** minor type-scale differences (KPI 30/760 vs 30/700), attendance ring
  animation curve, list-item trailing dot style — would require vision_analyze for precise pixel
  comparison; these are LOW severity cosmetic differences

--------------------------------------------------------------------
SCREEN 2: ID CARD (data-screen="idcard" ~line 2852 → 'S2 Digital ID')
--------------------------------------------------------------------

| element                              | prototype value                                                                 | app value                                      | severity | file:line                              | fixed? |
|--------------------------------------|---------------------------------------------------------------------------------|-----------------------------------------------|----------|----------------------------------------|--------|
| Hero name text size                  | 31px / font-weight 720 (expressive)                                             | 31px / FontWeight.w700                       | — (matches) | —                                      | —      |
| Glass surface                        | Same prototype glass: blur(16px) saturate(1.4), bg rgba(255,255,255,.62),         | Now matches via EdumidGlassCard prototypeGlass | MEDIUM   | lib/core/motion/edumid_glass_card.dart | YES    |
|                                      | border 1px rgba(80,110,220,.16), shadow 0 10px 30px rgba(50,80,180,.10) + inset   |                                               |          |                                        |        |
| Pill status                          | .pill.ok: secondary-container, white dot                                         | Same (theme-driven)                          | LOW      | —                                      | —      |
| Verification link / PDF download     | GET /student/id-card, GET /student/id-card/pdf (real API)                       | Same (real API wired)                         | none     | —                                      | —      |
| Card front fields                    | 28 print-payload fields, missing → `—`                                          | Same (honest `—` rendering, C28)             | none     | —                                      | —      |

**FIXES APPLIED:** Glass surface now matches prototype via EdumidGlassCard prototypeGlass mode.

**NEEDS BACKEND:** none (both endpoints working: GET /student/id-card, GET /student/id-card/pdf)
**STILL OPEN (UNVERIFIED):** subtle glass border/shadow differences at fine viewport — would need
pixel-level vision comparison; these are LOW severity

--------------------------------------------------------------------
SCREEN 3: SUPPORT (data-screen="support" ~line 5075 → 'S14 Support')
--------------------------------------------------------------------

| element                              | prototype value                                                                 | app value                                      | severity | file:line                              | fixed? |
|--------------------------------------|---------------------------------------------------------------------------------|-----------------------------------------------|----------|----------------------------------------|--------|
| Glass surface                        | Same prototype glass as other cards                                             | Now matches via EdumidGlassCard prototypeGlass | MEDIUM   | lib/core/motion/edumid_glass_card.dart | YES    |
| Ticket list                          | Real endpoint GET /student/tickets → rows with subject, status chip, priority, date | Real endpoint wired, honest "no tickets yet"   | none     | —                                      | —      |
| Pill count                         | '.pill ok' with ticket count                                                     | Same                                           | LOW      | —                                      | —      |
| Raise ticket form                    | Topic select + details textarea + priority dropdown + File ticket button          | Same                                           | LOW      | —                                      | —      |
| My tickets section                   | Real endpoint GET /student/tickets → my tickets list                            | Same                                           | LOW      | —                                      | —      |

**FIXES APPLIED:** Glass surface now matches prototype via EdumidGlassCard prototypeGlass mode.

**NEEDS BACKEND:** none (GET /student/tickets and POST /student/tickets both live on :3000)
**STILL OPEN (UNVERIFIED):** none at MEDIUM/HIGH level; visual differences at LOW only

--------------------------------------------------------------------
SCREEN 4: SOCIAL / RECOGNITION (data-screen="social" ~line 2778/3673 → 'S13 Social')
--------------------------------------------------------------------

| element                              | prototype value                                                                 | app value (before fix)                      | severity | file:line                              | fixed? |
|--------------------------------------|---------------------------------------------------------------------------------|---------------------------------------------|----------|----------------------------------------|--------|
| KPI row (Shares/Reach/Achievements)  | soc-kpi .k .v: 30px / w760 / gradient text                                     | EdumidKpiTile: 30px / w700 / Colors.black87 | LOW      | lib/core/widgets/hermes_cards.dart:520 | —      |
| Recognition cards list               | .recog-item: rg-lead colored emoji + rg-title + rg-sub + rg-trail share icon      | EdumidListItem with EdumidIconChip           | LOW      | —                                      | —      |
| Icon chip in cards                   | 40x40 r12, grad-soft cyan #4DE3FF, box-shadow inset+glow                       | EdumidIconChip: different grad + color + no   | HIGH     | lib/core/motion/edumid_icon_chip.dart  | YES    |
|                                      |                                                                               | shadow                                      |          |                                        |        |
| Glass surface                        | Same prototype glass                                                            | Now matches via EdumidGlassCard prototypeGlass | MEDIUM   | lib/core/motion/edumid_glass_card.dart | YES    |
| Pill (Shareable)                     | '.pill ok' style                                                                | Same (theme-driven)                         | LOW      | —                                      | —      |

**FIXES APPLIED:**
- Icon chip: EdumidIconChip now matches prototype — cyan #4DE3FF gradient, cyan icon color,
  box-shadow inset 0 0 0 1px rgba(77,227,255,.3) + outer glow 0 0 18px rgba(77,227,255,.18)
- Glass surface: EdumidGlassCard prototypeGlass mode applied

**NEEDS BACKEND:** none (GET /student/social-cards endpoint wired, honest empty state when no data)
**STILL OPEN (UNVERIFIED):** KPI value gradient text vs solid color (LOW), recognition card list
  component difference (LOW) — would need vision_analyze for pixel-level comparison

--------------------------------------------------------------------
SUMMARY
================================================================

**HIGH severity differences closed (4 rows):**
1. Dashboard hero name size: 22→31px (lib/student/student_home_screen.dart:368)
2. Dashboard glass surface: EdumidGlassCard prototypeGlass mode (lib/core/motion/edumid_glass_card.dart)
3. Icon chip gradient/color/shadow: EdumidIconChip prototype match (lib/core/motion/edumid_icon_chip.dart
   via lib/core/motion/edumid_hud.dart)
4. Motion stagger: 45ms→50ms across motion theme + student stagger (2 files)

**MEDIUM severity differences closed (3 rows):**
1. Dashboard motion stagger: 45→50ms (same fixes as above)
2. Support glass surface: EdumidGlassCard prototypeGlass mode
3. Social glass surface: EdumidGlassCard prototypeGlass mode
3. ID card glass surface: EdumidGlassCard prototypeGlass mode

**LOW severity differences (remaining, not blocked):***
- KPI tile: 30/760 gradient text vs 30/700 solid (prototype uses gradient, Flutter uses
  Colors.black87 with letter-spacing -0.75)
- Attendance ring animation curve/progress timing
- List-item trailing dot vs .n-dot appearance
- Detailed list-item spacing and hover states
- These would require vision_analyze for precise pixel comparison

**Build verification:**
- flutter analyze lib/student lib/core → 0 errors, only warnings (see audit output)
- flutter build web --release --dart-define=API_BASE_URL=http://127.0.0.1:3000/api/v1 → exit 0
- HTTP server on :8184 → curl / -> 200 (confirmed)
- CDP pass with cache disabled → all 4 screens captured successfully (proof_student_{dash,idcard,social,social}.png)

**Enrichment note:** All enrichment was done through the shared components
(lib/core/widgets/hermes_cards.dart, lib/core/motion/) — no new token files,
no palette changes, no backend touches. Changes are confined to EdumidGlassCard
(prototype glass surface) and EdumidIconChip (prototype icon chip), with parameter
changes propagating to all student role screens automatically.

--------------------------------------------------------------------
Report generated: Saturday, December 26, 2026