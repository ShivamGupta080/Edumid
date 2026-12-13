import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/sp/sp_app.dart';

/// Fidelity regression guards for the Super Principal shell + dashboard:
/// 1. The bottom nav matches the prototype NAV: Home / Campuses / Data /
///    Attendance / More (the app previously showed Home/Campuses/Attendance/
///    Proofs — Data missing, Proofs extra).
/// 2. The hero subtitle renders the prototype's role line ("Super Principal ·
///    Group Head"), derived from the server-resolved role — NOT the school
///    code repeated.
///
/// A hand-rolled `implements Api` stub (no mocktail dep) resolves every
/// network method via noSuchMethod; only `schoolContexts` (campus gate) and
/// `schoolOverview` (dashboard) are overridden with canned responses.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolContexts() async => [
        {
          'contextType': 'school',
          'contextId': 'c1',
          'contextName': 'EdumID Demo Public School',
          'schoolCode': 'DEMO100',
        }
      ];

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'EdumID Demo Public School',
        'schoolCode': 'DEMO100',
        'academicYear': '2026-27',
        'counts': {'students': 14, 'staff': 3, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 0,
      };
}

void main() {
  Future<void> pumpSp(WidgetTester tester, {String? role}) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: SuperPrincipalApp(api: _FakeApi(), role: role)),
    );
    await tester.pumpAndSettle();
    // Pass the campus scope gate: pick the single campus, confirm.
    await tester.tap(find.text('EdumID Demo Public School').first);
    await tester.pump();
    await tester.tap(find.text('Confirm scope'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets('bottom nav matches the prototype NAV (Data + Attendance)',
      (tester) async {
    await pumpSp(tester, role: 'super_principal');
    final nav = tester.widget<NavigationBar>(find.byType(NavigationBar));
    final labels = nav.destinations
        .map((d) => (d as NavigationDestination).label)
        .toList();
    expect(labels, ['Home', 'Campuses', 'Data', 'Attendance', 'More'],
        reason: 'nav must match the prototype NAV exactly');
  });

  testWidgets('hero renders the prototype role line, not the school code',
      (tester) async {
    await pumpSp(tester, role: 'super_principal');
    expect(find.text('Super Principal · Group Head'), findsOneWidget,
        reason: 'hero subtitle must be the role line (prototype .hero-sub)');
  });
}
