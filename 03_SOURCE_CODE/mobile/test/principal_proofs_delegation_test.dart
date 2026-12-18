import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_ops.dart';

/// PRINCIPAL closing wave — item A1 honesty lock.
///
/// The proofs header used to print a hardcoded sample line
/// ("Proof approval delegated to Ms. S. Iyer (Vice Principal)") straight from
/// `PrData.delegation`. `PrData` is now DELETED and the header is built only
/// from `GET /school/delegations`, so these two tests pin the two real states:
/// no active delegation (the Principal is the final approver) and an active one
/// (the server's own delegate name — never a sample).
class _MockApi implements Api {
  _MockApi(this.delegations);

  final List<dynamic> delegations;

  @override
  dynamic noSuchMethod(Invocation invocation) => Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolProofs() async => const [];

  @override
  Future<List<dynamic>> schoolDelegations() async => delegations;
}

Future<void> _pump(WidgetTester tester, Api api) async {
  await tester.pumpWidget(MaterialApp(
    home: Scaffold(body: ProofsScreen(api: api)),
  ));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('no active delegation → the Principal is the final approver (no sample name)',
      (tester) async {
    await _pump(tester, _MockApi(const []));

    expect(find.textContaining('You are the final approver (C36)'), findsOneWidget);
    expect(find.textContaining('No proof.approve delegation is active'), findsOneWidget);
    expect(find.textContaining('Ms. S. Iyer'), findsNothing);
    expect(find.textContaining('Active delegation'), findsNothing);
  });

  testWidgets('an active delegation names the server delegate, not a hardcoded one',
      (tester) async {
    await _pump(
      tester,
      _MockApi(const [
        {
          'delegate_name': 'Ms. R. Nair',
          'authority': 'Vice Principal',
          'is_active': true,
          'expires_at': null,
        },
      ]),
    );

    expect(find.textContaining('Active delegation: Ms. R. Nair (Vice Principal)'),
        findsOneWidget);
    expect(find.textContaining('Ms. S. Iyer'), findsNothing);
  });

  testWidgets('a failed ledger read is named on screen, never replaced by a sample',
      (tester) async {
    await _pump(tester, _FailingDelegations());

    expect(
        find.textContaining('Could not read the delegation ledger (GET /school/delegations)'),
        findsOneWidget);
    expect(find.textContaining('Ms. S. Iyer'), findsNothing);
  });
}

class _FailingDelegations extends _MockApi {
  _FailingDelegations() : super(const []);

  @override
  Future<List<dynamic>> schoolDelegations() async =>
      throw Exception('network down');
}
