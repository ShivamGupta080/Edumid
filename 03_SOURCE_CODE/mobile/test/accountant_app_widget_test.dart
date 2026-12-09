import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:edumid_app/accountant/accountant_app.dart';
import 'package:edumid_app/api.dart';
import 'package:edumid_app/accountant/accountant_data.dart';

/// Fake Api returning the PRODUCTION `{data, meta}` envelope for
/// `GET /client/invoices` (finance.service.ts listForClient:
/// id, invoice_no, kind, status, amount, gst_amount, paid_amount) so the widget
/// tests lock the real live wiring, not a fabricated shape.
class _FakeApi extends Api {
  _FakeApi(this._handler) : super(baseUrl: 'http://127.0.0.1:0/api/v1');
  final Future<Map<String, dynamic>> Function() _handler;
  int calls = 0;
  @override
  Future<Map<String, dynamic>> clientInvoicesEnvelope() {
    calls++;
    return _handler();
  }
}

/// Production live envelope — 3 rows: issued / partially_paid / paid.
Map<String, dynamic> _liveEnvelope() => {
      'data': [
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
      ],
      'meta': <String, dynamic>{},
    };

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
    await tester.pumpWidget(_wrap(_FakeApi(() async => _liveEnvelope())));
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
    // Never a sample fallback banner on the live Home screen.
    expect(find.textContaining('Sample data'), findsNothing);
  });

  testWidgets('settlement action opens the honest-blocked screen',
      (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi(() async => _liveEnvelope())));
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
    await tester.pumpWidget(_wrap(_FakeApi(() async => _liveEnvelope())));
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

  testWidgets('loading shows a spinner (never sample) until the ledger resolves',
      (tester) async {
    final completer = Completer<Map<String, dynamic>>();
    final api = _FakeApi(() => completer.future);
    await tester.pumpWidget(_wrap(api));
    await tester.pump();

    await tester.tap(find.text('Billing'));
    await tester.pump();

    // in-flight read -> spinner, and the honest '—' KPIs (no fabricated ₹0)
    expect(find.byType(CircularProgressIndicator), findsWidgets);
    expect(find.text('\u2014'), findsWidgets);
    expect(find.text('\u20b90'), findsNothing); // never a fabricated ₹0
    expect(find.textContaining('Sample data'), findsNothing);

    completer.complete(_liveEnvelope());
    await tester.pumpAndSettle();

    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.text('GVPS-1102-0001'), findsOneWidget);
    expect(find.text('\u20b913,500'), findsOneWidget); // Total billed
  });

  testWidgets('error shows the error card + Retry (never sample, never fake)',
      (tester) async {
    final api = _FakeApi(() async => throw Exception('403'));
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Billing'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Could not load the invoice ledger'),
        findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);
    expect(find.textContaining('Sample data'), findsNothing);
    // KPIs stay the honest '—', not a fabricated ₹0.
    expect(find.text('\u2014'), findsNWidgets(3));
  });

  testWidgets('honest-empty names the reason and never shows a sample row',
      (tester) async {
    final api = _FakeApi(
        () async => {'data': <dynamic>[], 'meta': {'reason': 'no_invoices'}});
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Billing'));
    await tester.pumpAndSettle();

    expect(find.text('No invoices'), findsOneWidget);
    expect(find.textContaining('no_invoices'), findsOneWidget);
    expect(find.textContaining('Nothing is invented'), findsOneWidget);
    expect(find.textContaining('Sample data'), findsNothing);
    // KPIs are the honest '—' (C28), never ₹0.
    expect(find.text('\u2014'), findsNWidgets(3));
  });

  testWidgets('Retry re-fetches and recovers from error to live rows',
      (tester) async {
    var calls = 0;
    final api = _FakeApi(() async {
      calls++;
      if (calls == 1) throw Exception('500');
      return _liveEnvelope();
    });
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Billing'));
    await tester.pumpAndSettle();
    expect(find.text('Retry'), findsOneWidget);

    await tester.tap(find.text('Retry'));
    await tester.pumpAndSettle();

    expect(calls, 2);
    expect(find.text('Retry'), findsNothing);
    expect(find.text('GVPS-1102-0001'), findsOneWidget);
  });

  testWidgets('payments screen shows the honest-empty receipts state',
      (tester) async {
    final api = _FakeApi(
        () async => {'data': <dynamic>[], 'meta': {'reason': 'no_invoices'}});
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Payments is a Home finance action tile, not a bottom-nav destination.
    await tester.scrollUntilVisible(
      find.text('Payments'),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.tap(find.text('Payments'));
    await tester.pumpAndSettle();

    expect(find.text('No receipts'), findsOneWidget);
    expect(find.textContaining('no_invoices'), findsOneWidget);
    expect(find.textContaining('Sample data'), findsNothing);
  });
}
