import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_ops.dart';

/// §23.9 wiring regression guards for the four teacher dead/missing controls:
///
/// 1. `nt-publish`   — Notice screen 'Post notice'  -> [Api.createNotice]
///                     (POST /school/notices)
/// 2. `sms-send`     — SMS screen 'Send SMS'        -> HONEST-BLOCK
///                     (no SMS endpoint for teacher scope; C55 gates sms to
///                     otp/security/urgent-approval/delivery events only)
/// 3. `qr-scan`      — QR screen 'Start scan'       -> [Api.gateScan]
///                     (POST /staff/gate-scan — server-side record resolve)
/// 4. `report-export`— Reports screen 'Export CSV'  -> [Api.exportSchoolReportsCsv]
///                     (GET /school/reports/export?format=csv)
///
/// Every test asserts the REAL api method was invoked with the real payload —
/// no fake success is rendered anywhere. A hand-rolled `implements Api` stub
/// (no mocktail dep, same pattern as teacher_home_fidelity_test.dart) records
/// the calls; every other Api member resolves via noSuchMethod.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<Map<String, dynamic>> bodies = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) async {
    calls.add('createNotice');
    bodies.add(body);
    return {
      'data': {'id': 'n-1', 'title': body['title'], 'createdAt': '2026-01-01'}
    };
  }

  @override
  Future<String> exportSchoolReportsCsv() async {
    calls.add('exportSchoolReportsCsv');
    return 'class,section,photos,verification\n1,A,10,Complete\n';
  }

  @override
  Future<Map<String, dynamic>> gateScan(Map<String, dynamic> body) async {
    calls.add('gateScan');
    bodies.add(body);
    return {
      'data': {
        'studentId': 's-1',
        'studentName': 'Asha Kumar',
        'admissionNo': 'ADM-007',
        'direction': 'in',
      }
    };
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets(
      'GAP nt-publish: Post notice calls Api.createNotice (POST /school/notices) '
      'with the composed title/body and shows a real success SnackBar',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherNoticeNewScreen(api: api));

    await tester.enterText(
        find.widgetWithText(TextField, 'Notice title'), 'PTM on Friday');
    await tester.enterText(
        find.widgetWithText(TextField, 'Notice body'), 'Hall A, 10am.');
    await tester.tap(find.text('Post notice'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('createNotice'),
        reason: 'Post notice must hit the real createNotice endpoint');
    expect(api.bodies.last['title'], 'PTM on Friday');
    expect(api.bodies.last['body'], 'Hall A, 10am.');
    expect(find.text('Notice posted to your school'), findsOneWidget,
        reason: 'success must be a real post-publish confirmation');
  });

  testWidgets(
      'GAP sms-send: Send SMS is an HONEST-BLOCK — it shows the explicit '
      'no-SMS-endpoint reason and never calls a send api', (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherSmsSendScreen(api: api));

    await tester.tap(find.text('Send SMS').last);
    await tester.pumpAndSettle();

    expect(find.text('Send SMS'), findsWidgets);
    expect(find.textContaining('No SMS endpoint exists for the teacher scope'),
        findsOneWidget,
        reason: 'the honest reason must be shown, not a silent no-op');
    expect(api.calls, isEmpty,
        reason: 'no SMS send api exists — nothing may be invoked');
  });

  testWidgets(
      'GAP qr-scan: Start scan resolves server-side via Api.gateScan '
      '(POST /staff/gate-scan) and shows the backend verdict', (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherQrScanScreen(api: api));

    await tester.tap(find.text('Start scan'));
    await tester.pumpAndSettle();
    expect(find.text('Verify ID-card QR'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'signed-qr-token-123');
    await tester.tap(find.text('Verify token'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('gateScan'),
        reason: 'Start scan must resolve the record server-side');
    expect(api.bodies.last['qr_token'], 'signed-qr-token-123');
    expect(find.textContaining('Asha Kumar'), findsOneWidget,
        reason: 'the real server resolve result must be shown');
  });

  testWidgets(
      'GAP report-export: Export CSV calls Api.exportSchoolReportsCsv '
      '(GET /school/reports/export?format=csv) and reports the real export',
      (tester) async {
    // Capture the clipboard so we can prove the server's real CSV is what the
    // teacher receives (never fabricated data).
    String? clip;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        clip = (call.arguments as Map)['text'] as String?;
      }
      return null;
    });
    final api = _RecordingApi();
    await pump(tester, TeacherReportsScreen(api: api));

    await tester.tap(find.text('Export CSV').last);
    await tester.pumpAndSettle();

    expect(api.calls, contains('exportSchoolReportsCsv'),
        reason: 'Export CSV must call the real export endpoint');
    // The export really ran: the server's CSV is reported (with its real
    // length) and handed to the user via the clipboard — never fabricated.
    expect(find.textContaining('Report exported'), findsOneWidget,
        reason: 'the teacher must be told the real export happened');
    expect(clip, 'class,section,photos,verification\n1,A,10,Complete\n',
        reason: 'the clipboard must hold the server CSV, not fake data');
  });
}
