import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_ops.dart';
import 'package:edumid_app/principal/principal_studio.dart';
import 'package:edumid_app/principal/principal_vorder.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// PRINCIPAL wave-1 honesty: no sample rows shown as real, no fake success.
///
/// Same recorder-mock pattern as principal_reprint_wiring_test.dart: a stub
/// `implements Api` records/returns what each test needs, everything else
/// resolves via noSuchMethod. The assertions are about what is NOT rendered
/// (the `PrData` sample collections) as much as what is.
class _MockApi implements Api {
  _MockApi({
    this.orders = const [],
    this.shipments = const [],
    this.reprints = const [],
    this.projects = const [],
    this.catalogRows = const [],
    this.placedOrder = const {},
    this.designProjects = const [],
  });

  List<dynamic> orders;
  List<dynamic> shipments;
  List<dynamic> reprints;
  List<dynamic> projects;
  List<dynamic> catalogRows;
  Map<String, dynamic> placedOrder;

  /// PR3 Design & Proof Studio: GET /school/design-projects.
  List<dynamic> designProjects;

  // checkout recorder (row 39)
  List<Map<String, dynamic>>? lastOrderItems;
  Map<String, dynamic>? lastOrderAddress;
  String? lastOrderPayment;
  Map<String, dynamic> lastOrderBody = const {};

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> clientOrders() async => orders;

  @override
  Future<List<dynamic>> clientShipments() async => shipments;

  @override
  Future<List<dynamic>> reprintRequests() async => reprints;

  @override
  Future<List<dynamic>> schoolProjects() async => projects;

  @override
  Future<List<dynamic>> schoolDesignProjects() async => designProjects;

  @override
  Future<List<dynamic>> catalog() async => catalogRows;

  @override
  Future<Map<String, dynamic>> placeClientOrder({
    required List<Map<String, dynamic>> items,
    required Map<String, dynamic> address,
    String paymentMethod = 'cod',
    String note = '',
  }) async {
    lastOrderItems = items;
    lastOrderAddress = address;
    lastOrderPayment = paymentMethod;
    lastOrderBody = {
      'items': items,
      'address': address,
      'paymentMethod': paymentMethod,
      if (note.trim().isNotEmpty) 'note': note,
    };
    return placedOrder.isEmpty ? {'data': <String, dynamic>{}} : placedOrder;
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

  group('projects (row 2) — GET /client/orders, no PrData.projects', () {
    testWidgets('renders live print orders and counts them', (tester) async {
      final api = _MockApi(orders: [
        {
          'id': 'o1', 'orderNo': 'PO-9001', 'version': 2,
          'status': 'In Production', 'projectName': 'Annual ID Cards',
          'productKind': 'id_card', 'createdAt': '2026-12-18T10:00:00Z',
        },
        {
          'id': 'o2', 'orderNo': 'PO-9002', 'version': 1,
          'status': 'Delivered', 'projectName': 'Staff Cards',
          'productKind': 'id_card', 'createdAt': '2026-12-10T10:00:00Z',
        },
      ]);
      await pump(tester, ProjectsScreen(
          api: api, onOpenOrders: () {}, onOpenStudio: () {}));

      expect(find.text('2 total'), findsOneWidget,
          reason: 'the total counts the LIVE order rows');
      expect(find.text('Annual ID Cards'), findsOneWidget);
      expect(find.text('Staff Cards'), findsOneWidget);
      // The PrData sample projects must be gone.
      expect(find.text('Annual ID Cards 2026-27'), findsNothing);
      expect(find.text('Sunrise Print Co.'), findsNothing);
      expect(find.textContaining('Server-aggregated stage counts'), findsNothing);
    });

    testWidgets('empty list is an honest "No projects yet" state',
        (tester) async {
      await pump(tester, ProjectsScreen(
          api: _MockApi(), onOpenOrders: () {}, onOpenStudio: () {}));

      expect(find.text('No projects yet'), findsOneWidget);
      expect(find.text('Annual ID Cards 2026-27'), findsNothing);
    });
  });

  group('orders (row 13) — live rows, no sample stage counts', () {
    testWidgets('renders the live order and never the sample stage numbers',
        (tester) async {
      await pump(tester, OrdersScreen(api: _MockApi(orders: [
        {
          'id': 'o1', 'orderNo': 'PO-9001', 'version': 3,
          'status': 'In Production', 'projectName': 'Annual ID Cards',
          'productKind': 'id_card', 'createdAt': '2026-12-18T10:00:00Z',
        },
      ])));

      expect(find.textContaining('Order PO-9001'), findsOneWidget);
      expect(find.text('Order created'), findsOneWidget,
          reason: 'the timeline is built from real timestamps');
      // The PrData sample project card / vendor / qty must not appear.
      expect(find.text('Sunrise Print Co.'), findsNothing);
      expect(find.text('431'), findsNothing);
      expect(find.text('615'), findsNothing);
    });

    testWidgets('empty list is an honest empty state', (tester) async {
      await pump(tester, OrdersScreen(api: _MockApi()));
      expect(find.text('No orders yet'), findsOneWidget);
    });
  });

  group('delivery (row 14) — no PrData.deliveries fallback', () {
    testWidgets('renders live shipments with the real receipt actions',
        (tester) async {
      await pump(tester, DeliveryScreen(api: _MockApi(shipments: [
        {
          'id': 's1', 'orderNo': 'PO-9001', 'projectName': 'Annual ID Cards',
          'carrierName': 'Delhivery', 'trackingNo': 'DLH-123',
          'status': 'in_transit', 'dispatchedQty': 90, 'receivedQty': 0,
          'dispatchDate': '2026-12-15T00:00:00Z',
        },
      ])));

      expect(find.text('Annual ID Cards'), findsOneWidget);
      expect(find.textContaining('DLH-123'), findsOneWidget);
      expect(find.widgetWithText(PrButton, 'Confirm receipt'), findsOneWidget,
          reason: 'the receipt action is a real button, not a stub');
      expect(find.widgetWithText(PrButton, 'Report'), findsOneWidget);
    });

    testWidgets('empty list shows the honest empty state', (tester) async {
      await pump(tester, DeliveryScreen(api: _MockApi()));
      expect(find.text('No deliveries yet'), findsOneWidget);
      expect(find.text('BlueDart'), findsNothing);
      expect(find.text('DLV-5521'), findsNothing);
    });
  });

  group('reprints (row 15) — no PrData.reprints fallback', () {
    testWidgets('renders the live pending row with a real Approve action',
        (tester) async {
      await pump(tester, ReprintsScreen(api: _MockApi(reprints: [
        {
          'id': '3f9c1e2a-1111-4a2b-9c3d-000000000001',
          'status': 'pending',
          'student_name': 'Anita Desai',
        },
      ])));

      expect(find.text('1 awaiting'), findsOneWidget);
      expect(find.widgetWithText(PrButton, 'Approve'), findsOneWidget);
      expect(find.text('No reprint requests'), findsNothing);
      expect(find.textContaining('RR-11024'), findsNothing);
    });

    testWidgets('empty list shows the honest empty state', (tester) async {
      await pump(tester, ReprintsScreen(api: _MockApi()));
      expect(find.text('No reprint requests'), findsOneWidget);
      expect(find.textContaining('RR-11024'), findsNothing);
    });
  });

  group('checkout (row 39) — POST /client/orders, no fake success', () {
    testWidgets('empty catalogue → honest empty cart, no invented products',
        (tester) async {
      await pump(tester, CheckoutScreen(api: _MockApi()));

      expect(find.text('Your cart is empty'), findsOneWidget);
      expect(find.textContaining('₹140'), findsNothing,
          reason: 'the static _catalog sample is gone');
      expect(find.text('Order placed (C77).'), findsNothing);
    });

    testWidgets('cart → address → bill → pay posts the real body and shows '
        'the SERVER order number', (tester) async {
      final api = _MockApi(
        catalogRows: [
          {
            'id': 'P-1001',
            'name': 'PVC ID Card · Dual Side',
            'rate': 140,
            'unit': 'per card',
            'moq': 50,
            'purchasable': true,
          },
        ],
        placedOrder: {
          'data': {
            'id': 'ord-1',
            'orderNo': 'PO100001070C8E',
            'status': 'draft',
            'subtotal': 7000,
            'amount': 7000,
            'items': [
              {'qty': 50},
            ],
            'paymentMethod': 'upi',
            'payment': {
              'status': 'not_charged',
              'reason': 'C87 — only a server-verified gateway callback marks a '
                  'payment paid.',
            },
          },
          'meta': {'campusId': 'c1', 'charged': false, 'invoiced': false},
        },
      );
      await pump(tester, CheckoutScreen(api: api));

      // Cart: add one catalogue line (steps by the real MOQ).
      final add = find.widgetWithText(PrButton, 'Add').first;
      await tester.ensureVisible(add);
      await tester.tap(add);
      await tester.pumpAndSettle();
      expect(find.text('50 units'), findsOneWidget);

      final toAddr = find.widgetWithText(PrButton, 'Continue to address');
      await tester.ensureVisible(toAddr);
      await tester.tap(toAddr);
      await tester.pumpAndSettle();

      await tester.enterText(
          find.widgetWithText(TextField, 'Full name'), 'Demo Public School');
      await tester.enterText(
          find.widgetWithText(TextField, 'School / organisation'), 'Vijay Nagar');
      await tester.enterText(find.widgetWithText(TextField, 'City'), 'Indore');
      await tester.enterText(find.widgetWithText(TextField, 'PIN code'), '452001');
      await tester.enterText(
          find.widgetWithText(TextField, 'Phone'), '9876543210');
      await tester.pumpAndSettle();

      final save = find.widgetWithText(PrButton, 'Save & continue');
      await tester.ensureVisible(save);
      await tester.tap(save);
      await tester.pumpAndSettle();

      final toPay = find.widgetWithText(PrButton, 'Continue to payment');
      await tester.ensureVisible(toPay);
      await tester.tap(toPay);
      await tester.pumpAndSettle();

      final pay = find.widgetWithText(PrButton, 'Pay ₹7000').first;
      await tester.ensureVisible(pay);
      await tester.tap(pay);
      await tester.pumpAndSettle();

      // Success comes ONLY from the server's own answer.
      expect(find.text('Order placed'), findsOneWidget);
      expect(find.textContaining('PO100001070C8E'), findsWidgets);
      expect(find.textContaining('not_charged'), findsOneWidget);

      // The request body carried items + address + method, and NO total.
      expect(api.lastOrderItems, [
        {'product_id': 'P-1001', 'qty': 50}
      ]);
      expect(api.lastOrderAddress?['pin'], '452001');
      expect(api.lastOrderPayment, 'upi');
      expect(api.lastOrderBody.containsKey('total'), isFalse,
          reason: 'the server computes the money');
      expect(api.lastOrderBody.containsKey('amount'), isFalse);
    });
  });

  group('studio (row 3) — GET /school/design-projects, no static samples', () {
    testWidgets('renders live design projects', (tester) async {
      await pump(tester, StudioScreen(api: _MockApi(designProjects: [
        {
          'id': 'p1', 'name': 'Navy Crest ID Card', 'scope': 'All campuses · Students',
          'designCount': 1, 'status': 'draft', 'due': '2026-12-15',
          'stat': '6 cards', 'locked': false,
        },
      ])));

      expect(find.text('Navy Crest ID Card'), findsOneWidget);
      expect(find.text('1 designs'), findsOneWidget);
      expect(find.text('Due 2026-12-15'), findsOneWidget);
      expect(find.text('Estimated volume · 6 cards'), findsOneWidget);
      // The static sample projects must be gone.
      expect(find.text('Annual ID Card 2026–27'), findsNothing);
      expect(find.textContaining('2,140 cards'), findsNothing);
    });

    testWidgets('empty list shows an honest empty state', (tester) async {
      await pump(tester, StudioScreen(api: _MockApi()));
      expect(find.text('No design projects yet'), findsOneWidget);
    });
  });
}
