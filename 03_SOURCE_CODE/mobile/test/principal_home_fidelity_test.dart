import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_app.dart';

/// Fidelity regression guards for the Principal home + shell:
/// 1. The hero subtitle renders the prototype's role line (`principal.role`),
///    derived from the server-resolved role — NOT the school name repeated.
/// 2. The bottom nav matches the prototype NAV: Home / Data / Attendance /
///    Correction requests / More (the app previously showed Students/Proofs).
///
/// A hand-rolled `implements Api` stub (no mocktail dep) resolves every
/// network method the shell's `initState` fires; only the two the home reads
/// are overridden with a canned response.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'EdumID Demo Public School',
        'principalName': 'Profile Test',
        'academicYear': '2026-27',
        'counts': {'students': 14, 'staff': 3, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 0,
      };

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [];
}

void main() {
  Future<void> pumpPrincipal(WidgetTester tester, {String? role}) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: PrincipalApp(api: _FakeApi(), role: role)),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets('hero renders the prototype role line, not the school name',
      (tester) async {
    await pumpPrincipal(tester, role: 'school_admin');
    expect(find.text('Principal · School Admin'), findsOneWidget,
        reason: 'hero subtitle must be the role line (prototype .hero-sub)');
  });

  testWidgets('bottom nav matches the prototype NAV (Data + Correction requests)',
      (tester) async {
    await pumpPrincipal(tester, role: 'school_admin');
    final nav = tester.widget<NavigationBar>(find.byType(NavigationBar));
    final labels = nav.destinations
        .map((d) => (d as NavigationDestination).label)
        .toList();
    expect(labels,
        ['Home', 'Data', 'Attendance', 'Correction requests', 'More'],
        reason: 'nav must match the prototype NAV exactly');
  });
}
