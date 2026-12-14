import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_ops.dart';

/// PRINCIPAL Notices (P-008) + Complaints (P-009) wiring — closes the audit's
/// "no dedicated test" gap for these two committed screens.
///
/// Same recorder-mock `implements Api` pattern as
/// principal_reprint_wiring_test.dart / principal_access_wiring_test.dart: a
/// hand-rolled stub records the calls, every other Api member resolves via
/// noSuchMethod. No fake success is rendered — the real endpoint each control
/// hits is asserted against.
///
/// Truth under test (all LIVE, committed backend routes):
///   • Notices  — GET/POST /school/notices, PATCH /school/notices/read-all and
///     PATCH /school/notices/:id/read (migration 0028). The screen renders the
///     live rows, publishes via createNotice, and marks one/all read.
///   • Complaints (C37 · C44) — GET /school/complaints + PATCH
///     /school/complaints/:id {status}. Escalate→'escalated', Close→'closed',
///     Reopen (closed/resolved rows only)→'open'. There is deliberately NO
///     create-complaint control on the school side (no POST /school/complaints
///     endpoint) — the screen says so honestly rather than faking one.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<String> complaintStatusIds = [];
  final List<String> complaintStatusValues = [];
  bool noticesFail = false;
  bool createFails = false;
  Map<String, dynamic>? lastCreateBody;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    calls.add('schoolStudents');
    return [
      {'id': 'stu-0001', 'fullName': 'Aarav Sharma', 'admission_no': 'ADM-101'},
      {'id': 'stu-0002', 'fullName': 'Ishaan Verma', 'admission_no': 'ADM-102'},
    ];
  }

  @override
  Future<List<dynamic>> schoolNotices() async {
    calls.add('schoolNotices');
    if (noticesFail) throw Exception('schoolNotices 500 boom');
    return [
      {
        'id': 'a1b2c3d4-1111-4a2b-9c3d-000000000001',
        'title': 'Fee notice',
        'body': 'Term-2 fees due Friday.',
        'createdAt': '2026-12-01T09:00:00Z',
        'readAt': null, // unread → renders Unread chip + per-row Mark read
      },
      {
        'id': 'a1b2c3d4-2222-4b3c-8d4e-000000000002',
        'title': 'Sports day',
        'body': 'Rescheduled to the 20th.',
        'createdAt': '2026-12-02T09:00:00Z',
        'readAt': '2026-12-02T10:00:00Z', // read → Read chip, no per-row action
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) async {
    calls.add('createNotice:${body['title']}');
    lastCreateBody = body;
    if (createFails) throw Exception('createNotice 500 boom');
    return {'data': {'id': 'new-1', ...body}};
  }

  @override
  Future<Map<String, dynamic>> markAllNoticesRead() async {
    calls.add('markAllNoticesRead');
    return {'data': {'marked': 2}};
  }

  @override
  Future<Map<String, dynamic>> markNoticeRead(String id) async {
    calls.add('markNoticeRead:$id');
    return {'data': {'id': id, 'readAt': '2026-12-11T00:00:00Z'}};
  }

  @override
  Future<List<dynamic>> schoolComplaints() async {
    calls.add('schoolComplaints');
    return [
      {
        'id': 'c0m1-0001',
        'subject': 'Broken window',
        'status': 'open',
        'priority': 'high',
      },
      {
        'id': 'c0m1-0002',
        'subject': 'Old request',
        'status': 'closed',
        'priority': 'low',
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> updateComplaintStatus(
      String id, String status) async {
    calls.add('updateComplaintStatus');
    complaintStatusIds.add(id);
    complaintStatusValues.add(status);
    return {'data': {'id': id, 'status': status}};
  }
}

/// A one-row variant of the recorder api, so a single complaint card's
/// affordances are guaranteed on-screen (no scroll/clip).
class _OneComplaintApi extends _RecordingApi {
  _OneComplaintApi(this.row);
  final Map<String, dynamic> row;

  @override
  Future<List<dynamic>> schoolComplaints() async => [row];
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 4000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Column(children: [Expanded(child: child)]),
      ),
    ));
    await tester.pumpAndSettle();
  }

  group('NoticesScreen (P-008) live wiring', () {
    testWidgets('renders live rows with honest Read/Unread state',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      // Live rows from GET /school/notices are rendered (not sample data).
      expect(find.text('Fee notice'), findsOneWidget);
      expect(find.text('Sports day'), findsOneWidget);
      // The unread row shows an Unread chip; the read row shows Read.
      expect(find.text('Unread'), findsOneWidget);
      expect(find.text('Read'), findsOneWidget);
      expect(api.calls, contains('schoolNotices'));
    });

    testWidgets('New → Publish hits POST /school/notices via createNotice',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      await tester.tap(find.text('New'));
      await tester.pumpAndSettle();

      await tester.enterText(
          find.widgetWithText(TextField, 'Title').first, 'Exam schedule');
      await tester.enterText(
          find.widgetWithText(TextField, 'Body').first, 'Posted Monday.');
      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('createNotice:Exam schedule'));
      // The publish success is the real endpoint call, not a fabricated banner.
      expect(find.text('Notice published.'), findsOneWidget);
    });

    testWidgets('empty title is a no-op (no fabricated publish)',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      await tester.tap(find.text('New'));
      await tester.pumpAndSettle();
      // Leave the title blank and publish.
      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      expect(
          api.calls.where((c) => c.startsWith('createNotice')), isEmpty);
    });

    testWidgets('Mark read (all) hits PATCH /school/notices/read-all',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      await tester.tap(find.text('Mark read').first);
      await tester.pumpAndSettle();

      expect(api.calls, contains('markAllNoticesRead'));
      expect(find.text('All notices marked as read.'), findsOneWidget);
    });

    testWidgets('per-row Mark read hits PATCH /school/notices/:id/read',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      // Only the unread row renders a per-row 'Mark read' action chip; the
      // header 'Mark read' is .first, so the row-level one is .last.
      await tester.tap(find.text('Mark read').last);
      await tester.pumpAndSettle();

      expect(
          api.calls,
          contains(
              'markNoticeRead:a1b2c3d4-1111-4a2b-9c3d-000000000001'));
      expect(find.text('Notice marked as read.'), findsOneWidget);
    });

    testWidgets('Student-wise targeting publishes with targetScope + targetIds',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      await tester.tap(find.text('New'));
      await tester.pumpAndSettle();

      await tester.enterText(
          find.widgetWithText(TextField, 'Title').first, 'PTM invite');
      // Choose Student-wise and wait for the student list to load.
      await tester.tap(find.text('Student-wise'));
      await tester.pumpAndSettle();
      // Select one student (the checkbox tile label carries admission no).
      await tester.tap(find.textContaining('Aarav Sharma'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('createNotice:PTM invite'));
      expect(api.lastCreateBody?['targetScope'], 'student');
      expect(api.lastCreateBody?['targetIds'], ['stu-0001']);
      expect(find.text('Notice published.'), findsOneWidget);
    });

    testWidgets('targeted publish without a selection is blocked',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, NoticesScreen(api: api));

      await tester.tap(find.text('New'));
      await tester.pumpAndSettle();
      await tester.enterText(
          find.widgetWithText(TextField, 'Title').first, 'No target');
      await tester.tap(find.text('Student-wise'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Publish'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c.startsWith('createNotice')), isEmpty);
      expect(find.text('Select at least one target.'), findsOneWidget);
    });

    testWidgets('load failure renders the honest error, not fake rows',
        (tester) async {
      final api = _RecordingApi()..noticesFail = true;
      await pump(tester, NoticesScreen(api: api));

      expect(find.text('Could not load notices.'), findsOneWidget);
      expect(find.text('Fee notice'), findsNothing);
    });
  });

  group('ComplaintsScreen (P-009) live wiring', () {
    testWidgets('renders live rows, defaulting to the Open filter',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, ComplaintsScreen(api: api));

      // Default filter is 'open': the open complaint renders (with Escalate);
      // the CLOSED complaint is honestly hidden until 'All' is selected.
      expect(find.text('Broken window'), findsOneWidget);
      expect(find.text('Old request'), findsNothing);
      expect(find.text('Escalate'), findsOneWidget);
      expect(api.calls, contains('schoolComplaints'));

      // Selecting All reveals the closed row too.
      await tester.tap(find.text('All'));
      await tester.pumpAndSettle();
      expect(find.text('Old request'), findsOneWidget);
    });

    testWidgets('Escalate hits PATCH /school/complaints/:id {escalated}',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, ComplaintsScreen(api: api));

      await tester.tap(find.text('Escalate'));
      await tester.pumpAndSettle();

      expect(api.complaintStatusIds, contains('c0m1-0001'));
      expect(api.complaintStatusValues, contains('escalated'));
    });

    testWidgets('open complaint offers Close (C37); tapping hits {closed}',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, ComplaintsScreen(api: api));

      // The 'open' row exposes Close (C37).
      expect(find.text('Close (C37)'), findsOneWidget);

      await tester.tap(find.text('Close (C37)'));
      await tester.pumpAndSettle();
      expect(api.complaintStatusIds, contains('c0m1-0001'));
      expect(api.complaintStatusValues, contains('closed'));
    });

    testWidgets('closed complaint offers Reopen (C37) under All filter',
        (tester) async {
      final api = _OneComplaintApi({
        'id': 'c0m1-0002',
        'subject': 'Old request',
        'status': 'closed',
        'priority': 'low',
      });
      // The screen DEFAULTS to the Open filter, so a closed complaint is
      // honestly hidden until 'All' is selected. A single card is guaranteed
      // on-screen (no scroll/clip), so the Reopen affordance is reachable.
      await pump(tester, ComplaintsScreen(api: api));

      // Under the default Open filter the closed row is hidden.
      expect(find.text('Old request'), findsNothing);
      // Reveal it via the All filter chip.
      await tester.tap(find.text('All'));
      await tester.pumpAndSettle();

      expect(find.text('Old request'), findsOneWidget);
      expect(find.text('Reopen (C37)'), findsOneWidget);

      await tester.tap(find.text('Reopen (C37)'));
      await tester.pumpAndSettle();

      expect(api.complaintStatusIds, contains('c0m1-0002'));
      expect(api.complaintStatusValues, contains('open'));
    });

    testWidgets('no fabricated create-complaint control on the school side',
        (tester) async {
      final api = _RecordingApi();
      await pump(tester, ComplaintsScreen(api: api));

      // There is deliberately NO POST /school/complaints endpoint, so the
      // school screen must NOT render a "New complaint" affordance.
      expect(find.textContaining('New complaint'), findsNothing);
    });
  });
}
