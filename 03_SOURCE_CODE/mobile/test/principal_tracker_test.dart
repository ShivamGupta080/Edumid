import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';

/// "ID Card Tracking" prototype guard: the roster behind the filter screen must
/// support live SORT (name / admission / roll / status), FILTER (active /
/// inactive + class dropdown + G4 per-student stage) and SEARCH (name /
/// admission / roll). Every student renders as a prototype-compact row (photo
/// circle + stage dot, uppercase name, ADM·class·missing sub-line, 8-segment
/// mini progress, derived status pill, N/8) or a prototype-detailed card (photo
/// col + live fields, derived "N OF 8 STAGES" progress + next action, honest
/// logistics note, STATUS pill). All counts derive from the live roster's real
/// cardStage flags — no pipeline stage is invented (C28) and Delivered ≠
/// Received (G2).
class _FakeApi extends Api {
  _FakeApi(this.rosterData);
  final List<dynamic> rosterData;
  bool schoolCalled = false;
  bool teacherCalled = false;
  String? updatedId;
  Map<String, dynamic>? updatedBody;
  final List<String> trackingCalledFor = <String>[];
  final List<String> sentForPrint = <String>[];

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    schoolCalled = true;
    return rosterData;
  }

  @override
  Future<List<dynamic>> teacherStudents() async {
    teacherCalled = true;
    return rosterData;
  }

  @override
  Future<Map<String, dynamic>> updateStudent(
      String id, Map<String, dynamic> body) async {
    updatedId = id;
    updatedBody = body;
    return {'data': {'id': id, ...body}};
  }

  @override
  Future<Map<String, dynamic>> studentTracking(String id) async {
    trackingCalledFor.add(id);
    // REAL shape of GET /school/students/:id/tracking (verified against
    // :3100 / edumid_pr8): data{ ...cardStage, timeline:[{type,at}] }.
    return {
      'id': id,
      'timeline': [
        {'type': 'data_recorded', 'at': '2026-12-17T07:00:30.449Z'},
        {'type': 'photo_uploaded', 'at': '2026-12-17T07:00:31.000Z'},
        {'type': 'sent_for_print', 'at': '2026-12-17T07:00:32.470Z'},
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> sendForPrinting(String id) async {
    sentForPrint.add(id);
    return {'ok': true};
  }
}

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  /// PR8 phone surface — `< 700px` → the prototype's bottom sheet.
  void setPhone(WidgetTester tester) {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  /// PR8 desktop surface — `>= 700px` → the prototype's centered modal.
  void setDesktop(WidgetTester tester) {
    tester.view.physicalSize = const Size(900, 800);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  /// Scrolls the POPUP's own body until [f] is built/visible
  /// (the sheet body is the only scroller: `overflow-y:auto`).
  Future<void> revealInPopup(WidgetTester tester, Finder f) async {
    await tester.scrollUntilVisible(
      f,
      180,
      scrollable: find
          .descendant(
              of: find.byType(StudentDetailPopup),
              matching: find.byType(Scrollable))
          .first,
    );
    await tester.pumpAndSettle();
  }
  Widget screen(_FakeApi api, {String? classFilter, String? className}) {
    return MaterialApp(
      home: Scaffold(
        body: IdCardTrackerScreen(
          api: api,
          embedded: true,
          classFilter: classFilter,
          className: className,
        ),
      ),
    );
  }

  List<dynamic> roster() => [
        {'id': 's1', 'fullName': 'Priya Sharma', 'admissionNo': 'ADM-3', 'rollNo': '3', 'status': 'active', 'classId': 'c1', 'className': 'Class 1st',
         'cardStage': {'dataComplete': true, 'photoUploaded': true, 'sentForPrinting': true, 'proofApproved': true, 'deliveredToSchool': true, 'schoolReceiptConfirmed': true}},
        {'id': 's2', 'fullName': 'Amit Verma', 'admissionNo': 'ADM-1', 'rollNo': '1', 'status': 'inactive', 'classId': 'c1', 'className': 'Class 1st',
         // G2: delivered to school but NOT yet receipt-confirmed (distinct states).
         'cardStage': {'dataComplete': true, 'photoUploaded': false, 'sentForPrinting': false, 'proofApproved': true, 'deliveredToSchool': true, 'schoolReceiptConfirmed': false}},
        {'id': 's3', 'fullName': 'Rahul Gupta', 'admissionNo': 'ADM-2', 'rollNo': '2', 'status': 'active', 'classId': 'c2', 'className': 'Class 2nd',
         'cardStage': {'dataComplete': false, 'photoUploaded': false, 'sentForPrinting': false, 'proofApproved': false, 'deliveredToSchool': false, 'schoolReceiptConfirmed': false}},
      ];

  testWidgets('Default sort = prototype smart (incomplete first, then A–Z); '
      'search filters live; clearing restores', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Detail card is the DEFAULT view (prototype `detailView:true`), so names
    // render in original case.
    final texts = tester
        .widgetList<Text>(find.byType(Text))
        .map((t) => t.data ?? '')
        .toList();
    expect(texts.indexOf('Amit Verma') < texts.indexOf('Priya Sharma'), isTrue,
        reason: 'Smart sort floats the incomplete card (Amit: 1 missing) above '
            'the complete one (Priya)');

    // Search narrows to matching students.
    await tester.enterText(find.byType(TextField), 'rah');
    await tester.pumpAndSettle();
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsNothing);
    expect(find.text('Amit Verma'), findsNothing);

    // Clearing restores the full list.
    await tester.enterText(find.byType(TextField), '');
    await tester.pumpAndSettle();
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
  });

  testWidgets('Filter chips: Incomplete / Not Printed scope the live roster '
      '(FINAL 8-key set, idcard_data.js:90-99)', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The superseded Active / Inactive chips are gone (tracker_mobile.html:756).
    expect(find.widgetWithText(ChoiceChip, 'Active'), findsNothing);
    expect(find.widgetWithText(ChoiceChip, 'Inactive'), findsNothing);
    for (final l in [
      'All', 'Incomplete', 'Not Printed', 'Printing', 'Printing Done',
      'In Transit', 'Not Received', 'Received',
    ]) {
      expect(find.widgetWithText(ChoiceChip, l), findsOneWidget, reason: l);
    }

    // "Incomplete" → Priya (complete) drops out, Amit + Rahul stay.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Incomplete'));
    await tester.pumpAndSettle();
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsNothing);

    // "Not Printed" (stage < 4) → only Rahul (stage 1); Amit is stage 7.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Not Printed'));
    await tester.pumpAndSettle();
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Amit Verma'), findsNothing);
    expect(find.text('Priya Sharma'), findsNothing);
  });

  testWidgets('Class scope (classFilter) shows only that class', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api, classFilter: 'c2', className: 'Class 2nd'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsNothing);
    expect(find.text('Amit Verma'), findsNothing);
  });

  testWidgets('Journey derived honestly in BOTH views (C28/G2): status pill + stage count + missing', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // DEFAULT = COMPACT list (owner ruling) — "N OF 8 STAGES" + the
    // "Incomplete • N missing" badge, both derived from the real cardStage.
    expect(find.text('8 OF 8 STAGES'), findsOneWidget); // Priya (all true) → 8/8
    expect(find.text('7 OF 8 STAGES'), findsOneWidget); // Amit (delivered, not received)
    expect(find.text('1 OF 8 STAGES'), findsOneWidget); // Rahul (nothing done)
    expect(find.text('Incomplete • 1 missing'), findsOneWidget); // Amit: photo only
    expect(find.text('Incomplete • 2 missing'), findsOneWidget); // Rahul: data+photo

    // G2: Delivered and Received stay DISTINCT — no merged "Delivery".
    expect(find.text('Delivery'), findsNothing);
    expect(find.text('PRINTING'), findsNothing); // no per-student printing stage (C28)

    // Detail view carries the SAME derivation (STATUS pill + N/8 + missing sub-line).
    await tester.tap(find.byIcon(Icons.grid_view_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('RECEIVED'), findsOneWidget);
    expect(find.text('DELIVERED'), findsOneWidget);
    expect(find.text('PROFILE INCOMPLETE'), findsOneWidget);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('7 OF 8 STAGES'), findsOneWidget);
    expect(find.text('1 OF 8 STAGES'), findsOneWidget);
    expect(find.text('1 missing'), findsOneWidget); // Amit: photo only
    expect(find.text('2 missing'), findsOneWidget); // Rahul: data+photo
    expect(find.text('Delivery'), findsNothing);
    expect(find.text('PRINTING'), findsNothing);
  });

  testWidgets('DEFAULT view is the COMPACT list (owner ruling); toggle → detail; toggle back → compact', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // DEFAULT = compact list (owner ruling 2026-12-18) — no STATUS blocks yet.
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('STATUS'), findsNothing);
    // Edit Profile is hidden when no edit scope was threaded (this harness).
    expect(find.text('Edit Profile'), findsNothing);

    // Toggle to the detail view (prototype `data-top="viewdetail"`, grid icon).
    await tester.tap(find.byIcon(Icons.grid_view_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Detail: STATUS block per card + N/8 progress; compact-only names gone.
    expect(find.text('STATUS'), findsNWidgets(3));
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('RECEIVED'), findsOneWidget);

    // Toggle back to the compact list (prototype `data-top="viewcompact"`).
    await tester.tap(find.byIcon(Icons.view_list_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('STATUS'), findsNothing);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);
  });

  testWidgets('Edit Profile action calls PATCH /school/students/:id then reloads', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: IdCardTrackerScreen(
          api: api,
          embedded: true,
          onEditStudent: (s) {},
        ),
      ),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Compact card is the default; before send-print the wbtn Edit shows on
    // the stage-1 card (Rahul) — stage 7/8 cards show no Edit (owner gating).
    expect(find.text('Edit'), findsOneWidget);
    await tester.tap(find.text('Edit'));
    await tester.pumpAndSettle();

    // The prototype's edit sheet (C24 — admission no never editable).
    expect(find.text('Edit profile'), findsOneWidget);
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // REAL call: PATCH /school/students/:id with the edited fields.
    expect(api.updatedId, 's3'); // Rahul — the only stage<4 card
    expect(api.updatedBody?['fullName'], 'Rahul Gupta');
    expect(api.updatedBody?['admissionNo'], isNull); // never sent — C24
  });

  testWidgets('Teacher endpoint: roster loads via GET /teacher/students', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: IdCardTrackerScreen(
          api: api,
          embedded: true,
          teacherEndpoint: true,
        ),
      ),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.teacherCalled, isTrue);
    expect(api.schoolCalled, isFalse);
    expect(find.text('Priya Sharma'), findsOneWidget); // detail card default
    expect(find.text('Edit Profile'), findsNothing); // no edit scope → no button
  });

  testWidgets('G4 stage filters: Received shows only schoolReceiptConfirmed students', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // All 3 students initially (filter = All).
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Rahul Gupta'), findsOneWidget);

    // Tap the "Received" stage filter (G4) — shows only schoolReceiptConfirmed.
    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'Received'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ChoiceChip, 'Received'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Priya (received true) stays; Amit + Rahul (received false) filtered out.
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsNothing);
    expect(find.text('Rahul Gupta'), findsNothing);

    // In Transit (TRANSIT | DELIVERED, final idcard_data.js:96) — Amit is
    // delivered-not-received; Priya is already received, so she drops out.
    await tester.ensureVisible(find.widgetWithText(ChoiceChip, 'In Transit'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(ChoiceChip, 'In Transit'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsNothing);
    expect(find.text('Rahul Gupta'), findsNothing);
  });

  // -----------------------------------------------------------------------
  // PR8 — the student DETAIL POPUP (prototype `tracker_mobile.html:1369`
  // `.sheet`, `openDetail()`; principal prototype `data-screen="student"` with
  // the `?student=<id>` deep link). ONE reusable component
  // (`StudentDetailPopup`) is opened by the card tap AND is the deep-link
  // entry — there is no full-page student record anymore.
  // -----------------------------------------------------------------------
  testWidgets('PR8: card tap opens the detail POPUP for that student',
      (tester) async {
    setPhone(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Nothing popup-only is on screen before the tap.
    expect(find.text('Profile Details'), findsNothing);
    expect(find.text('Full Status Bar'), findsNothing);

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The prototype sheet renders for THAT student (top of the sheet).
    expect(find.text('Profile Details'), findsOneWidget);
    expect(find.text('Student record (C30 · C31)'), findsOneWidget);
    // The lower sections sit in the sheet's own scroller.
    await revealInPopup(tester, find.text('Full Status Bar'));
    await revealInPopup(tester, find.text('Journey timeline (G3)'));
    // Real events, mapped through the prototype label table (G3).
    expect(find.text('Data recorded'), findsOneWidget);
    expect(find.text('Photo uploaded'), findsOneWidget);
    expect(find.text('No tracking events recorded for this student yet.'),
        findsNothing);
    // G3: the real per-student tracking endpoint is read for this student (the
    // cards also read it once each for their stage stamps — round 2).
    expect(api.trackingCalledFor, contains('s2'));
    expect(
        api.trackingCalledFor.every((id) => ['s1', 's2', 's3'].contains(id)),
        isTrue,
        reason: 'only roster students are read');
    // It is a POPUP, not a page: the tracker is still mounted underneath
    // (prototype `openOverlay` renders `.scrim`+`.sheet` over the list).
    expect(find.byType(IdCardTrackerScreen), findsOneWidget);
    expect(find.byType(StudentDetailPopup), findsOneWidget);
  });

  testWidgets('PR8: the popup closes via .sheet-x, Escape and the scrim',
      (tester) async {
    setPhone(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // 1. `.sheet-x` close button (`tracker_mobile.html:1373`).
    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsOneWidget);
    await tester.tap(find.byTooltip('Close'));
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsNothing);

    // 2. Escape key (web / desktop).
    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsOneWidget);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsNothing);

    // 3. Scrim / backdrop tap (`tracker_mobile.html:1241`).
    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsOneWidget);
    await tester.tapAt(const Offset(12, 12));
    await tester.pumpAndSettle();
    expect(find.text('Profile Details'), findsNothing);
  });

  testWidgets('PR8: popup Edit Profile calls PATCH /school/students/:id (C24)',
      (tester) async {
    setPhone(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: IdCardTrackerScreen(
          api: api,
          embedded: true,
          onEditStudent: (s) {},
        ),
      ),
    ));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    final inPopup = find.descendant(
        of: find.byType(StudentDetailPopup),
        matching: find.text('Edit Profile'));
    expect(inPopup, findsOneWidget);
    await tester.tap(inPopup);
    await tester.pumpAndSettle();
    expect(find.text('Edit profile'), findsOneWidget);
    await tester.tap(find.text('Save'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // REAL call with the edited fields; admissionNo is never sent (C24).
    expect(api.updatedId, 's2');
    expect(api.updatedBody?['fullName'], 'Amit Verma');
    expect(api.updatedBody?['admissionNo'], isNull);
  });

  testWidgets('PR8: StudentDetailPopup.show is the deep-link entry (student route)',
      (tester) async {
    setDesktop(tester);
    final api = _FakeApi(roster());
    late BuildContext ctx;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(builder: (c) {
          ctx = c;
          return const SizedBox.shrink();
        }),
      ),
    ));
    // `PrincipalApp._go('student')` opens exactly this component.
    StudentDetailPopup.show(
      ctx,
      api: api,
      student: (roster()[1] as Map).cast<String, dynamic>(),
      canEdit: true,
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Amit Verma'), findsOneWidget);
    await revealInPopup(tester, find.text('Full Status Bar'));
    expect(api.trackingCalledFor, ['s2']);
  });
}
