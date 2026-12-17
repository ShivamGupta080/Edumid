import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_social.dart';
import 'package:edumid_app/principal/principal_vorder.dart';

/// PRINCIPAL wave-3 honesty: product detail / invoice detail / requests /
/// quote detail / recognition render REAL server fields or an explicit honest
/// state — never a static sample row, never a fake price or fake share count.
///
/// Same recorder-mock pattern as principal_wave1/2_honesty_test.dart: a stub
/// `implements Api` returns only what each test needs; everything else resolves
/// via noSuchMethod.
class _MockApi implements Api {
  _MockApi({
    this.invoices = const [],
    this.quotes = const [],
    this.product = const {},
    this.productThrows = false,
  });

  List<dynamic> invoices;
  List<dynamic> quotes;
  Map<String, dynamic> product;
  bool productThrows;

  final List<Map<String, dynamic>> accepted = [];
  final List<Map<String, dynamic>> paid = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> clientInvoices() async => invoices;

  @override
  Future<List<dynamic>> clientQuotes() async => quotes;

  @override
  Future<Map<String, dynamic>> catalogProduct(String id) async {
    if (productThrows) throw Exception('catalogProduct 404 PRODUCT_NOT_FOUND');
    return product;
  }

  @override
  Future<Map<String, dynamic>> acceptClientQuote(String quoteId) async {
    accepted.add({'id': quoteId});
    return {'status': 'accepted'};
  }

  @override
  Future<Map<String, dynamic>> initiateClientPayment({
    required String invoiceId,
    required num amount,
    String? currency,
    String gatewayRef = 'razorpay',
  }) async {
    paid.add({'invoice_id': invoiceId, 'amount': amount});
    return {'id': 'pay1', 'status': 'pending', 'amount': amount};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Column(children: [Expanded(child: child)]),
      ),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  group('product (row 26) — GET /public/product/:id', () {
    testWidgets('renders the real catalogue item, never a sample product',
        (tester) async {
      await pump(
        tester,
        ProductScreen(
          api: _MockApi(product: {
            'id': 'EDM-101',
            'sku': 'IDC-PVC-01',
            'name': 'PVC Card · Matte',
            'category': 'ID Card',
            'line': 'print',
            'status': 'Active',
            'desc': 'Matte PVC card, 0.76 mm',
            'unit': 'per card',
            'moq': 50,
            'rate': 38,
            'purchasable': true,
            'variants': [
              {
                'name': 'Finish',
                'opts': ['Matte', 'Gloss'],
              }
            ],
          }),
          productId: 'EDM-101',
          onCheckout: () {},
          onBack: () {},
        ),
      );

      expect(find.text('PVC Card · Matte'), findsOneWidget);
      expect(find.text('₹38 per card'), findsWidgets);
      expect(find.text('IDC-PVC-01'), findsOneWidget);
      expect(find.text('Finish'), findsOneWidget);
      expect(find.text('Matte · Gloss'), findsOneWidget);
      // Sample catalogue rows from the old static detail are gone.
      expect(find.text('SmartCard Systems'), findsNothing);
      expect(find.textContaining('₹45'), findsNothing);
    });

    testWidgets('unknown / failed read → honest backend state', (tester) async {
      await pump(
        tester,
        ProductScreen(
          api: _MockApi(productThrows: true),
          productId: 'nope',
          onCheckout: () {},
          onBack: () {},
        ),
      );
      expect(
          find.textContaining('Product detail not available from the backend'),
          findsOneWidget);
      expect(find.textContaining('GET /public/product/nope'), findsOneWidget);
      expect(find.text('SmartCard Systems'), findsNothing);
    });
  });

  group('invoice (row 33) — GET /client/invoices resolved to one row', () {
    final inv = <String, dynamic>{
      'id': 'aaaaaaaa-1111-4111-8111-111111111111',
      'invoice_no': 'INV-2041',
      'kind': 'advance',
      'status': 'issued',
      'amount': 1000,
      'gst_amount': 180,
      'currency': 'INR',
      'issued_at': '2026-11-20T10:00:00.000Z',
      'paid_amount': 200,
    };

    testWidgets('real amounts, honest line-item note, real Pay route',
        (tester) async {
      final api = _MockApi(invoices: [inv]);
      await pump(tester,
          InvoiceScreen(api: api, invoiceNo: 'INV-2041', onBack: () {}));

      expect(find.text('INV-2041'), findsWidgets);
      expect(find.text('₹1000'), findsOneWidget); // subtotal
      expect(find.text('₹180'), findsOneWidget); // GST
      expect(find.text('₹1180'), findsOneWidget); // total
      expect(find.text('₹980'), findsOneWidget); // balance
      expect(find.textContaining('line items are'), findsOneWidget);
      // No fabricated sample invoice text.
      expect(find.text('INV-2040'), findsNothing);

      await tester.tap(find.text('Pay ₹800 now'));
      await tester.pumpAndSettle();
      expect(api.paid, [
        {'invoice_id': inv['id'], 'amount': 800}
      ]);
      expect(find.textContaining('Payment intent recorded'), findsOneWidget);
    });

    testWidgets('invoice not in the ledger → honest state', (tester) async {
      await pump(tester,
          InvoiceScreen(api: _MockApi(), invoiceNo: 'INV-9', onBack: () {}));
      expect(find.textContaining('is not in this school\'s ledger'), findsOneWidget);
    });
  });

  group('requests (row 34) — no read endpoint', () {
    testWidgets('honest empty naming GET /client/requests', (tester) async {
      await pump(tester, RequestsScreen(onNew: () {}));

      expect(find.text('No order requests'), findsOneWidget);
      expect(find.textContaining('GET /client/requests'), findsOneWidget);
      // The old static quote rows are gone.
      expect(find.text('Q-7788'), findsNothing);
      expect(find.text('SmartCard Systems'), findsNothing);
    });
  });

  group('quote (row 41) — GET /client/quotes + real accept', () {
    final q = <String, dynamic>{
      'id': 'bbbbbbbb-2222-4222-8222-222222222222',
      'version': 2,
      'status': 'draft',
      'totalAmount': 9000,
      'currency': 'INR',
      'projectName': 'Annual ID refresh',
      'productKind': 'ID Card',
      'acceptedAt': null,
      'createdAt': '2026-11-22T09:30:00.000Z',
    };

    testWidgets('real fields, absent supplier → dash, accept posts the route',
        (tester) async {
      final api = _MockApi(quotes: [q]);
      await pump(tester,
          QuoteScreen(api: api, quoteId: q['id'] as String, onBack: () {}));

      expect(find.text('Annual ID refresh · 2026-11-22'), findsOneWidget);
      expect(find.text('ID Card'), findsWidgets);
      expect(find.text('—'), findsWidgets); // supplier / GST / validity
      expect(find.text('₹9000'), findsWidgets);

      await tester.tap(find.text('Accept & create PO'));
      await tester.pumpAndSettle();
      expect(api.accepted, [
        {'id': q['id']}
      ]);
      expect(find.textContaining('Quote accepted (server-confirmed)'), findsOneWidget);
    });

    testWidgets('Decline is an honest block naming the missing route',
        (tester) async {
      await pump(
          tester,
          QuoteScreen(
              api: _MockApi(quotes: [q]),
              quoteId: q['id'] as String,
              onBack: () {}));

      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      expect(find.text('Quote not declined'), findsOneWidget);
      expect(
          find.textContaining('POST /client/quotes/:id/decline'), findsOneWidget);
    });

    testWidgets('accepted quote shows the accepted banner, no actions',
        (tester) async {
      final api = _MockApi(quotes: [
        {
          ...q,
          'status': 'accepted',
          'acceptedAt': '2026-11-23T09:00:00.000Z',
        }
      ]);
      await pump(tester,
          QuoteScreen(api: api, quoteId: q['id'] as String, onBack: () {}));

      expect(find.text('Accept & create PO'), findsNothing);
      expect(find.textContaining('Accepted · converted to a print order'),
          findsOneWidget);
    });
  });

  group('social (row 28) — no static recognition feed', () {
    testWidgets('honest "not tracked yet", no fabricated cards or counts',
        (tester) async {
      await pump(tester, SocialScreen(onBack: () {}));

      expect(find.text('Recognition not tracked yet'), findsOneWidget);
      expect(find.textContaining('GET /school/recognition'), findsOneWidget);
      // Every static card + fake reach figure is gone.
      expect(find.text('Campus Excellence'), findsNothing);
      expect(find.text('Dr. Rajesh Khanna'), findsNothing);
      expect(find.text('2,480'), findsNothing);
    });
  });
}
