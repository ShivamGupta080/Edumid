// T5 (per-student ID-card tracking detail) wiring regression guards.
//
//   • The prototype's STUDENT connected detail (`data-screen="student"`, T5)
//     is the per-student ID-card workflow: hero + ID-card journey rail (8
//     stages, C25/C26) + record + C24 edit. PR8 replaced the old full page
//     (`StudentDetailScreen`) with the ONE popup `StudentDetailPopup`
//     (`lib/principal/principal_extras.dart`), opened by `StudentDetailPopup
//     .show` from a tracker card tap or the `student` deep link. This suite
//     pins that the POPUP is still the complete T5: the journey section
//     renders, HONESTLY (C28 — stages 5/6 are per-batch, so no fabricated
//     done/progress), and the record + the real Edit PATCH stay intact.
//
//   • C28 honesty: the journey must NOT invent progress. Stage completion is
//     unknown for stages 5/6 (backend exposes no per-batch-per-student data)
//     → an honest N/A note naming the gap and NO check/done markers, never a
//     hardcoded "i < 3".
//
//   • Regression: the C30/C31 record (Admission No, Class, Roll, Guardian)
//     and the live Edit action (PATCH /school/students/:id) are preserved.
//
// Harness note: the popup is pumped directly (its own widget, same student
// fixture) on a tall surface so every section is laid out — the prototype
// sheet body is one scroller, and on a 1080x2400 phone the whole sheet fits.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';

class _StubApi implements Api {
  int updateCalls = 0;
  String? updatedId;
  Map<String, dynamic>? updatedBody;
  String? trackingId;

  @override
  Future<Map<String, dynamic>> studentTracking(String studentId) async {
    trackingId = studentId;
    return <String, dynamic>{'id': studentId, 'timeline': const <dynamic>[]};
  }

  @override
  Future<Map<String, dynamic>> updateStudent(
      String id, Map<String, dynamic> body) async {
    updateCalls++;
    updatedId = id;
    updatedBody = body;
    return <String, dynamic>{
      'data': <String, dynamic>{..._student(), ...body}
    };
  }

  /// OWNER RULING (PR5 R3): the shared Add/Edit builder is SERVER-FIRST — it
  /// reads `GET /school/forms/students`. Serve the fixture's fields so the
  /// edit form validates only what the row actually carries (no empty
  /// required `pphone`/`cls` blocking the PATCH; `dob` hidden because the
  /// roster projection carries no DOB → the honest C31 mask, never a fabricated
  /// value, so the DOB-mandatory gate is intentionally off).
  @override
  Future<Map<String, dynamic>> schoolFormFields(String tab) async {
    if (tab != 'students') {
      return <String, dynamic>{
        'id': '',
        'admissionMode': 'auto',
        'fields': const <dynamic>[],
        'custom': const <dynamic>[],
      };
    }
    Map<String, dynamic> f(String k, String label,
            {bool req = false, bool lock = false, bool on = true}) =>
        <String, dynamic>{
          'key': k,
          'label': label,
          'show': on,
          'required': req,
          'locked': lock,
        };
    return <String, dynamic>{
      'id': '',
      'admissionMode': 'auto',
      'fields': [
        f('admno', 'Admission Number', req: true, lock: true),
        f('name', 'Full name', req: true),
        f('gender', 'Gender'),
        f('blood', 'Blood group'),
        f('dob', 'Date of birth', on: false),
      ],
      'custom': const <dynamic>[],
    };
  }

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
  setUp(() {
    // The shared Add/Edit builder is SERVER-FIRST (PR5 R3): `_loadFs` writes
    // the device copy (FormSettingsStore.save) alongside the server read, so
    // SharedPreferences must be mocked here.
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  /// Pumps the PR8 student detail POPUP with the T5 fixture. `canEdit: true`
  /// mirrors the tracker (scope carries `student.edit`, C24), so the popup's
  /// footer shows the real Edit Profile action.
  Future<_StubApi> pumpDetail(WidgetTester tester, {_StubApi? api}) async {
    final a = api ?? _StubApi();
    // Tall surface: the sheet body is one scroller; this keeps every section
    // laid out so the prototype ORDER can be asserted on real geometry.
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Center(
          child: SizedBox(
            // Prototype `.sheet{max-width:520px}` — tracker_mobile.html:330.
            width: 520,
            height: 3400,
            child: StudentDetailPopup(
              api: a,
              student: _student(),
              canEdit: true,
            ),
          ),
        ),
      ),
    ));
    await tester.pump();
    while (tester.takeException() != null) {}
    return a;
  }

  testWidgets('T5 renders the prototype sections in order (prototype parity)',
      (tester) async {
    await pumpDetail(tester);

    final profile = find.text('Profile Details');
    final record = find.text('Student record (C30 · C31)');
    final statusBar = find.text('Full Status Bar');

    expect(profile, findsOneWidget,
        reason: 'prototype openDetail opens with Profile Details');
    expect(record, findsOneWidget,
        reason: 'the role record (recordBlock) sits after Profile Details');
    expect(statusBar, findsOneWidget,
        reason: 'the Full Status Bar (trackBlock) is the tracking core of T5');

    // The old page's "Quick links" list is gone with the page: in the popup
    // the C24 Edit action lives in `.sheet-foot` (Edit Profile) next to the
    // real Send for Print release — the same action surface, one level down.
    // NB: the footer actions are `OutlinedButton.icon` / `FilledButton.icon`,
    // whose runtime types are private subclasses — `find.byType(OutlinedButton)`
    // matches exact types only, so assert on the labels instead.
    expect(find.text('Edit Profile'), findsOneWidget,
        reason: 'the C24 Edit action surface is preserved (sheet footer)');
    expect(find.text('Send for Print'), findsOneWidget,
        reason: 'the real POST /send-print release sits next to Edit');

    // Section order must match the prototype: Profile → record → Status Bar.
    final yProfile = tester.getTopLeft(profile).dy;
    final yRecord = tester.getTopLeft(record).dy;
    final yStatus = tester.getTopLeft(statusBar).dy;
    expect(yProfile < yRecord, isTrue,
        reason: 'Profile Details must come before the record (prototype order)');
    expect(yRecord < yStatus, isTrue,
        reason: 'the record must come before the Full Status Bar (prototype order)');
  });

  testWidgets('T5 Full Status Bar renders the 8-stage rail + derived count',
      (tester) async {
    final api = await pumpDetail(tester);

    for (final s in _stages) {
      expect(find.text(s), findsOneWidget,
          reason: 'the 8-stage journey must render "$s" (prototype STAGES)');
    }
    // No cardStage flags on this roster row → derived stage 1, honest 13%.
    expect(find.text('1 / 8 · 13%'), findsOneWidget,
        reason: 'stage count derives from the real cardStage flags (C28), '
            'never a demo "3 of 8"');
    expect(find.text('Current'), findsOneWidget);
    // Head status pill + the Current summary cell both carry the derived
    // status — two honest renderings of the same real state.
    expect(find.text('INCOMPLETE'), findsNWidgets(2),
        reason: 'Current summary is the derived status, never a fabricated one');
    expect(find.text('Print Vendor'), findsOneWidget);
    expect(find.text('Received By'), findsOneWidget);
    // The popup renders the neutral C28 dash for an unassigned vendor (the
    // deleted page's "Not assigned" wording is gone with it) — never a name.
    expect(find.text('Not assigned'), findsNothing,
        reason: 'popup keeps the C28-neutral vendor cell, not old page copy');
    expect(find.text('—'), findsWidgets,
        reason: 'Print Vendor summary is neutral-honest (no per-student source)');
    expect(find.text('Awaiting'), findsOneWidget,
        reason: 'Received By summary is neutral-honest (not yet received)');
    expect(find.text('Journey timeline (G3)'), findsOneWidget,
        reason: 'the G3 real tracking timeline section renders');
    // G3: the real per-student tracking endpoint is read for THIS student.
    expect(api.trackingId, 'stu-1',
        reason: 'the popup reads GET /school/students/:id/tracking for stu-1');
  });

  testWidgets('T5 journey is C28-honest — derived, no fabricated stage progress',
      (tester) async {
    await pumpDetail(tester);

    // Stages 5/6 are per-batch (no per-student source) → honest N/A.
    expect(find.text('Per-batch — no per-student source (C28)'), findsNWidgets(2),
        reason: 'Printing & Dispatch must show N/A, never done/pending');
    // Stage 1 (Data) proven → done; stage 2 is the next real step → current.
    expect(find.text('✓'), findsOneWidget);
    expect(find.text('…'), findsOneWidget);
    expect(find.byIcon(Icons.check), findsNothing,
        reason: 'no stage may show a Material check icon — markers are the '
            'derived journey, and stages 5/6 are never done (C28)');
    expect(find.textContaining('3 of 8'), findsNothing,
        reason: 'no fabricated stage count may appear');
    expect(find.text('Delivery'), findsNothing,
        reason: 'Delivered and Received stay DISTINCT (G2) — never merged');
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

  testWidgets('T5 keeps the C30/C31 record + live Edit PATCH (no regression)',
      (tester) async {
    final api = await pumpDetail(tester);

    expect(find.text('Student record (C30 · C31)'), findsOneWidget);
    expect(find.text('ADM-2024-0871'), findsWidgets,
        reason: 'the live admission no. from the roster row renders (record)');
    expect(find.text('Rakesh Sharma'), findsWidgets,
        reason: 'the guardian field renders');
    final edit = find.text('Edit Profile');
    expect(edit, findsOneWidget,
        reason: 'the C24 edit action stays wired (PATCH /school/students/:id)');

    // The action is REAL: the footer button opens the SAME shared Add/Edit
    // builder in edit mode (owner rule 4), whose primary button is "Update
    // student" and issues the PATCH for THIS student (admissionNo never sent).
    await tester.tap(edit);
    await tester.pumpAndSettle();
    expect(find.text('Update student'), findsOneWidget,
        reason: 'the shared edit form opens from the popup footer');
    await tester.tap(find.text('Update student'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.updateCalls, 1);
    expect(api.updatedId, 'stu-1');
    expect(api.updatedBody?['fullName'], 'Aarav Sharma');
    expect(api.updatedBody?['admissionNo'], isNull,
        reason: 'C24: admission no is never editable, so it is never sent');
  });
}
