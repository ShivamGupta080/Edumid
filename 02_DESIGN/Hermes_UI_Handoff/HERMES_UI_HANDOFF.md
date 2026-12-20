# Hermes Principal App — UI Theme Handoff for Hermes Agent

**Goal:** restyle the existing Flutter app to match the reference prototype (`reference/hermes_principal_app_ultralite.html`), add the animated icons, the tiered splash, and the automatic Full / Low / Ultra performance mode. **Visual and motion work only.**

## 0. Quick-start prompt (paste this to the agent)

> Read `HERMES_UI_HANDOFF.md` fully. Apply it to our existing Flutter app. Copy the files under `flutter/lib/` into the project (adjust import paths to our package layout), merge `pubspec_additions.yaml`, then work screen by screen. Do NOT change business logic, routes, API calls, models or state management. After each screen, run `flutter analyze` and show me a summary of what changed. Stop and ask if a rule below conflicts with the existing code.

## 1. Ground rules

1. Visual / motion only. No changes to routes, repositories, models, auth, API or permissions.
2. Never hard-code colours, radii or durations in screens. Use `Theme.of(context).colorScheme`, `HermesExt`, and `MotionProfile`.
3. Never check device specs inside widgets. Ask `MotionProfile.of(context)` what may animate.
4. Keep every existing feature working in all three tiers. Ultra must look flat and plain, never broken.
5. Do not add heavy packages (no Lottie, no Rive, no runtime Google Fonts download).
6. Test performance only in `--profile` or `--release`. Debug is always janky.
7. Target: Android 5.0+ (API 21) phones and Windows 10+ desktops. Flutter >= 3.22 (see theme file for 3.27 renames).

## 2. Package contents

| File | Copy to | Purpose |
|---|---|---|
| `flutter/lib/core/theme/hermes_theme.dart` | `lib/core/theme/` | Exact light/dark palettes, gradient/glass/glow extension, tier-aware component themes |
| `flutter/lib/core/perf/perf_governor.dart` | `lib/core/perf/` | Auto tier detection + FPS probe + saved user choice + `PerfScope` |
| `flutter/lib/core/perf/motion_profile.dart` | `lib/core/perf/` | Single source of truth for what may animate in each tier |
| `flutter/lib/core/widgets/icon_motion.dart` | `lib/core/widgets/` | Animated icons (float, stamp, shake, sway, pulse, drive, spin, wiggle, pop) |
| `flutter/lib/core/widgets/count_up.dart` | `lib/core/widgets/` | Dashboard number count-up (Full only) |
| `flutter/lib/core/widgets/press_scale.dart` | `lib/core/widgets/` | Press feedback + haptic tick |
| `flutter/lib/core/widgets/scroll_progress.dart` | `lib/core/widgets/` | Scroll progress line |
| `flutter/lib/features/splash/hermes_splash.dart` | `lib/features/splash/` | Tiered splash + shield logo |
| `flutter/lib/features/settings/perf_setting_tile.dart` | `lib/features/settings/` | Auto / Full / Low / Ultra setting |
| `flutter/pubspec_additions.yaml` | merge into `pubspec.yaml` | Packages + bundled fonts |
| `reference/hermes_principal_app_ultralite.html` | keep for reference | Visual truth. Open in Chrome. |

The Dart files were written from the prototype but **not compiled here** (no Flutter SDK was available). Run `flutter analyze` first and fix version-specific API differences (see section 11).

## 3. Design tokens

Colours are already encoded in `hermes_theme.dart` (`hermesLight`, `hermesDark`) and match the prototype's Hermes palette exactly. Highlights:

| Token | Dark | Light |
|---|---|---|
| primary | `#4DE3FF` | `#1F5BFF` |
| secondary | `#A78BFA` | `#7C3AED` |
| tertiary | `#FF6FD8` | `#F0268A` |
| error | `#FF6B81` | `#D6143F` |
| scaffold background | `#04060D` | `#EAF0FF` |
| surface | `#070B16` | `#FFFFFF` |
| brand gradient (135°) | `#4DE3FF → #7B8CFF → #C46BFF` | `#0B6BFF → #6D4AFF → #C026D3` |

- **Shapes:** card 24, hero 28, sheet 28, dialog 28, pill 999, pressed-morph 16.
- **Motion durations:** xs 140 ms, sm 240 ms, md 380 ms. Curves: ease `Cubic(.2,.8,.2,1)`, spring `Cubic(.34,1.56,.64,1)`, emphasized `Cubic(.2,0,0,1)` (all via `MotionProfile`).
- **Fonts:** Inter (body), Space Grotesk (display/headlines). Bundle static TTFs, do not download at runtime.
- The prototype also has a seed-colour picker. The Hermes palette overrides every colour key, so the seed has no visible effect. Keep or drop the picker per existing app behaviour; do not let it change the Hermes palette.

## 4. Performance tiers (the automatic mode switch)

`PerfGovernor` picks the tier. The user can override it in Settings (Auto / Full / Low / Ultra, saved in `shared_preferences`).

**Detection (Auto):** score >= 3 → Ultra, 1–2 → Low, 0 → Full.

| Signal | Points |
|---|---|
| Phone with ~1 GB RAM | +3 |
| Phone with 2–3 GB RAM (or Android low-RAM flag) | +2 |
| Android 7.0 or older (API <= 24) | +1 |
| Desktop with <= 2 logical CPUs (Core 2 Duo class) | +3 |
| Desktop with <= 1 GB / <= 3 GB RAM | +3 / +2 |
| Battery saver on | +1 |

**Live probe:** about 1 s after start, measure frame times for about 2.5 s (release/profile only). Slow-frame ratio (> 34 ms) > 60% or average > 40 ms → Ultra. Ratio > 35% or average > 24 ms → Low. The probe only ever **demotes**.

**Effect matrix** (all decisions go through `MotionProfile`):

| Feature | Full | Low | Ultra |
|---|---|---|---|
| Animated icons (loops) | ✓ | ✓ | static |
| Splash | full animated, 3.3 s, tap to skip | brief 1.5 s, no loops | skipped |
| Count-up numbers | ✓ | – | – |
| Staggered list entry | ✓ | – | – |
| Aurora / mesh background | ✓ | – | – |
| `BackdropFilter` blur (glass) | ✓ | solid surface | solid surface |
| Shadows / glow | ✓ | ✓ (light) | none; 1 px `outlineVariant` border instead |
| Page transitions | Zoom | Fade-up | none |
| Ink splash | Sparkle | Ripple | none |
| Scroll progress line | ✓ | ✓ | – |
| Confetti / success stamp | ✓ | – | – |
| Haptics | ✓ | ✓ | ✓ |

OS "remove animations" (`MediaQuery.disableAnimations`) behaves like Ultra for motion.

## 5. Animated icons

Wrap icons with `IconMotion(kind: ..., child: Icon(...))`. Use `motionForKey(routeOrAction)` to choose automatically. Mapping copied from the prototype:

| Where | Motion |
|---|---|
| Dashboard stat icons (default) | float (3.6 s) |
| Proofs | stamp (3.4 s) |
| Complaints | shake (4 s) |
| Projects | sway (3.6 s) |
| Data, Attendance, Attendance alerts, Social | pulse (2.4 s) |
| Orders, Delivery | drive (4.2 s) |
| Reprints | spin (5 s, linear) |
| List leading icons | same mapping as above by destination |
| Active bottom-nav icon | pop (2.8 s) |
| Quick-action card, on press | wiggle (0.7 s, once; change `playToken`) |

Rules: one `AnimationController` per icon is fine at dashboard scale. Do not wrap icons inside long scrolling lists beyond what is visible (use `ListView.builder`). Ultra shows icons static automatically.

## 6. Splash screen

`HermesSplash(schoolName:, schoolCode:, logo:, onDone:)`. Show it once at cold start, before the first real screen.
- Full: gradient + soft cyan/pink glow, shield (or school logo) springs in, two pulse rings, two orbiting dots, school name appears letter by letter, progress bar, "Tap to skip", auto-exit after 3.3 s with fade + 1.06 scale.
- Low: same look without rings, orbit or progress. 1.5 s.
- Ultra / reduce-motion: no splash. `onDone` is called straight away.
- The ring size, orbit and mesh timings are close approximations of the web splash. Compare visually with the reference and tune.

## 7. Other enrichments (already coded)

1. **CountUpText** for dashboard numbers (`st-val`, `kpi-val` in the prototype). Ends on the exact original string.
2. **PressScale** on custom cards: scale .97 + `HapticFeedback.selectionClick()`.
3. **ScrollProgressLine** around screen bodies that scroll.
4. **Haptics:** light tick on taps, double pulse on success (`HapticFeedback.mediumImpact()` twice with a short gap, wherever the app shows an approve/deliver/sign success).
5. **Offline / back online notice:** with `connectivity_plus`, show a SnackBar "You are offline. Showing saved data" / "Back online".
6. **Keyboard focus ring** for desktop: Material 3 default focus is acceptable; make sure `FocusTraversalGroup` and visible focus work on Windows.
7. **Lists:** `ListView.builder` everywhere; Low/Ultra use a small `cacheExtent`.

## 8. Integration steps (do in this order)

1. Add dependencies and fonts from `pubspec_additions.yaml`. Put the font files in `assets/fonts/`.
2. Copy the Dart files. Fix imports.
3. Wire the governor and theme:

```dart
Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final gov = PerfGovernor();
  await gov.init();
  runApp(PerfScope(governor: gov, child: const HermesApp()));
}

class HermesApp extends StatelessWidget {
  const HermesApp({super.key});
  @override
  Widget build(BuildContext context) {
    final tier = PerfScope.of(context).tier;           // rebuilds when tier changes
    return MaterialApp(
      theme: buildHermesTheme(Brightness.light, tier),
      darkTheme: buildHermesTheme(Brightness.dark, tier),
      themeMode: ThemeMode.system,                      // keep the app's existing theme-mode logic
      home: const _Boot(),                              // existing home goes inside
    );
  }
}

class _Boot extends StatefulWidget { const _Boot(); @override State<_Boot> createState() => _BootState(); }
class _BootState extends State<_Boot> {
  bool _ready = false;
  @override
  Widget build(BuildContext context) => _ready
      ? const ExistingHome()   // <- the app's current first screen / router
      : HermesSplash(schoolName: 'School name', schoolCode: 'CODE', onDone: () => setState(() => _ready = true));
}
```

4. Add `PerfSettingTile()` to the Settings screen.
5. Replace hard-coded colours in screens with theme tokens (`colorScheme.*`, `HermesExt`).
6. Restyle shared widgets first (card, stat card, KPI tile, list item, quick-action card, chips, buttons, app bar, bottom nav, dialogs, sheets, snackbar), then screens.
7. Add `IconMotion` to stat cards, quick cards, list leading icons and nav icons using section 5.
8. Wrap numbers in `CountUpText`, custom tappables in `PressScale`, scrolling bodies in `ScrollProgressLine`.
9. Glass surfaces: use `HermesExt.glass`, `glassBorder`, `glow`. Only wrap in `BackdropFilter` when `MotionProfile.of(context).blur` is true; otherwise use a solid `surfaceContainer`.
10. Aurora background (Full only): a `CustomPainter` with 4 soft radial blobs (cyan, violet, pink, amber at low alpha), drawn in a `RepaintBoundary`, capped near 24 fps, paused when the app is in the background. Skip entirely if `!mp.aurora`.

## 9. Screens to restyle

Use the reference HTML to match layout. Check each screen in light and dark. Routes named in the prototype header: `/principal` (dashboard), `/projects`, `/data`, `/attendance`, `/proof-approval`, `/order-progress`, `/delivery-ack`, `/reprint-requests`, `/complaints`. Also restyle every other screen present in the app that appears in the prototype (ID-card tracking, class setup, social, reports, etc.). In the HTML, use `#full`, `#lite`, `#ultra` after the address to compare tiers, and the "Anim" button to switch.

## 10. Acceptance checklist

- [ ] `flutter analyze` clean; existing tests pass; no logic diffs.
- [ ] Light and dark match the reference (primary, background, surfaces, gradient, radii).
- [ ] Icons animate in Full and Low, are static in Ultra and with OS "remove animations".
- [ ] Splash: Full (3.3 s, skippable), Low (1.5 s), Ultra (none).
- [ ] Auto mode: a 2 GB phone starts in Low; a Core 2 Duo class PC starts in Ultra; a modern phone starts in Full.
- [ ] Settings > Animations switches tiers instantly and survives restart.
- [ ] No `BackdropFilter`, shadows or loops remain in Ultra. Cards have borders.
- [ ] Release APK on a 2 GB device scrolls the dashboard without visible stutter.
- [ ] Count-up, press scale, scroll line, haptics, offline notice all work.
- [ ] No new network calls, no runtime font downloads.

## 11. Known gaps (be honest in the PR)

- Dart files not compiled in the sandbox. Likely fixes: `physicalRamSize` / `systemMemoryInMegabytes` names in your `device_info_plus` version; `CardThemeData` vs `CardTheme`; `InkSparkle` availability.
- iOS: no RAM info is exposed. iOS relies on the live probe only.
- Splash ring/orbit/mesh timings are approximations of the CSS; the aurora background is described, not coded.
- The seed-colour picker in the prototype has no effect on the Hermes palette.
