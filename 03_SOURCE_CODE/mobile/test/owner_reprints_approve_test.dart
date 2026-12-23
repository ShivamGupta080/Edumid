import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// OWNER reprints approval wiring (C25 / C1=A stage 1, prototype
/// `owner_decoded.html:5438-5482` — Approve / Reject / Approve all).
///
/// Proves the buttons hit the REAL endpoints — `POST /reprint/:id/school-approve`
/// (schoolApproveReprint) and `POST /reprint/:id/cancel` (cancelReprint) — never
/// a fake success. Same recorder-mock `implements Api` pattern as
/// [owner_bulk_proof_test.dart].
class _RecordingApi implements Api {
  final List<String> approveIds = [];
  final List<String> cancelIds = [];
  final List<String> cancelReasons = [];
  int listCalls = 0;
  bool approveFails = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> reprintRequests() async {
    listCalls++;
    return [
      {'id': '11111111-1111-1111-1111-111111111111', 'status': 'pending', 'student_name': 'Aarav', 'reason': 'photo mismatch', 'quantity': 1},
      {'id': '22222222-2222-2222-2222-222222222222', 'status': 'pending', 'student_name': 'Diya', 'reason': 'name spelling', 'quantity': 1},
      {'id': '33333333-3333-3333-3333-333333333333', 'status': 'approved', 'student_name': 'Kabir', 'reason': 'old', 'quantity': 1},
    ];
  }

  @override
  Future<Map<String, dynamic>> schoolApproveReprint(String id, {String? note}) async {
    approveIds.add(id);
    if (approveFails) throw Exception('schoolApproveReprint 403 forbidden');
    return {'id': id, 'status': 'approved'};
  }

  @override
  Future<Map<String, dynamic>> cancelReprint(String id, {String? reason}) async {
    cancelIds.add(id);
    cancelReasons.add(reason ?? '');
    return {'id': id, 'status': 'cancelled'};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
  }

  OwnerReprintsScreen screen(Api api) =>
      OwnerReprintsScreen(api: api, onBlocked: (_, __) {});

  testWidgets('reprints: pending rows expose Approve + Reject (C25), approved row does not',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, screen(api));

    // Two pending rows → two Approve buttons; the approved row adds none.
    expect(find.widgetWithText(PrButton, 'Approve'), findsNWidgets(2));
    expect(find.widgetWithText(PrButton, 'Reject'), findsNWidgets(2));
    expect(find.widgetWithText(PrButton, 'Approve all'), findsOneWidget);
  });

  testWidgets('Approve calls the REAL POST /reprint/:id/school-approve with the row id',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, screen(api));

    await tester.tap(find.widgetWithText(PrButton, 'Approve').first);
    await tester.pumpAndSettle();

    expect(api.approveIds, ['11111111-1111-1111-1111-111111111111']);
    expect(find.text('Reprint approved (school sign-off)'), findsOneWidget);
  });

  testWidgets('Approve all loops the real sign-off over every awaiting reprint',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, screen(api));

    await tester.tap(find.widgetWithText(PrButton, 'Approve all'));
    await tester.pumpAndSettle();

    expect(api.approveIds.toSet(), {
      '11111111-1111-1111-1111-111111111111',
      '22222222-2222-2222-2222-222222222222',
    });
    expect(find.text('Approved 2 reprints (school sign-off)'), findsOneWidget);
  });

  testWidgets('Reject collects a reason then calls the REAL POST /reprint/:id/cancel',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, screen(api));

    await tester.tap(find.widgetWithText(PrButton, 'Reject').first);
    await tester.pumpAndSettle();

    // Dialog is up; enter a reason and confirm via the dialog's FilledButton.
    await tester.enterText(find.byType(TextField), 'Not a genuine reprint');
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton, 'Reject'));
    await tester.pumpAndSettle();

    expect(api.cancelIds, ['11111111-1111-1111-1111-111111111111']);
    expect(api.cancelReasons, ['Not a genuine reprint']);
    expect(find.text('Reprint rejected'), findsOneWidget);
  });

  testWidgets('Approve failure is named, never a fake success', (tester) async {
    final api = _RecordingApi()..approveFails = true;
    await pump(tester, screen(api));

    await tester.tap(find.widgetWithText(PrButton, 'Approve').first);
    await tester.pumpAndSettle();

    expect(find.textContaining('Approve failed'), findsOneWidget);
    expect(find.text('Reprint approved (school sign-off)'), findsNothing);
  });
}
