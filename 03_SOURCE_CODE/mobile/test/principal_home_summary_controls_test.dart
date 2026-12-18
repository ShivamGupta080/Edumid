import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_app.dart';

/// F1 parity guards: the prototype's `PR_classSummary()` has three affordances
/// beyond the 8 columns — the "Search by class name" box, the 5 stage chips and
/// the TOTAL row under the table. Each must act on LIVE rows only.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async => {
        'schoolName': 'EdumID Demo Public School',
        'principalName': 'Profile Test',
        'academicYear': '2026-27',
        'counts': {'students': 3, 'staff': 0, 'classes': 2},
        'attendanceToday': null,
        'pendingProofs': 0,
      };

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {'id': 'c1', 'name': 'Grade 6 - A', 'classScope': 'primary'},
        {'id': 'c2', 'name': 'Grade 6 - B', 'classScope': 'primary'},
      ];

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [
        {
          'id': 's1',
          'classId': 'c1',
          'cardStage': {
            'photoUploaded': true,
            'dataComplete': true,
            'sentForPrinting': true,
            'deliveredToSchool': false,
          },
        },
        {
          'id': 's2',
          'classId': 'c2',
          'cardStage': {
            'photoUploaded': false,
            'dataComplete': false,
            'sentForPrinting': false,
            'deliveredToSchool': false,
          },
        },
        {
          'id': 's3',
          'classId': 'c1',
          'cardStage': {
            'photoUploaded': true,
            'dataComplete': true,
            'sentForPrinting': false,
            'deliveredToSchool': false,
          },
        },
      ];
}

class _EmptyStudentsApi extends _FakeApi {
  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [];
}

Future<void> _pump(WidgetTester tester, Api api) async {
  tester.view.physicalSize = const Size(1080, 4200);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: PrincipalApp(api: api)));
  await tester.pumpAndSettle();
  while (tester.takeException() != null) {}
}

void main() {
  testWidgets('TOTAL row sums the live stage columns (prototype cws-tr-total)',
      (tester) async {
    await _pump(tester, _FakeApi());
    expect(find.text('TOTAL'), findsOneWidget,
        reason: 'the prototype renders a TOTAL row under the class table');
    final row = find.ancestor(
        of: find.text('TOTAL'), matching: find.byType(Row));
    // 3 students · 2 with photo · 1 without · 1 incomplete · 1 in printing · 0 delivered
    expect(find.descendant(of: row, matching: find.text('3')), findsOneWidget);
    expect(find.descendant(of: row, matching: find.text('2')), findsOneWidget);
    expect(find.descendant(of: row, matching: find.text('1')), findsNWidgets(3));
    expect(find.descendant(of: row, matching: find.text('—')), findsNothing,
        reason: 'a carried stage is summed, never replaced by an em dash');
  });

  testWidgets('TOTAL row shows — when the student read carries no stage data',
      (tester) async {
    await _pump(tester, _EmptyStudentsApi());
    final row = find.ancestor(
        of: find.text('TOTAL'), matching: find.byType(Row));
    expect(find.descendant(of: row, matching: find.text('—')),
        findsNWidgets(6),
        reason: 'all six summed columns are unknown -> honest em dashes');
  });

  testWidgets('the 5 prototype stage chips really filter the live class rows',
      (tester) async {
    await _pump(tester, _FakeApi());
    for (final label in [
      'All',
      'Complete photo',
      'Photo pending',
      'Incomplete data',
      'In printing',
    ]) {
      expect(find.widgetWithText(ChoiceChip, label), findsOneWidget,
          reason: 'prototype chip "$label" must render');
    }

    Future<void> tapChip(String label) async {
      await tester.tap(find.widgetWithText(ChoiceChip, label));
      await tester.pumpAndSettle();
    }

    // Photo pending -> only the class with a missing photo.
    await tapChip('Photo pending');
    expect(find.textContaining('Grade 6 - B'), findsOneWidget);
    expect(find.textContaining('Grade 6 - A'), findsNothing);

    // Complete photo -> only the class whose students all have photos.
    await tapChip('Complete photo');
    expect(find.textContaining('Grade 6 - A'), findsOneWidget);
    expect(find.textContaining('Grade 6 - B'), findsNothing);

    // In printing -> only the class with a card sent for printing.
    await tapChip('In printing');
    expect(find.textContaining('Grade 6 - A'), findsOneWidget);
    expect(find.textContaining('Grade 6 - B'), findsNothing);

    // Incomplete data -> only the class with a data-incomplete student.
    await tapChip('Incomplete data');
    expect(find.textContaining('Grade 6 - B'), findsOneWidget);
    expect(find.textContaining('Grade 6 - A'), findsNothing);

    await tapChip('All');
    expect(find.textContaining('Grade 6 - A'), findsOneWidget);
    expect(find.textContaining('Grade 6 - B'), findsOneWidget);
  });

  testWidgets('the class-name search box filters the live class list',
      (tester) async {
    await _pump(tester, _FakeApi());
    final search = find.widgetWithText(TextField, 'Search by class name');
    expect(search, findsOneWidget, reason: 'prototype .cws-search box');

    await tester.enterText(search, '6 - B');
    await tester.pumpAndSettle();
    expect(find.textContaining('Grade 6 - B'), findsOneWidget);
    expect(find.textContaining('Grade 6 - A'), findsNothing);

    await tester.enterText(search, 'zzz');
    await tester.pumpAndSettle();
    expect(find.text('No class matches.'), findsOneWidget,
        reason: 'prototype empty state for a search with no hit');
  });
}
