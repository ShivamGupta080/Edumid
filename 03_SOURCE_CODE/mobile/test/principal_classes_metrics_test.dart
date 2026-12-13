import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_members.dart';

/// Per-class card metrics guard for the Principal CLASSES screen (the
/// prototype `PR_screenClasses()` 2x2 stat grid: Cards Received / In
/// Production / Pending / Attendance).
///
/// The prototype derives the four from a per-student card `stage` (0-8):
///   recv = stage>=8, prod = 3<=stage<8, pend = total-recv-prod,
///   pct  = round(present/total*100).
/// Only Attendance is honestly derivable in the app — `GET /school/reports`
/// returns per-class {present,absent,total} (real). The three card-pipeline
/// stats need the per-student card stage, which NO backend read exposes yet
/// (C25/C26 pipeline, owner-gated P1-4/P1-5) → they render an honest '—'
/// with a note naming the gap, never a fabricated 0/1/0.
class _FakeApi implements Api {
  _FakeApi({this.classes = const [], this.reports = const {}});

  List<dynamic> classes;
  Map<String, dynamic> reports;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<Map<String, dynamic>> schoolReports() async => reports;
}

_FakeApi _api() => _FakeApi(
      classes: [
        {'id': 'c1', 'name': 'Grade 6 - A', 'classScope': 'primary', 'studentCount': 20},
        {'id': 'c2', 'name': 'Grade 6 - B', 'classScope': 'primary', 'studentCount': 15},
      ],
      reports: {
        'groups': {
          'attendance': [
            {'classId': 'c1', 'className': 'Grade 6 - A', 'present': 19, 'absent': 1, 'total': 20},
            {'classId': 'c2', 'className': 'Grade 6 - B', 'present': 12, 'absent': 3, 'total': 15},
          ],
        }
      },
    );

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  testWidgets('Classes tile = prototype 2x2 grid with live attendance + honest card stats',
      (tester) async {
    setSurface(tester);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: ClassesScreen(api: _api(), onAddClass: () {})),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The prototype's four metric labels, per card (2 cards).
    for (final label in ['Cards Received', 'In Production', 'Pending', 'Attendance']) {
      expect(find.text(label), findsNWidgets(2),
          reason: 'each class tile must render "$label" (prototype ct-meta 2x2)');
    }

    // Live attendance: 19/20 = 95%, 12/15 = 80%.
    expect(find.text('95%'), findsOneWidget,
        reason: 'attendance is LIVE from /school/reports (19/20)');
    expect(find.text('80%'), findsOneWidget,
        reason: 'attendance is LIVE from /school/reports (12/15)');

    // Honest card-pipeline stats: '—' (no per-student stage exposed), not 0/1/0.
    for (final key in const [
      'stat-c1-received', 'stat-c1-production', 'stat-c1-pending',
      'stat-c2-received', 'stat-c2-production', 'stat-c2-pending',
    ]) {
      final w = tester.widget<Text>(find.byKey(ValueKey(key)));
      expect(w.data, '\u2014',
          reason: '$key must be an honest em-dash (pipeline not exposed, C28)');
    }

    // The honest note names the backend gap.
    expect(find.textContaining('pipeline'), findsWidgets,
        reason: 'the empty state must name the gap, not silently show 0');
  });

  testWidgets('Classes search bar filters the class tiles (owner: "add search bar above")',
      (tester) async {
    setSurface(tester);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: ClassesScreen(api: _api(), onAddClass: () {})),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // A Material-You search field sits ABOVE the tiles.
    final field = find.byType(TextField).first;
    expect(field, findsOneWidget, reason: 'a search bar must be above the class tiles');
    expect(find.text('Class Grade 6 - A'), findsOneWidget);
    expect(find.text('Class Grade 6 - B'), findsOneWidget);

    // Typing filters to the matching class only.
    await tester.enterText(field, 'Grade 6 - A');
    await tester.pumpAndSettle();
    expect(find.text('Class Grade 6 - A'), findsOneWidget);
    expect(find.text('Class Grade 6 - B'), findsNothing,
        reason: 'non-matching class must be filtered out');

    // No match -> honest empty state (never a fabricated card).
    await tester.enterText(field, 'zzz-nope');
    await tester.pumpAndSettle();
    expect(find.text('No matching classes'), findsOneWidget,
        reason: 'a no-match query must show an honest empty state');

    // Clearing restores both tiles.
    await tester.enterText(field, '');
    await tester.pumpAndSettle();
    expect(find.text('Class Grade 6 - A'), findsOneWidget);
    expect(find.text('Class Grade 6 - B'), findsOneWidget);
  });
}
