import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_ops.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// LIVE wiring regression guards for the TEACHER app (RBAC Phase E).
///
/// Wires the previously view-only/blocked teacher screens to the real
/// client-scoped endpoints (teacher = school-authority, class-scoped via
/// `user_classes`):
///   • Corrections list + detail  -> GET /teacher/corrections
///     Endorse  -> POST /corrections/:id/teacher-approve (C24, class-scoped)
///     Reject   -> POST /corrections/:id/reject (C38)
///   • Reprints list + detail     -> GET /teacher/reprint-queue
///     (Approve/Reject stay HONEST-BLOCK: no `reprint.school_approve` authority)
///   • Verify queue               -> GET /teacher/verify-queue
///   • Notifications              -> GET /teacher/notifications
///   • Profile                    -> GET /teacher/profile + /teacher/classes
///   • Timetable                  -> GET /teacher/timetable (honest-empty meta.reason)
///
/// Asserted here:
///   • the screens call the REAL endpoints and render the LIVE values;
///   • honest-empty (C28): a null/empty endpoint shows the honest empty state
///     (em-dash '—' for absent fields, the exact `meta.reason` named) — never a
///     fabricated sample row;
///   • NO sample-data leak: the prototype's TData values (RPR-1043, COR-2211,
///     'Priya Verma', verification queue 72%, ...) never render;
///   • a failed read shows PrError + Retry and Retry re-issues the endpoint.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// coordinator_live_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi();

  List<dynamic> corrections = [];
  List<dynamic> reprints = [];
  List<dynamic> verify = [];
  List<dynamic> roster = [];
  Map<String, dynamic> notifData = {'data': {'unread': 0, 'notifications': []}};
  Map<String, dynamic> profile = {};
  List<dynamic> classes = [];
  Map<String, dynamic> timetable = {};

  bool throwOnCorrections = false;
  bool throwOnReprints = false;
  bool throwOnVerify = false;
  bool throwOnNotifications = false;
  bool throwOnProfile = false;
  bool throwOnTimetable = false;
  bool throwOnStudents = false;

  final List<String> calls = [];
  final List<String> endorseIds = [];
  final List<String> rejectIds = [];
  final List<String> rejectReasons = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> teacherCorrections() async {
    calls.add('teacherCorrections');
    if (throwOnCorrections) throw Exception('network down');
    return corrections;
  }

  @override
  Future<List<dynamic>> teacherReprintQueue() async {
    calls.add('teacherReprintQueue');
    if (throwOnReprints) throw Exception('network down');
    return reprints;
  }

  @override
  Future<List<dynamic>> teacherStudents() async {
    calls.add('teacherStudents');
    if (throwOnStudents) throw Exception('network down');
    return roster;
  }

  @override
  Future<List<dynamic>> teacherVerifyQueue() async {
    calls.add('teacherVerifyQueue');
    if (throwOnVerify) throw Exception('network down');
    return verify;
  }

  @override
  Future<Map<String, dynamic>> teacherNotifications() async {
    calls.add('teacherNotifications');
    if (throwOnNotifications) throw Exception('network down');
    return notifData;
  }

  @override
  Future<Map<String, dynamic>> teacherProfile() async {
    calls.add('teacherProfile');
    if (throwOnProfile) throw Exception('network down');
    return profile;
  }

  @override
  Future<List<dynamic>> teacherClasses() async {
    calls.add('teacherClasses');
    return classes;
  }

  @override
  Future<Map<String, dynamic>> teacherTimetable() async {
    calls.add('teacherTimetable');
    if (throwOnTimetable) throw Exception('network down');
    return timetable;
  }

  @override
  Future<Map<String, dynamic>> teacherApproveCorrection(
      String id, {String? note}) async {
    calls.add('teacherApproveCorrection');
    endorseIds.add(id);
    return {'data': {'id': id, 'status': 'teacher_approved'}};
  }

  @override
  Future<Map<String, dynamic>> rejectCorrection(String id, String reason) async {
    calls.add('rejectCorrection');
    rejectIds.add(id);
    rejectReasons.add(reason);
    return {'data': {'id': id, 'status': 'rejected'}};
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  Future<void> dismissBlocked(WidgetTester tester) async {
    await tester.tap(find.text('Got it'));
    await tester.pumpAndSettle();
  }

  group('Corrections — live list + Endorse/Reject', () {
    final liveCorrections = [
      {
        'id': 'COR-LIVE-1',
        'studentId': 'stu-7',
        'studentName': 'Anaya Desai',
        'admissionNo': 'ADM-007',
        'className': 'Class 10-A',
        'classId': 'cls-10a',
        'field': 'Photo',
        'oldValue': 'blurry',
        'newValue': 'recapture',
        'status': 'pending',
        'createdAt': '2026-12-01T09:00:00Z',
      },
    ];

    testWidgets('renders the LIVE correction row (no sample COR-2211 leak)',
        (tester) async {
      final api = _StubApi()..corrections = liveCorrections;
      await pump(tester,
          TeacherCorrectionsScreen(onOpenDetail: (_) {}, api: api));

      expect(api.calls, contains('teacherCorrections'),
          reason: 'the list must come from GET /teacher/corrections');
      expect(find.text('COR-LIVE-1'), findsOneWidget,
          reason: 'the real correction id must render');
      expect(find.text('Anaya Desai'), findsOneWidget,
          reason: 'the real student name must render (never Student —)');
      expect(find.textContaining('Adm ADM-007'), findsOneWidget,
          reason: 'the real admission no must render in the scope meta');
      expect(find.textContaining('blurry \u2192 recapture'), findsOneWidget,
          reason: 'the real field change must render');
      expect(find.text('COR-2211'), findsNothing,
          reason: 'the prototype sample id must NOT leak');
    });

    testWidgets('Endorse calls Api.teacherApproveCorrection and shows success',
        (tester) async {
      final api = _StubApi()..corrections = liveCorrections;
      await pump(tester,
          TeacherCorrectionsScreen(onOpenDetail: (_) {}, api: api));

      await tester.tap(find.text('Endorse'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('teacherApproveCorrection'),
          reason: 'Endorse must hit POST /corrections/:id/teacher-approve');
      expect(api.endorseIds, ['COR-LIVE-1'],
          reason: 'the real correction id must be sent');
      expect(find.text('Correction endorsed for sign-off.'), findsOneWidget,
          reason: 'a real post-approve confirmation must be shown');
    });

    testWidgets('Reject opens a reason dialog and calls Api.rejectCorrection',
        (tester) async {
      final api = _StubApi()..corrections = liveCorrections;
      await pump(tester,
          TeacherCorrectionsScreen(onOpenDetail: (_) {}, api: api));

      await tester.tap(find.text('Reject'));
      await tester.pumpAndSettle();
      expect(find.text('Reject correction'), findsOneWidget,
          reason: 'the reject-reason dialog must open');

      await tester.enterText(find.byType(TextField), 'Duplicate request');
      await tester.tap(find.widgetWithText(TextButton, 'Reject'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('rejectCorrection'),
          reason: 'Reject must hit POST /corrections/:id/reject');
      expect(api.rejectIds, ['COR-LIVE-1']);
      expect(api.rejectReasons, ['Duplicate request'],
          reason: 'the typed reason must be sent');
      expect(find.text('Correction rejected.'), findsOneWidget);
    });

    testWidgets('honest-empty: an empty queue shows the empty state, no sample',
        (tester) async {
      final api = _StubApi()..corrections = [];
      await pump(tester,
          TeacherCorrectionsScreen(onOpenDetail: (_) {}, api: api));

      expect(find.text('No corrections'), findsOneWidget,
          reason: 'honest empty state, not a fabricated row');
      expect(find.text('COR-2211'), findsNothing);
    });

    testWidgets('error + Retry re-issues the endpoint', (tester) async {
      final api = _StubApi()
        ..throwOnCorrections = true
        ..corrections = liveCorrections;
      await pump(tester,
          TeacherCorrectionsScreen(onOpenDetail: (_) {}, api: api));

      expect(find.text('Retry'), findsOneWidget,
          reason: 'a failed read must show PrError + Retry');
      expect(find.text('COR-LIVE-1'), findsNothing,
          reason: 'no data may render while errored');

      api.throwOnCorrections = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherCorrections').length, 2,
          reason: 'Retry must re-issue GET /teacher/corrections');
      expect(find.text('COR-LIVE-1'), findsOneWidget,
          reason: 'the live row renders after a successful retry');
    });
  });

  group('Reprints — live list + honest-blocked approve/reject', () {
    final liveReprints = [
      {
        'id': 'RPR-LIVE-9',
        'orderId': 'ORD-9',
        'originalStudentId': 'stu-12',
        'studentName': 'Kabir Mehta',
        'admissionNo': 'ADM-012',
        'className': 'Class 10-B',
        'reason': 'Damaged at delivery',
        'quantity': 2,
        'status': 'pending',
        'createdAt': '2026-12-02T10:00:00Z',
      },
    ];

    testWidgets('renders the LIVE reprint row (no sample RPR-1043 leak)',
        (tester) async {
      final api = _StubApi()..reprints = liveReprints;
      await pump(
          tester, TeacherReprintScreen(onOpenDetail: (_) {}, api: api));

      expect(api.calls, contains('teacherReprintQueue'),
          reason: 'the list must come from GET /teacher/reprint-queue');
      expect(find.text('RPR-LIVE-9'), findsOneWidget);
      expect(find.text('Kabir Mehta'), findsOneWidget,
          reason: 'the real student name must render (never Student #id)');
      expect(find.textContaining('Adm ADM-012'), findsOneWidget,
          reason: 'the real admission no must render in the meta');
      expect(find.textContaining('Class 10-B'), findsOneWidget,
          reason: 'the real class must render in the meta');
      expect(find.text('Student #stu-12'), findsNothing,
          reason: 'a fabricated Student #id label must never render');
      expect(find.textContaining('Damaged at delivery'), findsOneWidget);
      expect(find.textContaining('2 copy(s)'), findsOneWidget);
      expect(find.text('RPR-1043'), findsNothing,
          reason: 'the prototype sample id must NOT leak');
    });

    testWidgets('honest-empty shows the empty state', (tester) async {
      final api = _StubApi()..reprints = [];
      await pump(
          tester, TeacherReprintScreen(onOpenDetail: (_) {}, api: api));

      expect(find.text('No reprint requests'), findsOneWidget);
      expect(find.text('RPR-1043'), findsNothing);
    });

    testWidgets('Approve/Reject are HONEST-BLOCK (no authority) — no api call',
        (tester) async {
      final api = _StubApi()..reprints = liveReprints;
      await pump(
          tester, TeacherReprintScreen(onOpenDetail: (_) {}, api: api));

      await tester.tap(find.text('Approve'));
      await tester.pumpAndSettle();
      expect(find.textContaining('no approve authority'), findsOneWidget,
          reason: 'the honest no-authority reason must be shown');
      await dismissBlocked(tester);

      await tester.tap(find.text('Reject'));
      await tester.pumpAndSettle();
      expect(find.textContaining('no reject authority'), findsOneWidget);
      await dismissBlocked(tester);

      expect(api.calls, isNot(contains('teacherApproveCorrection')));
      expect(api.calls, isNot(contains('rejectCorrection')));
      expect(api.calls.where((c) => c == 'teacherReprintQueue').length, 1,
          reason: 'no mutation may be attempted on a blocked action');
    });
  });

  group('Verify queue — live', () {
    testWidgets('renders the LIVE student row (no sample 72% / st2 leak)',
        (tester) async {
      // REAL shape of GET /teacher/verify-queue (teacher.service.verifyQueue):
      // unverified STUDENTS of the caller's classes with a computed
      // completeness % — not proofs.
      final api = _StubApi()
        ..verify = [
          {
            'id': 'ST-LIVE-5',
            'name': 'Live Roster Kid',
            'admissionNo': 'ADM-LIVE-5',
            'className': 'Class 10-A',
            'completeness': 86,
            'queueStatus': 'Pending',
          },
        ];
      await pump(tester,
          TeacherVerifyScreen(onOpenStudent: (_) {}, api: api));

      expect(api.calls, contains('teacherVerifyQueue'),
          reason: 'the queue must come from GET /teacher/verify-queue');
      expect(find.text('Live Roster Kid'), findsOneWidget);
      expect(find.textContaining('completeness 86%'), findsOneWidget);
      expect(find.textContaining('72%'), findsNothing,
          reason: 'the prototype sample completeness must NOT leak');
      expect(find.text('Diya Patel'), findsNothing,
          reason: 'the TData sample roster must NOT leak');
    });

    testWidgets('honest-empty shows the empty state', (tester) async {
      final api = _StubApi()..verify = [];
      await pump(tester,
          TeacherVerifyScreen(onOpenStudent: (_) {}, api: api));

      expect(find.text('Verification queue empty'), findsOneWidget);
    });

    testWidgets('error + Retry re-issues the endpoint', (tester) async {
      final api = _StubApi()
        ..throwOnVerify = true
        ..verify = [
          {
            'id': 'ST-LIVE-6',
            'name': 'Retry Kid',
            'admissionNo': 'ADM-LIVE-6',
            'className': 'Class 10-B',
            'completeness': 91,
            'queueStatus': 'Pending',
          },
        ];
      await pump(tester,
          TeacherVerifyScreen(onOpenStudent: (_) {}, api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnVerify = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherVerifyQueue').length, 2);
      expect(find.text('Retry Kid'), findsOneWidget);
    });
  });

  group('Notifications — live', () {
    testWidgets('renders the LIVE notifications (no sample leak)',
        (tester) async {
      final api = _StubApi()
        ..notifData = {
          'data': {
            'unread': 1,
            'notifications': [
              {
                'id': 'n-1',
                'event_key': 'attendance.reminder',
                'title': 'Attendance due',
                'body': 'Mark Class 10A attendance.',
                'status': 'sent',
                'read': false,
                'created_at': '2026-12-01T09:00:00Z',
              },
            ],
          },
        };
      await pump(tester, TeacherNotificationsScreen(api: api));

      expect(api.calls, contains('teacherNotifications'),
          reason: 'the list must come from GET /teacher/notifications');
      expect(find.text('Attendance due'), findsOneWidget);
      expect(find.text('Mark Class 10A attendance.'), findsOneWidget);
    });

    testWidgets('honest-empty shows the empty state', (tester) async {
      final api = _StubApi();
      await pump(tester, TeacherNotificationsScreen(api: api));

      expect(find.text('No notifications yet'), findsOneWidget);
    });
  });

  group('Profile — live + em-dash', () {
    testWidgets('renders the LIVE account fields and em-dash for absent ones',
        (tester) async {
      final api = _StubApi()
        ..profile = {
          'data': {
            'id': 'user-7',
            'fullName': 'Meera Nair',
            'email': 'meera@school.edu',
            'phone': '+91 90000 00000',
            'status': 'active',
            'role': 'teacher',
            'designation': null, // honest null — no column
            'employeeId': null, // honest null — no column
          },
        }
        ..classes = [
          {'id': 'cls-10a', 'name': 'Class 10-A', 'classScope': '10-A'},
        ];
      await pump(tester, TeacherProfileScreen(api: api));

      expect(api.calls, contains('teacherProfile'),
          reason: 'the profile must come from GET /teacher/profile');
      expect(find.text('Meera Nair'), findsWidgets,
          reason: 'the real full name must render (hero + details)');
      expect(find.text('+91 90000 00000'), findsWidgets,
          reason: 'mobile renders in personal + security rows');
      expect(find.text('meera@school.edu'), findsOneWidget);
      // Honest em-dash for absent fields (C28), never sample 'Priya Verma'.
      expect(find.text('\u2014'), findsWidgets,
          reason: 'absent fields must render the honest em-dash');
      expect(find.text('Priya Verma'), findsNothing,
          reason: 'the prototype sample name must NOT leak');
      expect(find.textContaining('Class 10-A'), findsOneWidget,
          reason: 'the real assigned classes must render');
    });

    testWidgets('error + Retry re-issues the profile', (tester) async {
      final api = _StubApi()
        ..throwOnProfile = true
        ..profile = {
          'data': {'fullName': 'Meera Nair', 'phone': '+91 90000 00000'},
        };
      await pump(tester, TeacherProfileScreen(api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnProfile = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherProfile').length, 2);
      expect(find.text('Meera Nair'), findsWidgets);
    });
  });

  group('Cards / Receive cards — live roster + honest empty', () {
    testWidgets('loads the real class roster and shows the live scope count',
        (tester) async {
      final api = _StubApi()
        ..roster = [
          {
            'id': 'stu-1',
            'name': 'Aarav Joshi',
            'admissionNo': 'ADM-001',
            'className': 'Class 10-A',
          },
          {
            'id': 'stu-2',
            'name': 'Isha Kapoor',
            'admissionNo': 'ADM-002',
            'className': 'Class 10-B',
          },
        ];
      await pump(tester, TeacherCardsScreen(api: api));

      expect(api.calls, contains('teacherStudents'),
          reason: 'the roster must come from GET /teacher/students');
      expect(find.text('2 student(s) in your assigned classes'), findsOneWidget,
          reason: 'the real class-scoped count must render');
      expect(find.text('No cards sent to print yet'), findsOneWidget,
          reason: 'honest empty — no fabricated card');
    });

    testWidgets('honest empty: zero students shows the empty state',
        (tester) async {
      final api = _StubApi()..roster = [];
      await pump(tester, TeacherCardsScreen(api: api));

      expect(find.text('0 student(s) in your assigned classes'), findsOneWidget);
      expect(find.text('No cards sent to print yet'), findsOneWidget);
    });

    testWidgets('error + Retry re-issues the roster', (tester) async {
      final api = _StubApi()..throwOnStudents = true;
      await pump(tester, TeacherCardsScreen(api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnStudents = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherStudents').length, 2);
    });
  });

  group('Correction detail — live name + honest detail', () {
    testWidgets('renders the real student name and the old→new detail',
        (tester) async {
      final api = _StubApi()
        ..corrections = [
          {
            'id': 'COR-DET-3',
            'studentId': 'stu-9',
            'studentName': 'Vihaan Rao',
            'admissionNo': 'ADM-009',
            'className': 'Class 10-A',
            'field': 'Guardian',
            'oldValue': 'Old Guardian',
            'newValue': 'New Guardian',
            'note': null,
            'status': 'pending',
            'createdAt': '2026-12-03T11:00:00Z',
          },
        ];
      await pump(tester, TeacherCorrDetailScreen(requestId: 'COR-DET-3', api: api));

      expect(api.calls, contains('teacherCorrections'),
          reason: 'the detail row must come from GET /teacher/corrections');
      expect(find.text('Vihaan Rao'), findsOneWidget,
          reason: 'the real student name must render (never "Correction")');
      expect(find.textContaining('Adm ADM-009'), findsWidgets,
          reason: 'the real adm must render in the scope meta (header + Scope row)');
      expect(find.textContaining('Old Guardian \u2192 New Guardian'),
          findsOneWidget,
          reason: 'the honest old→new detail must render (no absent detail field)');
    });
  });

  group('Timetable — honest-empty meta.reason', () {
    testWidgets('names the exact meta.reason for the empty timetable',
        (tester) async {
      final api = _StubApi()
        ..timetable = {
          'data': [],
          'meta': {'available': false, 'reason': 'no-timetable-table'},
        };
      await pump(tester, TeacherTimetableScreen(api: api));

      expect(api.calls, contains('teacherTimetable'),
          reason: 'the timetable must come from GET /teacher/timetable');
      expect(find.text('No timetable yet'), findsOneWidget);
      expect(find.textContaining('no-timetable-table'), findsOneWidget,
          reason: 'the exact meta.reason must be named (C28), never sample rows');
      expect(find.textContaining('Mathematics'), findsNothing,
          reason: 'the prototype sample timetable must NOT leak');
    });

    testWidgets('error + Retry re-issues the timetable', (tester) async {
      final api = _StubApi()
        ..throwOnTimetable = true
        ..timetable = {
          'data': [],
          'meta': {'available': false, 'reason': 'no-timetable-table'},
        };
      await pump(tester, TeacherTimetableScreen(api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnTimetable = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherTimetable').length, 2);
      expect(find.textContaining('no-timetable-table'), findsOneWidget);
    });
  });
}
