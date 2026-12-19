import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_app.dart';
import 'package:edumid_app/teacher/teacher_ops.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// Teacher wave — LIVE wiring guards for the three screens that were still
/// sample-backed (TData):
///
///   • Reports          -> GET /teacher/reports
///     (data.studentsInScope / missingPhotos / unverified / correctionsPending /
///      perClass[{name,students,completeness}] / deadlines + meta.deadlinesAvailable)
///   • Student detail   -> GET /teacher/students/:id/card-events
///     ("ID-card production" 8-stage journey + append-only Activity timeline)
///   • Home shell       -> GET /teacher/classes (the TEACHER route — the old code
///     called the PRINCIPAL /school/classes, which 403'd for a teacher token and
///     silently substituted the TData sample counts).
///
/// Every test asserts the REAL endpoint was called and the LIVE value rendered,
/// and that no TData sample ('Priya Verma', 'Class 10 ID renewal', 72%, ...)
/// leaks onto the screen.
class _StubApi implements Api {
  _StubApi();

  Map<String, dynamic> reports = {};
  List<dynamic> cardEvents = [];
  List<dynamic> roster = [];
  List<dynamic> classes = [];
  List<dynamic> proofs = [];
  List<dynamic> verify = [];
  Map<String, dynamic> notifBody = {
    'data': {'unread': 0, 'notifications': []}
  };
  Map<String, dynamic> timetable = {'data': []};
  Map<String, dynamic> overview = {};

  bool throwOnReports = false;
  bool throwOnCardEvents = false;
  bool throwOnClasses = false;

  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> teacherReports() async {
    calls.add('teacherReports');
    if (throwOnReports) throw Exception('network down');
    return reports;
  }

  @override
  Future<List<dynamic>> teacherCardEvents(String id) async {
    calls.add('teacherCardEvents');
    if (throwOnCardEvents) throw Exception('network down');
    return cardEvents;
  }

  @override
  Future<List<dynamic>> teacherStudents() async {
    calls.add('teacherStudents');
    return roster;
  }

  @override
  Future<List<dynamic>> teacherClasses() async {
    calls.add('teacherClasses');
    if (throwOnClasses) throw Exception('network down');
    return classes;
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async {
    calls.add('schoolClasses');
    return classes;
  }

  @override
  Future<List<dynamic>> teacherProofQueue() async {
    calls.add('teacherProofQueue');
    return proofs;
  }

  @override
  Future<List<dynamic>> teacherVerifyQueue() async {
    calls.add('teacherVerifyQueue');
    return verify;
  }

  @override
  Future<Map<String, dynamic>> teacherNotifications() async {
    calls.add('teacherNotifications');
    return notifBody;
  }

  @override
  Future<Map<String, dynamic>> teacherTimetable() async {
    calls.add('teacherTimetable');
    return timetable;
  }

  @override
  Future<Map<String, dynamic>> schoolOverview() async {
    calls.add('schoolOverview');
    return overview;
  }
}

Map<String, dynamic> _liveReports() => {
      'data': {
        'studentsInScope': 7,
        'missingPhotos': 2,
        'unverified': 3,
        'proofsPending': 1,
        'correctionsPending': 4,
        'perClass': [
          {
            'classId': 'cls-10a',
            'name': 'Class 10-A',
            'students': 4,
            'verified': 1,
            'completeness': 25,
          },
          {
            'classId': 'cls-10b',
            'name': 'Class 10-B',
            'students': 3,
            'verified': 3,
            'completeness': 100,
          },
        ],
        'deadlines': [],
      },
      'meta': {
        'available': true,
        'classes': 2,
        'deadlinesAvailable': false,
        'deadlinesReason': 'no-deadline-table',
      },
    };

Future<void> _pump(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(1080, 2600);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(
      theme: ThemeData(useMaterial3: true), home: Scaffold(body: child)));
  await tester.pumpAndSettle();
}

void main() {
  group('Reports — live /teacher/reports', () {
    testWidgets('renders the live aggregates + per-class completeness',
        (tester) async {
      final api = _StubApi()..reports = _liveReports();
      await _pump(tester, TeacherReportsScreen(api: api));

      expect(api.calls, contains('teacherReports'),
          reason: 'reports must come from GET /teacher/reports');
      expect(find.text('Students in scope'), findsOneWidget);
      expect(find.text('7'), findsOneWidget);
      expect(find.text('2'), findsWidgets); // missing photos
      expect(find.text('Verification pending'), findsOneWidget);
      expect(find.text('Correction requests'), findsOneWidget);
      expect(find.textContaining('Class 10-A'), findsOneWidget);
      expect(find.textContaining('25%'), findsOneWidget);
      expect(find.textContaining('100%'), findsOneWidget);
      // No TData sample leak.
      expect(find.textContaining('Class 10 ID renewal'), findsNothing,
          reason: 'the TData sample deadline must NOT leak');
    });

    testWidgets('no deadline table → the exact reason is named, no fake rows',
        (tester) async {
      final api = _StubApi()..reports = _liveReports();
      await _pump(tester, TeacherReportsScreen(api: api));

      expect(find.textContaining('no-deadline-table'), findsOneWidget,
          reason: 'meta.deadlinesReason must be named on screen');
      expect(find.textContaining('days left'), findsNothing);
    });

    testWidgets('error + Retry re-issues the endpoint', (tester) async {
      final api = _StubApi()
        ..throwOnReports = true
        ..reports = _liveReports();
      await _pump(tester, TeacherReportsScreen(api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnReports = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherReports').length, 2);
      expect(find.text('Students in scope'), findsOneWidget);
    });
  });

  group('Student detail — live card-events journey', () {
    _StubApi stubWithStudent() => _StubApi()
      ..roster = [
        {
          'id': 'st-live-1',
          'fullName': 'Live Roster Kid',
          'admissionNo': 'ADM-LIVE-1',
          'className': 'Class 10-A',
          'rollNo': 3,
          'status': 'active',
          'guardian': 'Live Guardian',
        },
      ];

    testWidgets('renders the 8-stage journey + activity from card_events',
        (tester) async {
      final api = stubWithStudent()
        ..cardEvents = [
          {
            'id': 'ev-2',
            'stage': 'receipt',
            'status': 'done',
            'note': 'Marked received by teacher',
            'created_at': '2026-12-18T10:15:00Z',
          },
          {
            'id': 'ev-1',
            'stage': 'photo',
            'status': 'done',
            'note': null,
            'created_at': '2026-12-01T09:00:00Z',
          },
        ];
      await _pump(
          tester, TeacherStudentDetailScreen(studentId: 'st-live-1', api: api));

      expect(api.calls, contains('teacherCardEvents'),
          reason: 'the journey must come from GET /teacher/students/:id/'
              'card-events');
      expect(find.textContaining('Current stage \u00b7 Received at School'),
          findsOneWidget);
      expect(find.textContaining('8/8 \u00b7 100%'), findsOneWidget);
      expect(find.textContaining('Received at school'), findsOneWidget);
      expect(find.textContaining('Photo added'), findsOneWidget);
      expect(find.text('Data'), findsOneWidget); // stepper chip
      expect(find.textContaining('no-deadline-table'), findsNothing);
    });

    testWidgets('no events → honest empty line, no fabricated stage',
        (tester) async {
      final api = stubWithStudent()..cardEvents = [];
      await _pump(
          tester, TeacherStudentDetailScreen(studentId: 'st-live-1', api: api));

      expect(find.text('No card activity recorded yet for this student.'),
          findsOneWidget);
      expect(find.textContaining('Current stage'), findsNothing);
    });

    testWidgets('card-events failure is named, never faked', (tester) async {
      final api = stubWithStudent()..throwOnCardEvents = true;
      await _pump(
          tester, TeacherStudentDetailScreen(studentId: 'st-live-1', api: api));

      expect(find.textContaining('Card activity failed'), findsOneWidget);
    });
  });

  group('Home shell — teacher contract, no sample counts', () {
    testWidgets('home loads /teacher/classes (not the principal route)',
        (tester) async {
      final api = _StubApi()
        ..classes = [
          {'id': 'cls-1', 'name': 'Class 10-A', 'students': 4},
        ]
        ..roster = [
          {'id': 's1', 'fullName': 'A'},
        ]
        ..overview = {
          'schoolName': 'Live School',
          'principalName': 'Live Teacher',
        };
      tester.view.physicalSize = const Size(1080, 2600);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(MaterialApp(home: TeacherApp(api: api)));
      await tester.pumpAndSettle();

      expect(api.calls, contains('teacherClasses'),
          reason: 'the teacher home must use GET /teacher/classes');
      expect(api.calls, isNot(contains('schoolClasses')),
          reason: '/school/classes is the PRINCIPAL route and 403s a teacher');
      // Live identity, never the TData sample.
      expect(find.textContaining('Live Teacher'), findsWidgets);
      expect(find.text('Priya Verma'), findsNothing);
      expect(find.textContaining('Green Valley Public School'), findsNothing);
    });
  });
}
