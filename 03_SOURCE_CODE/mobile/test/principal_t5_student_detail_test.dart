// T5 (per-student ID-card tracking detail) wiring regression guards.
//
//   • The prototype's STUDENT connected detail (`data-screen="student"`, T5)
//     is the per-student ID-card workflow: hero + ID-card journey rail (8
//     stages, C25/C26) + record + C24 edit. The app routes 'student' to
//     StudentDetailScreen; this suite pins that it IS the complete T5:
//     the journey section renders, HONESTLY (C28 — the ID-card production
//     pipeline is not exposed by any read endpoint yet, so no stage may show
//     a fabricated done/progress), and the record + Edit stay intact.
//
//   • C28 honesty: the journey must NOT invent progress. Stage completion is
//     unknown (backend exposes no per-student stage data) → an honest note
//     naming the gap and NO check/done markers, never a hardcoded "i < 3".
//
//   • Regression: the C30/C31 record (Admission No, Class, Roll, Guardian)
//     and the live Edit chip (PATCH /school/students/:id) are preserved.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

class _StubApi implements Api {
  int updateCalls = 0;
  @override
  dynamic noSuchMethod(Invocation i) => Future<Map<String, dynamic>>.value({});
}

Map<String, dynamic> _student() => <String, dynamic>{
      'id': 'stu-1',
      'admissionNo': 'ADM-2024-0871',
      'fullName': 'Aarav Sharma',
      'rollNo': 23,
      'gender': 'Male',
      'guardian': 'Rakesh Sharma',
      'bloodGroup': 'B+',
      'status': 'active',
      'classId': 'c1',
      'className': 'Grade 6 - A',
    };

void main() {
  Future<void> pumpDetail(WidgetTester tester, {Api? api}) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: StudentDetailScreen(
          api: api ?? _StubApi(),
          onBack: () {},
          student: _student(),
        ),
      ),
    ));
    await tester.pump();
    while (tester.takeException() != null) {}
  }

  testWidgets('T5 renders the ID-card journey section (prototype T5 parity)',
      (tester) async {
    await pumpDetail(tester);

    expect(find.text('ID card journey'), findsOneWidget,
        reason: 'the T5 connected detail must show the ID-card journey rail');
    expect(find.text('Data Received'), findsOneWidget,
        reason: 'the 8-stage journey rail starts at Data Received');
    expect(find.text('Received at School'), findsOneWidget,
        reason: 'the 8-stage journey rail ends at Received at School (C26)');
  });

  testWidgets('T5 journey is C28-honest — no fabricated stage progress',
      (tester) async {
    await pumpDetail(tester);

    expect(find.byIcon(Icons.check), findsNothing,
        reason: 'no stage may show a done checkmark — the production pipeline '
            'is not exposed by any read endpoint yet (C28)');
    expect(find.textContaining('not exposed'), findsOneWidget,
        reason: 'the honest empty state must name the backend gap, not invent '
            'a demo "3 of 8 done" journey');
  });

  testWidgets('T5 keeps the C30/C31 record + live Edit chip (no regression)',
      (tester) async {
    await pumpDetail(tester);

    expect(find.text('Student record (C30 · C31)'), findsOneWidget);
    expect(find.text('ADM-2024-0871'), findsWidgets,
        reason: 'the live admission no. from the roster row renders (hero + record)');
    expect(find.text('Rakesh Sharma'), findsWidgets,
        reason: 'the guardian field renders');
    expect(find.widgetWithText(PrActionChip, 'Edit'), findsOneWidget,
        reason: 'the C24 edit action stays wired (PATCH /school/students/:id)');
  });
}
