import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/coordinator/coordinator_screens.dart';

/// Wiring regression guards for the COORDINATOR app live endpoints
/// (RBAC Phase E):
///
///   GET /client/orders            -> [Api.clientOrders]          (Orders)
///   GET /client/shipments         -> [Api.clientShipments]       (Delivery)
///   GET /reprint                  -> [Api.reprintRequests]       (Reprints)
///   GET /school/complaints        -> [Api.schoolComplaints]      (Complaints)
///   GET /school/notices           -> [Api.schoolNotices]         (Notices)
///   GET /school/proofs            -> [Api.schoolProofs]          (Proofs)
///   GET /school/profile           -> [Api.schoolProfile]         (Profile)
///   GET /school/overview          -> [Api.schoolOverview]        (Data home)
///   GET /school/students, /school/classes, /school/teachers,
///   /school/staff, /attendance/summary, /school/attendance-trend
///                                   (Home metrics aggregation)
///
/// Asserted here:
///   • the screens call the REAL endpoints and render the LIVE values;
///   • honest-empty (C28): a null/empty endpoint shows the honest empty state
///     (em-dash '—' for absent fields, an explicit empty-state message) — never
///     a fabricated sample row;
///   • NO sample-data leak: the prototype's CData values (Aarav Sharma,
///     'Annual ID Cards 2026-27', 'RR-11024', 'Misprinted card — Class 10A
///     batch', 'Proof review window open — Annual ID Cards', 'PF-3301',
///     'ID Cards — Class 9', 'BlueDart') never render;
///   • a failed read shows PrError + Retry and Retry re-issues the endpoint.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// staff_live_wiring_test.dart / vendor_client_project_wiring_test.dart)
/// records the calls; every other Api member resolves via noSuchMethod.
/// No real network, no database.
class _StubApi implements Api {
  _StubApi();

  Map<String, dynamic> overview = {};
  Map<String, dynamic> profile = {};
  Map<String, dynamic> attSummary = {};
  List<dynamic> sStudents = [];
  List<dynamic> classes = [];
  List<dynamic> teachers = [];
  List<dynamic> staff = [];
  List<dynamic> proofs = [];
  List<dynamic> orders = [];
  List<dynamic> shipments = [];
  List<dynamic> reprints = [];
  List<dynamic> complaints = [];
  List<dynamic> attTrend = [];
  List<dynamic> notices = [];

  bool throwOnOverview = false;
  bool throwOnOrders = false;
  bool throwOnShipments = false;
  bool throwOnReprints = false;
  bool throwOnComplaints = false;
  bool throwOnNotices = false;
  bool throwOnProofs = false;
  bool throwOnProfile = false;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async {
    calls.add('schoolOverview');
    if (throwOnOverview) throw Exception('network down');
    return overview;
  }

  @override
  Future<Map<String, dynamic>> schoolProfile() async {
    calls.add('schoolProfile');
    if (throwOnProfile) throw Exception('network down');
    return profile;
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    calls.add('schoolStudents');
    return sStudents;
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async {
    calls.add('schoolClasses');
    return classes;
  }

  @override
  Future<List<dynamic>> schoolTeachers() async {
    calls.add('schoolTeachers');
    return teachers;
  }

  @override
  Future<List<dynamic>> schoolStaff() async {
    calls.add('schoolStaff');
    return staff;
  }

  @override
  Future<List<dynamic>> schoolProofs() async {
    calls.add('schoolProofs');
    if (throwOnProofs) throw Exception('network down');
    return proofs;
  }

  @override
  Future<List<dynamic>> clientOrders() async {
    calls.add('clientOrders');
    if (throwOnOrders) throw Exception('network down');
    return orders;
  }

  @override
  Future<List<dynamic>> clientShipments() async {
    calls.add('clientShipments');
    if (throwOnShipments) throw Exception('network down');
    return shipments;
  }

  @override
  Future<List<dynamic>> reprintRequests() async {
    calls.add('reprintRequests');
    if (throwOnReprints) throw Exception('network down');
    return reprints;
  }

  @override
  Future<List<dynamic>> schoolComplaints() async {
    calls.add('schoolComplaints');
    if (throwOnComplaints) throw Exception('network down');
    return complaints;
  }

  @override
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) async {
    calls.add('schoolAttendanceTrend');
    return attTrend;
  }

  @override
  Future<List<dynamic>> schoolNotices() async {
    calls.add('schoolNotices');
    if (throwOnNotices) throw Exception('network down');
    return notices;
  }

  @override
  Future<Map<String, dynamic>> attendanceSummary(Map<String, dynamic> query) async {
    calls.add('attendanceSummary');
    return attSummary;
  }
}

/// The prototype sample rows/values that MUST NOT leak into a live screen.
const sampleStudentName = 'Aarav Sharma';
const sampleProjectName = 'Annual ID Cards 2026-27';
const sampleProjectName2 = 'ID Cards — Class 10';
const sampleReprintId = 'RR-11024';
const sampleComplaintSubject = 'Misprinted card — Class 10A batch';
const sampleNoticeTitle = 'Proof review window open — Annual ID Cards';
const sampleProofId = 'PF-3301';
const sampleDeliveryProject = 'ID Cards — Class 9';
const sampleDeliveryCourier = 'BlueDart';

void main() {
  Future<void> settle(WidgetTester tester, Widget child,
      {double height = 3600}) async {
    tester.view.physicalSize = Size(1080, height);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  // ── GET /client/orders (Orders screen — track only) ──────────────────────
  testWidgets('Orders screen calls GET /client/orders and renders the LIVE '
      'order (no sample leak)', (tester) async {
    final api = _StubApi()
      ..orders = [
        {'id': 'o1', 'orderNo': 'PO-9911', 'projectName': 'ID Cards — Class 7', 'productKind': 'ID Card', 'status': 'in_production', 'createdAt': '2026-12-01T09:00:00Z'},
      ];
    await settle(tester, CoordOrdersScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('clientOrders'),
        reason: 'the orders screen must load from GET /client/orders');
    expect(find.text('ID Cards — Class 7'), findsOneWidget);
    expect(find.textContaining('PO-9911'), findsOneWidget);
    // Live status chip, not the stale "track only" sample pill.
    expect(find.text('in_production'), findsOneWidget);
    // C28: qty/progress are NOT served by /client/orders → honest '—'.
    expect(find.text('— cards'), findsOneWidget);
    expect(find.text('—%'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleProjectName), findsNothing);
    expect(find.text(sampleProjectName2), findsNothing);
  });

  testWidgets('Orders screen honest-empty: an empty list shows the honest '
      'empty state (no sample rows)', (tester) async {
    final api = _StubApi()..orders = [];
    await settle(tester, CoordOrdersScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No orders'), findsOneWidget,
        reason: 'an empty orders list must show the honest empty state');
    expect(find.textContaining('No print orders for your campus'), findsOneWidget);
    expect(find.text(sampleProjectName), findsNothing);
    expect(find.text(sampleProjectName2), findsNothing);
  });

  testWidgets('Orders screen shows an error + Retry on failure, and Retry '
      're-issues the read', (tester) async {
    final api = _StubApi()..throwOnOrders = true;
    await settle(tester, CoordOrdersScreen(api: api, onBlocked: (t, r) {}));

    expect(find.textContaining('Could not load order progress'), findsOneWidget,
        reason: 'a failed read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text(sampleProjectName), findsNothing);

    api.throwOnOrders = false;
    api.orders = [
      {'id': 'o2', 'orderNo': 'PO-9912', 'projectName': 'ID Cards — Class 8', 'productKind': 'ID Card', 'status': 'dispatched', 'createdAt': '2026-12-02T09:00:00Z'},
    ];
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('ID Cards — Class 8'), findsOneWidget,
        reason: 'Retry must re-issue clientOrders and render the live order');
    expect(api.calls.where((c) => c == 'clientOrders').length, greaterThan(1));
  });

  // ── GET /client/shipments (Delivery screen) ──────────────────────────────
  testWidgets('Delivery screen calls GET /client/shipments and renders the LIVE '
      'shipment (no sample leak)', (tester) async {
    final api = _StubApi()
      ..shipments = [
        {'id': 's1', 'orderNo': 'PO-9901', 'projectName': 'ID Cards — Class 6', 'channelCode': 'BLUEDART', 'carrierName': 'BlueDart Express', 'trackingNo': 'BD-77001', 'status': 'in_transit', 'dispatchedQty': 44, 'receivedQty': 0, 'createdAt': '2026-12-01T10:00:00Z'},
      ];
    await settle(tester, CoordDeliveryScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('clientShipments'),
        reason: 'the delivery screen must load from GET /client/shipments');
    expect(find.text('ID Cards — Class 6'), findsOneWidget);
    expect(find.textContaining('BlueDart Express'), findsOneWidget);
    expect(find.textContaining('BD-77001'), findsOneWidget);
    expect(find.text('1 shipments'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleDeliveryProject), findsNothing);
    expect(find.text(sampleDeliveryCourier), findsNothing);
  });

  testWidgets('Delivery screen honest-empty on an empty list', (tester) async {
    final api = _StubApi()..shipments = [];
    await settle(tester, CoordDeliveryScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No shipments'), findsOneWidget,
        reason: 'an empty shipments list must show the honest empty state');
    expect(find.text(sampleDeliveryProject), findsNothing);
  });

  // ── GET /reprint (Reprints screen) ───────────────────────────────────────
  testWidgets('Reprints screen calls GET /reprint and renders the LIVE '
      'request (snake_case row, no sample leak)', (tester) async {
    final api = _StubApi()
      ..reprints = [
        {'id': 'rr1', 'order_id': 'o1', 'student_name': 'Live Student Name', 'reason': 'Damaged card', 'quantity': 1, 'status': 'pending', 'created_at': '2026-12-01T09:00:00Z'},
      ];
    await settle(tester, CoordReprintsScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('reprintRequests'),
        reason: 'the reprints screen must load from GET /reprint');
    expect(find.textContaining('Live Student Name'), findsOneWidget);
    expect(find.textContaining('Damaged card'), findsOneWidget);
    // C25: live status chip + count derived from rows, not the sample 2.
    expect(find.text('pending'), findsOneWidget);
    expect(find.text('1 with Principal'), findsOneWidget);
    // No sample leak.
    expect(find.textContaining(sampleReprintId), findsNothing);
  });

  testWidgets('Reprints screen honest-empty on an empty list', (tester) async {
    final api = _StubApi()..reprints = [];
    await settle(tester, CoordReprintsScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No reprint requests'), findsOneWidget,
        reason: 'an empty reprints list must show the honest empty state');
    expect(find.text('0 with Principal'), findsOneWidget);
    expect(find.textContaining(sampleReprintId), findsNothing);
  });

  // ── GET /school/complaints (Complaints screen, C37) ──────────────────────
  testWidgets('Complaints screen calls GET /school/complaints and renders the '
      'LIVE subject; the count counts open (not closed/resolved) only',
      (tester) async {
    final api = _StubApi()
      ..complaints = [
        {'id': 'c1', 'subject': 'Live subject one', 'detail': 'd', 'status': 'open', 'createdAt': '2026-12-01T09:00:00Z'},
        {'id': 'c2', 'subject': 'Live subject two', 'detail': 'd', 'status': 'closed', 'createdAt': '2026-12-01T10:00:00Z'},
        {'id': 'c3', 'subject': 'Live subject three', 'detail': 'd', 'status': 'resolved', 'createdAt': '2026-12-01T11:00:00Z'},
      ];
    await settle(tester, CoordComplaintsScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolComplaints'),
        reason: 'the complaints screen must load from GET /school/complaints');
    expect(find.text('Live subject one'), findsOneWidget);
    expect(find.text('Live subject two'), findsOneWidget);
    expect(find.text('Live subject three'), findsOneWidget);
    // C37: only `open` counts — closed/resolved are excluded.
    expect(find.text('1 open'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleComplaintSubject), findsNothing);
  });

  testWidgets('Complaints screen honest-empty on an empty list', (tester) async {
    final api = _StubApi()..complaints = [];
    await settle(tester, CoordComplaintsScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No complaints'), findsOneWidget,
        reason: 'an empty complaints list must show the honest empty state');
    expect(find.text('0 open'), findsOneWidget);
    expect(find.text(sampleComplaintSubject), findsNothing);
  });

  // ── GET /school/notices (Notices screen) ─────────────────────────────────
  testWidgets('Notices screen calls GET /school/notices and renders the LIVE '
      'notice (no sample leak)', (tester) async {
    final api = _StubApi()
      ..notices = [
        {'id': 'n1', 'title': 'Live coordinator notice', 'body': 'Live body', 'createdAt': '2026-12-01T09:00:00Z', 'readAt': null},
      ];
    await settle(tester, CoordNoticesScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolNotices'),
        reason: 'the notices screen must load from GET /school/notices');
    expect(find.text('Live coordinator notice'), findsOneWidget);
    expect(find.text('Live body'), findsOneWidget);
    // readAt null → unread marker (no boolean `read` field from the backend).
    expect(find.textContaining('2026-12-01T09:00:00Z'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleNoticeTitle), findsNothing);
  });

  testWidgets('Notices screen honest-empty on an empty list', (tester) async {
    final api = _StubApi()..notices = [];
    await settle(tester, CoordNoticesScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No notices'), findsOneWidget,
        reason: 'an empty notices list must show the honest empty state');
    expect(find.text(sampleNoticeTitle), findsNothing);
  });

  // ── GET /school/proofs (Proofs screen) ───────────────────────────────────
  testWidgets('Proofs screen calls GET /school/proofs, renders the LIVE proof '
      'and derives the pending count (no sample leak)', (tester) async {
    final api = _StubApi()
      ..proofs = [
        {'id': 'pf-live-1', 'status': 'pending', 'version': 'v2', 'createdAt': '2026-12-01T09:00:00Z'},
        {'id': 'pf-live-2', 'status': 'approved', 'version': 'v1', 'createdAt': '2026-12-01T10:00:00Z'},
      ];
    await settle(tester, CoordProofsScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolProofs'),
        reason: 'the proofs screen must load from GET /school/proofs');
    expect(find.textContaining('pf-live-1'), findsOneWidget);
    expect(find.text('pending'), findsWidgets);
    // 1 pending of 2 rows — derived live, not CData.proofPending (5).
    expect(find.text('1 pending'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleProofId), findsNothing);
  });

  testWidgets('Proofs screen honest-empty on an empty list', (tester) async {
    final api = _StubApi()..proofs = [];
    await settle(tester, CoordProofsScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No pending corrections'), findsOneWidget,
        reason: 'an empty proofs list must show the honest empty state');
    expect(find.text('0 pending'), findsOneWidget);
    expect(find.text(sampleProofId), findsNothing);
  });

  // ── GET /school/profile (Profile screen) ─────────────────────────────────
  testWidgets('Profile screen calls GET /school/profile and renders the LIVE '
      'name; absent fields show the honest em-dash (no sample leak)',
      (tester) async {
    final api = _StubApi()
      ..profile = {'id': 'u-coord', 'fullName': 'Live Coordinator', 'email': 'live.coord@gvps.edu', 'phone': '+91 90000 00001', 'status': 'active', 'schoolName': 'Green Valley Public School', 'schoolCode': 'GVPS'};
    await settle(tester, CoordProfileScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolProfile'),
        reason: 'the profile screen must load from GET /school/profile');
    expect(find.text('Live Coordinator'), findsWidgets);
    expect(find.text('live.coord@gvps.edu'), findsOneWidget);
    expect(find.textContaining('+91 90000 00001'), findsOneWidget);
    expect(find.text('Green Valley Public School'), findsOneWidget);
    // C28: address/campus/designation/Coordinator ID are not served → '—'.
    expect(find.text('—'), findsWidgets);
    // No sample leak.
    expect(find.text('SCR-GVPS-001'), findsNothing);
    expect(find.text('coordinator@gvps.edu.in'), findsNothing);
    expect(find.text('42, Green Valley Colony, Sector 15, Noida'), findsNothing);
  });

  // ── /school/overview + aggregation (Data home counts) ────────────────────
  testWidgets('Data home screen renders LIVE overview counts; an absent count '
      'renders the honest em-dash (no sample leak)', (tester) async {
    final api = _StubApi()
      ..overview = {
        'schoolName': 'Green Valley Public School',
        'schoolCode': 'GVPS',
        'counts': {'students': 120, 'staff': 14, 'classes': 10},
      };
    await settle(tester, CoordDataHomeScreen(api: api, onOpen: (_) {}));

    expect(api.calls, contains('schoolOverview'),
        reason: 'the data home must load from GET /school/overview');
    expect(find.text('Green Valley Public School'), findsOneWidget);
    expect(find.text('120'), findsWidgets); // students (hero + section card)
    expect(find.text('14'), findsWidgets);  // staff (Teachers + Staff tiles)
    expect(find.text('10'), findsWidgets);  // classes (hero + section card)
    // No sample leak (CData.schoolTotal = 300-ish / CData.teachers.length).
    expect(find.text(sampleStudentName), findsNothing);
  });

  // ── Home metrics aggregation (all contract reads, live) ──────────────────
  testWidgets('Home screen calls the REAL contract endpoints and renders LIVE '
      'metrics (no sample leak)', (tester) async {
    final api = _StubApi()
      ..overview = {'schoolName': 'Green Valley Public School', 'schoolCode': 'GVPS'}
      ..profile = {'fullName': 'Live Coordinator', 'role': 'school_coordinator'}
      ..sStudents = [
        {'id': 's1', 'admissionNo': 'ADM-9001', 'fullName': 'Riya Live', 'rollNo': 12, 'status': 'active', 'className': '10A'},
      ]
      ..classes = [
        {'id': '6A', 'name': '6A', 'studentCount': 42},
      ]
      ..teachers = [
        {'id': 't1', 'fullName': 'Anita Desai', 'status': 'active'},
      ]
      ..staff = [
        {'id': 'st1', 'fullName': 'Ramesh Kumar', 'status': 'active'},
      ]
      ..proofs = [
        {'id': 'pf-live-1', 'status': 'pending', 'version': 'v2', 'createdAt': '2026-12-01T09:00:00Z'},
      ]
      ..orders = [
        {'id': 'o1', 'orderNo': 'PO-9911', 'projectName': 'ID Cards — Class 7', 'productKind': 'ID Card', 'status': 'in_production', 'createdAt': '2026-12-01T09:00:00Z'},
      ]
      ..shipments = [
        {'id': 's1', 'orderNo': 'PO-9901', 'projectName': 'ID Cards — Class 6', 'carrierName': 'BlueDart Express', 'trackingNo': 'BD-77001', 'status': 'delivered', 'dispatchedQty': 44, 'receivedQty': 44, 'createdAt': '2026-12-01T10:00:00Z'},
      ]
      ..reprints = [
        {'id': 'rr1', 'student_name': 'Live Student Name', 'reason': 'Damaged card', 'status': 'pending', 'created_at': '2026-12-01T09:00:00Z'},
      ]
      ..complaints = [
        {'id': 'c1', 'subject': 'Live subject one', 'status': 'open', 'createdAt': '2026-12-01T09:00:00Z'},
      ]
      ..attTrend = [
        {'date': '2026-12-01', 'present': 200, 'absent': 10, 'late': 2, 'total': 212},
      ]
      ..attSummary = {
        'att_date': '2026-12-01',
        'classes': [
          {'class_id': '6A', 'class_name': '6A', 'present': 40, 'absent': 2, 'late': 0, 'total': 42},
        ],
      }
      ..notices = [
        {'id': 'n1', 'title': 'Live coordinator notice', 'body': 'Live body', 'createdAt': '2026-12-01T09:00:00Z', 'readAt': null},
      ];
    await settle(tester, CoordHomeScreen(api: api, onOpen: (_) {}));

    // Every contract read is issued.
    for (final c in ['schoolOverview', 'schoolStudents', 'schoolClasses',
        'schoolTeachers', 'schoolStaff', 'schoolProofs', 'clientOrders',
        'clientShipments', 'reprintRequests', 'schoolComplaints',
        'schoolAttendanceTrend', 'schoolNotices', 'attendanceSummary',
        'schoolProfile']) {
      expect(api.calls, contains(c), reason: 'home must load via $c');
    }
    // Live name + school.
    expect(find.text('Live Coordinator'), findsWidgets);
    expect(find.text('Green Valley Public School'), findsWidgets);
    // Live student name, not the sample.
    expect(find.text(sampleStudentName), findsNothing);
    // No sample project rows.
    expect(find.text(sampleProjectName), findsNothing);
    expect(find.text(sampleProjectName2), findsNothing);
    expect(find.text(sampleComplaintSubject), findsNothing);
    expect(find.text(sampleNoticeTitle), findsNothing);
    expect(find.text(sampleReprintId), findsNothing);
  });

  testWidgets('Home screen stays honest when a contract read returns [] — '
      'empty lists render the em-dash, never a sample number (C28)',
      (tester) async {
    final api = _StubApi()
      ..overview = {'schoolName': 'Green Valley Public School', 'schoolCode': 'GVPS', 'counts': {'students': 120}}
      ..profile = {'fullName': 'Live Coordinator'};
    // All list reads default to [] (no rows) — the honest outcome for an empty
    // source is '—' (C28), NOT a fabricated CData number.
    await settle(tester, CoordHomeScreen(api: api, onOpen: (_) {}));

    expect(find.text('—'), findsWidgets,
        reason: 'an empty source must render the honest em-dash, never a sample');
    expect(find.text(sampleStudentName), findsNothing);
    expect(find.text(sampleProjectName), findsNothing);
    expect(find.text('300'), findsNothing); // sample CData.schoolTotal-like value
  });
}
