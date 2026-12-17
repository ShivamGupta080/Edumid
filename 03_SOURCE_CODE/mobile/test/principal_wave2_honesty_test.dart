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
  });

  List<dynamic> drivers;
  List<dynamic> classes;
  Map<String, dynamic> summary;
  List<dynamic> records;
  Map<String, dynamic> profile;

  /// Every PATCH /transport/drivers/:id the screen actually sent.
  final List<Map<String, dynamic>> binds = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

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
      expect(find.textContaining('No route list is exposed yet'), findsOneWidget);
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

    testWidgets('Trips / Students are honest blocks, not sample lists',
        (tester) async {
      await pump(tester,
          TransportScreen(api: _MockApi(drivers: [driver])));

      final trips = find.widgetWithText(ActionChip, 'Trips');
      await tester.ensureVisible(trips);
      await tester.tap(trips);
      await tester.pumpAndSettle();
      expect(find.textContaining('Trip history is not tracked yet'), findsOneWidget);
      await tester.tap(find.text('Got it'));
      await tester.pumpAndSettle();

      final students = find.widgetWithText(ActionChip, 'Students');
      await tester.ensureVisible(students);
      await tester.tap(students);
      await tester.pumpAndSettle();
      expect(find.textContaining('route-wise student list is not exposed'),
          findsOneWidget);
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

  group('attalerts (row 10) — no hard-coded SMS count', () {
    testWidgets('real today aggregate, — sent today, honest Save block',
        (tester) async {
      await pump(
        tester,
        AttendanceAlertsScreen(
          api: _MockApi(
            profile: {'schoolName': 'Green Field Public School'},
            summary: {
              'classes': [
                {'present': 18, 'absent': 2, 'late': 0, 'total': 20}
              ]
            },
          ),
        ),
      );

      expect(find.text('— sent today'), findsOneWidget);
      expect(find.textContaining('12 sent today'), findsNothing);
      expect(
          find.textContaining('Today: 18 present · 2 absent · 0 late of 20'),
          findsOneWidget);
      expect(find.textContaining('Green Field Public School'), findsOneWidget);

      final save = find.text('Save (2 of 3 statuses)');
      await tester.scrollUntilVisible(save, 300,
          scrollable: find.byType(Scrollable).first);
      await tester.tap(save);
      await tester.pumpAndSettle();
      expect(find.text('Alert settings not saved'), findsOneWidget);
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

  group('activity (row 30) — honest "not tracked yet", no sample events', () {
    testWidgets('KPIs are — and no sample event rows', (tester) async {
      await pump(tester, const ActivityScreen());

      expect(find.text('Activity not tracked yet'), findsOneWidget);
      expect(find.text('—'), findsWidgets);
      expect(find.text('Dr. Rajesh Khanna'), findsNothing);
      expect(find.text('Signed in'), findsNothing);
      expect(find.textContaining('GET /audit is platform'), findsOneWidget);
    });
  });
}
