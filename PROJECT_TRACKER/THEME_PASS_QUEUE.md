# Theme Pass Queue — Hermes UI bundle (owner ruling 2026-12-20/21)

Standard (future-proof, locked):
- Palette = exact bundle values (`hermes_theme.dart`), **never** `ColorScheme.fromSeed`.
- One wiring point: `main.dart` (`PerfScope` + `buildHermesTheme(light/dark, tier)`).
- `lib/m3/*`, `app_theme_store.dart`, per-role `*_theme.dart` stay untouched.
- Motion gate: `MotionProfile` only. Ultra = flat, never broken. `MediaQuery.disableAnimations` = Ultra.
- Literals: brand hexes → tokens; **semantic status colours stay**; neutrals only next to theme surfaces.

| # | Role app | literal count (measured) | lane | status |
|---|----------|--------------------------|------|--------|
| 1 | student | 9 (2 files) | `proc_5fc0a0acded6` | running |
| 2 | parent | 42 (4 files) — all justified: hero white, QR plate, clip overlay, semantic orange | done (lane 2026-12-21) |
| 3 | teacher | 8 (3 files) → 0 brand hexes (1 justified card ink) | done (2026-12-21) |
| 4 | principal | 94 (6 files) → 15 literals, 0 brand hexes (5 files) — justified: QR user ink ×4, vCard white-label ×6, photo plate ×1, studio ARGB ×1, semantic green/red ×3; 18 semantic tones folded into named `pr*` consts | done (2026-12-21) |
| 5 | staff | 6 (1 file) | — | queued |
| 6 | vendor | 2 (2 files) | — | queued |
| 7 | driver | 0 | — | queued |
| 8 | owner | 0 | — | queued |
| 9 | designer / coordinator / operator / sp / vice_principal / bulk_upload / school | TBD | — | queued |

Shared first inside each role: card / stat / KPI / list row / chip / button / app bar / bottom nav / dialog / sheet / snackbar → screens (light+dark) → motion (icon motion, count-up, press scale, scroll progress, haptics) → splash → Auto/Full/Low/Ultra tile.

Verify per lane: `flutter analyze` 0 errors · full `flutter test` green vs baseline · `flutter build web` md5 · APK size/md5 · UNVERIFIED list.

Rules: one Flutter lane at a time on `mobile/`. Lane commits nothing → lead commits with explicit paths.
