import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_app.dart';

/// Fidelity regression guards for the Owner shell + home:
/// 1. The bottom nav matches the prototype NAV: Home / Data / Attendance /
///    Correction requests / More.
/// 2. The hero subtitle renders the prototype's role line ("School Owner ·
///    Proprietor" — `owner.role`).
///
/// The Owner app now gates on a school picker (Owner = platform super_admin
/// with multiple schools); the fake returns one school and the test drives the
/// picker -> home, exactly like a real Owner's first login.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> ownerSchools() async =>
      <dynamic>[{'id': 's1', 'school_code': 'TS', 'name': 'Test School'}];
}

void main() {
  Future<void> pumpOwner(WidgetTester tester) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: OwnerApp(api: _FakeApi())));
    await tester.pumpAndSettle();
    // Drive the first-login school picker -> select the school -> home.
    final school = find.text('Test School');
    if (school.evaluate().isNotEmpty) {
      await tester.tap(school);
      await tester.pumpAndSettle();
    }
    while (tester.takeException() != null) {}
  }

  testWidgets('bottom nav matches the prototype NAV', (tester) async {
    await pumpOwner(tester);
    final nav = tester.widget<NavigationBar>(find.byType(NavigationBar));
    final labels = nav.destinations
        .map((d) => (d as NavigationDestination).label)
        .toList();
    expect(labels,
        ['Home', 'Data', 'Attendance', 'Correction requests', 'More'],
        reason: 'nav must match the prototype NAV exactly');
  });

  testWidgets('hero renders the prototype role line', (tester) async {
    await pumpOwner(tester);
    expect(find.text('School Owner · Proprietor'), findsOneWidget,
        reason: 'hero subtitle must be the role line (prototype owner.role)');
  });
}
