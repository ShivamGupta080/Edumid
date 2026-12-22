import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_ops.dart';

/// PRINCIPAL — 2026-12-22 parity round: the two screens that still showed a
/// "no endpoint" / raw-null surface.
///
/// 1. `AttendanceScreen` tab 4 (Audit log) used to render
///    "Audit log requires API — there is no attendance audit-list endpoint".
///    The endpoint EXISTS: `GET /school/activity` (school-scoped audit trail,
///    `principal.controller.ts:90`) and every override writes an
///    `attendance.override` row with `previous_status` / `new_status` /
///    `override_reason` in `meta` (`attendance.service.ts:479`). The tab now
///    lists those real rows.
/// 2. `ProofsScreen` card interpolated keys `GET /school/proofs` does not
///    return (`student`, `cls`, `roll`, `admission`), so it printed the literal
///    Dart `null`. Those columns now render `—` and the REAL `designName` /
///    `createdAt` from the payload are shown.
class _AuditApi implements Api {
  _AuditApi(this.rows);

  final List<dynamic> rows;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> query) async =>
      {
        'classes': [
          {'classId': 'c1', 'className': 'Grade 6 - A', 'present': 30, 'total': 34},
        ],
      };

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => [
        {'id': 'c1', 'name': 'Grade 6 - A', 'studentCount': 34},
      ];

  @override
  Future<Map<String, dynamic>> schoolActivity({int limit = 50}) async => {
        'data': rows,
        'meta': {
          'count': rows.length,
          'stats': {'events': rows.length, 'sign_ins': 0, 'access_changes': 0},
        },
      };
}

class _ProofsApi implements Api {
  _ProofsApi(this.rows);

  final List<dynamic> rows;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolProofs() async => rows;

  @override
  Future<List<dynamic>> schoolDelegations() async => const [];
}

Future<void> _pump(WidgetTester tester, Widget body) async {
  // 390x800 logical (the prototype's viewport) — the default 800x600 test
  // surface clips these two dense list screens.
  tester.view.physicalSize = const Size(1170, 2400);
  tester.view.devicePixelRatio = 3.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: body)));
  await tester.pumpAndSettle();
  while (tester.takeException() != null) {}
}

void main() {
  testWidgets('Audit log tab lists the REAL attendance.override audit rows',
      (tester) async {
    final api = _AuditApi(const [
      {
        'id': 'a1',
        'action': 'attendance.override',
        'target': 'attendance:att-1',
        'at': '2026-12-20T09:14:00Z',
        'actor': {'id': 'u1', 'name': 'Dr. Rajesh Khanna', 'role': 'school_admin'},
        'meta': {
          'previous_status': 'absent',
          'new_status': 'present',
          'override_reason': 'Medical leave proof submitted',
          'att_date': '2026-12-20',
          'period': '1',
        },
      },
      // A non-attendance event must NOT leak into this tab.
      {
        'id': 'a2',
        'action': 'client_order.placed',
        'target': 'order:1',
        'at': '2026-12-20T10:00:00Z',
        'actor': {'name': 'Someone', 'role': 'school_admin'},
        'meta': <String, dynamic>{},
      },
    ]);

    await _pump(tester, AttendanceScreen(api: api));
    await tester.tap(find.text('Audit log'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Audit log requires API'), findsNothing,
        reason: 'the endpoint exists — the blocker dialog must be gone');
    expect(find.textContaining('No overrides yet'), findsNothing);
    expect(find.text('absent \u2192 present'), findsOneWidget,
        reason: 'previous → new comes from the server audit meta');
    expect(find.text('Reason: Medical leave proof submitted'), findsOneWidget);
    expect(find.textContaining('Dr. Rajesh Khanna'), findsOneWidget);
    expect(find.text('1 override'), findsOneWidget);
    expect(find.textContaining('client_order.placed'), findsNothing,
        reason: 'only attendance* audit actions belong on this tab');
  });

  testWidgets('Audit log is honestly empty when the trail has no override',
      (tester) async {
    await _pump(tester, AttendanceScreen(api: _AuditApi(const [])));
    await tester.tap(find.text('Audit log'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('No overrides yet'), findsOneWidget);
    expect(find.text('0 overrides'), findsOneWidget);
  });

  testWidgets('Proofs card renders the real designName and never a raw null',
      (tester) async {
    final api = _ProofsApi(const [
      {
        'id': 'PF-3301',
        'status': 'pending',
        'version': 2,
        'createdAt': '2026-12-18T06:30:00Z',
        'designName': 'Eco Green',
        'studentId': null,
        'studentName': null,
        'admissionNo': null,
      },
    ]);

    await _pump(tester, ProofsScreen(api: api));

    expect(find.text('PF-3301'), findsOneWidget);
    expect(find.textContaining('Eco Green'), findsOneWidget,
        reason: 'designName IS in the payload — it must be rendered');
    expect(find.textContaining('null'), findsNothing,
        reason: 'an absent field renders —, never the literal Dart null');
    expect(
        find.text('\u2014 · \u2014 · Roll \u2014 · \u2014'), findsOneWidget);
    expect(find.text('proof 2 · Eco Green · 2026-12-18'), findsOneWidget);
  });
}
