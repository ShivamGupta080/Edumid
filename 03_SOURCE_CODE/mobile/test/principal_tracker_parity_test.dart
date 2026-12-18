// PR5 — ID-Card Tracker PIXEL PARITY guards (prototype `tracker_mobile.html`
// + `idcard_actions.js`).
//
// The lead's gap inventory named the prototype strings that had ZERO hits in
// the built screen. This suite pins each one to either a REAL endpoint or an
// honest BLOCKED state (never a dead tap, never a fake success):
//
//   Sort by / Filter by stage / Show all cards   → client-side view (live)
//   Confirm Received                             → POST /orders/shipments/:id/receipt
//   Card Status History                          → GET /school/students/:id/tracking
//   Courier / Tracking ID / AWB / Handed over by → GET /client/shipments
//   Send in Transit / Send Back to Printing      → BLOCKED_SCOPE (C22 vendor)
//   Lock Profile / Prevent further edits …       → BLOCKED (no route; backend ask)
//   Editable Parent Profile Link                 → BLOCKED (no per-student route)
//   Mobile App Download Link                     → BLOCKED (no published route)
//
// C28/G2 stay intact: nothing here invents a stage, and Delivered ≠ Received.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';

class _FakeApi extends Api {
  int schoolCalls = 0;
  final List<String> trackingCalledFor = <String>[];
  final List<Map<String, dynamic>> receiptCalls = <Map<String, dynamic>>[];
  String? receiptShipmentId;

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    schoolCalls++;
    return _roster();
  }

  @override
  Future<List<dynamic>> clientShipments() async => _shipments();

  @override
  Future<Map<String, dynamic>> studentTracking(String id) async {
    trackingCalledFor.add(id);
    return <String, dynamic>{
      'id': id,
      'timeline': const <dynamic>[
        {'type': 'data_recorded', 'at': '2026-12-17T07:00:30.449Z'},
        {'type': 'photo_uploaded', 'at': '2026-12-17T07:00:31.000Z'},
        {'type': 'sent_for_print', 'at': '2026-12-17T07:00:32.470Z'},
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> confirmShipmentReceipt(
      String shipmentId, Map<String, dynamic> body) async {
    receiptShipmentId = shipmentId;
    receiptCalls.add(<String, dynamic>{'id': shipmentId, ...body});
    return <String, dynamic>{'shipment_id': shipmentId, 'action': body['action']};
  }

  @override
  Future<Map<String, dynamic>> sendForPrinting(String id) async =>
      <String, dynamic>{'ok': true};

  @override
  Future<Map<String, dynamic>> updateStudent(
          String id, Map<String, dynamic> body) async =>
      <String, dynamic>{
        'data': <String, dynamic>{'id': id, ...body}
      };
}

List<dynamic> _roster() => <dynamic>[
      // stage 8 — received (all six real cardStage flags true).
      <String, dynamic>{
        'id': 's1',
        'fullName': 'Priya Sharma',
        'admissionNo': 'ADM-3',
        'rollNo': '3',
        'status': 'active',
        'classId': 'c1',
        'className': 'Class 1st',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': true,
          'photoUploaded': true,
          'sentForPrinting': true,
          'proofApproved': true,
          'deliveredToSchool': true,
          'schoolReceiptConfirmed': true,
        },
      },
      // stage 7 — DELIVERED, not received (G2 keeps the two distinct).
      <String, dynamic>{
        'id': 's2',
        'fullName': 'Amit Verma',
        'admissionNo': 'ADM-1',
        'rollNo': '1',
        'status': 'inactive',
        'classId': 'c1',
        'className': 'Class 1st',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': true,
          'photoUploaded': false,
          'sentForPrinting': false,
          'proofApproved': true,
          'deliveredToSchool': true,
          'schoolReceiptConfirmed': false,
        },
      },
      // stage 1 — nothing done (2 fields missing).
      <String, dynamic>{
        'id': 's3',
        'fullName': 'Rahul Gupta',
        'admissionNo': 'ADM-2',
        'rollNo': '2',
        'status': 'active',
        'classId': 'c2',
        'className': 'Class 2nd',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': false,
          'photoUploaded': false,
          'sentForPrinting': false,
          'proofApproved': false,
          'deliveredToSchool': false,
          'schoolReceiptConfirmed': false,
        },
      },
    ];

/// REAL shape of GET /client/shipments (commerce.service `shipments`).
List<dynamic> _shipments() => <dynamic>[
      <String, dynamic>{
        'id': 'sh-1',
        'orderNo': 'PO-100001',
        'projectId': 'p1',
        'projectName': 'Default Project',
        'studentId': 's2',
        'channelCode': 'courier',
        'carrierName': 'Blue Dart Express',
        'trackingNo': 'BD-88231007',
        'status': 'delivered',
        'dispatchedQty': 30,
        'receivedQty': 30,
        'distributedQty': 0,
        'dispatchDate': '2026-12-10T09:00:00.000Z',
        'deliveredAt': '2026-12-12T11:30:00.000Z',
        'createdAt': '2026-12-09T09:00:00.000Z',
      },
    ];

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  void setPhone(WidgetTester tester) {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  Widget screen(_FakeApi api) => MaterialApp(
        home: Scaffold(
          body: IdCardTrackerScreen(
            api: api,
            embedded: true,
            onEditStudent: (_) {},
          ),
        ),
      );

  List<String> texts(WidgetTester tester) => tester
      .widgetList<Text>(find.byType(Text))
      .map((t) => t.data ?? '')
      .toList();

  testWidgets('Sort & Filter sheet: "Sort by" + "Filter by stage" (live counts)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The toolbar's sort button opens the prototype sheet.
    await tester.tap(find.text('Smart priority'));
    await tester.pumpAndSettle();
    expect(find.text('Sort by'), findsOneWidget);
    expect(find.text('Filter by stage'), findsOneWidget);

    // Live counts over the real roster: 3 total, 1 received, 1 delivered.
    expect(find.text('All · 3'), findsOneWidget);
    expect(find.text('Received · 1'), findsOneWidget);
    expect(find.text('Delivered · 2'), findsOneWidget);

    // "Name A–Z" really re-orders (smart floats incomplete first).
    await tester.tap(find.text('Name A–Z'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    final t = texts(tester);
    expect(t.indexOf('Priya Sharma') < t.indexOf('Rahul Gupta'), isTrue,
        reason: 'Name A–Z: Priya before Rahul (smart would float Rahul up)');
  });

  testWidgets('"Show all cards" resets an empty filter result', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.enterText(find.byType(TextField), 'zzzz');
    await tester.pumpAndSettle();
    expect(find.text('No students match this filter.'), findsOneWidget);

    await tester.tap(find.text('Show all cards'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('No students match this filter.'), findsNothing);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
  });

  testWidgets('Need-action pill filters to incomplete cards only',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // 2 of 3 cards still miss a field (Amit: photo, Rahul: data+photo).
    expect(find.text('2 need action'), findsOneWidget);
    await tester.tap(find.text('2 need action'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Priya Sharma'), findsNothing); // complete → filtered out
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Rahul Gupta'), findsOneWidget);
  });

  testWidgets('Form settings toggles a detail-card field (device scope)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Class 1st'), findsWidgets);
    await tester.tap(find.byTooltip('Form settings'));
    await tester.pumpAndSettle();
    expect(find.text('Form settings'), findsWidgets);
    await tester.tap(find.text('Class / Section'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The field is gone from every detail card (session-scoped choice).
    expect(find.text('Class 1st'), findsNothing);
    expect(find.text('Class 2nd'), findsNothing);
  });

  testWidgets('3-dot menu: Send in Transit / Send Back to Printing are honest '
      'BLOCKED_SCOPE (C22 vendor)', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Amit (stage 7) is the first card under smart sort.
    await tester.tap(find.byTooltip('More actions').first);
    await tester.pumpAndSettle();
    expect(find.text('Send in Transit'), findsOneWidget);
    await tester.tap(find.text('Send in Transit'));
    await tester.pumpAndSettle();
    expect(find.textContaining('BLOCKED_SCOPE'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // "Not Received" inside the DELIVERED student's sheet → the prototype's
    // "Send Back to Printing" dialog, honestly BLOCKED_SCOPE (C22).
    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    await tester.tap(find.descendant(
        of: find.byType(StudentDetailPopup),
        matching: find.text('Not Received')));
    await tester.pumpAndSettle();
    expect(find.text('Send Back to Printing'), findsOneWidget);
    expect(find.textContaining('VENDOR action'), findsOneWidget);
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  });

  testWidgets('Share sheet: parent link / download link / Lock Profile are '
      'blocked; Card Status History is REAL', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.byTooltip('More actions').first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Share / parent links'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Editable Parent Profile Link'), findsOneWidget);
    expect(find.text('Mobile App Download Link'), findsOneWidget);
    expect(find.text('Lock Profile'), findsOneWidget);
    expect(find.textContaining('Prevent further edits once verified'),
        findsOneWidget);
    expect(find.text('Card Status History (visible to parents)'), findsOneWidget);

    // REAL stamps from GET /school/students/:id/tracking (Amit = s2). Three
    // events land in the same minute → three identical stamps (stages 1/3/4).
    expect(api.trackingCalledFor, ['s2']);
    expect(find.text('17-DEC-2026 07:00'), findsNWidgets(3));
  });

  testWidgets('Popup logistics block: Courier / AWB / Handed over by / Received '
      'by from the real shipment', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    await tester.scrollUntilVisible(
      find.text('Courier / Company'),
      200,
      scrollable: find
          .descendant(
              of: find.byType(StudentDetailPopup),
              matching: find.byType(Scrollable))
          .first,
    );
    await tester.pumpAndSettle();

    expect(find.text('Courier / Company'), findsOneWidget);
    expect(find.text('Blue Dart Express'), findsOneWidget);
    expect(find.text('Tracking ID / AWB'), findsOneWidget);
    expect(find.text('BD-88231007'), findsOneWidget);
    expect(find.text('Handed over by'), findsOneWidget);
    expect(find.text('Received by'), findsOneWidget);
    expect(find.text('Not confirmed yet'), findsOneWidget);
  });

  testWidgets('Confirm Received → REAL POST /orders/shipments/:id/receipt '
      '(distribute, level teacher)', (tester) async {
    setPhone(tester);
    final api = _FakeApi();
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.descendant(
        of: find.byType(StudentDetailPopup),
        matching: find.text('Mark Received')));
    await tester.pumpAndSettle();
    expect(find.text('Confirm Received'), findsOneWidget);

    await tester.tap(find.text('Confirm Received'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.receiptShipmentId, 'sh-1');
    expect(api.receiptCalls.single['action'], 'distribute');
    expect(api.receiptCalls.single['level'], 'teacher');
    expect(api.receiptCalls.single['qty'], 30);
    expect(api.receiptCalls.single['recipient_name'], 'Amit Verma');
  });
}
