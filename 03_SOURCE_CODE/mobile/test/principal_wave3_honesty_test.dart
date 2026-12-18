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
    this.requests = const {},
    this.recognition = const {},
  });

  List<dynamic> invoices;
  List<dynamic> quotes;
  Map<String, dynamic> product;
  bool productThrows;

  final List<Map<String, dynamic>> accepted = [];
  final List<Map<String, dynamic>> paid = [];

  /// requests (row 34/35) + recognition (row 28) recorders
  Map<String, dynamic> requests;
  Map<String, dynamic> createdRequest = const {};
  Map<String, dynamic>? lastRequest;
  Map<String, dynamic> recognition;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> clientRequests({String status = 'all'}) async =>
      requests.isEmpty
          ? {
              'data': const [],
              'meta': {'campuses': 1, 'status': status},
            }
          : requests;

  @override
  Future<Map<String, dynamic>> createClientRequest({
    required List<Map<String, dynamic>> items,
    String note = '',
  }) async {
    lastRequest = {
      'items': items,
      if (note.trim().isNotEmpty) 'note': note,
    };
    return createdRequest.isEmpty
        ? {
            'data': {
              'id': 'r1',
              'requestNo': 'OR-1001',
              'status': 'pending',
              'items': items,
              'totalAmount': 7000,
              'currency': 'INR',
            },
            'meta': {'campusId': 'c1', 'priced': true},
          }
        : createdRequest;
  }

  @override
  Future<Map<String, dynamic>> schoolRecognition() async => recognition.isEmpty
      ? {
          'data': const [],
          'meta': {
            'available': false,
            'reason': 'recognition_not_tracked',
            'campuses': 1,
            'note': 'No recognition/achievement table or write source exists in '
                'EdumID yet.',
          },
        }
      : recognition;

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

  group('requests (row 34) — GET /client/requests live', () {
    testWidgets('empty read → honest empty naming the route', (tester) async {
      await pump(tester, RequestsScreen(api: _MockApi(), onNew: () {}));

      expect(find.text('No order requests'), findsOneWidget);
      expect(find.textContaining('GET /client/requests returned 0 rows'),
          findsOneWidget);
      // The old static quote rows are gone.
      expect(find.text('Q-7788'), findsNothing);
      expect(find.text('SmartCard Systems'), findsNothing);
    });

    testWidgets('real rows → KPIs, filters and a read-only detail sheet',
        (tester) async {
      await pump(
        tester,
        RequestsScreen(
          api: _MockApi(requests: {
            'data': [
              {
                'id': 'r1',
                'requestNo': 'OR-1001',
                'status': 'pending',
                'items': [
                  {
                    'qty': 50,
                    'sku': 'EDU-ID-DS',
                    'name': 'PVC ID Card · Dual Side',
                    'rate': 140,
                    'unit': 'per card',
                    'lineTotal': 7000,
                    'productId': 'P-1001',
                  },
                ],
                'note': 'BW1 live proof',
                'totalAmount': 7000,
                'currency': 'INR',
                'raisedByName': 'Demo Principal',
                'decidedBy': null,
                'decidedByName': null,
                'createdAt': '2026-12-18T02:49:00.000Z',
              },
              {
                'id': 'r2',
                'requestNo': 'OR-1002',
                'status': 'approved',
                'items': [
                  {'qty': 20, 'name': 'Lanyard', 'rate': 40}
                ],
                'totalAmount': 800,
                'currency': 'INR',
                'raisedByName': 'Demo Principal',
                'decidedByName': 'Demo Principal',
                'createdAt': '2026-12-17T05:00:00.000Z',
              },
            ],
            'meta': {'campuses': 1, 'status': 'all'},
          }),
          onNew: () {},
        ),
      );

      expect(find.text('PVC ID Card · Dual Side ×50'), findsOneWidget);
      expect(find.text('₹7000 INR'), findsNothing,
          reason: 'money is formatted, not echoed raw');
      expect(find.text('Pending'), findsWidgets);
      expect(find.text('Approved'), findsWidgets);
      // KPI counts come from the real rows.
      expect(find.text('1'), findsNWidgets(2));
      expect(find.text('No order requests'), findsNothing);

      // Detail sheet is read-only and names the C36 gap.
      await tester.tap(find.text('PVC ID Card · Dual Side ×50'));
      await tester.pumpAndSettle();
      expect(find.text('OR-1001'), findsOneWidget);
      expect(find.textContaining('C36 decision route'), findsOneWidget);
      expect(find.text('Approve'), findsNothing);
      expect(find.text('Reject'), findsNothing);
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

  group('social (row 28) — GET /school/recognition, no static feed', () {
    testWidgets('honest-empty from the server, no fabricated cards or counts',
        (tester) async {
      await pump(tester, SocialScreen(api: _MockApi(), onBack: () {}));

      expect(find.text('No recognition cards yet'), findsOneWidget);
      // The screen quotes the SERVER's reason, not a hard-coded claim.
      expect(find.textContaining('recognition_not_tracked'), findsOneWidget);
      expect(find.textContaining('No recognition/achievement table'),
          findsWidgets);
      // Every static card + fake reach figure is gone.
      expect(find.text('Campus Excellence'), findsNothing);
      expect(find.text('Dr. Rajesh Khanna'), findsNothing);
      expect(find.text('2,480'), findsNothing);
      expect(find.text('—'), findsWidgets, reason: 'Shares / Est. reach');
    });

    testWidgets('real cards render when the route returns them',
        (tester) async {
      await pump(
        tester,
        SocialScreen(
          api: _MockApi(recognition: {
            'data': [
              {
                'title': 'State Science Olympiad — Gold',
                'studentName': 'Aarav Sharma',
                'role': 'Class 10A',
                'date': '2026-12-15',
              },
            ],
            'meta': {'available': true, 'campuses': 1},
          }),
          onBack: () {},
        ),
      );

      expect(find.text('State Science Olympiad — Gold'), findsOneWidget);
      expect(find.textContaining('Aarav Sharma'), findsOneWidget);
      expect(find.text('No recognition cards yet'), findsNothing);
    });
  });
}
