import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';

/// OWNER detail drill-in (R-1/R-2): the teacher / staff / proof rows now open a
/// REAL, data-driven detail dialog built from the fields already loaded on the
/// row map — never a static placeholder and never a fabricated value (an absent
/// field renders the honest em-dash `—`).
///
/// Same recorder-mock `implements Api` pattern as [owner_bulk_proof_test.dart]:
/// a hand-rolled stub records nothing here (these are read-only dialogs) but
/// returns canned LIVE rows, and every other Api member resolves via
/// noSuchMethod.
class _RecordingApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolTeachers() async => [
        {
          'id': 't1',
          'fullName': 'Anita Sharma',
          'email': 'anita@school.edu',
          'phone': '9876500011',
          'status': 'Active',
          // role/designation intentionally absent -> dialog must show `—`.
        },
      ];

  @override
  Future<List<dynamic>> schoolStaff() async => [
        {
          'id': 's1',
          'fullName': 'Ravi Kumar',
          'role': 'Clerk',
          'phone': '9876500022',
          'status': 'Active',
        },
      ];

  @override
  Future<List<dynamic>> schoolProofs() async => [
        {
          'id': 'p1',
          'status': 'Pending',
          'remarks': 'photo mismatch',
          'student': 'Asha Rao',
          'type': 'photo_correction',
        },
      ];
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
  }

  testWidgets(
      'GAP own-detail-teacher: tapping a teacher row opens the detail dialog '
      'showing the loaded teacher name/email/phone/status', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerTeachersScreen(api: api, onAdd: () {}));

    expect(find.text('Anita Sharma'), findsOneWidget,
        reason: 'the live teacher row is rendered before the tap');

    await tester.tap(find.text('Anita Sharma'));
    await tester.pumpAndSettle();

    // The dialog shows the REAL loaded values (data-driven, not fabricated).
    expect(find.text('Anita Sharma'), findsWidgets,
        reason: 'teacher name appears in the detail dialog');
    expect(find.text('anita@school.edu'), findsOneWidget,
        reason: 'teacher email is shown from the loaded row');
    expect(find.text('9876500011'), findsOneWidget,
        reason: 'teacher phone is shown from the loaded row');
    expect(find.text('Active'), findsWidgets,
        reason: 'teacher status is shown from the loaded row');
    expect(find.text('Close'), findsOneWidget,
        reason: 'the detail dialog is open');
  });

  testWidgets(
      'GAP own-detail-teacher no-fabrication: an absent teacher field renders '
      'the honest em-dash, never a made-up value', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerTeachersScreen(api: api, onAdd: () {}));

    await tester.tap(find.text('Anita Sharma'));
    await tester.pumpAndSettle();

    // The mock teacher carries no role/designation/subject -> Role is `—`.
    expect(find.text('Role'), findsOneWidget,
        reason: 'the curated Role line is present');
    expect(find.text('—'), findsWidgets,
        reason: 'the absent role renders the em-dash placeholder, not a '
            'fabricated role value');
  });

  testWidgets(
      'GAP own-detail-staff: tapping a staff row opens the detail dialog '
      'showing the loaded staff role/phone', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerStaffScreen(api: api, onAdd: () {}));

    await tester.tap(find.text('Ravi Kumar'));
    await tester.pumpAndSettle();

    expect(find.text('Clerk'), findsOneWidget,
        reason: 'staff role is shown from the loaded row');
    expect(find.text('9876500022'), findsOneWidget,
        reason: 'staff phone is shown from the loaded row');
    expect(find.text('Ravi Kumar'), findsWidgets,
        reason: 'staff name appears in the detail dialog');
  });

  testWidgets(
      'GAP own-detail-proof: tapping a proof row BODY opens the proof detail '
      'and does NOT toggle the checkbox (selection stays empty)', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    expect(find.text('Selected: 0'), findsOneWidget,
        reason: 'selection starts empty');

    // Tap the row body (the id title), NOT the leading Checkbox.
    await tester.tap(find.text('p1'));
    await tester.pumpAndSettle();

    expect(find.text('Correction request'), findsOneWidget,
        reason: 'the proof detail dialog is open');
    expect(find.text('Asha Rao'), findsOneWidget,
        reason: 'the loaded student field is shown');
    expect(find.text('photo mismatch'), findsWidgets,
        reason: 'the loaded remarks field is shown (row subtitle + dialog)');
    expect(find.text('photo_correction'), findsOneWidget,
        reason: 'the loaded type field is shown');
    expect(find.text('Pending'), findsWidgets,
        reason: 'the loaded status is shown');

    // The row-body tap must NOT tick the checkbox / break bulk selection.
    expect(find.text('Selected: 0'), findsOneWidget,
        reason: 'drilling in must not toggle the proof selection');
    expect(find.byKey(const ValueKey('bulk-approve')), findsNothing,
        reason: 'nothing is selected, so the bulk action stays hidden');
  });
}
