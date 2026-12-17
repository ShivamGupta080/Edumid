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
  });

  List<dynamic> orders;
  List<dynamic> shipments;
  List<dynamic> reprints;
  List<dynamic> projects;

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

  group('checkout (row 39) — no fake success', () {
    testWidgets('Place order opens the honest C77 blocked dialog',
        (tester) async {
      await pump(tester, const CheckoutScreen());

      await tester.tap(find.byIcon(Icons.add_circle_outline).first);
      await tester.pumpAndSettle();

      final btn = find.widgetWithText(PrButton, 'Place order').first;
      await tester.ensureVisible(btn);
      await tester.pumpAndSettle();
      await tester.tap(btn);
      await tester.pumpAndSettle();

      expect(find.text('Order not placed (C77)'), findsOneWidget);
      expect(find.textContaining('POST /client/orders'), findsOneWidget,
          reason: 'the dialog names the missing route');
      expect(find.text('Order placed (C77).'), findsNothing,
          reason: 'the fake success must be gone');
    });
  });

  group('studio (row 3) — GET /school/projects, no static samples', () {
    testWidgets('renders live design templates', (tester) async {
      await pump(tester, StudioScreen(api: _MockApi(projects: [
        {
          'id': 't1', 'name': 'Navy Crest Master', 'productKind': 'id_card',
          'isGlobal': false, 'versionCount': 3, 'latestVersion': 3,
          'updatedAt': '2026-12-12T09:00:00Z',
        },
      ])));

      expect(find.text('Navy Crest Master'), findsOneWidget);
      expect(find.text('3 versions'), findsOneWidget);
      expect(find.textContaining('Updated 2026-12-12'), findsOneWidget);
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
