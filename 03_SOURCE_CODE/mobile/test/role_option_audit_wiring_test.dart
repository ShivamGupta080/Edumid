import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';
import 'package:edumid_app/staff/staff_screens.dart';
import 'package:edumid_app/teacher/teacher_screens.dart';

/// ROLE-OPTION AUDIT wiring regression guards (gaps §4.6 / §4.18 / §4.8).
///
///   • GAP 1 (§4.6 Teacher) — TeacherStudentDetailScreen is now a LIVE screen:
///     GET /school/students roster → matched row; Edit → Api.updateStudent in
///     the assigned scope; Soft-delete → Api.deleteStudent in the assigned
///     scope; Verify-data / Request-correction stay HONEST-BLOCK (no teacher
///     endpoint). The prototype's TData sample (Diya Patel / Priya Verma) never
///     renders.
///   • GAP 2 (§4.18 Parent) — ParentCorrectionScreen lists live
///     GET /parent/corrections; the SUBMIT button POSTs to the live
///     Api.raiseCorrection with raised_by_role='parent' (the §21.4 submit
///     half) and refreshes the list — no honest-block, no fake success.
///   • GAP 3 (§4.8 Staff) — StaffStaffIdScreen is a LIVE profile screen
///     (GET /staff/me + GET /school/profile); the SData sample identity
///     (Anjali Deshmukh / Green Valley Public School) never renders; absent
///     columns (designation/department) show the honest em-dash.
///
/// A hand-rolled `implements Api` stub (no mocktail, same pattern as
/// teacher_live_wiring_test.dart) records the calls; every other Api member
/// resolves via noSuchMethod. No real network, no database.
class _StubApi implements Api {
  _StubApi();

  List<dynamic> roster = [];
  List<dynamic> corrections = [];
  Map<String, dynamic> me = {};
  Map<String, dynamic> schoolProf = {};

  bool throwOnStudents = false;
  bool throwOnMe = false;

  final List<String> calls = [];
  final List<String> updatedIds = [];
  final List<Map<String, dynamic>> updatedBodies = [];
  final List<String> deletedIds = [];
  final List<String> verifiedIds = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  // ── Teacher student-detail (GAP 1) ────────────────────────────────────────
  // The detail is class-scoped now: GET /teacher/students (the backend keeps
  // the teacher's assigned-class scope), NOT the client-wide
  // GET /school/students — that was the pre-scope contract.
  @override
  Future<List<dynamic>> teacherStudents() async {
    calls.add('teacherStudents');
    if (throwOnStudents) throw Exception('network down');
    return roster;
  }

  /// BW3 card-events history (GET /teacher/students/:id/card-events).
  @override
  Future<List<dynamic>> teacherCardEvents(String id) async {
    calls.add('teacherCardEvents');
    return const [];
  }

  /// POST /teacher/students/:id/verify — real class-scoped verify.
  @override
  Future<Map<String, dynamic>> teacherVerifyStudent(String id) async {
    calls.add('teacherVerifyStudent');
    verifiedIds.add(id);
    return {'data': {'id': id, 'verified': true}};
  }

  @override
  Future<Map<String, dynamic>> updateStudent(
      String id, Map<String, dynamic> body) async {
    calls.add('updateStudent');
    updatedIds.add(id);
    updatedBodies.add(body);
    return {'data': {'id': id, ...body}};
  }

  @override
  Future<bool> deleteStudent(String id) async {
    calls.add('deleteStudent');
    deletedIds.add(id);
    return true;
  }

  // ── Parent corrections (GAP 2) ────────────────────────────────────────────
  @override
  Future<List<dynamic>> parentCorrections() async {
    calls.add('parentCorrections');
    return corrections;
  }

  final List<Map<String, dynamic>> raiseCalls = [];

  @override
  Future<Map<String, dynamic>> raiseCorrection({
    required String studentId,
    required String field,
    String? oldValue,
    String? newValue,
    String? note,
    String? raisedByRole = 'student',
    String? faultParty,
  }) async {
    calls.add('raiseCorrection');
    raiseCalls.add({
      'studentId': studentId,
      'field': field,
      'oldValue': oldValue,
      'newValue': newValue,
      'note': note,
      'raisedByRole': raisedByRole,
    });
    return {'id': 'cr-live', 'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Rakesh Realname',
          'email': 'rakesh.real@gvps.edu',
          'phone': '+91 98123 45543',
          'status': 'active',
          'role': 'parent',
          'clientId': 'client-uuid-1',
          'createdAt': '2026-01-01T00:00:00Z',
        }
      };

  @override
  Future<List<dynamic>> parentWards() async => [
        {
          'id': 'ward-uuid-1',
          'full_name': 'Aarav Sharma',
          'class_name': 'Class 10-A',
          'admission_no': 'ADM-2024-0871',
          'roll_no': '10A-23',
          'status': 'active',
          'class_id': 'cls-1',
        },
      ];

  @override
  Future<List<dynamic>> parentAttendance({int limit = 60}) async => const [];

  @override
  Future<List<dynamic>> parentIdCardStatus() async => const [];

  @override
  Future<List<dynamic>> parentProofs() async => const [];

  @override
  Future<List<dynamic>> parentNotices() async => const [];

  @override
  Future<Map<String, dynamic>> parentTransport() async =>
      {'data': [], 'meta': {'available': false, 'reason': 'no-student-route-table'}};

  @override
  Future<Map<String, dynamic>> parentCalendar() async =>
      {'data': [], 'meta': {'available': false, 'reason': 'no-calendar-table'}};

  @override
  Future<Map<String, dynamic>> parentFees() async =>
      {'data': [], 'meta': {'available': false, 'reason': 'no-parent-fees-table'}};

  @override
  Future<Map<String, dynamic>> parentSocialCards() async =>
      {'data': [], 'meta': {'available': false, 'reason': 'no-social-cards-table'}};

  @override
  Future<Map<String, dynamic>> notifications() async =>
      {'notifications': <dynamic>[], 'unread': 0};

  // ── Staff staffid (GAP 3) ─────────────────────────────────────────────────
  @override
  Future<Map<String, dynamic>> staffMe() async {
    calls.add('staffMe');
    if (throwOnMe) throw Exception('network down');
    return {'data': me};
  }

  @override
  Future<Map<String, dynamic>> schoolProfile() async {
    calls.add('schoolProfile');
    return schoolProf;
  }

  @override
  Future<Map<String, dynamic>> staffWallet() async =>
      {'data': null, 'meta': {'available': false, 'reason': 'no-wallet-for-school'}};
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

  /// Scrolls the (lazy) ListView until the labelled PrButton is visible, then
  /// taps it. The label alone is ambiguous (a Permission-legend row carries the
  /// same word), so we target the button's InkWell ancestor specifically.
  Future<void> tapButton(WidgetTester tester, String label) async {
    final button = find.widgetWithText(InkWell, label);
    await tester.scrollUntilVisible(button, 200,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    await tester.tap(button);
    await tester.pumpAndSettle();
  }

  // ─────────────────────────── GAP 1: Teacher detail ─────────────────────────
  group('§4.6 Teacher student-detail — live + Edit/Soft-delete', () {
    final liveStudent = {
      'id': 'stu-live-1',
      'admissionNo': 'ADM-LIVE-9001',
      'fullName': 'Aarav Live',
      'rollNo': '10A-01',
      'gender': 'Male',
      'guardian': 'Sunil Live',
      'bloodGroup': 'A+',
      'status': 'active',
      'classId': 'cls-10a',
      'className': 'Class 10-A',
    };

    testWidgets('renders the LIVE student (no TData sample leak)',
        (tester) async {
      final api = _StubApi()..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-live-1', api: api));

      expect(api.calls, contains('teacherStudents'),
          reason: 'the row must come from the class-scoped GET /teacher/students');
      expect(find.text('Aarav Live'), findsWidgets,
          reason: 'the real fullName must render');
      expect(find.textContaining('ADM-LIVE-9001'), findsWidgets,
          reason: 'the real admissionNo must render');
      expect(find.textContaining('Class 10-A'), findsWidgets,
          reason: 'the real className must render');
      expect(find.text('Diya Patel'), findsNothing,
          reason: 'the prototype sample student name must NOT leak');
      expect(find.textContaining('Priya Verma'), findsNothing,
          reason: 'the prototype sample class-teacher must NOT leak');
    });

    testWidgets('Edit calls Api.updateStudent with the live id in scope',
        (tester) async {
      final api = _StubApi()..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-live-1', api: api));

      await tapButton(tester, 'Edit');
      expect(find.text('Edit student'), findsOneWidget,
          reason: 'the edit dialog must open');

      await tester.tap(find.widgetWithText(FilledButton, 'Save'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('updateStudent'),
          reason: 'Edit must hit PATCH /school/students/:id');
      expect(api.updatedIds, ['stu-live-1'],
          reason: 'the live student id must be sent');
      expect(api.updatedBodies.single['fullName'], 'Aarav Live',
          reason: 'the edited fullName must be sent');
    });

    testWidgets('Soft-delete confirms then calls Api.deleteStudent',
        (tester) async {
      final api = _StubApi()..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-live-1', api: api));

      await tapButton(tester, 'Soft delete');
      expect(find.text('Soft-delete student?'), findsOneWidget,
          reason: 'a confirm dialog must open before deleting');

      await tester
          .tap(find.widgetWithText(FilledButton, 'Soft delete'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('deleteStudent'),
          reason: 'Soft-delete must hit DELETE /school/students/:id');
      expect(api.deletedIds, ['stu-live-1'],
          reason: 'the live student id must be sent');
      expect(find.text('Student soft-deleted.'), findsOneWidget,
          reason: 'a real confirmation must be shown');
    });

    // Contract change: Verify data is a REAL wire now
    // (POST /teacher/students/:id/verify, class-scoped server-side) and
    // Request correction opens the shared live sheet that POSTs /corrections
    // with raisedByRole=teacher — neither is an honest-block any more.
    testWidgets('Verify data + Request correction are REAL class-scoped wires',
        (tester) async {
      final api = _StubApi()..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-live-1', api: api));

      await tapButton(tester, 'Verify data');
      expect(api.calls, contains('teacherVerifyStudent'),
          reason: 'Verify data must hit POST /teacher/students/:id/verify');
      expect(api.verifiedIds, ['stu-live-1'],
          reason: 'the live student id must be sent');
      expect(find.text('Student data marked as verified.'), findsOneWidget,
          reason: 'a real 2xx must show the real confirmation');
      expect(find.textContaining('No teacher-scoped verify endpoint'),
          findsNothing,
          reason: 'the old honest-block reason must be gone');

      await tapButton(tester, 'Request correction');
      expect(find.text('Request Correction'), findsOneWidget,
          reason: 'the shared live correction sheet must open');
      await tester.tap(find.widgetWithText(InkWell, 'Send request'));
      await tester.pumpAndSettle();

      expect(api.raiseCalls.length, 1,
          reason: 'Send request must POST exactly one correction');
      expect(api.raiseCalls.first['studentId'], 'stu-live-1',
          reason: 'the preset live student id must travel');
      expect(api.raiseCalls.first['raisedByRole'], 'teacher',
          reason: 'a teacher submit MUST send raised_by_role=teacher');
    });

    testWidgets('error + Retry re-issues the roster read', (tester) async {
      final api = _StubApi()
        ..throwOnStudents = true
        ..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-live-1', api: api));

      expect(find.text('Retry'), findsOneWidget,
          reason: 'a failed read must show PrError + Retry');
      expect(find.text('Aarav Live'), findsNothing,
          reason: 'no data may render while errored');

      api.throwOnStudents = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'teacherStudents').length, 2,
          reason: 'Retry must re-issue the class-scoped GET /teacher/students');
      expect(find.text('Aarav Live'), findsWidgets);
    });

    testWidgets('honest-empty: a student missing from the roster is reported',
        (tester) async {
      final api = _StubApi()..roster = [liveStudent];
      await pump(tester, TeacherStudentDetailScreen(
          studentId: 'stu-ghost', api: api));

      expect(find.textContaining('was not found in the live school roster'),
          findsOneWidget,
          reason: 'a missing student must be honestly reported, never sampled');
      expect(find.text('Diya Patel'), findsNothing);
    });
  });

  // ─────────────────────────── GAP 2: Parent correction ─────────────────────
  group('§4.18 Parent correction — live list + honest-block submit', () {
    Future<void> pumpParent(WidgetTester tester, Api api,
        Widget Function(ParLiveController) build) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      final c = ParLiveController(api);
      await c.load();
      await tester.pumpWidget(MaterialApp(
          home: Scaffold(
              body: AnimatedBuilder(
                  animation: c, builder: (_, __) => build(c)))));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
    }

    testWidgets('Submit POSTs to raiseCorrection with raisedByRole=parent and '
        'refreshes the live list (gap §4.18 closed — no honest-block)',
        (tester) async {
      final api = _StubApi()..corrections = [];
      await pumpParent(tester, api, (c) => ParentCorrectionScreen(
            ward: liveParWard(c, c.wards.first),
            actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
            live: c,
            api: api,
          ));

      expect(api.calls, contains('parentCorrections'),
          reason: 'the list must come from GET /parent/corrections');
      expect(find.text('No previous correction requests'), findsOneWidget,
          reason: 'honest empty list state');

      final preRefreshCount =
          api.calls.where((x) => x == 'parentCorrections').length;
      await tester.enterText(
          find.widgetWithText(TextField, 'Correct Information'), 'B+');
      await tapButton(tester, 'Submit correction request');
      await tester.pumpAndSettle();

      expect(api.raiseCalls.length, 1,
          reason: 'the submit must POST exactly one correction');
      expect(api.raiseCalls.first['raisedByRole'], 'parent',
          reason: 'a parent submit MUST send raised_by_role=parent');
      expect(api.raiseCalls.first['field'], 'full_name',
          reason: "the default category 'Student Name' maps to 'full_name'");
      expect(
          find.text('Correction request submitted — the school will review it.'),
          findsOneWidget,
          reason: 'a successful POST must show a success snackbar');
      // The live corrections list is refreshed (GET /parent/corrections):
      // exactly ONE more read than before the submit.
      expect(api.calls.where((x) => x == 'parentCorrections').length,
          preRefreshCount + 1,
          reason: 'the live corrections list must be refreshed after a submit');
    });

    testWidgets('renders the LIVE correction row (no prototype CR-2087 leak)',
        (tester) async {
      final api = _StubApi()
        ..corrections = [
          {
            'id': 'CR-LIVE-7',
            'studentId': 'ward-uuid-1',
            'classId': 'cls-1',
            'projectId': 'pr-1',
            'field': 'Blood Group',
            'oldValue': 'O+',
            'newValue': 'B+',
            'status': 'pending',
            'createdAt': '2026-11-20T11:05:00Z',
          },
        ];
      await pumpParent(tester, api, (c) => ParentCorrectionScreen(
            ward: liveParWard(c, c.wards.first),
            actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
            live: c,
            api: api,
          ));

      expect(api.calls, contains('parentCorrections'));
      expect(find.textContaining('CR-LIVE-7'), findsOneWidget,
          reason: 'the real correction id must render');
      expect(find.textContaining('CR-2087'), findsNothing,
          reason: 'the prototype sample correction must NOT leak');
    });
  });

  // ─────────────────────────── GAP 3: Staff staffid ─────────────────────────
  group('§4.8 Staff staffid — live profile', () {
    testWidgets('renders the LIVE fullName + school, em-dash for absent cols',
        (tester) async {
      final api = _StubApi()
        ..me = {
          'id': 'u-77',
          'fullName': 'Kiran Live',
          'email': 'kiran@school.edu',
          'phone': '+91 91000 00001',
          'status': 'active',
          'role': 'staff',
          'clientId': 'client-1',
          'designation': null, // honest null — no column
          'employeeId': null,
          'department': null,
        }
        ..schoolProf = {
          'schoolName': 'Live Valley School',
          'schoolCode': 'LV-101',
        };
      await pump(tester, StaffStaffIdScreen(
          onBlocked: (_, __) {}, api: api));

      expect(api.calls, contains('staffMe'),
          reason: 'the profile must come from GET /staff/me');
      expect(api.calls, contains('schoolProfile'),
          reason: 'the school name must come from GET /school/profile');
      expect(find.text('Kiran Live'), findsWidgets,
          reason: 'the real fullName must render (avatar + name)');
      expect(find.text('Live Valley School'), findsOneWidget,
          reason: 'the real school name must render');
      // Honest em-dash for absent designation/department (C28).
      expect(find.text('\u2014 \u00b7 \u2014'), findsOneWidget,
          reason: 'absent designation/department must render the em-dash');
      expect(find.text('Anjali Deshmukh'), findsNothing,
          reason: 'the prototype sample name must NOT leak');
      expect(find.text('Green Valley Public School'), findsNothing,
          reason: 'the prototype sample school must NOT leak');
    });

    testWidgets('error + Retry re-issues the profile read', (tester) async {
      final api = _StubApi()
        ..throwOnMe = true
        ..me = {'fullName': 'Kiran Live'};
      await pump(tester, StaffStaffIdScreen(
          onBlocked: (_, __) {}, api: api));

      expect(find.text('Retry'), findsOneWidget);
      api.throwOnMe = false;
      await tester.tap(find.text('Retry'));
      await tester.pumpAndSettle();

      expect(api.calls.where((c) => c == 'staffMe').length, 2,
          reason: 'Retry must re-issue GET /staff/me');
      expect(find.text('Kiran Live'), findsWidgets);
    });
  });
}

void _noop(String _) {}
void _noop2(String _, String __) {}
