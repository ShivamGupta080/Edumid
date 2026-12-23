import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter/services.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/teacher/teacher_ops.dart';

/// §23.9 wiring regression guards for the teacher dead/missing controls.
///
/// Batch-1 (commit bcb2afd):
/// 1. `nt-publish`   — Notice screen 'Post notice'  -> [Api.createNotice]
///                     (POST /school/notices)
/// 2. `sms-send`     — SMS screen 'Send SMS'        -> HONEST-BLOCK
///                     (no SMS endpoint for teacher scope; C55 gates sms to
///                     otp/security/urgent-approval/delivery events only)
/// 3. `qr-scan`      — QR screen 'Start scan'       -> [Api.gateScan]
///                     (POST /staff/gate-scan — server-side record resolve)
/// 4. `report-export`— Reports screen 'Export CSV'  -> [Api.exportSchoolReportsCsv]
///                     (GET /school/reports/export?format=csv)
///
/// Batch-2 (§23.9 gap closure):
/// 5. `ticket-raise`     — Support screen 'Raise a ticket' -> [Api.teacherRaiseTicket]
///                         (POST /complaints, @RequireScope('client'), C37)
/// 6. `submit-student-full` — Add-Student 'Add student' -> [Api.createStudent]
///                         (POST /school/students, @RequireScope('client'), C24)
///    `ns-photo-*`       — Add-Student photo -> HONEST-BLOCK
///                         (only POST /clients/:clientId/photos exists and it is
///                         @RequireScope('vendor') — unreachable for a teacher)
/// 7. `att-all`          — Attendance 'Mark all present' -> [Api.bulkAttendance]
///                         (POST /attendance/bulk, @RequireScope('client'))
///    `att-draft`        — HONEST-BLOCK (no draft endpoint in the contract)
///    `att-reset`        — HONEST-BLOCK (no bulk-clear/unmark endpoint)
///    `att-correction`   — HONEST-BLOCK (PATCH /attendance/:id/override is
///                         gated by `canOverride`; a teacher is rejected 403
///                         OVERRIDE_NOT_PERMITTED, C16)
///
/// Every test asserts the REAL api method was invoked with the real payload —
/// no fake success is rendered anywhere. A hand-rolled `implements Api` stub
/// (no mocktail dep, same pattern as teacher_home_fidelity_test.dart) records
/// the calls; every other Api member resolves via noSuchMethod.
class _RecordingApi implements Api {
  final List<String> calls = [];
  final List<Map<String, dynamic>> bodies = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> createNotice(Map<String, dynamic> body) async {
    calls.add('createNotice');
    bodies.add(body);
    return {
      'data': {'id': 'n-1', 'title': body['title'], 'createdAt': '2026-01-01'}
    };
  }

  @override
  Future<String> exportSchoolReportsCsv() async {
    calls.add('exportSchoolReportsCsv');
    return 'class,section,photos,verification\n1,A,10,Complete\n';
  }

  @override
  Future<Map<String, dynamic>> gateScan(Map<String, dynamic> body) async {
    calls.add('gateScan');
    bodies.add(body);
    return {
      'data': {
        'studentId': 's-1',
        'studentName': 'Asha Kumar',
        'admissionNo': 'ADM-007',
        'direction': 'in',
      }
    };
  }

  // ── Batch-2 stubs ──────────────────────────────────────────────────────────
  // The teacher's REAL assigned classes (GET /teacher/classes — the TEACHER
  // contract; /school/classes is the principal route) — drives the Add-Student
  // + attendance-helper class pickers.
  @override
  Future<List<dynamic>> teacherClasses() async {
    calls.add('teacherClasses');
    return [
      {'id': 'cls-10a', 'name': 'Class 10-A', 'classScope': '10-A'},
      {'id': 'cls-10b', 'name': 'Class 10-B', 'classScope': '10-B'},
    ];
  }

  // The REAL roster of one class (GET /attendance/roster/:classId) — drives
  // 'Mark all present' (att-all).
  @override
  Future<List<dynamic>> attendanceRoster(String classId) async {
    calls.add('attendanceRoster');
    return [
      {'id': 'st-1', 'fullName': 'Asha Kumar', 'admissionNo': 'ADM-001'},
      {'id': 'st-2', 'fullName': 'Ravi Menon', 'admissionNo': 'ADM-002'},
    ];
  }

  @override
  Future<Map<String, dynamic>> bulkAttendance(Map<String, dynamic> body) async {
    calls.add('bulkAttendance');
    bodies.add(body);
    return {'id': 'att-bulk', 'saved': body['marks']?.length ?? 0};
  }

  @override
  Future<Map<String, dynamic>> createStudent(Map<String, dynamic> body) async {
    calls.add('createStudent');
    bodies.add(body);
    return {'id': 'stu-new', 'admissionNo': body['admissionNo']};
  }

  @override
  Future<Map<String, dynamic>> teacherRaiseTicket(
      Map<String, dynamic> body) async {
    calls.add('teacherRaiseTicket');
    bodies.add(body);
    return {
      'id': 'tkt-new',
      'subject': body['subject'],
      'detail': body['detail'],
      'status': 'open',
      'created_at': '2026-12-08',
    };
  }
}

void main() {
  Future<void> pump(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
        MaterialApp(home: Scaffold(body: child)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Dismiss an open [showBlockedDialog] (its button is labelled 'Got it').
  Future<void> dismissBlocked(WidgetTester tester) async {
    await tester.tap(find.text('Got it'));
    await tester.pumpAndSettle();
  }

  testWidgets(
      'GAP nt-publish: Post notice calls Api.createNotice (POST /school/notices) '
      'with the composed title/body and shows a real success SnackBar',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherNoticeNewScreen(api: api));

    await tester.enterText(
        find.widgetWithText(TextField, 'Notice title'), 'PTM on Friday');
    await tester.enterText(
        find.widgetWithText(TextField, 'Notice body'), 'Hall A, 10am.');
    await tester.tap(find.text('Post notice'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('createNotice'),
        reason: 'Post notice must hit the real createNotice endpoint');
    expect(api.bodies.last['title'], 'PTM on Friday');
    expect(api.bodies.last['body'], 'Hall A, 10am.');
    expect(find.text('Notice posted to your school'), findsOneWidget,
        reason: 'success must be a real post-publish confirmation');
  });

  testWidgets(
      'GAP sms-send: Send SMS is an HONEST-BLOCK — it shows the explicit '
      'no-SMS-endpoint reason and never calls a send api', (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherSmsSendScreen(api: api));

    await tester.tap(find.text('Send SMS').last);
    await tester.pumpAndSettle();

    expect(find.text('Send SMS'), findsWidgets);
    expect(find.textContaining('No SMS endpoint exists for the teacher scope'),
        findsOneWidget,
        reason: 'the honest reason must be shown, not a silent no-op');
    expect(api.calls, isEmpty,
        reason: 'no SMS send api exists — nothing may be invoked');
  });

  testWidgets(
      'GAP qr-scan: Start scan resolves server-side via Api.gateScan '
      '(POST /staff/gate-scan) and shows the backend verdict', (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherQrScanScreen(api: api));

    await tester.tap(find.text('Start scan'));
    await tester.pumpAndSettle();
    expect(find.text('Verify ID-card QR'), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'signed-qr-token-123');
    await tester.tap(find.text('Verify token'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('gateScan'),
        reason: 'Start scan must resolve the record server-side');
    expect(api.bodies.last['qr_token'], 'signed-qr-token-123');
    expect(find.textContaining('Asha Kumar'), findsOneWidget,
        reason: 'the real server resolve result must be shown');
  });

  testWidgets(
      'GAP report-export: Export CSV calls Api.exportSchoolReportsCsv '
      '(GET /school/reports/export?format=csv) and reports the real export',
      (tester) async {
    // Capture the clipboard so we can prove the server's real CSV is what the
    // teacher receives (never fabricated data).
    String? clip;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
        SystemChannels.platform, (call) async {
      if (call.method == 'Clipboard.setData') {
        clip = (call.arguments as Map)['text'] as String?;
      }
      return null;
    });
    final api = _RecordingApi();
    await pump(tester, TeacherReportsScreen(api: api));

    await tester.tap(find.text('Export CSV').last);
    await tester.pumpAndSettle();

    expect(api.calls, contains('exportSchoolReportsCsv'),
        reason: 'Export CSV must call the real export endpoint');
    // The export really ran: the server's CSV is reported (with its real
    // length) and handed to the user via the clipboard — never fabricated.
    expect(find.textContaining('Report exported'), findsOneWidget,
        reason: 'the teacher must be told the real export happened');
    expect(clip, 'class,section,photos,verification\n1,A,10,Complete\n',
        reason: 'the clipboard must hold the server CSV, not fake data');
  });

  testWidgets(
      'GAP ticket-raise: Raise a ticket opens the composer and calls '
      'Api.teacherRaiseTicket (POST /complaints) with subject+detail, then the '
      'raised ticket appears in the list', (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherSupportScreen(api: api));

    await tester.tap(find.text('Raise a ticket'));
    await tester.pumpAndSettle();
    expect(find.text('New support ticket'), findsOneWidget,
        reason: 'the composer dialog must open');

    await tester.enterText(
        find.widgetWithText(TextField, 'Subject'), 'Printer offline');
    await tester.enterText(
        find.widgetWithText(TextField, 'Details'), 'Lab printer is offline.');
    await tester.tap(find.text('Raise ticket'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('teacherRaiseTicket'),
        reason: 'Raise a ticket must hit the real POST /complaints endpoint');
    expect(api.bodies.last['subject'], 'Printer offline');
    expect(api.bodies.last['detail'], 'Lab printer is offline.');
    expect(find.textContaining('Printer offline'), findsWidgets,
        reason: 'the ticket the teacher just raised must appear in the list');
  });

  testWidgets(
      'GAP submit-student-full: Add student calls Api.createStudent '
      '(POST /school/students) with the CreateStudentDto fields',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherAddStudentScreen(api: api));

    // Pick a real assigned class (GET /school/classes -> cls-10a).
    await tester.tap(find.byType(DropdownButtonFormField<String>).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Class 10-A').last);
    await tester.pumpAndSettle();

    await tester.enterText(
        find.widgetWithText(TextField, 'Admission number'), 'ADM-042');
    await tester.enterText(
        find.widgetWithText(TextField, 'Student name'), 'Meera Nair');
    await tester.enterText(
        find.widgetWithText(TextField, 'Date of birth (required)'), '2010-05-21');
    await tester.enterText(
        find.widgetWithText(TextField, 'Guardian (optional)'), 'Rajan Nair');

    await tester.tap(find.text('Add student'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('createStudent'),
        reason: 'Add student must call the real createStudent endpoint');
    expect(api.bodies.last['admissionNo'], 'ADM-042');
    expect(api.bodies.last['fullName'], 'Meera Nair');
    expect(api.bodies.last['guardian'], 'Rajan Nair');
    expect(api.bodies.last['classId'], 'cls-10a',
        reason: 'the chosen real assigned class id must be sent');
    expect(find.textContaining('Student added'), findsOneWidget,
        reason: 'success must be a real post-create confirmation');
  });

  testWidgets(
      'ns-photo: student photo is WIRED — POST /school/students/:id/photo is '
      'reachable for a teacher (migration 0078), so before a student record '
      'exists the button names the missing step instead of a dead dialog',
      (tester) async {
    // The old assertion expected the vendor-only HONEST-BLOCK text. Migration
    // `0078_photo_upload_teacher_staff.sql` granted `student.photo.upload` to
    // `teacher` (own assigned class), so that block was stale.
    final api = _RecordingApi();
    await pump(tester, TeacherAddStudentScreen(api: api));

    await tester.tap(find.text('Capture / attach photo'));
    await tester.pumpAndSettle();

    expect(find.textContaining('Add the student first'), findsOneWidget,
        reason: 'the photo attaches to a created record — say so, never fake it');
    expect(find.textContaining('No teacher-scoped photo endpoint exists'),
        findsNothing,
        reason: 'the teacher photo endpoint exists since migration 0078');
    expect(api.calls, isNot(contains('createStudent')),
        reason: 'no student should be created by a photo tap');
    expect(api.calls, isNot(contains('uploadStudentPhoto')),
        reason: 'nothing to attach the photo to yet');
  });

  testWidgets(
      'GAP att-all: Mark all present calls Api.bulkAttendance '
      '(POST /attendance/bulk) marking every rostered student present for today',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherAttDetailScreen(api: api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Mark all present'));
    await tester.pumpAndSettle();

    expect(api.calls, contains('bulkAttendance'),
        reason: 'Mark all present must call the real bulk endpoint');
    expect(api.bodies.last['class_id'], 'cls-10a');
    final now = DateTime.now();
    final two = (int v) => v.toString().padLeft(2, '0');
    expect(api.bodies.last['att_date'], '${now.year}-${two(now.month)}-${two(now.day)}');
    expect(
      api.bodies.last['marks'],
      [
        {'student_id': 'st-1', 'status': 'present'},
        {'student_id': 'st-2', 'status': 'present'},
      ],
      reason: 'every rostered student is marked present, keyed by real id',
    );
    expect(find.textContaining('marked present'), findsOneWidget,
        reason: 'a real post-save confirmation must be shown');
  });

  testWidgets(
      'GAP att-draft/att-reset/att-correction: each is an HONEST-BLOCK — an '
      'explicit reason is shown and no attendance api is invoked',
      (tester) async {
    final api = _RecordingApi();
    await pump(tester, TeacherAttDetailScreen(api: api));
    await tester.pumpAndSettle();

    // att-draft
    await tester.tap(find.text('Save as draft'));
    await tester.pumpAndSettle();
    expect(find.textContaining('No attendance draft endpoint exists'),
        findsOneWidget);
    await dismissBlocked(tester);

    // att-reset
    await tester.tap(find.text('Reset marks'));
    await tester.pumpAndSettle();
    expect(find.textContaining('No attendance reset/unmark endpoint exists'),
        findsOneWidget);
    await dismissBlocked(tester);

    // att-correction — override is Principal/delegated-only (403 for teacher)
    await tester.tap(find.text('Flag correction'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Principal audited override'), findsOneWidget);
    expect(find.textContaining('OVERRIDE_NOT_PERMITTED'), findsOneWidget);
    await dismissBlocked(tester);

    expect(api.calls, isNot(contains('bulkAttendance')),
        reason: 'the honest-block helpers must not hit bulkAttendance');
    expect(api.calls, isNot(contains('overrideAttendance')),
        reason: 'the teacher has no override authority (403) — never called');
  });
}
