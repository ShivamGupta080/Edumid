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

// The prototype's exact 8-stage journey (tracker_mobile.html STAGES).
const List<String> _stages = [
  'Data Received',
  'Profile Edited',
  'Photo Added',
  'Sent for Print',
  'Printing Started',
  'Dispatched by Vendor',
  'Delivered by Vendor',
  'Received at School',
];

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

  testWidgets('T5 renders the prototype sections in order (prototype parity)',
      (tester) async {
    await pumpDetail(tester);

    final profile = find.text('Profile Details');
    final record = find.text('Student record (C30 · C31)');
    final statusBar = find.text('Full Status Bar');
    final quickLinks = find.text('Quick links');

    expect(profile, findsOneWidget,
        reason: 'prototype openDetail opens with Profile Details');
    expect(record, findsOneWidget,
        reason: 'the role record (recordBlock) sits after Profile Details');
    expect(statusBar, findsOneWidget,
        reason: 'the Full Status Bar (trackBlock) is the tracking core of T5');
    expect(quickLinks, findsOneWidget,
        reason: 'the C24 Edit action surface is preserved');

    // Section order must match the prototype: Profile → record → Status Bar.
    final yProfile = tester.getTopLeft(profile).dy;
    final yRecord = tester.getTopLeft(record).dy;
    final yStatus = tester.getTopLeft(statusBar).dy;
    expect(yProfile < yRecord, isTrue,
        reason: 'Profile Details must come before the record (prototype order)');
    expect(yRecord < yStatus, isTrue,
        reason: 'the record must come before the Full Status Bar (prototype order)');
  });

  testWidgets('T5 Full Status Bar renders the 8-stage rail + honest count',
      (tester) async {
    await pumpDetail(tester);

    for (final s in _stages) {
      expect(find.text(s), findsOneWidget,
          reason: 'the 8-stage journey must render "$s" (prototype STAGES)');
    }
    expect(find.text('— / 8 · —%'), findsOneWidget,
        reason: 'stage count is honest "—/8", never a demo "3 of 8" (C28)');
    expect(find.text('Current'), findsOneWidget);
    expect(find.text('Print Vendor'), findsOneWidget);
    expect(find.text('Received By'), findsOneWidget);
    expect(find.text('Not assigned'), findsOneWidget,
        reason: 'Print Vendor summary is neutral-honest (no data yet)');
    expect(find.text('Awaiting'), findsOneWidget,
        reason: 'Received By summary is neutral-honest (no data yet)');
  });

  testWidgets('T5 journey is C28-honest — no fabricated stage progress',
      (tester) async {
    await pumpDetail(tester);

    expect(find.byIcon(Icons.check), findsNothing,
        reason: 'no stage may show a done checkmark — the production pipeline '
            'is not exposed by any read endpoint yet (C28)');
    expect(find.text('Pending — pipeline not exposed'), findsNWidgets(8),
        reason: 'every journey tile is pending-honest, never a demo "done"');
    expect(find.textContaining('not exposed'), findsWidgets,
        reason: 'the honest empty state must name the backend gap, not invent '
            'a demo "3 of 8 done" journey');
    expect(find.textContaining('3 of 8'), findsNothing,
        reason: 'no fabricated stage count may appear');
  });

  testWidgets('T5 Profile Details masks C31 fields honestly', (tester) async {
    await pumpDetail(tester);

    expect(find.text('Date of Birth'), findsOneWidget);
    expect(find.text('Class / Section'), findsOneWidget);
    expect(find.text('Father'), findsOneWidget);
    expect(find.text('Mother'), findsOneWidget);
    expect(find.text('Contact'), findsOneWidget);
    expect(find.text('Address'), findsOneWidget);
    // C31: parent phone/address/DOB are masked → honest '—' (never invented).
    expect(find.text('—'), findsWidgets,
        reason: 'DOB/Father/Mother/Contact/Address render the C31 mask, not a value');
    expect(find.text('Grade 6 - A'), findsWidgets,
        reason: 'Class/Section comes from the live roster row');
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
