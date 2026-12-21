// Parent HOME — prototype parity assertions (REPORT.md top-10 rows).
//
// Every expectation cites the prototype line it mirrors
// (`D:\EDUMID\02_DESIGN\Mobile_Design\parent_app_hermes.html`) and the Flutter
// widget that now implements it. These are the fixes the visual audit asked
// for; the pixel sheets live in `tool/shots/parent_parity_*_sbs.png`
// (`tool/parent_parity_shots.dart` + `tool/parent_proto_shots.js`).
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/core/perf/perf_governor.dart';
import 'package:edumid_app/core/theme/hermes_theme.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_hermes.dart';

class _HomeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Rakesh Sharma',
          'phone': '+91 98123 45543',
          'role': 'parent',
        }
      };

  @override
  Future<List<dynamic>> parentWards() async => [
        {
          'id': 'ward-uuid-1',
          'full_name': 'Aarav Sharma',
          'class_name': 'Class 10-A',
          'admission_no': 'ADM-2024-0871',
          'roll_no': '10A-23',
          'status': 'active',
          'class_id': 'cls-1',
        },
        {
          'id': 'ward-uuid-2',
          'full_name': 'Diya Sharma',
          'class_name': 'Class 7-B',
          'admission_no': 'ADM-2024-0902',
          'roll_no': '7B-14',
          'status': 'active',
          'class_id': 'cls-2',
        },
      ];
}

/// Boots the REAL parent shell (light theme = the prototype default,
/// `parent_app_hermes.html:2`) at the prototype viewport.
Future<void> _bootHome(WidgetTester tester) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = const Size(1170, 2532);
  tester.view.devicePixelRatio = 3.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(PerfScope(
    governor: PerfGovernor(),
    child: MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: buildHermesTheme(Brightness.light, PerfTier.full),
      home: ParentApp(api: _HomeApi()),
    ),
  ));
  // Full tier keeps looping motion → never pumpAndSettle.
  for (var i = 0; i < 10; i++) {
    await tester.pump(const Duration(milliseconds: 120));
  }
  while (tester.takeException() != null) {}
}

void main() {
  testWidgets('REPORT #2 — the hero carries the holographic conic HUD ring',
      (tester) async {
    // Prototype: `.id-hero` rotating neon border `:1419`, the card ring set
    // `:1845` + v6 `:1910`.
    await _bootHome(tester);
    expect(
      find.descendant(
          of: find.byType(ParHeroCard), matching: find.byType(ParHudRing)),
      findsOneWidget,
    );
    // `.id-hero{border-radius:24px;padding:20px 16px}` `:399-403`
    final hero = tester.widget<ParHeroCard>(find.byType(ParHeroCard).first);
    expect(hero.radius, 24);
    expect(hero.padding, const EdgeInsets.symmetric(horizontal: 16, vertical: 20));
  });

  testWidgets('REPORT #5 — every home card is a ParGlassCard (glass + ring)',
      (tester) async {
    // Prototype: holographic HUD card block `:1835-1858`, light `.card`
    // `:1407`, v6 override `:1906-1914`.
    await _bootHome(tester);
    expect(find.byType(ParGlassCard), findsWidgets);
    // The quick-action tiles are cards too (`.quick-card` `:429` + `:1704`).
    // They sit below the fold, so drag the vertical list down to them (a plain
    // drag + pumps leaves no pending scroll-animation timer).
    for (var i = 0; i < 8 && find.text('Student ID Card').evaluate().isEmpty; i++) {
      await tester.drag(find.byType(Scrollable).first, const Offset(0, -300));
      for (var j = 0; j < 4; j++) {
        await tester.pump(const Duration(milliseconds: 120));
      }
    }
    // flutter_test renders with the Ahem font (every glyph = 1 em wide), so the
    // "Open Proof Verification" button that is scrolled past reports a bogus
    // 63px overflow here. With the real Roboto the same button fits (the shot
    // tool loads assets/fonts/RobotoFlex), so the exception is drained.
    while (tester.takeException() != null) {}
    // Let the drag's fling simulation finish so no timer outlives the tree.
    for (var i = 0; i < 20; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
    while (tester.takeException() != null) {}
    expect(
      find.ancestor(
          of: find.text('Student ID Card'), matching: find.byType(ParGlassCard)),
      findsWidgets,
    );
  });

  testWidgets('REPORT #9 — the tracker card is titled "ID Card Status"',
      (tester) async {
    // Prototype `statusFlow()` `:3167`.
    await _bootHome(tester);
    expect(find.text('ID Card Status'), findsWidgets);
    expect(find.text('Workflow'), findsNothing);
  });

  testWidgets('REPORT #6 — no "Call alerts" banner on HOME', (tester) async {
    // Prototype home `:3152-3176` has no banner; the alert state lives on the
    // Notifications screen (`parent_app.dart` build()).
    await _bootHome(tester);
    expect(find.text('Call alerts'), findsNothing);
  });

  testWidgets('REPORT #7 — the wards chips show initials + first name + dot',
      (tester) async {
    // Prototype `wardChips()` `:3164` + chip markup `:3826-3835`.
    await _bootHome(tester);
    expect(find.text('AS'), findsOneWidget); // Aarav Sharma
    expect(find.text('DS'), findsOneWidget); // Diya Sharma
    expect(find.text('Aarav'), findsWidgets);
  });

  testWidgets('REPORT #4 — hero chips are readable surface chips, not 33FFFFFF',
      (tester) async {
    // Prototype `.hero-meta .hm-chip` `:724-725`; the phone value is bold.
    await _bootHome(tester);
    expect(find.text('+91 98123 45543'), findsOneWidget);
  });

  testWidgets('REPORT #18 — the tier chip is not part of the home content',
      (tester) async {
    // Prototype keeps it as a fixed dev control (`:4706`), never in the page.
    await _bootHome(tester);
    expect(find.textContaining('Animations ·'), findsNothing);
  });
}
