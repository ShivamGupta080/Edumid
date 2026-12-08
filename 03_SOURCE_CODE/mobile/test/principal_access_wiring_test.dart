import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_access.dart';

/// §23.9 wiring regression guards for the Principal ACCESS-GOVERNANCE screen
/// (same recorder-mock pattern as teacher_wiring_test.dart /
/// owner_accountant_wiring_test.dart).
///
/// The Users tab is now LIVE against the access-governance backend (7590f7c):
///   GET  /school/access                     -> [Api.listAccess]
///   POST /school/access/:uid/restrict       -> [Api.restrictUser]   (reason req.)
///   POST /school/access/:uid/deactivate     -> [Api.deactivateUser] (reason opt.)
///   POST /school/access/:uid/force-logout   -> [Api.forceLogoutUser]
///   POST /school/access/:uid/activate       -> [Api.activateUser]
///
/// The RBAC / ABAC toggles stay HONEST-BLOCKED: per-user access-state is live,
/// but editing the RBAC/ABAC POLICY needs a platform-scope admin module that is
/// not built. The stale P-151 'no backend access module exists yet' text is
/// asserted GONE.
///
/// A hand-rolled `implements Api` stub (no mocktail dep) records the calls;
/// every other Api member resolves via noSuchMethod.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<String> ids = [];
  final List<String?> reasons = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> listAccess() async {
    calls.add('listAccess');
    return const [
      {
        'user_id': 'u-1',
        'full_name': 'Anita Desai',
        'email': 'anita@campus.edu',
        'role_key': 'teacher',
        'status': 'active',
        'active_sessions': 2,
      },
      {
        'user_id': 'u-2',
        'full_name': 'Geeta Sharma',
        'email': 'geeta@campus.edu',
        'role_key': 'staff',
        'status': 'deactivated',
        'active_sessions': 0,
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> restrictUser(String userId, String reason) async {
    calls.add('restrictUser');
    ids.add(userId);
    reasons.add(reason);
    return {'user_id': userId, 'status': 'restricted', 'sessions_revoked': 2};
  }

  @override
  Future<Map<String, dynamic>> deactivateUser(
      String userId, String? reason) async {
    calls.add('deactivateUser');
    ids.add(userId);
    reasons.add(reason);
    return {'user_id': userId, 'status': 'deactivated', 'sessions_revoked': 2};
  }

  @override
  Future<Map<String, dynamic>> forceLogoutUser(
      String userId, String? reason) async {
    calls.add('forceLogoutUser');
    ids.add(userId);
    reasons.add(reason);
    return {'user_id': userId, 'status': 'active', 'sessions_revoked': 2};
  }

  @override
  Future<Map<String, dynamic>> activateUser(
      String userId, String? reason) async {
    calls.add('activateUser');
    ids.add(userId);
    reasons.add(reason);
    return {'user_id': userId, 'status': 'active'};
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

  /// The reason field inside the open access dialog.
  Finder dialogReasonField() => find.descendant(
      of: find.byType(AlertDialog), matching: find.byType(TextField));

  testWidgets(
      'access-load: AccessScreen calls Api.listAccess on load and renders the '
      'returned user rows (name, role, active sessions)', (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    expect(api.calls, contains('listAccess'),
        reason: 'the Users tab must load live access-state from /school/access');
    expect(find.text('Anita Desai'), findsOneWidget,
        reason: 'the live roster rows must render, not the old static sample');
    expect(find.text('Geeta Sharma'), findsOneWidget);
    expect(find.text('Teacher · ID u-1'), findsOneWidget,
        reason: 'the backend role_key + user_id must be shown');
    expect(find.text('2 active sessions'), findsOneWidget);
  });

  testWidgets(
      'access-restrict: Restrict opens the reason dialog, an empty reason is '
      'blocked, and a valid reason calls Api.restrictUser(uid, reason) + a '
      'success SnackBar', (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    await tester.tap(find.text('Restrict'));
    await tester.pumpAndSettle();
    expect(find.text('Restrict user'), findsWidgets,
        reason: 'the audited-reason dialog must open');

    // Empty reason is rejected client-side (C37) — no call is made.
    await tester.tap(find.widgetWithText(FilledButton, 'Restrict user'));
    await tester.pumpAndSettle();
    expect(find.text('A reason is required.'), findsOneWidget,
        reason: 'restrict requires a non-empty reason');
    expect(api.calls, isNot(contains('restrictUser')),
        reason: 'an empty reason must never reach the endpoint');

    // A real reason is sent to the real endpoint.
    await tester.enterText(dialogReasonField(), 'Shared credential');
    await tester.tap(find.widgetWithText(FilledButton, 'Restrict user'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('restrictUser'),
        reason: 'a valid reason must hit POST /school/access/:uid/restrict');
    expect(api.ids.last, 'u-1');
    expect(api.reasons.last, 'Shared credential');
    expect(find.text('User restricted · sessions revoked'), findsOneWidget,
        reason: 'success must be a real post-restrict confirmation');
  });

  testWidgets(
      'access-deactivate: Deactivate calls Api.deactivateUser for the right '
      'user and shows a real success SnackBar', (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    await tester.tap(find.text('Deactivate'));
    await tester.pumpAndSettle();
    // Optional reason — submit immediately.
    await tester.tap(find.widgetWithText(FilledButton, 'Deactivate user'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('deactivateUser'),
        reason: 'Deactivate must hit POST /school/access/:uid/deactivate');
    expect(api.ids.last, 'u-1');
    expect(find.text('User deactivated · sessions revoked'), findsOneWidget,
        reason: 'success must be a real post-deactivate confirmation');
  });

  testWidgets(
      'access-force-logout: Force sign-out calls Api.forceLogoutUser for the '
      'right user and shows a real success SnackBar', (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    await tester.tap(find.text('Force sign-out').first);
    await tester.pumpAndSettle();

    expect(api.calls, contains('forceLogoutUser'),
        reason: 'Force sign-out must hit POST /school/access/:uid/force-logout');
    expect(api.ids.last, 'u-1');
    expect(find.text('Signed out · sessions revoked'), findsOneWidget,
        reason: 'success must be a real post-sign-out confirmation');
  });

  testWidgets(
      'access-activate: Activate (offered only for a non-active user) calls '
      'Api.activateUser and shows a real success SnackBar', (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    // u-2 is deactivated -> it offers Activate; u-1 (active) does not.
    expect(find.text('Activate'), findsOneWidget);
    await tester.tap(find.text('Activate'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('activateUser'),
        reason: 'Activate must hit POST /school/access/:uid/activate');
    expect(api.ids.last, 'u-2');
    expect(find.text('User activated'), findsOneWidget,
        reason: 'success must be a real post-activate confirmation');
  });

  testWidgets(
      'access-rbac-blocked: the RBAC policy toggle still honest-blocks with the '
      'CORRECTED reason (platform-scope module) — the stale P-151 text is gone',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, AccessScreen(api: api));

    await tester.tap(find.text('RBAC'));
    await tester.pumpAndSettle();

    await tester.tap(find.byType(Switch).first);
    await tester.pumpAndSettle();

    expect(find.text('RBAC policy editor'), findsOneWidget,
        reason: 'the honest-block dialog must open for policy editing');
    expect(find.textContaining('platform-scope admin module'), findsOneWidget,
        reason: 'the corrected, truthful reason must be shown');
    expect(find.textContaining('IS live via /school/access'), findsOneWidget,
        reason: 'the dialog must be clear that per-user access-state IS live');
    expect(find.textContaining('P-151'), findsNothing,
        reason: 'the stale P-151 "not persisted" text must be gone');
    expect(find.textContaining('no backend access module exists yet'),
        findsNothing,
        reason: 'the false "no backend module" claim must be gone');
    expect(api.calls, isNot(contains('restrictUser')),
        reason: 'a policy toggle must not invoke a user access-state action');
  });
}
