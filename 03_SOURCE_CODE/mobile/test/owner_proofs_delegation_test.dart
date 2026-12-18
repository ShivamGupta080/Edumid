import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/owner/owner_screens.dart';

/// F2 honesty guard: the Owner proofs screen must take its approver line from
/// the live `GET /school/delegations` ledger — never a hardcoded delegate name.
class _FakeApi implements Api {
  _FakeApi(this.delegations);

  final List<dynamic> delegations;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolProofs() async => [
        {'id': 'p1', 'status': 'Pending', 'remarks': 'photo mismatch'},
      ];

  @override
  Future<List<dynamic>> schoolDelegations() async => delegations;
}

Future<void> _pump(WidgetTester tester, Api api) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    MaterialApp(home: OwnerProofsScreen(api: api, onBlocked: (_, __) {})),
  );
  await tester.pumpAndSettle();
  while (tester.takeException() != null) {}
}

void main() {
  testWidgets('empty delegation ledger -> honest "final approver", no fake name',
      (tester) async {
    await _pump(tester, _FakeApi(const []));
    expect(
        find.textContaining('You are the final approver (C36)'), findsOneWidget);
    expect(find.textContaining('No proof.approve delegation is active.'),
        findsOneWidget);
    expect(find.textContaining('Ms. S. Iyer'), findsNothing);
  });

  testWidgets('an ACTIVE delegation names the live delegate, not a sample',
      (tester) async {
    await _pump(
        tester,
        _FakeApi([
          {
            'id': 'd1',
            'authority': 'proof.approve',
            'delegate_name': 'Live Delegate',
            'is_active': true,
            'expires_at': '2099-01-01T00:00:00.000Z',
          },
          {
            'id': 'd2',
            'authority': 'proof.approve',
            'delegate_name': 'Expired Delegate',
            'is_active': true,
            'expires_at': '2000-01-01T00:00:00.000Z',
          },
        ]));
    expect(find.textContaining('Active delegation: Live Delegate'),
        findsOneWidget);
    expect(find.textContaining('Expired Delegate'), findsNothing,
        reason: 'an expired delegation is not active');
    expect(find.textContaining('Ms. S. Iyer'), findsNothing);
  });
}
