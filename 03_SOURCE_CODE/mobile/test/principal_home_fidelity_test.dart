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

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {
          'id': 'c1',
          'name': 'Grade 6 - A',
          'classScope': 'primary',
          'studentCount': 0,
        },
        {
          'id': 'c2',
          'name': 'Grade 6 - B',
          'classScope': 'primary',
          'studentCount': 0,
        },
      ];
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

  testWidgets('Class wise summary renders the LIVE classes, not hardcoded sample',
      (tester) async {
    await pumpPrincipal(tester, role: 'school_admin');
    // The live classes from the fake api.schoolClasses() must appear on the
    // home's class-wise summary — this is what "class list not updated" guards.
    expect(find.textContaining('Grade 6 - A'), findsOneWidget,
        reason: 'home class-wise summary must show live class names');
    expect(find.textContaining('Grade 6 - B'), findsOneWidget);
    // The prototype's class-wise columns (PR_classSummary).
    for (final h in [
      'Class', 'Total', 'With photo', 'Without photo', 'Incomplete',
      'In printing', 'Delivered', 'Actions',
    ]) {
      expect(find.text(h), findsWidgets,
          reason: 'prototype class-wise column "$h" must render');
    }
  });
}
