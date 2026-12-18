import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/m3/m3_components.dart';
import 'package:edumid_app/principal/principal_ops.dart';
import 'package:edumid_app/principal/principal_vorder.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// PRINCIPAL wave-4b honesty (rows 13 / 31 / 32 / 35 / 40).
///
/// Same recorder-mock pattern as the wave-1..4a tests: a stub `implements Api`
/// returns exactly what each screen needs and records the writes. The assertions
/// are about REAL derivation (a KPI computed from live rows, a stage taken from
/// the order's own `status`) and about what must NOT appear (the seeded
/// `_purchase` / `_quotes` rows, a dead Pay button, a fake success).
class _MockApi implements Api {
  _MockApi({
    this.orders = const [],
    this.quotes = const [],
    this.invoices = const [],
    this.products = const [],
    this.requestThrows = true,
  });

  List<dynamic> orders;
  List<dynamic> quotes;
  List<dynamic> invoices;
  List<dynamic> products;
  bool requestThrows;

  /// Payments recorded through the real route (invoice id → amount).
  final Map<String, num> paid = {};
  final List<Map<String, dynamic>> requests = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> clientOrders() async => orders;

  @override
  Future<List<dynamic>> clientQuotes() async => quotes;

  @override
  Future<List<dynamic>> clientInvoices() async => invoices;

  @override
  Future<List<dynamic>> catalog() async => products;

  @override
  Future<Map<String, dynamic>> initiateClientPayment({
    required String invoiceId,
    required num amount,
    String? currency,
    String gatewayRef = 'razorpay',
  }) async {
    paid[invoiceId] = amount;
    return <String, dynamic>{'payment_id': 'pay-1', 'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> sendVendorRequest({
    required String product,
    required String qty,
    String note = '',
    List<Map<String, dynamic>>? items,
  }) async {
    requests.add(<String, dynamic>{
      'product': product,
      'qty': qty,
      'note': note,
      if (items != null) 'items': items,
    });
    if (requestThrows) {
      throw Exception('Cannot POST /client/requests (HTTP 404)');
    }
    return <String, dynamic>{'id': 'req-1'};
  }

  /// BW1 (row 35): the canonical raise-a-request route.
  @override
  Future<Map<String, dynamic>> createClientRequest({
    required List<Map<String, dynamic>> items,
    String note = '',
  }) async {
    requests.add(<String, dynamic>{
      'items': items,
      if (note.trim().isNotEmpty) 'note': note,
    });
    if (requestThrows) {
      throw Exception('POST /client/requests 400 CAMPUS_NOT_FOUND');
    }
    return <String, dynamic>{
      'data': <String, dynamic>{
        'id': 'req-1',
        'requestNo': 'OR-1001',
        'status': 'pending',
        'items': items,
        'totalAmount': 2250,
        'currency': 'INR',
      },
      'meta': <String, dynamic>{'campusId': 'c1', 'priced': true},
    };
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

  group('purchase (row 31) — PO dashboard from GET /client/orders', () {
    testWidgets('KPIs + stage are derived from the live rows, no _purchase',
        (tester) async {
      final api = _MockApi(orders: [
        {
          'id': 'o1', 'orderNo': 'PO-9001', 'version': 2, 'status': 'printing',
          'projectName': 'Annual ID Cards', 'productKind': 'id_card',
          'createdAt': '2026-12-18T10:00:00Z',
        },
        {
          'id': 'o2', 'orderNo': 'PO-9002', 'version': 1, 'status': 'delivered',
          'projectName': 'Staff Cards', 'productKind': 'id_card',
          'createdAt': '2026-12-10T10:00:00Z',
        },
      ]);
      await pump(tester, PurchaseScreen(api: api, onRaise: () {}));

      // Active orders = the live rows that are neither draft/delivered/closed.
      expect(find.text('1'), findsOneWidget,
          reason: 'Active orders counts the real statuses');
      // Units / order value are not in the payload → honest dash.
      expect(find.text('—'), findsWidgets);
      // The order's own stage comes from the real `status`.
      expect(find.text('Stage In production'), findsOneWidget);
      expect(find.text('Stage Delivered'), findsOneWidget);
      expect(find.textContaining('PO-9001'), findsOneWidget);
      // The seeded sample PO rows are gone.
      expect(find.text('PO-2041'), findsNothing);
      expect(find.text('PO-2040'), findsNothing);
      expect(find.textContaining('Card Sleeve ×300'), findsNothing);
    });

    testWidgets('BW2 units + totalAmount fill the Units / Order value KPIs',
        (tester) async {
      final api = _MockApi(orders: [
        {'id': 'o1', 'orderNo': 'PO-1', 'status': 'printing', 'units': 100, 'totalAmount': 2500},
        {'id': 'o2', 'orderNo': 'PO-2', 'status': 'queued', 'units': 50, 'totalAmount': 1250},
        {'id': 'o3', 'orderNo': 'PO-3', 'status': 'draft'}, // no quote -> unknown
      ]);
      await pump(tester, PurchaseScreen(api: api, onRaise: () {}));

      expect(find.text('150'), findsOneWidget,
          reason: 'Units = Σ units of the orders that report one (null is not 0)');
      expect(find.text('₹3750'), findsOneWidget,
          reason: 'Order value = Σ totalAmount of the same orders');
      // The per-order card now shows the real money + units line.
      expect(find.textContaining('₹2500 · 100 units'), findsOneWidget);
    });

    testWidgets('filter chips narrow the live rows', (tester) async {
      final api = _MockApi(orders: [
        {'id': 'o1', 'orderNo': 'PO-9001', 'status': 'printing', 'projectName': 'A'},
        {'id': 'o2', 'orderNo': 'PO-9002', 'status': 'delivered', 'projectName': 'B'},
      ]);
      await pump(tester, PurchaseScreen(api: api, onRaise: () {}));

      await tester.tap(find.widgetWithText(M3Chip, 'Delivered'));
      await tester.pumpAndSettle();

      expect(find.text('PO-9002'), findsOneWidget);
      expect(find.text('PO-9001'), findsNothing,
          reason: 'the Delivered filter drops the printing order');
    });

    testWidgets('empty ledger is an honest empty state, raise stays real',
        (tester) async {
      var raised = 0;
      await pump(tester,
          PurchaseScreen(api: _MockApi(), onRaise: () => raised++));

      expect(find.text('No purchase orders'), findsOneWidget);
      expect(find.text('PO-2041'), findsNothing);

      await tester.tap(find.widgetWithText(PrButton, 'Raise a new order request'));
      await tester.pumpAndSettle();
      expect(raised, 1, reason: 'Raise navigates to the real builder');
    });
  });

  group('invoices (row 32) — KPIs + GST + real Pay route', () {
    testWidgets('KPIs and GST are computed from the live ledger',
        (tester) async {
      final api = _MockApi(invoices: [
        {
          'id': '11111111-1111-1111-1111-111111111111',
          'invoice_no': 'INV1001', 'kind': 'final', 'status': 'issued',
          'amount': 1000, 'gst_amount': 180, 'currency': 'INR',
          'issued_at': '2026-12-12T00:00:00Z', 'paid_amount': 0,
        },
        {
          'id': '22222222-2222-2222-2222-222222222222',
          'invoice_no': 'INV1002', 'kind': 'advance', 'status': 'paid',
          'amount': 500, 'gst_amount': 90, 'currency': 'INR',
          'issued_at': '2026-12-05T00:00:00Z', 'paid_amount': 590,
        },
      ]);
      await pump(tester, InvoicesScreen(api: api, onOpen: (_) {}));

      expect(find.text('2'), findsWidgets, reason: 'Invoices = live rows');
      expect(find.text('1'), findsOneWidget, reason: 'Open = balance > 0');
      // balance due = (1000+180-0) + (500+90-590) = 1180
      expect(find.text('₹1180'), findsWidgets,
          reason: 'KPI + the open invoice total are both 1180');
      expect(find.text('GST ₹180 · INR'), findsOneWidget);
      expect(
          find.text('Balance due: ₹1180 · due date — · order —'), findsOneWidget,
          reason: 'BW2 adds dueDate + orderNo; both are null on this invoice '
              'payload so they render the honest em-dash');
      expect(find.text('INV1001'), findsOneWidget);
    });

    testWidgets('Pay is a real button that posts the payment route',
        (tester) async {
      final api = _MockApi(invoices: [
        {
          'id': '11111111-1111-1111-1111-111111111111',
          'invoice_no': 'INV1001', 'kind': 'final', 'status': 'issued',
          'amount': 1000, 'gst_amount': 180, 'currency': 'INR',
          'issued_at': '2026-12-12T00:00:00Z', 'paid_amount': 0,
        },
      ]);
      await pump(tester, InvoicesScreen(api: api, onOpen: (_) {}));

      await tester.tap(find.widgetWithText(PrButton, 'Pay'));
      await tester.pumpAndSettle();
      expect(find.text('Start payment'), findsOneWidget,
          reason: 'a real payment is confirmed first');
      await tester.tap(find.widgetWithText(FilledButton, 'Start'));
      await tester.pumpAndSettle();

      expect(api.paid['11111111-1111-1111-1111-111111111111'], 1000,
          reason: 'the server due rule: amount − successful payments');
      expect(find.textContaining('Payment intent recorded'), findsOneWidget);
      expect(find.textContaining('Only the verified gateway webhook'),
          findsOneWidget);
    });

    testWidgets('empty ledger is honest', (tester) async {
      await pump(tester, InvoicesScreen(api: _MockApi(), onOpen: (_) {}));
      expect(find.text('No invoices'), findsOneWidget);
      expect(find.text('INV1001'), findsNothing);
    });
  });

  group('newrequest (row 35) — the prototype order builder', () {
    testWidgets('catalogue comes from GET /public/catalog, MOQ stepper works',
        (tester) async {
      final api = _MockApi(products: [
        {
          'id': 'p1', 'name': 'PVC ID Card', 'rate': 45, 'unit': 'per card',
          'moq': 50,
        },
      ]);
      await pump(tester, NewRequestScreen(api: api));

      expect(find.text('Order builder'), findsOneWidget);
      expect(find.text('₹45 per card · MOQ 50'), findsOneWidget);
      expect(find.text('Add at least one unit to submit.'), findsOneWidget);

      await tester.tap(find.widgetWithText(PrButton, '+'));
      await tester.pumpAndSettle();

      expect(find.text('Request summary'), findsOneWidget);
      expect(find.text('50 units'), findsOneWidget,
          reason: 'the stepper moves in MOQ units');
      expect(find.text('Estimated value'), findsOneWidget);
      expect(find.text('₹2250'), findsWidgets,
          reason: 'the summary line and the estimated value both use the rate');
    });

    testWidgets('submit posts the line payload and never fakes success',
        (tester) async {
      final api = _MockApi(products: [
        {'id': 'p1', 'name': 'PVC ID Card', 'rate': 45, 'unit': 'per card', 'moq': 50},
      ]);
      await pump(tester, NewRequestScreen(api: api));

      await tester.tap(find.widgetWithText(PrButton, '+'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(PrButton, 'Submit order request'));
      await tester.pumpAndSettle();

      // Real round-trip happened with the prototype's line items.
      expect(api.requests.length, 1);
      expect(api.requests.single['items'], [
        {'product_id': 'p1', 'qty': 50},
      ]);
      // The server rejected it → honest dialog naming the route, no fake success.
      expect(find.text('Request not sent'), findsOneWidget);
      expect(find.textContaining('POST /client/requests'), findsOneWidget);
      expect(find.textContaining('CAMPUS_NOT_FOUND'), findsOneWidget,
          reason: 'the server message is surfaced, not swallowed');
      expect(find.textContaining('raised'), findsNothing);
    });

    testWidgets('a real 2xx is the ONLY success path', (tester) async {
      final api = _MockApi(requestThrows: false, products: [
        {'id': 'p1', 'name': 'PVC ID Card', 'rate': 45, 'unit': 'per card', 'moq': 50},
      ]);
      await pump(tester, NewRequestScreen(api: api));

      await tester.tap(find.widgetWithText(PrButton, '+'));
      await tester.pumpAndSettle();
      await tester.tap(find.widgetWithText(PrButton, 'Submit order request'));
      await tester.pumpAndSettle();

      // The confirmation prints the SERVER's request number + priced total.
      expect(find.text('Request OR-1001 raised'), findsOneWidget,
          reason: 'success comes only from the server confirming the POST');
      expect(find.textContaining('Server-priced total: ₹2250'), findsOneWidget);
      expect(find.text('Request not sent'), findsNothing);
    });

    testWidgets('empty catalogue is an honest empty state', (tester) async {
      await pump(tester, NewRequestScreen(api: _MockApi()));
      expect(find.text('No catalogue items'), findsOneWidget);
      expect(find.text('PVC ID Card'), findsNothing);
    });
  });

  group('quotes (row 40) — KPI row from GET /client/quotes', () {
    testWidgets('KPIs are live and the _quotes samples are gone',
        (tester) async {
      final api = _MockApi(quotes: [
        {
          'id': 'aaaaaaaa-1111-1111-1111-111111111111', 'version': 1,
          'status': 'sent', 'totalAmount': 9000, 'currency': 'INR',
          'projectName': 'Annual ID Cards', 'productKind': 'id_card',
          'createdAt': '2026-11-22T00:00:00Z',
        },
        {
          'id': 'bbbbbbbb-2222-2222-2222-222222222222', 'version': 2,
          'status': 'accepted', 'totalAmount': 17000, 'currency': 'INR',
          'projectName': 'RFID Readers', 'productKind': 'hardware',
          'acceptedAt': '2026-11-20T00:00:00Z',
          'createdAt': '2026-11-19T00:00:00Z',
        },
      ]);
      await pump(tester, QuotesScreen(api: api, onOpen: (_) {}));

      expect(find.text('1'), findsOneWidget, reason: 'Open quotes = sent');
      expect(find.text('₹9000'), findsWidgets,
          reason: 'Awaiting decision = value of the open quotes');
      expect(find.text('2'), findsOneWidget, reason: 'All quotes');
      expect(find.textContaining('supplier —'), findsWidgets);
      // The seeded sample quotes must not be rendered.
      expect(find.text('Q-7788'), findsNothing);
      expect(find.text('Q-7787'), findsNothing);
      expect(find.text('SmartCard Systems'), findsNothing);
    });

    testWidgets('empty list uses the prototype copy', (tester) async {
      await pump(tester, QuotesScreen(api: _MockApi(), onOpen: (_) {}));
      expect(find.text('No quotes'), findsOneWidget);
      expect(find.text('Received supplier quotes appear here.'), findsOneWidget);
    });
  });

  group('orders (row 13) — stage funnel from the real status', () {
    testWidgets('the order\'s own stage is marked, counts stay honest —',
        (tester) async {
      await pump(tester, OrdersScreen(api: _MockApi(orders: [
        {
          'id': 'o1', 'orderNo': 'PO-9001', 'version': 3, 'status': 'released',
          'projectName': 'Annual ID Cards', 'productKind': 'id_card',
          'createdAt': '2026-12-18T10:00:00Z',
        },
      ])));

      expect(find.text('current'), findsOneWidget,
          reason: 'exactly one stage is the order\'s current stage');
      expect(find.text('Printing'), findsOneWidget,
          reason: 'released → Printing on the prototype funnel');
      // Progress is derived from the real stage (1 of 5 steps).
      expect(find.text('20%'), findsOneWidget);
      // Card counts are not returned → never invented.
      expect(find.textContaining('Per-stage card counts are not returned'),
          findsOneWidget);
      expect(find.text('431'), findsNothing);
      expect(find.text('615'), findsNothing);
    });

    testWidgets('an unknown status shows no guessed stage', (tester) async {
      await pump(tester, OrdersScreen(api: _MockApi(orders: [
        {'id': 'o1', 'orderNo': 'PO-9001', 'status': 'weird', 'projectName': 'A'},
      ])));

      expect(find.text('current'), findsNothing);
      expect(find.textContaining('Order PO-9001'), findsOneWidget);
    });
  });
}
