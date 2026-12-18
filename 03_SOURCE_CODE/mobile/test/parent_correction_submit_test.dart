import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_data.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';

/// §21.4 parent correction-SUBMIT (mobile half). The parent taps
/// 'Submit correction request' on the Correction Request screen and the
/// screen POSTs to the live [Api.raiseCorrection] with `raised_by_role:
/// 'parent'`.
///
/// GOTCHA this wiring must avoid: [Api.raiseCorrection] hardcodes
/// `raised_by_role: 'student'`, but the server default (corrections.service)
/// is `'parent'` — the D8 on/off gate reads `dto.raised_by_role ?? 'parent'`,
/// so a parent submit MUST send `'parent'` explicitly or the gate checks the
/// WRONG channel setting (studentCorrection instead of parentCorrection).
///
/// Backend contract (verified): `CreateCorrectionDto.field` is a free
/// `@IsString() @IsNotEmpty()` — NO recognized-set enforcement — so the
/// parent's prototype categories are wire-valid. The 5 categories with a
/// clear on-record key map to that key (full_name / class_section /
/// date_of_birth / blood_group / guardian_name, matching the D-40 student
/// flow); the other 6 send the label verbatim (the backend accepts any
/// non-empty string).
///
/// Honesty rules asserted here:
///   • a successful POST shows a success snackbar and refreshes the live
///     corrections list (GET /parent/corrections);
///   • an empty 'Correct Information' blocks the POST (no fabricated
///     request);
///   • a server error surfaces the server message in a snackbar — never a
///     fabricated success.
class _FakeApi implements Api {
  final List<String> calls = [];
  final List<Map<String, dynamic>> raiseCalls = [];
  bool failRaise = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Rakesh Realname',
          'role': 'parent',
          'clientId': 'c-1',
        },
      };

  @override
  Future<List<dynamic>> parentWards() async => [
        {
          'id': 'ward-uuid-1',
          'full_name': 'Aarav Sharma',
          'class_name': 'Class 10-A',
          'admission_no': 'ADM-2024-0871',
          'roll_no': '10A-23',
          'status': 'active',
          'class_id': 'cls-1',
        },
      ];

  @override
  Future<List<dynamic>> parentCorrections() async {
    calls.add('parentCorrections');
    return const [];
  }

  @override
  Future<Map<String, dynamic>> raiseCorrection({
    required String studentId,
    required String field,
    String? oldValue,
    String? newValue,
    String? note,
    String? raisedByRole = 'student',
    String? faultParty,
  }) async {
    calls.add('raiseCorrection');
    raiseCalls.add({
      'studentId': studentId,
      'field': field,
      'oldValue': oldValue,
      'newValue': newValue,
      'note': note,
      'raisedByRole': raisedByRole,
    });
    if (failRaise) throw Exception('corrections 403 CORRECTION_DISABLED');
    return {'id': 'cr-1', 'status': 'pending'};
  }
}

void _noop(String _) {}
void _noop2(String _, String __) {}

Future<ParWard> _pump(WidgetTester tester, _FakeApi api,
    ParLiveController c) async {
  final ward = liveParWard(c, {
    'id': 'ward-uuid-1',
    'full_name': 'Aarav Sharma',
    'class_name': 'Class 10-A',
    'admission_no': 'ADM-2024-0871',
    'roll_no': '10A-23',
  });
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(
      home: Scaffold(
          body: ParentCorrectionScreen(
    ward: ward,
    actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
    live: c,
    api: api,
  ))));
  await tester.pumpAndSettle();
  return ward;
}

void main() {
  testWidgets('SUBMIT posts to raiseCorrection with raisedByRole=parent, the '
      'on-record field key, and the entered values; shows success + refreshes '
      'the live corrections list', (tester) async {
    final api = _FakeApi();
    final c = ParLiveController(api);
    await _pump(tester, api, c);

    // Default category is 'Student Name' → the on-record key 'full_name'.
    await tester.enterText(
        find.widgetWithText(TextField, 'Incorrect Information'), 'O+');
    await tester.enterText(
        find.widgetWithText(TextField, 'Correct Information'), 'B+');
    await tester.enterText(
        find.widgetWithText(TextField, 'Correction Description'),
        'Blood group is wrong on the card');

    await tester.tap(find.text('Submit correction request'));
    await tester.pumpAndSettle();

    expect(api.raiseCalls.length, 1, reason: 'exactly one POST must be made');
    final call = api.raiseCalls.first;
    expect(call['studentId'], 'ward-uuid-1',
        reason: 'the ward id is the student_id');
    expect(call['field'], 'full_name',
        reason: "the prototype category must map to the on-record field key");
    expect(call['oldValue'], 'O+');
    expect(call['newValue'], 'B+');
    expect(call['note'], 'Blood group is wrong on the card');
    expect(call['raisedByRole'], 'parent',
        reason: 'a parent submit MUST send raised_by_role=parent (the server '
            "default is 'parent', and raiseCorrection hardcodes 'student')");

    expect(
        find.text('Correction request submitted — the school will review it.'),
        findsOneWidget,
        reason: 'a successful POST must show a success snackbar');
    // The live corrections list is refreshed (GET /parent/corrections).
    expect(api.calls.where((x) => x == 'parentCorrections').length, 1,
        reason: 'the live corrections list must be refreshed after a submit');
  });

  testWidgets('CATEGORY dropdown selects a category and maps it to its '
      'on-record field key (Blood Group → blood_group)', (tester) async {
    final api = _FakeApi();
    final c = ParLiveController(api);
    await _pump(tester, api, c);

    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Blood Group').last);
    await tester.pumpAndSettle();

    await tester.enterText(
        find.widgetWithText(TextField, 'Correct Information'), 'B+');
    await tester.tap(find.text('Submit correction request'));
    await tester.pumpAndSettle();

    expect(api.raiseCalls.length, 1);
    expect(api.raiseCalls.first['field'], 'blood_group',
        reason: "'Blood Group' maps to the on-record key 'blood_group'");
  });

  testWidgets('SUBMIT with an empty Correct Information blocks the POST and '
      'shows a validation message (never a fabricated request)',
      (tester) async {
    final api = _FakeApi();
    final c = ParLiveController(api);
    await _pump(tester, api, c);

    await tester.tap(find.text('Submit correction request'));
    await tester.pumpAndSettle();

    expect(api.raiseCalls, isEmpty,
        reason: 'no POST without a corrected value');
    expect(find.text('Enter what the correct value should be.'), findsOneWidget);
    expect(find.text('Correction request submitted — the school will review it.'),
        findsNothing);
  });

  testWidgets('SUBMIT on a server error surfaces the server message in a '
      'snackbar — never a fabricated success', (tester) async {
    final api = _FakeApi()..failRaise = true;
    final c = ParLiveController(api);
    await _pump(tester, api, c);

    await tester.enterText(
        find.widgetWithText(TextField, 'Correct Information'), 'B+');
    await tester.tap(find.text('Submit correction request'));
    await tester.pumpAndSettle();

    expect(api.raiseCalls.length, 1, reason: 'the POST was attempted');
    expect(find.text('Correction request submitted — the school will review it.'),
        findsNothing,
        reason: 'no fabricated success on a server error');
    expect(find.textContaining('Could not submit'), findsOneWidget,
        reason: 'the server message must surface in a snackbar');
  });
}
