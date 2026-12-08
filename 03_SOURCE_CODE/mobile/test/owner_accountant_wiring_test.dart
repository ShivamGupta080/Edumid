import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/accountant/accountant_screens.dart';
import 'package:edumid_app/owner/owner_screens.dart';

/// §23.9 wiring regression guards for the Accountant + Owner dead/missing
/// controls (same recorder-mock pattern as teacher_wiring_test.dart).
///
/// 1. `acc-change-pass` — Accountant profile 'Change password'
///    -> [Api.changePassword] (POST /auth/change-password).
/// 2. `own-change-pass` — Owner profile 'Change password'
///    -> [Api.changePassword] (POST /auth/change-password).
/// 3. `own-report-export` — Owner reports 'Export' chip
///    -> [Api.exportSchoolReportsCsv] (GET /school/reports/export?format=csv).
///
/// Every test asserts the REAL api method was invoked with the real payload —
/// no fake success is rendered anywhere. A hand-rolled `implements Api` stub
/// (no mocktail dep) records the calls; every other Api member resolves via
/// noSuchMethod.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<Map<String, dynamic>> bodies = [];

  /// What [changePassword] resolves to: `null` = server accepted, a String =
  /// the server's error message.
  String? changePasswordResult;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<String?> changePassword(
      String currentPassword, String newPassword) async {
    calls.add('changePassword');
    bodies.add({'currentPassword': currentPassword, 'newPassword': newPassword});
    return changePasswordResult;
  }

  @override
  Future<String> exportSchoolReportsCsv() async {
    calls.add('exportSchoolReportsCsv');
    return 'class,section,photos,verification\n1,A,10,Complete\n';
  }

  // The Owner reports screen loads group breakdowns first; return one real
  // group (flat groupKey -> rows) so the header (and its Export chip) renders.
  @override
  Future<Map<String, dynamic>> schoolReports() async {
    calls.add('schoolReports');
    return {
      'student': [
        {'className': 'Class 10-A', 'count': 30},
      ],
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

  /// Fill the three change-password fields and submit.
  Future<void> fillAndSubmit(WidgetTester tester,
      {String current = 'OldPass1234',
      String next = 'NewPass12345',
      String confirm = 'NewPass12345'}) async {
    await tester.enterText(
        find.widgetWithText(TextField, 'Current password'), current);
    await tester.enterText(
        find.widgetWithText(TextField, 'New password'), next);
    await tester.enterText(
        find.widgetWithText(TextField, 'Confirm new password'), confirm);
    await tester.tap(find.text('Update password'));
    await tester.pumpAndSettle();
  }

  testWidgets(
      'GAP acc-change-pass: Accountant Change password calls '
      'Api.changePassword (POST /auth/change-password) with current+new and '
      'shows a real success SnackBar', (tester) async {
    final api = _RecordingApi();
    await pump(
        tester,
        AccountantProfileScreen(
            api: api, onBlocked: (_, __) {}));

    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();
    expect(find.text('Update password'), findsOneWidget,
        reason: 'the change-password dialog must open');

    await fillAndSubmit(tester);

    expect(api.calls, contains('changePassword'),
        reason: 'Update password must hit the real changePassword endpoint');
    expect(api.bodies.last['currentPassword'], 'OldPass1234');
    expect(api.bodies.last['newPassword'], 'NewPass12345');
    expect(find.textContaining('Password updated'), findsOneWidget,
        reason: 'success must be a real post-change confirmation');
  });

  testWidgets(
      'GAP acc-change-pass validation: a short/mismatched new password shows '
      'inline errors and never calls changePassword', (tester) async {
    final api = _RecordingApi();
    await pump(
        tester,
        AccountantProfileScreen(
            api: api, onBlocked: (_, __) {}));

    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();
    await fillAndSubmit(tester,
        current: '', next: 'short', confirm: 'other');

    expect(api.calls, isNot(contains('changePassword')),
        reason: 'invalid input must be rejected client-side before any call');
    expect(find.textContaining('at least 10 characters'), findsOneWidget);
    expect(find.textContaining('do not match'), findsOneWidget);
  });

  testWidgets(
      'GAP own-change-pass: Owner Change password calls Api.changePassword '
      '(POST /auth/change-password) and shows a real success SnackBar',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProfileScreen(api: api));

    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();
    expect(find.text('Update password'), findsOneWidget,
        reason: 'the change-password dialog must open');

    await fillAndSubmit(tester);

    expect(api.calls, contains('changePassword'),
        reason: 'Update password must hit the real changePassword endpoint');
    expect(api.bodies.last['currentPassword'], 'OldPass1234');
    expect(api.bodies.last['newPassword'], 'NewPass12345');
    expect(find.textContaining('Password updated'), findsOneWidget,
        reason: 'success must be a real post-change confirmation');
  });

  testWidgets(
      'GAP own-change-pass failure: a server rejection keeps the dialog open '
      'and surfaces the returned error', (tester) async {
    final api = _RecordingApi()..changePasswordResult = 'Wrong current password';
    await pump(tester, OwnerProfileScreen(api: api));

    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();
    await fillAndSubmit(tester);

    expect(api.calls, contains('changePassword'));
    expect(find.textContaining('Wrong current password'), findsOneWidget,
        reason: 'the server error must be shown, not a fake success');
    expect(find.text('Update password'), findsOneWidget,
        reason: 'the dialog stays open on failure');
  });

  testWidgets(
      'GAP own-report-export: Export calls Api.exportSchoolReportsCsv '
      '(GET /school/reports/export?format=csv) and reports the real export',
      (tester) async {
    // Capture the clipboard so we can prove the server's real CSV is what the
    // owner receives (never fabricated data).
    String? clip;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        clip = (call.arguments as Map)['text'] as String?;
      }
      return null;
    });
    final api = _RecordingApi();
    await pump(tester, OwnerReportsScreen(api: api));

    await tester.tap(find.text('Export'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('exportSchoolReportsCsv'),
        reason: 'Export must call the real export endpoint');
    expect(find.textContaining('Report exported'), findsOneWidget,
        reason: 'the owner must be told the real export happened');
    expect(clip, 'class,section,photos,verification\n1,A,10,Complete\n',
        reason: 'the clipboard must hold the server CSV, not fake data');
  });
}
