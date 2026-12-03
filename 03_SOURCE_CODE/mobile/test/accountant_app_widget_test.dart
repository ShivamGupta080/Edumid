import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/accountant/accountant_app.dart';
import 'package:edumid_app/api.dart';
import 'package:edumid_app/accountant/accountant_data.dart';

/// Fake Api returning the PRODUCTION invoice row shape (finance.service.ts
/// listForClient: id, invoice_no, kind, status, amount, gst_amount, paid_amount)
/// so the widget tests lock the real live wiring, not a fabricated shape.
class _FakeApi extends Api {
  _FakeApi() : super(baseUrl: 'http://127.0.0.1:0/api/v1');
  @override
  Future<List<dynamic>> clientInvoices() async => [
        {
          'id': 1,
          'invoice_no': 'GVPS-1102-0001',
          'kind': 'id_card',
          'status': 'issued',
          'amount': 4500,
          'gst_amount': 0,
          'paid_amount': 0,
        },
        {
          'id': 2,
          'invoice_no': 'GVPS-1102-0002',
          'kind': 'id_card',
          'status': 'partially_paid',
          'amount': 4500,
          'gst_amount': 0,
          'paid_amount': 2000,
        },
        {
          'id': 3,
          'invoice_no': 'GVPS-1102-0003',
          'kind': 'id_card',
          'status': 'paid',
          'amount': 4500,
          'gst_amount': 0,
          'paid_amount': 4500,
        },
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
    // Prototype Home cards (accountant_app_prototype.html L2173-2176):
    // Outstanding · Collected · Net payable to vendors · Net profit.
    // "Total billed" is NOT a Home card — it lives on the Invoices screen only.
    // live ledger: outstanding 7,000 · collected 6,500.
    expect(find.text('Outstanding'), findsWidgets);
    expect(find.text('Collected'), findsWidgets);
    expect(find.text('Net payable to vendors'), findsWidgets);
    expect(find.text('Net profit'), findsWidgets);
    expect(find.text('\u20b97,000'), findsOneWidget); // Outstanding
    expect(find.text('\u20b96,500'), findsOneWidget); // Collected
    // Net payable to vendors + Net profit are honest-blocked for the
    // client-scoped School Accountant (vendor/super_admin-only finance) -> '—'.
    expect(find.text('\u2014'), findsNWidgets(2));
  });

  testWidgets('settlement action opens the honest-blocked screen',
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

    // The dedicated screen (not a dead tile): blocked reason banner + a
    // "Why is this blocked?" chip that opens the dialog.
    expect(find.text(AData.financeScopeReason), findsWidgets);
    expect(find.text('Why is this blocked?'), findsOneWidget);

    await tester.tap(find.text('Why is this blocked?'));
    await tester.pumpAndSettle();
    expect(find.text(AData.financeScopeReason), findsWidgets);
  });

  testWidgets('billing nav shows the live invoice ledger rows', (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi()));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Billing'));
    await tester.pumpAndSettle();

    // production row shape: invoice_no as title, kind as subtitle
    expect(find.text('GVPS-1102-0001'), findsOneWidget);
    expect(find.text('GVPS-1102-0002'), findsOneWidget);
    expect(find.text('GVPS-1102-0003'), findsOneWidget);
    expect(find.text('id_card'), findsNWidgets(3));
    // friendly status labels from backend enums
    expect(find.text('Pending'), findsOneWidget);
    expect(find.text('Partial'), findsOneWidget);
    expect(find.text('Paid'), findsOneWidget);
    // sample fallback banner must NOT appear when live
    expect(find.textContaining('Sample data'), findsNothing);
  });
}
