import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_activity.dart';
import 'package:edumid_app/principal/principal_addclass.dart';
import 'package:edumid_app/principal/principal_members.dart';
import 'package:edumid_app/principal/principal_ops.dart';
import 'package:edumid_app/principal/principal_vorder.dart';

/// PRINCIPAL wave-2 honesty: attendance alerts / attendance record / transport /
/// product updates / app activity render REAL server fields or an explicit
/// honest state — never `PrData` sample rows, never a hard-coded count.
///
/// Same recorder-mock pattern as principal_wave1_honesty_test.dart: a stub
/// `implements Api` returns only what each test needs; everything else resolves
/// via noSuchMethod.
class _MockApi implements Api {
  _MockApi({
    this.drivers = const [],
    this.classes = const [],
    this.summary = const {},
    this.records = const [],
    this.profile = const {},
    this.activity = const {},
    this.routes = const [],
    this.routesMeta = const {},
    this.liveFleet = const [],
  });

  List<dynamic> drivers;
  List<dynamic> classes;
  Map<String, dynamic> summary;
  List<dynamic> records;
  Map<String, dynamic> profile;

  /// `GET /transport/live` rows for the Trips sheet.
  List<dynamic> liveFleet;

  /// BW2 `GET /transport/routes` rows + envelope meta (row 23).
  List<dynamic> routes;
  Map<String, dynamic> routesMeta;

  @override
  Future<Map<String, dynamic>> transportRoutesEnvelope() async => {
        'data': routes,
        'meta': routesMeta.isEmpty
            ? {'available': true, 'count': routes.length}
            : routesMeta,
      };

  /// `GET /transport/live` — the fleet read behind the Trips sheet
  /// (wired 2026-12-21; the school authority's own live trips).
  @override
  Future<Map<String, dynamic>> transportLiveFleet() async => {
        'data': liveFleet,
        'meta': {'count': liveFleet.length},
      };

  /// Every PATCH /transport/drivers/:id the screen actually sent.
  final List<Map<String, dynamic>> binds = [];

  /// attalerts recorders (rows 10)
  Map<String, dynamic> alertSettings = const {};
  final List<Map<String, dynamic>> alertLog = [];
  Map<String, dynamic>? lastAlertSave;

  /// activity recorder (row 30)
  Map<String, dynamic> activity;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> attendanceAlertSettings() async =>
      alertSettings.isEmpty
          ? {
              'data': {'settings': const {}, 'configured': false},
              'meta': {'defaulted': true, 'campuses': 1},
            }
          : alertSettings;

  @override
  Future<List<dynamic>> attendanceAlertLog({int limit = 50}) async => alertLog;

  @override
  Future<Map<String, dynamic>> saveAttendanceAlertSettings(
      Map<String, dynamic> settings) async {
    lastAlertSave = settings;
    return {
      'data': {
        'settings': settings,
        'configured': true,
        'updatedAt': '2026-12-18T02:50:08.886Z',
      },
      'meta': {'campuses': 1, 'defaulted': false},
    };
  }

  @override
  Future<Map<String, dynamic>> schoolActivity({int limit = 50}) async =>
      activity;

  @override
  Future<List<dynamic>> transportDrivers() async => drivers;

  @override
  Future<Map<String, dynamic>> bindTransportDriver(
      String driverId, Map<String, dynamic> body) async {
    binds.add({'id': driverId, ...body});
    return {'data': body};
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => classes;

  @override
  Future<Map<String, dynamic>> attendanceSummary(
          Map<String, dynamic> query) async =>
      summary;

  @override
  Future<List<dynamic>> attendanceRecords(
          {required String classId, required String attDate}) async =>
      records;

  @override
  Future<Map<String, dynamic>> schoolProfile() async => profile;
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

  group('transport (row 23) — GET /transport/drivers, no PrData rows', () {
    final driver = <String, dynamic>{
      'id': 'd1',
      'name': 'Ramesh Yadav',
      'driver_code': 'DRV-01',
      'mobile': '9876500001',
      'vehicle': 'Bus 4',
      'route': 'Route 3',
      'license': 'DL-12345',
      'status': 'active',
      'gps_enabled': true,
    };

    testWidgets('renders the real registry row + honest route-list note',
        (tester) async {
      await pump(tester,
          TransportScreen(api: _MockApi(drivers: [driver])));

      expect(find.text('Ramesh Yadav'), findsWidgets);
      expect(find.textContaining('Route 3'), findsWidgets);
      expect(find.text('1 drivers'), findsOneWidget);
      // Honest empty: GET /transport/routes answered 0 rows -> the screen names
      // the endpoint and the reason, never an invented route row.
      expect(find.textContaining('No route label yet'), findsOneWidget);
      expect(find.textContaining('GET /transport/routes'), findsWidgets);
    });

    testWidgets('renders the LIVE route rows from GET /transport/routes',
        (tester) async {
      await pump(
          tester,
          TransportScreen(
              api: _MockApi(drivers: [
                driver
              ], routes: [
                {
                  'name': 'Route 3',
                  'drivers': [
                    {'name': 'Ramesh Yadav'}
                  ],
                  'vehicles': ['Bus 4'],
                  'student_count': 12,
                }
              ])));

      expect(find.text('1 routes'), findsOneWidget);
      expect(find.text('Route 3'), findsWidgets);
      expect(find.text('12 students'), findsOneWidget,
          reason: 'student_count comes straight from the route row');
      expect(find.textContaining('Drivers: Ramesh Yadav'), findsOneWidget);
      expect(find.textContaining('Vehicles: Bus 4'), findsOneWidget);
      expect(find.textContaining('No route label yet'), findsNothing);
      // No sample registry / routes anywhere.
      expect(find.textContaining('Green Valley Gate 2'), findsNothing);
    });

    testWidgets('empty registry → honest empty, never sample drivers',
        (tester) async {
      await pump(tester, TransportScreen(api: _MockApi()));
      expect(find.text('No drivers yet'), findsOneWidget);
      expect(find.text('0 drivers'), findsOneWidget);
    });

    testWidgets('Vehicle chip saves through the real PATCH', (tester) async {
      final api = _MockApi(drivers: [driver]);
      await pump(tester, TransportScreen(api: api));

      final chip = find.widgetWithText(ActionChip, 'Vehicle');
      await tester.ensureVisible(chip);
      await tester.tap(chip);
      await tester.pumpAndSettle();

      await tester.enterText(find.byType(TextField).last, 'Bus 9');
      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(api.binds, [
        {'id': 'd1', 'vehicle': 'Bus 9'}
      ]);
    });

    testWidgets('Trips / Students read LIVE transport endpoints (wired)',
        (tester) async {
      await pump(
          tester,
          TransportScreen(
              api: _MockApi(
            drivers: [driver],
            routes: [
              {
                'name': 'Route 3',
                'studentCount': 4,
                'vehicles': ['Bus 4'],
                'drivers': [],
              }
            ],
            liveFleet: [
              {
                'driverName': '${driver['name']}',
                'vehicle': '${driver['vehicle']}',
                'route': 'Route 3',
                'status': 'active',
                'studentCount': 4,
              }
            ],
          )));

      // Wired 2026-12-21: Trips is no longer a "no endpoint" dialog — it reads
      // GET /transport/live and lists the trips on the road right now.
      final trips = find.widgetWithText(ActionChip, 'Trips');
      await tester.ensureVisible(trips);
      await tester.tap(trips);
      await tester.pumpAndSettle();
      expect(find.textContaining('Trips ·'), findsOneWidget);
      expect(find.textContaining('students · last fix'), findsOneWidget);
      Navigator.of(tester.element(find.textContaining('Trips ·'))).pop();
      await tester.pumpAndSettle();

      // Students reads the REAL GET /transport/routes counts.
      final students = find.widgetWithText(ActionChip, 'Students');
      await tester.ensureVisible(students);
      await tester.tap(students);
      await tester.pumpAndSettle();
      expect(find.text('Transport students'), findsOneWidget);
      expect(find.textContaining('4 students mapped across'), findsOneWidget);
      expect(find.text('4 students · Bus 4'), findsOneWidget);
    });
  });

  group('attdetail (row 11) — class summary + per-student records', () {
    testWidgets('real percentage, counts and student rows', (tester) async {
      await pump(
        tester,
        AttDetailScreen(
          api: _MockApi(
            classes: [
              {'id': 'c1', 'name': 'Class 10A'},
            ],
            summary: {
              'classes': [
                {
                  'class_id': 'c1',
                  'class_name': 'Class 10A',
                  'present': 18,
                  'absent': 2,
                  'late': 0,
                  'total': 20,
                }
              ]
            },
            records: [
              {
                'fullName': 'Riya Verma',
                'rollNo': 3,
                'admissionNo': 'ADM-2024-0111',
                'status': 'present',
              },
              {
                'fullName': 'Karan Singh',
                'rollNo': 4,
                'admissionNo': 'ADM-2024-0112',
                'status': 'absent',
              },
            ],
          ),
          onBack: () {},
        ),
      );

      expect(find.text('Class 10A'), findsWidgets);
      expect(find.text('90% present'), findsOneWidget);
      expect(find.text('18'), findsOneWidget);
      expect(find.text('2'), findsOneWidget);
      expect(find.text('Riya Verma'), findsOneWidget);
      expect(find.text('Karan Singh'), findsOneWidget);
      // The prototype's sample student / percentage are gone.
      expect(find.text('92% present'), findsNothing);
      expect(find.textContaining('Aarav'), findsNothing);
      expect(find.textContaining('month calendar'), findsOneWidget);
    });

    testWidgets('no marks → honest empty + — percentage', (tester) async {
      await pump(
        tester,
        AttDetailScreen(
          api: _MockApi(
            classes: [
              {'id': 'c1', 'name': 'Class 10A'},
            ],
            summary: {'classes': const []},
            records: const [],
          ),
          onBack: () {},
        ),
      );
      expect(find.text('No marks on record'), findsOneWidget);
      expect(find.text('— present'), findsOneWidget);
      expect(find.text('Attendance —'), findsOneWidget);
    });
  });

  group('attalerts (row 10) — GET/PUT /school/attendance-alerts, real log', () {
    testWidgets('real today aggregate, real 0 sent, Save persists via PUT',
        (tester) async {
      final api = _MockApi(
        profile: {'schoolName': 'Green Field Public School'},
        summary: {
          'classes': [
            {'present': 18, 'absent': 2, 'late': 0, 'total': 20}
          ]
        },
      );
      await pump(tester, AttendanceAlertsScreen(api: api));

      // The send log is a real read that answers 0 rows → a real 0.
      expect(find.text('0 sent today'), findsOneWidget);
      expect(find.textContaining('12 sent today'), findsNothing);
      expect(
          find.textContaining('Today: 18 present · 2 absent · 0 late of 20'),
          findsOneWidget);
      expect(find.textContaining('Green Field Public School'), findsOneWidget);
      expect(find.textContaining('configured:false'), findsOneWidget,
          reason: 'the honest defaulted state is named');

      final save = find.text('Save (2 of 3 statuses)');
      await tester.scrollUntilVisible(save, 300,
          scrollable: find.byType(Scrollable).first);
      await tester.tap(save);
      await tester.pumpAndSettle();

      // Real PUT, no fake success: the body carries the toggles only.
      expect(api.lastAlertSave, isNotNull);
      expect(api.lastAlertSave!['on'],
          {'Present': true, 'Absent': true, 'Leave': false});
      expect(api.lastAlertSave!['smsTime'], '08:30');
      expect(api.lastAlertSave!['summaryTime'], '21:00');
      expect(find.textContaining('Alert settings saved to the school'),
          findsOneWidget);
      expect(find.text('Alert settings not saved'), findsNothing);
    });
  });

  group('pupdates (row 27) — prototype Product Updates, no PrData', () {
    testWidgets('honest empty suggestions + updates, Gallery navigates',
        (tester) async {
      String? opened;
      await pump(tester, PupdatesScreen(onOpen: (id) => opened = id));

      expect(find.text('Product Updates'), findsOneWidget);
      expect(find.text('No suggestions yet'), findsOneWidget);
      expect(find.text('No product updates yet'), findsOneWidget);
      expect(find.textContaining('PrData'), findsNothing);

      await tester.tap(find.text('Gallery'));
      await tester.pumpAndSettle();
      expect(opened, 'products');
    });
  });

  group('activity (row 30) — GET /school/activity, no sample events', () {
    testWidgets('honest empty + — KPIs when the campus has no events',
        (tester) async {
      await pump(tester, ActivityScreen(api: _MockApi()));

      expect(find.text('No activity yet'), findsOneWidget);
      expect(find.text('—'), findsWidgets);
      expect(find.text('Dr. Rajesh Khanna'), findsNothing);
      expect(find.text('Signed in'), findsNothing);
      expect(find.textContaining('GET /audit is platform'), findsNothing,
          reason: 'the school-scoped read is wired now');
    });

    testWidgets('real audit rows + real meta.stats counters', (tester) async {
      await pump(
        tester,
        ActivityScreen(
          api: _MockApi(
            activity: {
              'data': [
                {
                  'id': 'e1',
                  'action': 'attendance_alerts.updated',
                  'target': 'attendance_alert_settings:c1',
                  'actor': {
                    'id': 'u1',
                    'name': 'Demo Principal',
                    'email': 'principal@demo.edumid',
                    'role': 'school_admin',
                  },
                  'at': '2026-12-18T02:50:08.886Z',
                },
                {
                  'id': 'e2',
                  'action': 'client_order_request.created',
                  'target': 'client_order_request:r1',
                  'actor': {
                    'id': 'u1',
                    'name': 'Demo Principal',
                    'role': 'school_admin',
                  },
                  'at': '2026-12-18T02:49:00.000Z',
                },
              ],
              'meta': {
                'campuses': 1,
                'count': 2,
                'limit': 100,
                'stats': {'events': 2, 'sign_ins': 0, 'access_changes': 0},
              },
            },
          ),
        ),
      );

      expect(find.text('Attendance alerts updated'), findsOneWidget);
      expect(find.text('Order request created'), findsOneWidget);
      expect(find.textContaining('Demo Principal'), findsWidgets);
      expect(find.text('2'), findsWidgets, reason: 'real events counter');
      expect(find.text('No activity yet'), findsNothing);

      // The Orders filter keeps only the order event.
      await tester.tap(find.text('Orders'));
      await tester.pumpAndSettle();
      expect(find.text('Order request created'), findsOneWidget);
      expect(find.text('Attendance alerts updated'), findsNothing);
    });
  });
}
