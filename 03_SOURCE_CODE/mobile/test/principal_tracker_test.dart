import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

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
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async =>
      const <dynamic>[
        {'id': 'c1', 'name': 'Class 1st'},
        {'id': 'c2', 'name': 'Class 2nd'},
      ];

  /// The shared Add Student form is server-first (owner rule 9) — hand it a
  /// students flat doc whose required fields the tracker rows already carry
  /// (admno/name/cls/pphone), so Edit → Update actually PATCHes.
  @override
  Future<Map<String, dynamic>> schoolFormFields(String tab) async {
    if (tab != 'students') throw Exception('no $tab row');
    return <String, dynamic>{
      'id': 'students',
      'entity': 'students',
      'tab': 'student',
      'admissionMode': 'auto',
      'fields': <Map<String, dynamic>>[
        for (final k in const <String>[
          'admno', 'name', 'rollNo', 'cls', 'pphone', 'dob',
        ])
          <String, dynamic>{
            'key': k,
            'label': const <String, String>{
              'admno': 'Admission Number',
              'name': 'Full name',
              'rollNo': 'Roll number',
              'cls': 'Class & section',
              'pphone': 'Parent phone',
              'dob': 'Date of birth',
            }[k],
            'show': true,
            'required': k == 'admno' || k == 'name' || k == 'cls' || k == 'pphone',
            'locked': k == 'admno',
          },
      ],
    };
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

/// The stage chips now carry a live count (`All · 2`, `Incomplete · 0`, … —
/// owner rule 1), so a chip is matched by its `Name ·` prefix, not the exact
/// label (avoids colliding with status pills like `PROFILE INCOMPLETE` and
/// with sibling chips like `Not Received · 0` when searching `Received`).
Finder chip(String name) => find.ancestor(
    of: find.byWidgetPredicate((w) =>
        w is Text && w.data != null && w.data!.startsWith('$name ·')),
    matching: find.byType(ChoiceChip));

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
        {'id': 's3', 'fullName': 'Rahul Gupta', 'admissionNo': 'ADM-2', 'rollNo': '2', 'status': 'active', 'classId': 'c2', 'className': 'Class 2nd', 'parentMobile': '9000000001', 'dob': '2014-06-15',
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
      'In Transit', 'Not Received', 'Received', 'Reprinted',
    ]) {
      expect(chip(l), findsOneWidget, reason: l);
    }

    // "Incomplete" → Priya (complete) drops out, Amit + Rahul stay.
    await tester.tap(chip('Incomplete'));
    await tester.pumpAndSettle();
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsNothing);

    // "Not Printed" (stage < 4) → only Rahul (stage 1); Amit is stage 7.
    await tester.tap(chip('Not Printed'));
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

    // DEFAULT = DETAIL (owner ruling 2026-12-20). The detail card carries the
    // same derivation (STATUS pill + N/8 + missing sub-line), all from the real
    // cardStage.
    expect(find.text('RECEIVED'), findsOneWidget);
    expect(find.text('DELIVERED'), findsOneWidget);
    expect(find.text('PROFILE INCOMPLETE'), findsOneWidget);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('7 OF 8 STAGES'), findsOneWidget);
    expect(find.text('1 OF 8 STAGES'), findsOneWidget);
    expect(find.text('1 missing'), findsOneWidget); // Amit: photo only
    expect(find.text('2 missing'), findsOneWidget); // Rahul: data+photo

    // G2: Delivered and Received stay DISTINCT — no merged "Delivery".
    expect(find.text('Delivery'), findsNothing);
    expect(find.text('PRINTING'), findsNothing); // no per-student printing stage (C28)

    // The compact list carries the SAME derivation — "N OF 8 STAGES" + the
    // "Incomplete • N missing" badge.
    await tester.tap(find.byIcon(Icons.view_list_outlined).first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('8 OF 8 STAGES'), findsOneWidget); // Priya (all true) → 8/8
    expect(find.text('7 OF 8 STAGES'), findsOneWidget); // Amit (delivered, not received)
    expect(find.text('1 OF 8 STAGES'), findsOneWidget); // Rahul (nothing done)
    expect(find.text('Incomplete • 1 missing'), findsOneWidget); // Amit: photo only
    expect(find.text('Incomplete • 2 missing'), findsOneWidget); // Rahul: data+photo
    expect(find.text('Delivery'), findsNothing);
    expect(find.text('PRINTING'), findsNothing);
  });

  testWidgets('DEFAULT view is the DETAIL card (owner ruling 2026-12-20); toggle → compact → detail', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // DEFAULT = DETAIL (owner ruling 2026-12-20 supersedes the 2026-12-18
    // compact default) — a STATUS block per card + N/8 progress.
    expect(find.text('STATUS'), findsNWidgets(3));
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('RECEIVED'), findsOneWidget);
    // Edit Profile is hidden when no edit scope was threaded (this harness).
    expect(find.text('Edit Profile'), findsNothing);

    // Toggle to the compact list (prototype `data-top="viewcompact"`).
    await tester.tap(find.byIcon(Icons.view_list_outlined).first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Compact: no STATUS blocks; the compact-only names return.
    expect(find.text('STATUS'), findsNothing);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('Priya Sharma'), findsOneWidget);

    // Toggle back to the detail view (prototype `data-top="viewdetail"`).
    await tester.tap(find.byIcon(Icons.grid_view_outlined).first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('STATUS'), findsNWidgets(3));
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
  });

  testWidgets('Edit Profile action calls PATCH /school/students/:id then reloads', (tester) async {
    setSurface(tester);
    SharedPreferences.setMockInitialValues(<String, Object>{});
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

    // The DETAIL card (default) carries SEND PRINT / MARK RECEIVED as its
    // primary; Edit lives on the COMPACT card (owner rule 4). Toggle to the
    // compact list, then Edit on the stage-1 card (Rahul).
    await tester.tap(find.text('Compact list'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Detail card is the default (owner ruling); the stage-1 card (Rahul) shows
    // Edit — stage 7/8 cards show Request Edit / Mark Received instead. Scroll
    // down to Rahul's card (the action row sits at the bottom of a tall card).
    // `.last` picks the vertical card list — `.first` would grab the horizontal
    // chip scroller, which cannot scroll vertically.
    await tester.scrollUntilVisible(find.text('Edit'), 400,
        scrollable: find.byType(Scrollable).last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Edit'), findsOneWidget);
    await tester.tap(find.text('Edit'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Owner rule 4: Edit opens the SAME Add Student builder in edit mode.
    final formScroll = find
        .ancestor(
            of: find.text('Mandatory Details'),
            matching: find.byType(Scrollable))
        .first;
    await tester.scrollUntilVisible(find.text('Update student'), 400,
        scrollable: formScroll);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Update student'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    // ignore: avoid_print
    print('DBG after update: texts=${find.byType(Text).evaluate().map((e) => (e.widget as Text).data).where((d) => d != null).join(' || ')} updated=${api.updatedId}');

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
    await tester.ensureVisible(chip('Received'));
    await tester.pumpAndSettle();
    await tester.tap(chip('Received'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Priya (received true) stays; Amit + Rahul (received false) filtered out.
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsNothing);
    expect(find.text('Rahul Gupta'), findsNothing);

    // In Transit (TRANSIT | DELIVERED, final idcard_data.js:96) — Amit is
    // delivered-not-received; Priya is already received, so she drops out.
    await tester.ensureVisible(chip('In Transit'));
    await tester.pumpAndSettle();
    await tester.tap(chip('In Transit'));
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
    // With the owner's bigger photo (rule 6/7) the head is taller — the
    // Student-record section now sits below the fold in the sheet's scroller.
    await revealInPopup(tester, find.text('Student record (C30 · C31)'));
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
    SharedPreferences.setMockInitialValues(<String, Object>{});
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

    // Owner rule 3: the popup shows Edit Profile only BEFORE send-print
    // (stage < 4) — Rahul (stage 1). Amit (stage 7) would show Request Edit.
    // Default view is the DETAIL card (owner ruling) — Rahul is offscreen, so
    // scroll the vertical card list. Traversal order: the CustomScrollView's
    // Scrollable is `.first`; `.last` would grab the horizontal chip scroller,
    // which cannot scroll vertically (drag would do nothing).
    await tester.scrollUntilVisible(find.text('Rahul Gupta'), 400,
        scrollable: find.byType(Scrollable).first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    await tester.tap(find.text('Rahul Gupta'));
    await tester.pumpAndSettle();
    final inPopup = find.descendant(
        of: find.byType(StudentDetailPopup),
        matching: find.text('Edit Profile'));
    expect(inPopup, findsOneWidget);
    await tester.tap(inPopup);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Owner rule 4: Edit opens the SAME Add Student builder in edit mode.
    final formScroll = find
        .ancestor(
            of: find.text('Mandatory Details'),
            matching: find.byType(Scrollable))
        .first;
    await tester.scrollUntilVisible(find.text('Update student'), 400,
        scrollable: formScroll);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Update student'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // REAL call with the edited fields; admissionNo is never sent (C24).
    expect(api.updatedId, 's3');
    expect(api.updatedBody?['fullName'], 'Rahul Gupta');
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
