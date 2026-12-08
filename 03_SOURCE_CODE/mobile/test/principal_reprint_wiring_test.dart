import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_ops.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// PRINCIPAL reprint wiring (P-141, C1=A stage 1 school sign-off).
///
/// Same recorder-mock `implements Api` pattern as
/// principal_access_wiring_test.dart / owner_bulk_proof_test.dart /
/// teacher_wiring_test.dart: a hand-rolled stub records the calls, every other
/// Api member resolves via noSuchMethod. No fake success is rendered — the
/// real endpoint the button hits is asserted against.
///
/// Truth under test (migration 0033 + reprint.controller.ts are the approved
/// source of truth):
///   • `POST /reprint/:id/school-approve` is `reprint.school_approve`, granted
///     (scope 'client') to school_admin / vice_principal / super_principal —
///     so the demo Principal signs off NATIVELY (C1=A stage 1).
///   • The vendor-side `POST /reprint/:id/resolve` (C38/C57 stage 2) is a
///     DIFFERENT role's action and must NOT be wired here.
///   • `POST /reprint/:id/cancel` is C6=A REQUESTER-ONLY, so Reject stays
///     honest-blocked with a CORRECTED reason (the old, false 'no
///     Principal-scoped approve/reject endpoint exists' text must be GONE).
class _RecordingApi implements Api {
  final List<String> approveIds = [];
  final List<String> cancelIds = [];
  int reprintRequestsCalls = 0;

  /// Whether the next school-approve call rejects (simulates a server error).
  bool approveFails = false;

  /// How many of the awaiting reprints a bulk run fails on.
  int failFirstN = 0;

  int _attempts = 0;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> reprintRequests() async {
    reprintRequestsCalls++;
    return [
      {'id': '3f9c1e2a-1111-4a2b-9c3d-000000000001', 'status': 'pending', 'student_name': 'Anita Desai'},
      {'id': '7b2d5f8c-2222-4b3c-8d4e-000000000002', 'status': 'pending', 'student_name': 'Geeta Sharma'},
    ];
  }

  @override
  Future<Map<String, dynamic>> schoolApproveReprint(String id,
      {String? note}) async {
    final attempt = _attempts++;
    approveIds.add(id);
    if (approveFails || attempt < failFirstN) {
      throw Exception('schoolApproveReprint 500 boom');
    }
    return {'id': id, 'status': 'pending', 'school_approved_by': 'principal'};
  }

  @override
  Future<Map<String, dynamic>> cancelReprint(String id, {String? reason}) async {
    cancelIds.add(id);
    return {'id': id, 'status': 'cancelled'};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        // The block-level PrButton sizes itself to double.infinity, so give
        // the screen a BOUNDED width the way the role shell does in the app.
        body: Column(children: [Expanded(child: child)]),
      ),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Scroll a button into view (the reprint list is a ListView) and tap it.
  Future<void> tapButton(WidgetTester tester, String label) async {
    final f = find.widgetWithText(PrButton, label).first;
    await tester.ensureVisible(f);
    await tester.pumpAndSettle();
    await tester.tap(f);
    await tester.pumpAndSettle();
  }

  testWidgets(
      'reprint-load: ReprintsScreen loads the live GET /reprint rows and '
      'renders the awaiting (pending) reprints', (tester) async {
    final api = _RecordingApi();
    await pump(tester, ReprintsScreen(api: api));

    expect(api.reprintRequestsCalls, 1,
        reason: 'the screen must load live reprint requests on init');
    expect(find.text('3F9C1E2A'), findsOneWidget,
        reason: 'the live row id (short form) must render');
    expect(find.text('2 awaiting'), findsOneWidget,
        reason: 'the header counts the pending reprints');
  });

  testWidgets(
      'reprint-approve: Approve calls Api.schoolApproveReprint(id), shows the '
      'school sign-off success and reloads the list (C1=A stage 1)', (tester) async {
    final api = _RecordingApi();
    await pump(tester, ReprintsScreen(api: api));

    await tapButton(tester, 'Approve');
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.approveIds, ['3f9c1e2a-1111-4a2b-9c3d-000000000001'],
        reason: 'Approve must hit the real school-approve endpoint (stage 1)');
    expect(find.text('Reprint approved (school sign-off)'), findsOneWidget,
        reason: 'the Principal must see a real post-approve confirmation');
    expect(api.reprintRequestsCalls, 2,
        reason: 'the list must reload after a school sign-off');
    expect(api.cancelIds, isEmpty,
        reason: 'Approve must NOT be rerouted to the requester-only cancel');
  });

  testWidgets(
      'reprint-approve-failure: a server rejection surfaces the server error, '
      'never a fake success', (tester) async {
    final api = _RecordingApi()..approveFails = true;
    await pump(tester, ReprintsScreen(api: api));

    await tapButton(tester, 'Approve');
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.approveIds, ['3f9c1e2a-1111-4a2b-9c3d-000000000001']);
    expect(find.textContaining('School sign-off failed'), findsOneWidget,
        reason: 'the server error must be surfaced, not swallowed');
    expect(find.textContaining('500 boom'), findsOneWidget);
    expect(find.text('Reprint approved (school sign-off)'), findsNothing);
  });

  testWidgets(
      'reprint-approve-all: Approve all loops the school sign-off over every '
      'currently-visible awaiting reprint and shows the real summary',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, ReprintsScreen(api: api));

    await tapButton(tester, 'Approve all');
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.approveIds, ['3f9c1e2a-1111-4a2b-9c3d-000000000001', '7b2d5f8c-2222-4b3c-8d4e-000000000002'],
        reason: 'Approve all must sign off every awaiting reprint (stage 1)');
    expect(find.textContaining('Approved 2 reprints'), findsOneWidget,
        reason: 'a real succeeded count, not a blanket fake success');
    expect(api.reprintRequestsCalls, 2,
        reason: 'the list must reload after the bulk school sign-off');
  });

  testWidgets(
      'reprint-approve-all-partial: a partial bulk failure reports how many '
      'succeeded and how many failed', (tester) async {
    final api = _RecordingApi()..failFirstN = 1;
    await pump(tester, ReprintsScreen(api: api));

    await tapButton(tester, 'Approve all');
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.approveIds, hasLength(2),
        reason: 'every awaiting reprint is attempted despite a failure');
    expect(find.textContaining('Approved 1 reprint, 1 failed'), findsOneWidget,
        reason: 'a partial failure must never read as a clean success');
  });

  testWidgets(
      'reprint-reject-honest-block: Reject stays honest-blocked with the '
      'CORRECTED C6=A requester-only reason (cancel is requester-only, a '
      'Principal cannot cancel another requester\'s reprint, and stage-2 '
      'resolution belongs to the vendor-side approver / Super Admin)',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, ReprintsScreen(api: api));

    expect(find.text('Reject is not a Principal action.'), findsNothing,
        reason: 'the corrected reason lives behind the dialog, not the list');
    expect(api.cancelIds, isEmpty,
        reason: 'Reject must not silently hit the requester-only cancel');

    await tapButton(tester, 'Reject');
    await tester.pumpAndSettle();

    expect(find.text('Reject reprint'), findsOneWidget,
        reason: 'Reject must open an honest-block dialog');
    // The corrected reason must render inside the open honest-block dialog and
    // state the TRUE rules: cancel is C6=A requester-only (a Principal cannot
    // cancel another requester's reprint), the school sign-off (C1=A stage 1)
    // is the Principal's wired action, and stage-2 liability+price resolution
    // belongs to the vendor-side approver / Super Admin.
    final dialogText = find.descendant(
        of: find.byType(AlertDialog), matching: find.byType(Text));
    expect(find.textContaining('requester-only'), findsWidgets,
        reason: 'the corrected reason states the true C6=A requester-only rule');
    expect(dialogText, findsWidgets,
        reason: 'the honest-block dialog renders its reason text');
    expect(find.textContaining('C1=A stage 1'), findsWidgets,
        reason: 'the corrected reason points at the wired school sign-off');
    expect(find.textContaining('no Principal-scoped'), findsNothing,
        reason: 'the old false claim must be gone from the dialog too');
    expect(api.cancelIds, isEmpty,
        reason: 'Reject must NOT be wired to the requester-only cancel');
  });

  testWidgets(
      'reprint-stale-text-gone: the false claim that no Principal-scoped '
      'approve/reject endpoint exists is GONE (school-approve IS '
      'Principal-scoped per migration 0033)', (tester) async {
    final api = _RecordingApi();
    await pump(tester, ReprintsScreen(api: api));

    final stale = [
      'no Principal-scoped',
      'not a backend rule',
      'Resolution (approve/reject) is a C38/C57 action',
      'awaiting approver decision',
    ];
    for (final s in stale) {
      expect(find.textContaining(s), findsNothing,
          reason: 'the stale honest-block text "$s" must no longer render');
    }

    // The Approve control must be a REAL action, not a blocked one.
    await tapButton(tester, 'Approve');
    await tester.pump(const Duration(milliseconds: 300));
    expect(api.approveIds, ['3f9c1e2a-1111-4a2b-9c3d-000000000001'],
        reason: 'Approve is wired to the real school-approve endpoint');
    expect(find.byType(AlertDialog), findsNothing,
        reason: 'Approve must not open an honest-block dialog any more');
  });
}
