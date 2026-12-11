import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';

/// Directive §21.4 (owner ruling, open item 7) + C28 + the flutter-role-app
/// KPI rule: the Teacher HOME HERO must render the LOGGED-IN teacher's live
/// identity from `GET /school/overview` (`principalName` = the caller's own
/// full_name, `schoolName`), with an honest `—` for any field the overview
/// does not carry. It must NOT fall back to the [TData] sample identity
/// ('Priya Verma' / 'Green Valley Public School'), which it previously
/// rendered unconditionally — a sample-data screen (§14.1 = PARTIAL) that
/// showed the same fake teacher for every login.
///
/// A hand-rolled `implements Api` stub (no mocktail dep) resolves every
/// network method via noSuchMethod; only the four the shell's `_load` fires
/// are overridden.
class _FakeApi implements Api {
  _FakeApi({this.overview, this.throwOverview = false});

  /// The unwrapped `data` map `schoolOverview()` resolves to, or null.
  final Map<String, dynamic>? overview;
  final bool throwOverview;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async {
    if (throwOverview) throw Exception('schoolOverview 500');
    return overview ?? <String, dynamic>{};
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => [];

  @override
  Future<List<dynamic>> schoolProofs() async => [];

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [];
}

void main() {
  Future<void> pumpTeacher(WidgetTester tester, _FakeApi api) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: TeacherApp(api: api)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets(
      'home hero renders the LIVE teacher identity from /school/overview',
      (tester) async {
    await pumpTeacher(
      tester,
      _FakeApi(overview: {
        'schoolName': 'Live School',
        'schoolCode': 'LS-1',
        'principalName': 'Live Teacher',
        'academicYear': '2026-2027',
        'counts': {'students': 25, 'staff': 4, 'classes': 3},
        'attendanceToday': null,
        'pendingProofs': 2,
      }),
    );
    // The logged-in teacher's real name + school render in the hero.
    expect(find.text('Live Teacher'), findsWidgets,
        reason: 'hero name must come from overview.principalName (live)');
    expect(find.text('Live School'), findsWidgets,
        reason: 'hero school chip must come from overview.schoolName (live)');
    // The TData SAMPLE identity must be gone (C28: never pass sample off as
    // the logged-in user).
    expect(find.text('Priya Verma'), findsNothing,
        reason: 'the TData sample teacher name must not render on the home');
    expect(find.text('Green Valley Public School'), findsNothing,
        reason: 'the TData sample school must not render on the home');
  });

  testWidgets(
      'home hero renders honest empty (no sample) when overview unavailable',
      (tester) async {
    await pumpTeacher(tester, _FakeApi(throwOverview: true));
    // No live overview -> honest em-dash identity, NEVER the TData sample.
    expect(find.text('Priya Verma'), findsNothing,
        reason: 'absent live identity must not fall back to the sample name');
    expect(find.text('Green Valley Public School'), findsNothing,
        reason: 'absent live school must not fall back to the sample school');
    expect(find.text('\u2014'), findsWidgets,
        reason: 'an absent identity field renders the honest em-dash (C28)');
  });
}
