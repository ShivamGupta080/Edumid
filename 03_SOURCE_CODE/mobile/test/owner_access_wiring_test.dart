import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';

/// P1-6 §20.12(6) wiring regression for the Owner USER ACCESS screen.
///
/// Owner decision #6: the Owner reads access states across ALL campuses via
/// GET /school/access (cross-campus READ). This guards that:
///   1. OwnerAccessScreen calls [Api.schoolAccess] (the real cross-campus read)
///      on load — never a sample/blocked fallback.
///   2. A returned campus user row renders its real name/role/status, and a
///      user with NO campus assignment renders the honest em-dash (C28),
///      never a fabricated value.
///
/// Hand-rolled `implements Api` stub (no mocktail dep); every other Api member
/// resolves via noSuchMethod.
class _RecordingApi implements Api {
  final List<String> calls = [];
  List<Map<String, dynamic>> accessRows = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolAccess() async {
    calls.add('schoolAccess');
    return accessRows;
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

  testWidgets('OwnerAccessScreen calls schoolAccess and renders the live row',
      (tester) async {
    final api = _RecordingApi();
    api.accessRows = [
      {
        'user_id': 'u1',
        'full_name': 'Ravi Sharma',
        'role_key': 'teacher',
        'status': 'active',
        'active_sessions': '2',
      },
    ];

    await pump(tester, OwnerAccessScreen(api: api));

    expect(api.calls, contains('schoolAccess'));
    expect(find.textContaining('Ravi Sharma'), findsOneWidget);
    expect(find.textContaining('teacher'), findsOneWidget);
    // Cross-campus READ note is shown, never a "no endpoint" block.
    expect(find.textContaining('cross-campus read'), findsOneWidget);
    expect(find.textContaining('no confirmed'), findsNothing);
  });

  testWidgets('a user with no campus assignment renders the honest em-dash (C28)',
      (tester) async {
    final api = _RecordingApi();
    api.accessRows = [
      {'user_id': 'u2', 'full_name': '', 'role_key': '', 'status': ''},
    ];

    await pump(tester, OwnerAccessScreen(api: api));

    expect(api.calls, contains('schoolAccess'));
    // Empty name/role/status -> the honest em-dash, never an invented value.
    expect(find.text('\u2014'), findsWidgets);
  });

  testWidgets('an empty campus scope renders the honest empty state, not fake data',
      (tester) async {
    final api = _RecordingApi();
    api.accessRows = [];

    await pump(tester, OwnerAccessScreen(api: api));

    expect(api.calls, contains('schoolAccess'));
    expect(find.textContaining('No users in scope'), findsOneWidget);
  });
}
