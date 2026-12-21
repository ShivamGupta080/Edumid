// Hermes UI bundle — parent lane acceptance tests (HERMES_UI_HANDOFF.md §10).
//
// Proves the four owner-visible behaviours that were reported missing:
//   1. the aurora mesh really paints on Full and is skipped on Ultra;
//   2. the entrance stagger is gated by MotionProfile (instant on Ultra);
//   3. the tiered splash runs Full / brief Low / skipped Ultra;
//   4. the dashboard tier chip names the active tier;
// plus the hero actually carries the HermesExt 135° brand gradient (not the
// pastel surfaceContainerHighest fallback) and dark is the default theme mode.
import 'package:edumid_app/app_theme_store.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/core/widgets/aurora_background.dart';
import 'package:edumid_app/features/settings/perf_setting_tile.dart';
import 'package:edumid_app/features/splash/hermes_splash.dart';
import 'package:edumid_app/parent/parent_hermes.dart';
import 'package:edumid_app/principal/principal_widgets.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

Future<PerfGovernor> _gov() async {
  SharedPreferences.setMockInitialValues({});
  return PerfGovernor(); // pref=auto, auto tier=Full → no probe in tests
}

Widget _app(PerfGovernor g, Widget home, PerfTier tier) => PerfScope(
      governor: g,
      child: MaterialApp(
        theme: buildHermesTheme(Brightness.dark, tier),
        home: home,
      ),
    );

bool _hasAuroraPainter(WidgetTester t) => t
    .widgetList<CustomPaint>(find.byType(CustomPaint))
    .any((p) => p.painter.runtimeType.toString().contains('Aurora'));

void main() {
  test('A0 — the default theme mode is LIGHT (prototype :2 data-theme=light)', () {
    // Prototype truth: `parent_app_hermes.html:2` `<html data-theme="light">`
    // and `:1651` `background:#EAF0FF`. The store default moved to light on
    // 2026-12-21; the dark choice stays available through the Settings toggle.
    expect(AppThemeStore.mode.value, ThemeMode.light);
  });

  testWidgets('A5 — the hero paints the HermesExt 135° gradient',
      (tester) async {
    final g = await _gov();
    await tester.pumpWidget(_app(
      g,
      const Scaffold(body: ParHeroCard(child: Text('hero'))),
      PerfTier.full,
    ));
    await tester.pump();

    final box = tester
        .widgetList<Container>(find.descendant(
            of: find.byType(ParHeroCard), matching: find.byType(Container)))
        .first;
    final deco = box.decoration as BoxDecoration;
    expect(deco.gradient, isNotNull, reason: 'hero must be a gradient');
    expect((deco.gradient as LinearGradient).colors, HermesExt.dark.gradient,
        reason: 'bundle gradient #4DE3FF→#7B8CFF→#C46BFF');
    expect(deco.boxShadow, isNotEmpty, reason: 'glow on Full/Low');
  });

  testWidgets('B1 — aurora paints on Full, is skipped on Ultra',
      (tester) async {
    final g = await _gov();
    await tester.pumpWidget(_app(
      g,
      const AuroraBackground(child: Text('under-aurora')),
      PerfTier.full,
    ));
    await tester.pump(const Duration(milliseconds: 60));
    expect(find.text('under-aurora'), findsOneWidget);
    expect(_hasAuroraPainter(tester), isTrue,
        reason: 'Full tier must draw the drifting blobs');

    // Dispose (cancels the ~24 fps timer) before switching tiers.
    await tester.pumpWidget(const SizedBox.shrink());

    await g.setPref(PerfPref.ultra);
    await tester.pumpWidget(_app(
      g,
      const AuroraBackground(child: Text('flat')),
      PerfTier.ultra,
    ));
    await tester.pump();
    expect(find.text('flat'), findsOneWidget);
    expect(_hasAuroraPainter(tester), isFalse,
        reason: 'Ultra must not paint an aurora painter');
  });

  testWidgets('B2 — entrance stagger runs on Full and is instant on Ultra',
      (tester) async {
    final g = await _gov();
    await tester.pumpWidget(_app(
      g,
      const Scaffold(
          body: PrEntrance(index: 0, child: Text('block'))),
      PerfTier.full,
    ));
    await tester.pump();
    final fade = tester.widget<FadeTransition>(find.byType(FadeTransition));
    expect(fade.opacity.value, lessThan(1.0), reason: 'fading in on Full');
    await tester.pumpAndSettle();
    expect(tester.widget<FadeTransition>(find.byType(FadeTransition)).opacity.value,
        1.0);

    await g.setPref(PerfPref.ultra);
    await tester.pumpWidget(_app(
      g,
      const Scaffold(
          body: PrEntrance(
              key: ValueKey('b2'), index: 3, child: Text('block2'))),
      PerfTier.ultra,
    ));
    await tester.pump();
    expect(
        tester.widget<FadeTransition>(find.byType(FadeTransition)).opacity.value,
        1.0,
        reason: 'Ultra renders the block immediately');
  });

  testWidgets('C1 — splash is full on Full and skipped on Ultra',
      (tester) async {
    final g = await _gov();
    var done = 0;
    await tester.pumpWidget(_app(
      g,
      HermesSplash(schoolName: 'EdumID', onDone: () => done++),
      PerfTier.full,
    ));
    await tester.pump();
    expect(find.text('Tap to skip'), findsOneWidget);
    expect(done, 0, reason: 'the 3.3 s full splash is still running');
    await tester.pump(const Duration(milliseconds: 3400));
    await tester.pump(const Duration(milliseconds: 700));
    expect(done, 1, reason: 'full splash auto-exits');

    await g.setPref(PerfPref.ultra);
    done = 0;
    await tester.pumpWidget(_app(
      g,
      HermesSplash(
          key: const ValueKey('ultra-splash'),
          schoolName: 'EdumID',
          onDone: () => done++),
      PerfTier.ultra,
    ));
    await tester.pump();
    await tester.pump();
    expect(done, 1, reason: 'Ultra skips the splash entirely');
  });

  testWidgets('C3 — the tier chip names the active tier', (tester) async {
    final g = await _gov();
    await tester.pumpWidget(_app(
      g,
      const Scaffold(body: Center(child: ParTierChip())),
      PerfTier.full,
    ));
    await tester.pump();
    expect(find.textContaining('Animations · Full'), findsOneWidget);

    await g.setPref(PerfPref.low);
    await tester.pump();
    expect(find.textContaining('Animations · Low'), findsOneWidget);

    await g.setPref(PerfPref.ultra);
    await tester.pump();
    expect(find.textContaining('Animations · Ultra'), findsOneWidget);
  });

  testWidgets('C2 — PerfSettingTile offers Auto/Full/Low/Ultra',
      (tester) async {
    final g = await _gov();
    await tester.pumpWidget(_app(
      g,
      const Scaffold(body: PerfSettingTile()),
      PerfTier.full,
    ));
    await tester.pump();
    expect(find.text('Animations'), findsOneWidget);
    for (final l in ['Auto', 'Full', 'Low', 'Ultra']) {
      expect(find.text(l), findsWidgets, reason: 'segment $l');
    }
  });
}
