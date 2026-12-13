import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/staff/staff_me.dart';
import 'package:edumid_app/staff/staff_screens.dart';

/// Wiring regression guards for the STAFF app live endpoints (RBAC Phase E):
///
///   GET  /school/notices        -> [Api.schoolNotices]        (Notices screen)
///   GET  /notifications         -> [Api.notifications]       (Notifications)
///   POST /notifications/:id/read-> [Api.markNotificationRead]
///   GET  /school/students       -> [Api.schoolStudents]      (Students roster
///                                                              + detail)
///   GET  /school/classes        -> [Api.schoolClasses]       (Data home count)
///   GET  /school/profile        -> [Api.schoolProfile]       (school name)
///
/// Asserted here:
///   • the screens call the REAL endpoints and render the LIVE values;
///   • honest-empty (C28): a null/empty endpoint shows the honest empty state
///     (em-dash '—' for absent fields, an explicit empty-state message) — never
///     a fabricated sample row;
///   • NO sample-data leak: the prototype's SData values (Anjali Deshmukh,
///     'Mid-term examinations begin', 'Aarav Sharma') never render;
///   • loading shows a spinner; a failed read shows PrError + Retry and Retry
///     re-issues the endpoint call.
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// staff_me_wiring_test.dart / vendor_client_project_wiring_test.dart) records
/// the calls; every other Api member resolves via noSuchMethod. No real
/// network, no database.
class _StubApi implements Api {
  _StubApi();

  List<dynamic> notices = [];
  List<dynamic> sStudents = [];
  List<dynamic> classes = [];
  Map<String, dynamic> profile = {};
  Map<String, dynamic> notifBody = {'unread': 0, 'notifications': []};

  bool throwOnNotices = false;
  bool sThrowStudents = false;
  bool throwOnNotifs = false;

  final List<String> calls = [];
  final List<String> readNotifIds = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolNotices() async {
    calls.add('schoolNotices');
    if (throwOnNotices) throw Exception('network down');
    return notices;
  }

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    calls.add('schoolStudents');
    if (sThrowStudents) throw Exception('network down');
    return sStudents;
  }

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async {
    calls.add('schoolClasses');
    return classes;
  }

  @override
  Future<Map<String, dynamic>> schoolProfile() async {
    calls.add('schoolProfile');
    return profile;
  }

  @override
  Future<Map<String, dynamic>> notifications() async {
    calls.add('notifications');
    if (throwOnNotifs) throw Exception('network down');
    return notifBody;
  }

  @override
  Future<bool> markNotificationRead(String id) async {
    calls.add('markNotificationRead($id)');
    readNotifIds.add(id);
    return true;
  }

  @override
  Future<Map<String, dynamic>> markNoticeRead(String id) async {
    calls.add('markNoticeRead($id)');
    return {'id': id, 'readAt': '2026-12-01T00:00:00Z'};
  }

  @override
  Future<Map<String, dynamic>> markAllNoticesRead() async {
    calls.add('markAllNoticesRead');
    return {'marked': notices.length};
  }

  @override
  Future<Map<String, dynamic>> staffMe() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Anjali Realname',
          'email': 'anjali.real@gvps.edu',
          'phone': '+91 98100 99999',
          'status': 'active',
          'role': 'staff',
          'clientId': 'client-uuid-1',
          'designation': null,
          'employeeId': null,
          'department': null,
        }
      };

  @override
  Future<Map<String, dynamic>> staffWallet() async => {
        'data': {'balance': 100, 'updatedAt': '2026-12-01T10:00:00Z', 'ledgerEntries': 0}
      };
}

/// The prototype sample rows that MUST NOT leak into a live screen.
const sampleNoticeTitle = 'Mid-term examinations begin 12 Jan 2027';
const sampleStudentName = 'Aarav Sharma';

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

  // ── GET /school/notices (Notices screen) ─────────────────────────────────
  testWidgets('Notices screen calls GET /school/notices and renders the LIVE '
      'notice (no sample leak)', (tester) async {
    final api = _StubApi()
      ..notices = [
        {'id': 'n1', 'title': 'Live notice title', 'body': 'Live notice body', 'createdAt': '2026-12-01T09:00:00Z'},
      ];
    await settle(tester, StaffNoticesScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolNotices'),
        reason: 'the notices screen must load from GET /school/notices');
    expect(find.text('Live notice title'), findsOneWidget);
    expect(find.text('Live notice body'), findsOneWidget);
    expect(find.text('1 notices · 1 unread'), findsOneWidget);
    // No sample leak.
    expect(find.text(sampleNoticeTitle), findsNothing,
        reason: 'the prototype sample notice must not be fabricated');
    // Honest empty category: the endpoint does not return a category → '—'.
    expect(find.text(kStaffEmpty.toUpperCase()), findsWidgets,
        reason: 'absent category renders the honest em-dash marker');
  });

  testWidgets('Notices screen honest-empty: an empty list shows the honest '
      'empty state naming the endpoint (no sample rows)', (tester) async {
    final api = _StubApi()..notices = [];
    await settle(tester, StaffNoticesScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No notices'), findsOneWidget,
        reason: 'an empty notices list must show the honest empty state');
    expect(find.textContaining('GET /school/notices returned an empty list'),
        findsOneWidget);
    expect(find.text(sampleNoticeTitle), findsNothing,
        reason: 'no sample notice may be fabricated on an empty list');
  });

  testWidgets('Notices screen shows an error + Retry on failure, and Retry '
      're-issues the read', (tester) async {
    final api = _StubApi()..throwOnNotices = true;
    await settle(tester, StaffNoticesScreen(api: api, onBlocked: (t, r) {}));

    expect(find.textContaining('Could not load notices'), findsOneWidget,
        reason: 'a failed read must surface an honest error');
    expect(find.text('Retry'), findsOneWidget);
    expect(find.text(sampleNoticeTitle), findsNothing);

    api.throwOnNotices = false;
    api.notices = [
      {'id': 'n1', 'title': 'After retry', 'body': 'b', 'createdAt': '2026-12-01T09:00:00Z'},
    ];
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('After retry'), findsOneWidget,
        reason: 'Retry must re-issue schoolNotices and render the live notice');
    expect(api.calls.where((c) => c == 'schoolNotices').length, greaterThan(1));
  });

  testWidgets('Notices screen shows a loading spinner while the read is in '
      'flight', (tester) async {
    final api = _NeverApi();
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: StaffNoticesScreen(api: api, onBlocked: (t, r) {}))));
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsOneWidget,
        reason: 'a spinner must show while the notices read is in flight');
  });

  // ── GET /school/students (Students roster + detail) ──────────────────────
  testWidgets('Students screen calls GET /school/students and renders the LIVE '
      'roster (no sample leak)', (tester) async {
    final api = _StubApi()
      ..sStudents = [
        {'id': 's1', 'admissionNo': 'ADM-9001', 'fullName': 'Riya Live', 'rollNo': 12, 'status': 'active', 'className': '10A'},
      ];
    await settle(tester, StaffStudentsScreen(api: api, onOpenStudent: (_) {}));

    expect(api.calls, contains('schoolStudents'),
        reason: 'the roster must load from GET /school/students');
    expect(find.text('Riya Live'), findsOneWidget);
    expect(find.textContaining('ADM-9001'), findsOneWidget);
    expect(find.textContaining('10A'), findsOneWidget);
    expect(find.text(sampleStudentName), findsNothing,
        reason: 'the prototype sample student must not be fabricated');
  });

  testWidgets('Students screen honest-empty: an empty roster shows the honest '
      'empty state (no sample rows)', (tester) async {
    final api = _StubApi()..sStudents = [];
    await settle(tester, StaffStudentsScreen(api: api, onOpenStudent: (_) {}));

    expect(find.text('No students in scope'), findsOneWidget,
        reason: 'an empty roster must show the honest empty state');
    expect(find.textContaining('GET /school/students returned an empty list'),
        findsOneWidget);
    expect(find.text(sampleStudentName), findsNothing,
        reason: 'no sample student may be fabricated on an empty roster');
  });

  testWidgets('Students screen error + Retry re-issues the read',
      (tester) async {
    final api = _StubApi()..sThrowStudents = true;
    await settle(tester, StaffStudentsScreen(api: api, onOpenStudent: (_) {}));

    expect(find.textContaining('Could not load students'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);

    api.sThrowStudents = false;
    api.sStudents = [
      {'id': 's1', 'admissionNo': 'ADM-9001', 'fullName': 'Riya Live', 'rollNo': 12, 'status': 'active'},
    ];
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('Riya Live'), findsOneWidget);
    expect(api.calls.where((c) => c == 'schoolStudents').length, greaterThan(1));
  });

  testWidgets('Student detail renders the LIVE identification fields and '
      'honest em-dash for fields /school/students does not return',
      (tester) async {
    final api = _StubApi()
      ..sStudents = [
        {'id': 's1', 'admissionNo': 'ADM-9001', 'fullName': 'Riya Live', 'rollNo': 12, 'status': 'active', 'gender': 'Female', 'guardian': 'S. Rao', 'bloodGroup': 'B+', 'className': '10A'},
      ];
    await settle(tester,
        StaffStudentDetailScreen(api: api, studentId: 's1', onBlocked: (t, r) {}));

    expect(api.calls, contains('schoolStudents'),
        reason: 'the detail must load from GET /school/students');
    expect(find.text('Riya Live'), findsWidgets);
    expect(find.text('ADM-9001'), findsOneWidget);
    // Honest empty for fields the endpoint does not return.
    for (final label in ['Date of birth', 'Guardian mobile', 'Data status', 'Photo status']) {
      expect(find.text(label), findsOneWidget,
          reason: '$label row must still be present (prototype visual kept)');
    }
    expect(find.text(kStaffEmpty), findsWidgets,
        reason: 'absent fields render the honest em-dash marker');
    // No sample leak: the sample DOB/guardian phone never render.
    expect(find.text('14 Aug 2009'), findsNothing,
        reason: 'sample DOB must not be fabricated');
    expect(find.textContaining('90001 11112'), findsNothing,
        reason: 'sample guardian mobile must not be fabricated');
  });

  testWidgets('Student detail honest-empty when the id is not in the live '
      'roster', (tester) async {
    final api = _StubApi()
      ..sStudents = [
        {'id': 's2', 'admissionNo': 'ADM-9002', 'fullName': 'Other', 'rollNo': 1, 'status': 'active'},
      ];
    await settle(tester,
        StaffStudentDetailScreen(api: api, studentId: 's1', onBlocked: (t, r) {}));

    expect(find.text('Student not found'), findsOneWidget,
        reason: 'an unknown id must show the honest empty state');
    expect(find.text(sampleStudentName), findsNothing);
  });

  // ── GET /notifications (Notifications screen) ────────────────────────────
  testWidgets('Notifications screen calls GET /notifications and renders the '
      'LIVE notifications; tapping an unread one marks it read',
      (tester) async {
    final api = _StubApi()
      ..notifBody = {
        'unread': 1,
        'notifications': [
          {'id': 'nt1', 'event_key': 'task.assigned', 'title': 'Live notif title', 'body': 'Live notif body', 'status': 'unread', 'created_at': '2026-12-01T09:00:00Z'},
          {'id': 'nt2', 'event_key': 'school.notice', 'title': 'Read one', 'body': 'b', 'status': 'read', 'created_at': '2026-11-30T09:00:00Z'},
        ]
      };
    await settle(
        tester, StaffNotificationsScreen(api: api, onBlocked: (t, r) {}));

    expect(api.calls, contains('notifications'),
        reason: 'the notifications screen must load from GET /notifications');
    expect(find.text('Live notif title'), findsOneWidget);
    expect(find.text('Live notif body'), findsOneWidget);
    expect(find.text('Read one'), findsOneWidget);
    // No sample leak.
    expect(find.textContaining('New task assigned'), findsNothing,
        reason: 'the prototype sample notification must not be fabricated');

    // Tap the unread row → POST /notifications/nt1/read.
    await tester.tap(find.text('Live notif title'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(api.readNotifIds, contains('nt1'),
        reason: 'tapping an unread notification must mark it read');
  });

  testWidgets('Notifications screen honest-empty: an empty list shows the '
      'honest empty state', (tester) async {
    final api = _StubApi()..notifBody = {'unread': 0, 'notifications': []};
    await settle(
        tester, StaffNotificationsScreen(api: api, onBlocked: (t, r) {}));

    expect(find.text('No notifications'), findsOneWidget,
        reason: 'an empty notifications list must show the honest empty state');
    expect(find.textContaining('GET /notifications returned an empty list'),
        findsOneWidget);
    expect(find.textContaining('New task assigned'), findsNothing);
  });

  testWidgets('Notifications screen error + Retry re-issues the read',
      (tester) async {
    final api = _StubApi()..throwOnNotifs = true;
    await settle(
        tester, StaffNotificationsScreen(api: api, onBlocked: (t, r) {}));

    expect(find.textContaining('Could not load notifications'), findsOneWidget);
    expect(find.text('Retry'), findsOneWidget);

    api.throwOnNotifs = false;
    api.notifBody = {
      'unread': 1,
      'notifications': [
        {'id': 'nt1', 'event_key': 'task.assigned', 'title': 'After retry', 'body': 'b', 'status': 'unread', 'created_at': '2026-12-01T09:00:00Z'},
      ]
    };
    await tester.tap(find.text('Retry'));
    await tester.pump();
    await tester.pump();
    await tester.pumpAndSettle();
    expect(find.text('After retry'), findsOneWidget);
    expect(api.calls.where((c) => c == 'notifications').length, greaterThan(1));
  });

  // ── GET /school/profile (school name on the Profile hero) ────────────────
  testWidgets('Profile hero shows the REAL school name from GET /school/profile '
      '(the field /staff/me does not return)', (tester) async {
    final api = _StubApi()
      ..profile = {'id': 'c1', 'fullName': 'Anjali Realname', 'schoolName': 'Green Valley Public School', 'schoolCode': 'GVPS-1102'};
    await settle(
        tester, StaffProfileScreen(api: api, onBlocked: (String t, String r) {}));

    expect(api.calls, contains('schoolProfile'),
        reason: 'the profile must load the school identity from GET /school/profile');
    expect(find.text('Green Valley Public School'), findsWidgets,
        reason: 'the real school name must be shown (never a sample)');
  });

  testWidgets('Profile hero honestly shows the em-dash when schoolProfile '
      'returns nothing', (tester) async {
    final api = _StubApi()..profile = {};
    await settle(
        tester, StaffProfileScreen(api: api, onBlocked: (String t, String r) {}));

    expect(find.text(kStaffEmpty), findsWidgets,
        reason: 'an absent school name must render the honest em-dash marker');
  });

  // ── GET /school/students + /school/classes + /school/notices (Data home) ─
  testWidgets('Data home shows the LIVE counts from the school endpoints '
      '(no sample counts)', (tester) async {
    final api = _StubApi()
      ..sStudents = [
        {'id': 's1', 'admissionNo': 'A', 'fullName': 'X', 'rollNo': 1, 'status': 'active'},
        {'id': 's2', 'admissionNo': 'B', 'fullName': 'Y', 'rollNo': 2, 'status': 'active'},
      ]
      ..classes = [
        {'id': 'c1', 'name': '10A'},
        {'id': 'c2', 'name': '10B'},
        {'id': 'c3', 'name': '9A'},
      ]
      ..notices = [
        {'id': 'n1', 'title': 't', 'body': 'b', 'createdAt': '2026-12-01T09:00:00Z'},
      ]
      ..profile = {'id': 'c1', 'schoolName': 'Green Valley Public School'};
    await settle(tester, StaffDataHomeScreen(api: api, onOpen: (_) {}));

    expect(api.calls, contains('schoolStudents'));
    expect(api.calls, contains('schoolClasses'));
    expect(api.calls, contains('schoolNotices'));
    expect(find.text('2'), findsWidgets,
        reason: 'the live student count must render');
    expect(find.text('3'), findsWidgets,
        reason: 'the live class count must render');
    expect(find.text('Green Valley Public School'), findsOneWidget,
        reason: 'the live school name must render');
    // No sample count leak.
    expect(find.text('13'), findsNothing,
        reason: 'the prototype sample student count must not be fabricated');
  });

  testWidgets('Data home shows the honest em-dash for the department (the '
      'endpoint does not return it)', (tester) async {
    final api = _StubApi()
      ..sStudents = [
        {'id': 's1', 'admissionNo': 'A', 'fullName': 'X', 'rollNo': 1, 'status': 'active'},
      ]
      ..classes = []
      ..notices = [];
    await settle(tester, StaffDataHomeScreen(api: api, onOpen: (_) {}));

    expect(find.text(kStaffEmpty), findsWidgets,
        reason: 'an absent department must render the honest em-dash marker');
  });
}

/// A stub whose reads never complete — drives the loading-spinner state.
class _NeverApi extends _StubApi {
  @override
  Future<List<dynamic>> schoolNotices() => Completer<List<dynamic>>().future;
}
