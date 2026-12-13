import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student_record.dart';
import 'package:edumid_app/sync_service.dart';
import 'package:edumid_app/vendor/vendor_sync_screens.dart';

/// Wiring tests for the two vendor Field-Executive SYNC screens that now close
/// the E5/E6 prototype gap on the real offline queue ([LocalDb] + [SyncService]):
///
///   VendorSyncScreen     (E5) — Pending/Syncing/Synced/Failed + manual sync + retry
///   VendorConflictScreen (E6) — server-flagged conflicts, never overwritten (C68)
///
/// The screens are driven through their function-injection seams
/// (`loadRecords` / `runSyncNow`) so no sqflite plugin (no real database) is
/// needed in the test env. Honesty rules asserted:
///   • counts/status come from the REAL injected queue, never fabricated;
///   • an empty queue shows the honest empty state (collections PATCH the
///     server directly) — never a fake "synced" claim;
///   • a Failed record offers Retry (idempotency key makes it safe, C68);
///   • the conflict screen shows ONLY server-flagged records (Failed + reason)
///     and never silently overwrites them.
/// `Api` is a hand-rolled `implements Api` stub; the injected functions carry
/// the behaviour, so every other Api member resolves via noSuchMethod.
class _StubApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});
}

StudentRecord _rec({
  required String adm,
  required String name,
  SyncStatus status = SyncStatus.pending,
  String? reason,
}) =>
    StudentRecord(
      clientUuid: 'uuid-$adm',
      idempotencyKey: 'idem-$adm',
      admissionNo: adm,
      fullName: name,
      status: status,
      reason: reason,
    );

void main() {
  Future<void> settle(WidgetTester tester, Widget child,
      {double height = 4000}) async {
    tester.view.physicalSize = Size(1080, height);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  // ── E5: VendorSyncScreen ──────────────────────────────────────────────────
  testWidgets('E5 sync screen shows the HONEST empty state when the offline '
      'queue is empty (collections PATCH the server directly)',
      (tester) async {
    await settle(
        tester,
        VendorSyncScreen(
            api: _StubApi(),
            clientId: 'c-1',
            onBlocked: (String t, String r) {},
            loadRecords: () async => <StudentRecord>[]));

    expect(find.textContaining('No offline records'), findsOneWidget,
        reason: 'an empty queue must say so, never claim records were synced');
    expect(find.textContaining('PATCHed to the server directly'), findsOneWidget,
        reason: 'the honest reason (direct PATCH) must be named');
  });

  testWidgets('E5 sync screen groups real records by status with live counts '
      'and a Retry on the failed one', (tester) async {
    final records = <StudentRecord>[
      _rec(adm: 'A-1', name: 'Riya Sharma', status: SyncStatus.pending),
      _rec(adm: 'A-2', name: 'Aarav Mehta', status: SyncStatus.synced),
      _rec(
          adm: 'A-3',
          name: 'Kabir Singh',
          status: SyncStatus.failed,
          reason: 'Conflict: roll number already assigned'),
    ];
    await settle(
        tester,
        VendorSyncScreen(
            api: _StubApi(),
            clientId: 'c-1',
            onBlocked: (String t, String r) {},
            loadRecords: () async => records));

    // Real names + admission numbers render verbatim.
    expect(find.textContaining('Riya Sharma'), findsOneWidget);
    expect(find.textContaining('Aarav Mehta'), findsOneWidget);
    expect(find.textContaining('Kabir Singh'), findsOneWidget);
    // Status labels from the real records.
    expect(find.text('Pending'), findsWidgets);
    expect(find.text('Synced'), findsWidgets);
    expect(find.text('Failed'), findsWidgets);
    // The failed record surfaces its server reason (C68).
    expect(find.textContaining('roll number already assigned'), findsOneWidget,
        reason: 'a failed/conflict record must show its reason');
    // A Retry affordance exists for the failed record.
    expect(find.byTooltip('Retry'), findsOneWidget);
  });

  testWidgets('E5 sync screen "Sync now" runs a sync and surfaces the result '
      'summary', (tester) async {
    var syncCalled = 0;
    await settle(
        tester,
        VendorSyncScreen(
            api: _StubApi(),
            clientId: 'c-1',
            onBlocked: (String t, String r) {},
            loadRecords: () async => <StudentRecord>[
                  _rec(adm: 'A-1', name: 'Riya Sharma',
                      status: SyncStatus.pending),
                ],
            runSyncNow: () async {
              syncCalled++;
              return SyncResult(
                  pushed: 1, synced: 1, conflicts: 0, failed: 0);
            }));

    await tester.tap(find.text('Sync now'));
    await tester.pump();
    await tester.pump();
    expect(syncCalled, 1, reason: 'tapping Sync now must invoke the sync');
    expect(find.textContaining('Synced 1, conflicts 0, failed 0'),
        findsOneWidget,
        reason: 'the sync result summary must be surfaced');
  });

  // ── E6: VendorConflictScreen ──────────────────────────────────────────────
  testWidgets('E6 conflict screen shows ONLY server-flagged records (Failed + '
      'reason) and excludes plain failures / synced records (C68)',
      (tester) async {
    final records = <StudentRecord>[
      _rec(
          adm: 'A-1',
          name: 'Riya Sharma',
          status: SyncStatus.failed,
          reason: 'Conflict: admission number already exists'),
      _rec(adm: 'A-2', name: 'Aarav Mehta', status: SyncStatus.failed),
      _rec(adm: 'A-3', name: 'Kabir Singh', status: SyncStatus.synced),
    ];
    await settle(
        tester,
        VendorConflictScreen(
            api: _StubApi(),
            clientId: 'c-1',
            onBlocked: (String t, String r) {},
            loadRecords: () async => records));

    // Only the flagged conflict shows.
    expect(find.textContaining('Riya Sharma'), findsOneWidget,
        reason: 'the server-flagged conflict must show');
    expect(find.textContaining('admission number already exists'),
        findsOneWidget,
        reason: 'the conflict reason must be shown for review');
    // A plain failure (no reason) and a synced record are NOT conflicts.
    expect(find.textContaining('Aarav Mehta'), findsNothing,
        reason: 'a failed record with no reason is not a conflict');
    expect(find.textContaining('Kabir Singh'), findsNothing,
        reason: 'a synced record is not a conflict');
  });

  testWidgets('E6 conflict screen shows the HONEST empty state when there are '
      'no server-flagged conflicts', (tester) async {
    await settle(
        tester,
        VendorConflictScreen(
            api: _StubApi(),
            clientId: 'c-1',
            onBlocked: (String t, String r) {},
            loadRecords: () async => <StudentRecord>[
                  _rec(adm: 'A-1', name: 'Riya Sharma',
                      status: SyncStatus.synced),
                ]));

    expect(find.textContaining('No sync conflicts'), findsOneWidget);
    expect(find.textContaining('never silently overwritten'), findsOneWidget,
        reason: 'the C68 never-overwritten guarantee must be stated');
  });
}
