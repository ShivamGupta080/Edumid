import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/accountant/accountant_app.dart';
import 'package:edumid_app/api.dart';
import 'package:edumid_app/accountant/accountant_data.dart';

/// Fake Api returning a fixed school invoice ledger (no network).
class _FakeApi extends Api {
  _FakeApi() : super(baseUrl: 'http://127.0.0.1:0/api/v1');
  @override
  Future<List<dynamic>> clientInvoices() async => [
        {'id': 'INV-1', 'name': 'Aarav', 'total': 4500, 'paid': 0, 'status': 'Pending'},
        {'id': 'INV-2', 'name': 'Diya', 'total': 4500, 'paid': 2000, 'status': 'Partial'},
        {'id': 'INV-3', 'name': 'Kabir', 'total': 4500, 'paid': 4500, 'status': 'Paid'},
      ];
}

Widget _wrap(Api api) => MaterialApp(
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF1A237E)),
        useMaterial3: true,
      ),
      home: AccountantApp(api: api),
    );

void main() {
  testWidgets('home renders identity + live KPIs derived from the ledger',
      (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi()));
    await tester.pumpAndSettle();

    expect(find.text('Priya Menon'), findsOneWidget);
    expect(find.text('Accountant'), findsWidgets);
    expect(find.text('Green Valley Public School'), findsOneWidget);
    // live ledger: billed 13,500 · collected 6,500 · outstanding 7,000
    expect(find.text('\u20b913,500'), findsOneWidget);
    expect(find.text('\u20b96,500'), findsOneWidget);
    expect(find.text('\u20b97,000'), findsOneWidget);
  });

  testWidgets('settlement action honest-blocks with the finance scope reason',
      (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi()));
    await tester.pumpAndSettle();

    await tester.scrollUntilVisible(
      find.text('Settlements'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Settlements'));
    await tester.pumpAndSettle();

    expect(find.text(AData.financeScopeReason), findsOneWidget);
    expect(find.text('Why is this blocked?'), findsNothing); // dialog, not tile
  });

  testWidgets('billing nav shows the live invoice ledger rows', (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi()));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Billing'));
    await tester.pumpAndSettle();

    expect(find.text('Aarav'), findsOneWidget);
    expect(find.text('Diya'), findsOneWidget);
    expect(find.text('Kabir'), findsOneWidget);
    // sample fallback banner must NOT appear when live
    expect(find.textContaining('Sample data'), findsNothing);
  });
}
