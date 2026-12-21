import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/m3/m3_components.dart';
import 'package:edumid_app/principal/principal_app.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// C28 wiring guards for the Principal home dashboard.
///
/// Three violations this file pins down (all were PrData sample leaks):
///  1. Dashboard KPIs must render LIVE endpoint values (orders / shipments /
///     reprints / complaints / drivers / overview counts / notices), never a
///     hardcoded sample number.
///  2. An empty backend must render the honest em-dash '—' and name the reason
///     (the endpoint / C-number), never a fabricated 0 or a sample value.
///  3. No PrData sample value (principalName / schoolName / project / seed
///     notice) may leak into any rendered widget.
///
/// A hand-rolled `implements Api` stub (no mocktail dep) resolves every
/// network method the home host's `initState` fires; only the methods the
/// dashboard reads are overridden with canned live data. No network / DB.
class _FakeApi implements Api {
  _FakeApi({
    this.overview = const {},
    this.classes = const [],
    this.orders = const [],
    this.shipments = const [],
    this.reprints = const [],
    this.complaints = const [],
    this.drivers = const [],
    this.attTrend = const [],
    this.attSummary = const {},
    this.notices = const [],
    this.throwOverview = false,
  });

  Map<String, dynamic> overview;
  List<dynamic> studentRows = const [];
  List<dynamic> classes;
  List<dynamic> orders;
  List<dynamic> shipments;
  List<dynamic> reprints;
  List<dynamic> complaints;
  List<dynamic> drivers;
  List<dynamic> attTrend;
  Map<String, dynamic> attSummary;
  List<dynamic> notices;
  Map<String, dynamic> profile = const {};
  bool throwOverview;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> schoolOverview() async {
    if (throwOverview) throw Exception('network down');
    return overview;
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async =>
      studentRows;

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<List<dynamic>> clientOrders() async => orders;

  @override
  Future<List<dynamic>> clientShipments() async => shipments;

  @override
  Future<List<dynamic>> reprintRequests() async => reprints;

  @override
  Future<List<dynamic>> schoolComplaints() async => complaints;

  @override
  Future<List<dynamic>> transportDrivers() async => drivers;

  @override
  Future<List<dynamic>> schoolAttendanceTrend({int days = 14}) async =>
      attTrend;

  @override
  Future<Map<String, dynamic>> attendanceSummary(
          Map<String, dynamic> query) async =>
      attSummary;

  @override
  Future<List<dynamic>> schoolNotices() async => notices;

  @override
  Future<Map<String, dynamic>> schoolProfile() async => profile;
}

/// Live endpoint rows: one of each status bucket, so every derived KPI is
/// a real live count (active=3 / in-production=2 / dispatched=1 / delivered=1
/// / open-complaints=1 / pending-reprints=1 / delivery-discrepancy=1 /
/// drivers=2 / students=14 / staff=3 / classes=2 / proofs=2 / notices=1 /
/// attendance 80%).
_FakeApi _liveApi() => _FakeApi(
      overview: {
        'schoolName': 'EdumID Demo Public School',
        'principalName': 'Profile Test',
        'academicYear': '2026-27',
        'counts': {'students': 14, 'staff': 3, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 2,
      },
      classes: [
        {'id': 'c1', 'name': 'Grade 6 - A', 'classScope': 'primary', 'studentCount': 0},
        {'id': 'c2', 'name': 'Grade 6 - B', 'classScope': 'primary', 'studentCount': 0},
      ],
      orders: [
        {'id': 'o1', 'orderNo': 'PO-1', 'projectName': 'Live Order A', 'status': 'in_production'},
        {'id': 'o2', 'orderNo': 'PO-2', 'projectName': 'Live Order B', 'status': 'queued'},
        {'id': 'o3', 'orderNo': 'PO-3', 'projectName': 'Live Order C', 'status': 'dispatched'},
        {'id': 'o4', 'orderNo': 'PO-4', 'projectName': 'Live Order D', 'status': 'delivered'},
      ],
      shipments: [
        {'id': 's1', 'status': 'failed'},
        {'id': 's2', 'status': 'delivered'},
      ],
      reprints: [
        {'id': 'r1', 'status': 'pending'},
        {'id': 'r2', 'status': 'approved'},
      ],
      complaints: [
        {'id': 'c1', 'status': 'open'},
        {'id': 'c2', 'status': 'closed'},
        {'id': 'c3', 'status': 'resolved'},
      ],
      drivers: [
        {'id': 'd1'},
        {'id': 'd2'},
      ],
      attTrend: [
        {'date': '2026-12-08', 'present': 30, 'total': 50},
        {'date': '2026-12-09', 'present': 40, 'total': 50},
      ],
      attSummary: {
        'classes': [
          {'classId': '6A', 'className': '6A', 'present': 40, 'total': 45},
          {'classId': '6B', 'className': '6B', 'present': 30, 'total': 38},
        ],
      },
      notices: [
        {'id': 'n1', 'title': 'Live Notice', 'body': 'Hello', 'createdAt': '2026-12-09'},
      ],
    );

void main() {
  Future<void> pumpHome(WidgetTester tester, _FakeApi api) async {
    // Tall enough that every dashboard section (down to Notices) lays out —
    // the home ListView builds lazily, so a 2400px viewport omits the bottom
    // sections and the finders miss them.
    tester.view.physicalSize = const Size(1080, 8000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(home: PrincipalApp(api: api, role: 'school_admin')),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  String statValue(WidgetTester tester, String label) => tester
      .widget<PrStatCard>(find.byWidgetPredicate(
          (w) => w is PrStatCard && w.label == label))
      .value;

  String snapValue(WidgetTester tester, String label) => tester
      .widget<PrSnapTile>(find.byWidgetPredicate(
          (w) => w is PrSnapTile && w.label == label))
      .value;

  String itemBadge(WidgetTester tester, String title) => tester
          .widget<M3ListItem>(find.byWidgetPredicate(
              (w) => w is M3ListItem && w.title == title))
          .badge ??
      '';

  testWidgets('dashboard KPIs render LIVE endpoint values, never sample',
      (tester) async {
    await pumpHome(tester, _liveApi());

    // Stat grid — live-derived.
    expect(statValue(tester, 'Active projects'), '3',
        reason: '4 orders, 1 delivered => 3 still active (live)');
    expect(statValue(tester, 'Students (school)'), '14',
        reason: 'live overview counts.students');
    expect(statValue(tester, 'Open complaints'), '1',
        reason: '1 open of 3 complaints (closed/resolved excluded)');

    // School snapshot — the prototype's 12 tiles (Teachers · School staff ·
    // Drivers · Classes · Sections · No photo · Data incomplete · Proofs
    // approved · In production · Dispatched · Delivered · Attendance today).
    // A tile whose source list is empty renders `—`, never a fabricated 0.
    expect(snapValue(tester, 'Teachers'), '—',
        reason: 'this fake backend has no GET /school/teachers read');
    expect(snapValue(tester, 'School staff'), '—');
    expect(snapValue(tester, 'Drivers'), '2',
        reason: 'live transportDrivers().length');
    expect(snapValue(tester, 'Classes'), '2',
        reason: 'live schoolClasses().length');
    expect(snapValue(tester, 'Sections'), '1',
        reason: 'distinct classScope across the live classes (both primary)');
    expect(snapValue(tester, 'No photo'), '—',
        reason: 'no student rows -> cardStage unknown, never 0');
    expect(snapValue(tester, 'Data incomplete'), '—');
    expect(snapValue(tester, 'Proofs approved'), '—');
    expect(snapValue(tester, 'In production'), '2',
        reason: 'in_production + queued orders');
    expect(snapValue(tester, 'Dispatched'), '1');
    expect(snapValue(tester, 'Delivered'), '1');
    expect(snapValue(tester, 'Attendance today'), '80%',
        reason: 'latest trend row 40/50');

    // Action needed badges — live counts, not sample.
    expect(itemBadge(tester, 'Reprints with you'), '1');
    expect(itemBadge(tester, 'Delivery discrepancies'), '1');
    expect(itemBadge(tester, 'Open complaints'), '1');

    // Sections render LIVE rows.
    expect(find.textContaining('Grade 6 - A'), findsWidgets,
        reason: 'class-wise summary shows the live class (name · scope)');
    expect(find.text('Live Order A'), findsOneWidget,
        reason: 'production summary shows live projectName');
    expect(find.text('Live Notice'), findsOneWidget,
        reason: 'notices section shows live notice title');
    expect(find.text('Profile Test'), findsOneWidget,
        reason: 'hero shows the live principalName');
  });

  testWidgets('empty backend renders honest em-dash and names the reason',
      (tester) async {
    await pumpHome(tester, _FakeApi(
      overview: {
        'schoolName': 'EdumID Demo Public School',
        'principalName': 'Profile Test',
        'academicYear': '2026-27',
        'counts': {'students': 0, 'staff': 0, 'classes': 0},
        'attendanceToday': null,
        'pendingProofs': 0,
      },
    ));

    // List-derived KPIs -> honest '—' (empty source list).
    expect(statValue(tester, 'Active projects'), '—');
    expect(statValue(tester, 'Open complaints'), '—');
    expect(snapValue(tester, 'Drivers'), '—');
    expect(snapValue(tester, 'Teachers'), '—');
    expect(snapValue(tester, 'School staff'), '—');
    expect(snapValue(tester, 'Sections'), '—');
    expect(snapValue(tester, 'No photo'), '—');
    expect(snapValue(tester, 'Data incomplete'), '—');
    expect(snapValue(tester, 'Proofs approved'), '—');
    expect(snapValue(tester, 'In production'), '—');
    expect(snapValue(tester, 'Dispatched'), '—');
    expect(snapValue(tester, 'Delivered'), '—');
    expect(snapValue(tester, 'Attendance today'), '—');
    expect(itemBadge(tester, 'Reprints with you'), '—');
    expect(itemBadge(tester, 'Delivery discrepancies'), '—');

    // Overview counts are REAL zeros the backend counted — a live 0, not '—'.
    expect(statValue(tester, 'Students (school)'), '0');

    // The honest empty states name the exact endpoint / reason.
    expect(find.textContaining('No notices posted yet'), findsOneWidget);
    expect(find.textContaining('No batches in production yet'), findsOneWidget);
    expect(find.textContaining('No attendance records yet'), findsOneWidget);
    // Action-needed rows keep the C-number reason next to the em-dash value.
    expect(find.textContaining('(C25)'), findsWidgets);
    expect(find.textContaining('(C26)'), findsWidgets);
    expect(find.textContaining('(C37)'), findsWidgets);
  });

  testWidgets('no PrData sample value leaks into any rendered widget',
      (tester) async {
    await pumpHome(tester, _liveApi());

    // The PrData sample constants must NOT appear anywhere on the live home.
    expect(find.text('Dr. Rajesh Khanna'), findsNothing,
        reason: 'PrData.principalName must not leak (hero shows Profile Test)');
    expect(find.text('Green Valley Public School'), findsNothing,
        reason: 'PrData.schoolName must not leak');
    expect(find.text('GVPS-1102'), findsNothing,
        reason: 'PrData.schoolCode must not leak');
    expect(find.text('Annual ID Cards 2026-27'), findsNothing,
        reason: 'PrData.projects[0].name must not leak');
    expect(find.text('Proof review window open — Annual ID Cards'), findsNothing,
        reason: 'PrData.seedNotices[0].title must not leak');
    expect(find.textContaining('Annual ID Cards'), findsNothing,
        reason: 'no sample project name anywhere on the live dashboard');
  });

  testWidgets('core read failure surfaces an error card with Retry',
      (tester) async {
    await pumpHome(tester, _FakeApi(throwOverview: true));
    expect(find.textContaining('Could not reach the school server'),
        findsOneWidget,
        reason: 'a failed core read must show the error card, not a silent em-dash');
    expect(find.text('Retry'), findsOneWidget);
  });

  testWidgets('profile screen shows live profile rows, no PrData sample leak',
      (tester) async {
    final api = _liveApi()
      ..profile = {
        'id': '11111111-2222-3333-4444-555555555555',
        'fullName': 'Profile Test',
        'email': 'principal@demo.edumid',
        'phone': '9876543210',
        'status': 'active',
        'schoolName': 'EdumID Demo Public School',
        'schoolCode': 'DEMO-001',
      };
    await pumpHome(tester, api);
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('My Profile'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Live values render (hero name + personal row; hero tag + employment row).
    expect(find.text('Profile Test'), findsWidgets);
    expect(find.text('principal@demo.edumid'), findsOneWidget,
        reason: 'personal rows are built from the live profile, not sample');
    expect(find.text('9876543210'), findsOneWidget);
    expect(find.text('DEMO-001'), findsOneWidget);
    // Fields the endpoint does NOT return (DOB/address/designation) never appear.
    expect(find.textContaining('Date of birth'), findsNothing);
    expect(find.textContaining('Designation'), findsNothing);
    // No PrData sample value leaks onto the live profile screen.
    expect(find.text('Dr. Rajesh Khanna'), findsNothing);
    expect(find.text('Green Valley Public School'), findsNothing);
  });

  testWidgets('profile screen with no server rows shows honest empty markers',
      (tester) async {
    // profile defaults to {} -> the endpoint returned no data -> honest empties.
    await pumpHome(tester, _liveApi());
    await tester.tap(find.text('More'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('My Profile'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.textContaining('No personal details returned'),
        findsOneWidget,
        reason: 'honest empty state names the missing live data');
    expect(find.textContaining('No employment details returned'),
        findsOneWidget);
    // Hero falls back to the honest em-dash, never a sample name.
    expect(find.text('—'), findsWidgets);
    expect(find.text('Dr. Rajesh Khanna'), findsNothing);
    expect(find.text('Green Valley Public School'), findsNothing);
  });
}
