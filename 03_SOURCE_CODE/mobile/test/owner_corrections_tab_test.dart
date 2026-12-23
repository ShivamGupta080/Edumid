import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// OWNER OW5 — Attendance → Corrections tab (prototype `owner_decoded.html:5176-5201`).
/// Proves the tab reads the live `GET /corrections` ledger and that the two
/// actions hit the REAL `POST /corrections/:id/sign-off` (Authorize override)
/// and `POST /corrections/:id/reject` — never a fake success.
class _FakeApi implements Api {
  final List<Map<String, dynamic>> corrections;
  final List<String> signedOff = [];
  final List<String> rejected = [];
  bool failSignOff = false;

  _FakeApi(this.corrections);

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> q) async => {
        'classes': <dynamic>[],
      };

  @override
  Future<List<dynamic>> schoolCorrections({String? status}) async => corrections;

  @override
  Future<Map<String, dynamic>> signOffCorrection(String id) async {
    if (failSignOff) throw Exception('signOffCorrection 403 SIGN_OFF_NOT_PERMITTED');
    signedOff.add(id);
    return {'id': id, 'status': 'signed_off'};
  }

  @override
  Future<Map<String, dynamic>> rejectCorrection(String id, String reason) async {
    rejected.add(id);
    return {'id': id, 'status': 'rejected'};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Api api) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(body: OwnerAttendanceScreen(api: api, onOpen: (_) {})),
    ));
    await tester.pumpAndSettle();
  }

  final rows = <Map<String, dynamic>>[
    {'id': 'c1', 'student_name': 'Aarav', 'status': 'pending', 'field': 'attendance'},
    {'id': 'c2', 'student_name': 'Meera', 'status': 'signed_off', 'field': 'attendance'},
  ];

  testWidgets('Corrections tab reads GET /corrections and shows pending + resolved rows',
      (tester) async {
    await pump(tester, _FakeApi(rows));
    await tester.tap(find.widgetWithText(ChoiceChip, 'Corrections'));
    await tester.pumpAndSettle();

    expect(find.text('Aarav'), findsOneWidget);
    expect(find.text('Meera'), findsOneWidget);
    expect(find.textContaining('2 rows'), findsOneWidget);
    // only the pending row shows actions
    expect(find.widgetWithText(PrButton, 'Authorize override'), findsOneWidget);
  });

  testWidgets('Authorize override calls POST /corrections/:id/sign-off', (tester) async {
    final api = _FakeApi(rows);
    await pump(tester, api);
    await tester.tap(find.widgetWithText(ChoiceChip, 'Corrections'));
    await tester.pumpAndSettle();

    await tester.tap(find.widgetWithText(PrButton, 'Authorize override'));
    await tester.pumpAndSettle();

    expect(api.signedOff, ['c1']);
    expect(find.textContaining('signed off'), findsOneWidget);
  });

  testWidgets('Authorize failure is named, never a fake success', (tester) async {
    final api = _FakeApi(rows)..failSignOff = true;
    await pump(tester, api);
    await tester.tap(find.widgetWithText(ChoiceChip, 'Corrections'));
    await tester.pumpAndSettle();

    await tester.tap(find.widgetWithText(PrButton, 'Authorize override'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Authorize failed'), findsOneWidget);
    expect(api.signedOff, isEmpty);
  });

  testWidgets('Reject asks for a reason then POSTs /corrections/:id/reject', (tester) async {
    final api = _FakeApi(rows);
    await pump(tester, api);
    await tester.tap(find.widgetWithText(ChoiceChip, 'Corrections'));
    await tester.pumpAndSettle();

    await tester.tap(find.widgetWithText(PrButton, 'Reject'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'wrong class');
    await tester.tap(find.widgetWithText(TextButton, 'Reject'));
    await tester.pumpAndSettle();

    expect(api.rejected, ['c1']);
  });
}
