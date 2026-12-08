import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';

/// OWNER bulk proof approval wiring (P-141 bulk sign-off, C36 final approver).
///
/// Same recorder-mock `implements Api` pattern as
/// [owner_accountant_wiring_test.dart] / [teacher_wiring_test.dart]: a
/// hand-rolled stub records the calls, every other Api member resolves via
/// noSuchMethod. No fake success is rendered — the real payload the screen
/// builds is asserted against.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<List<String>> bulkBodies = [];
  final List<String> signOffIds = [];
  int schoolProofsCalls = 0;

  /// Whether the next bulk call rejects (simulates a server error).
  bool bulkFails = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolProofs() async {
    schoolProofsCalls++;
    return [
      {'id': 'p1', 'status': 'Pending', 'remarks': 'photo mismatch'},
      {'id': 'p2', 'status': 'Pending', 'remarks': ''},
    ];
  }

  @override
  Future<Map<String, dynamic>> bulkSignOffProof(List<String> proofIds) async {
    calls.add('bulkSignOffProof');
    bulkBodies.add(List<String>.from(proofIds));
    if (bulkFails) throw Exception('bulkSignOffProof 500 boom');
    return {
      'total': proofIds.length,
      'approved': List<String>.from(proofIds),
      'skipped': <String>[],
      'rejected': <String>[],
    };
  }

  @override
  Future<Map<String, dynamic>> signOffProof(String proofId) async {
    calls.add('signOffProof:$proofId');
    signOffIds.add(proofId);
    return {'id': proofId, 'status': 'Approved'};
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

  Finder checkboxFor(String id) => find.descendant(
      of: find.widgetWithText(ListTile, id), matching: find.byType(Checkbox));

  testWidgets(
      'GAP own-proof-bulk: ticking a proof checkbox adds its id to the '
      'selection (counter shows Selected: N)', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    expect(find.text('Selected: 0'), findsOneWidget,
        reason: 'selection starts empty');
    expect(find.byKey(const ValueKey('bulk-approve')), findsNothing,
        reason: 'the bulk action is hidden until something is selected');

    await tester.tap(checkboxFor('p1'));
    await tester.pump();

    expect(find.text('Selected: 1'), findsOneWidget,
        reason: 'the ticked proof id must land in the selected set');
    expect(
        find.text('Approve selected (1)'), findsOneWidget,
        reason: 'the bulk action appears with the live count');

    await tester.tap(checkboxFor('p2'));
    await tester.pump();
    expect(find.text('Selected: 2'), findsOneWidget);

    // Unticking removes it again.
    await tester.tap(checkboxFor('p2'));
    await tester.pump();
    expect(find.text('Selected: 1'), findsOneWidget);
  });

  testWidgets(
      'GAP own-proof-bulk: Select all (visible) selects every loaded proof',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    await tester.tap(find.text('Select all (visible)'));
    await tester.pump();

    expect(find.text('Selected: 2'), findsOneWidget);
    expect(find.text('Approve selected (2)'), findsOneWidget);
  });

  testWidgets(
      'GAP own-proof-bulk: Approve selected calls Api.bulkSignOffProof with '
      'the selected ids, shows the real summary and reloads', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    await tester.tap(checkboxFor('p1'));
    await tester.tap(checkboxFor('p2'));
    await tester.pump();

    await tester.tap(find.byKey(const ValueKey('bulk-approve')));
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.calls, contains('bulkSignOffProof'),
        reason: 'bulk approve must hit the real bulk-sign-off endpoint');
    expect(api.bulkBodies.last, ['p1', 'p2'],
        reason: 'the selected proof ids are sent as proofIds');
    expect(find.textContaining('Bulk sign-off: 2 approved'), findsOneWidget,
        reason: 'the owner must see the real {approved, skipped, rejected} '
            'summary');
    expect(api.schoolProofsCalls, 2,
        reason: 'the list must reload after a bulk sign-off');
    expect(find.text('Selected: 0'), findsOneWidget,
        reason: 'the selection is cleared after a successful bulk sign-off');
  });

  testWidgets(
      'GAP own-proof-bulk: a server rejection surfaces the error and never '
      'clears the selection', (tester) async {
    final api = _RecordingApi()..bulkFails = true;
    var blocked = '';
    await pump(
        tester,
        OwnerProofsScreen(
            api: api, onBlocked: (title, detail) => blocked = '$title $detail'));

    await tester.tap(find.text('Select all (visible)'));
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('bulk-approve')));
    await tester.pump();

    expect(api.calls, contains('bulkSignOffProof'));
    expect(blocked, contains('Bulk sign-off failed'),
        reason: 'the server error must be surfaced, not swallowed');
    expect(blocked, contains('500 boom'));
    expect(find.text('Selected: 2'), findsOneWidget,
        reason: 'the selection survives a failed bulk sign-off');
  });

  testWidgets(
      'GAP own-proof-single regression: single Sign off still calls '
      'Api.signOffProof(id) and reloads', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    await tester.tap(find.text('Sign off p1'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));

    expect(api.signOffIds, ['p1'],
        reason: 'the pre-existing single sign-off must keep working');
    expect(find.textContaining('Proof p1 signed off'), findsOneWidget);
    expect(api.schoolProofsCalls, 2, reason: 'the list reloads after sign-off');
    expect(api.calls, isNot(contains('bulkSignOffProof')),
        reason: 'single sign-off must not be rerouted to the bulk endpoint');
  });

  testWidgets(
      'GAP own-proof-bulk empty guard: an empty selection never calls '
      'bulkSignOffProof', (tester) async {
    final api = _RecordingApi();
    await pump(tester, OwnerProofsScreen(api: api, onBlocked: (_, __) {}));

    // Nothing selected -> no bulk button rendered, and Clear is a no-op.
    expect(find.byKey(const ValueKey('bulk-approve')), findsNothing);
    final clear = find.widgetWithText(OutlinedButton, 'Clear');
    expect(tester.widget<OutlinedButton>(clear).onPressed, isNull,
        reason: 'Clear is disabled with nothing selected');

    expect(api.calls, isNot(contains('bulkSignOffProof')));
    expect(api.bulkBodies, isEmpty);
  });
}
