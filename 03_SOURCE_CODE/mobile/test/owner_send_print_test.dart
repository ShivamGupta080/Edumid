import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// OWNER OW4 — "Send to print" (card) wiring.
///
/// The prototype shows Send Print on the card journey
/// (`owner_decoded.html:5070-5072`). Proves the button hits the REAL
/// `POST /school/students/:id/send-print` ([Api.sendForPrinting]) with the row's
/// id, and that a server failure is named — never a fake success.
class _RecordingApi implements Api {
  final List<String> sendPrintIds = [];
  bool fails = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> sendForPrinting(String studentId) async {
    sendPrintIds.add(studentId);
    if (fails) throw Exception('sendForPrinting 403 forbidden');
    return {'id': studentId, 'print_release_status': 'sent'};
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

  OwnerStudentDetailScreen screen(Api api, Map<String, dynamic> student,
          {void Function(String, String)? onBlocked}) =>
      OwnerStudentDetailScreen(
        student: student,
        api: api,
        onBack: () {},
        onBlocked: onBlocked ?? (_, __) {},
      );

  final student = <String, dynamic>{
    'id': 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
    'fullName': 'Aarav Sharma',
    'className': '10-A',
    'rollNo': '12',
  };

  testWidgets('Send to print calls the REAL POST /school/students/:id/send-print',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, screen(api, student));

    await tester.tap(find.widgetWithText(PrButton, 'Send to print'));
    await tester.pumpAndSettle();

    expect(api.sendPrintIds, ['aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee']);
    expect(find.text('Sent to print (school sign-off recorded)'), findsOneWidget);
  });

  testWidgets('Send to print failure is named, never a fake success', (tester) async {
    final api = _RecordingApi()..fails = true;
    await pump(tester, screen(api, student));

    await tester.tap(find.widgetWithText(PrButton, 'Send to print'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Send to print failed'), findsOneWidget);
    expect(find.text('Sent to print (school sign-off recorded)'), findsNothing);
  });

  testWidgets('a row with no student id never calls the endpoint', (tester) async {
    final api = _RecordingApi();
    String? blockedTitle;
    await pump(tester, screen(api, {'fullName': 'No Id'},
        onBlocked: (t, _) => blockedTitle = t));

    await tester.tap(find.widgetWithText(PrButton, 'Send to print'));
    await tester.pumpAndSettle();

    expect(api.sendPrintIds, isEmpty);
    expect(blockedTitle, 'Send to print');
  });
}
