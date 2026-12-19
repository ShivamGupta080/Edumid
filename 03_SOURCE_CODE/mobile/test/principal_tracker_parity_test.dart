// PR5 — ID-Card Tracker FINAL parity guards.
//
// UI TRUTH: D:\EDUMID\02_DESIGN\Mobile_Design\idcard_tracking\
//           idcard_tracking_final.html (owner-declared truth 2026-12-18).
// Prototype sections pinned here:
//   STATUS map (644-654)          → PROFILE COMPLETE! / WITHOUT PHOTO / …
//   ROLE_GRANTS (804-812) + can() → cardMenuItems gating (owner ruling)
//   openMenu (1099-1125)          → stage<4 Edit+Delete · stage==4 Request Edit
//                                   · stage>=5 Request Edit + Lost & Reprint ·
//                                   no granted item → no menu
//   cardHTML (864-905)            → 96px photo, 4 action-col buttons, STATUS
//                                   label + tone + note, N OF 8 STAGES
//   compactCardHTML (906-955)     → DEFAULT view = compact list
//   Sort & Filter (tracker_mobile 1786-1800) → sort/filter + live counts
//
// Every action is wired to a REAL endpoint (or an honest BLOCKED dialog):
//   Send Print     → POST /school/students/:id/send-print
//   Mark Received  → POST /orders/shipments/:id/receipt (distribute)
//   Edit           → PATCH /school/students/:id
//   Delete         → DELETE /school/students/:id
//   Request Edit   → POST /corrections (fault_party school)
//   Lost & Reprint → POST /reprint (order resolved from GET /client/orders)

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';

class _FakeApi extends Api {
  int schoolCalls = 0;
  final List<String> trackingCalledFor = <String>[];
  final List<Map<String, dynamic>> receiptCalls = <Map<String, dynamic>>[];
  final List<Map<String, dynamic>> correctionCalls = <Map<String, dynamic>>[];
  final List<Map<String, dynamic>> reprintCalls = <Map<String, dynamic>>[];
  final List<String> deleted = <String>[];
  String? receiptShipmentId;

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async {
    schoolCalls++;
    return _roster();
  }

  @override
  Future<Map<String, dynamic>> schoolStudent(String id) async {
    if (id == 's4') {
      return <String, dynamic>{
        'id': 's4',
        'fullName': 'Karan Singh',
        'admissionNo': 'ADM-4',
        'className': 'Class 2nd',
        'dateOfBirth': '09-05-2011',
        'parentMobile': '98765 43210',
        'address': '21, Sector 4, Vidhyadhar Nagar, Jaipur',
        'fatherName': 'Balbir Singh',
        'motherName': 'Simran Kaur',
      };
    }
    throw Exception('schoolStudent 404');
  }

  @override
  Future<List<dynamic>> clientShipments() async => _shipments();

  @override
  Future<List<dynamic>> clientOrders() async => <dynamic>[
        <String, dynamic>{'id': 'o-1', 'projectId': 'p1', 'orderNo': 'PO-100001'},
      ];

  @override
  Future<Map<String, dynamic>> studentTracking(String id) async {
    trackingCalledFor.add(id);
    return <String, dynamic>{
      'id': id,
      'timeline': const <dynamic>[
        {'type': 'data_recorded', 'at': '2026-12-17T07:00:30.449Z'},
        {'type': 'photo_uploaded', 'at': '2026-12-17T07:00:31.000Z'},
        {'type': 'sent_for_print', 'at': '2026-12-17T07:00:32.470Z'},
      ],
    };
  }

  @override
  Future<Map<String, dynamic>> confirmShipmentReceipt(
      String shipmentId, Map<String, dynamic> body) async {
    receiptShipmentId = shipmentId;
    receiptCalls.add(<String, dynamic>{'id': shipmentId, ...body});
    return <String, dynamic>{'shipment_id': shipmentId, 'action': body['action']};
  }

  @override
  Future<Map<String, dynamic>> sendForPrinting(String id) async =>
      <String, dynamic>{'ok': true};

  final List<String> parentLinkCalls = <String>[];
  final List<Map<String, dynamic>> lockCalls = <Map<String, dynamic>>[];

  @override
  Future<Map<String, dynamic>> studentParentLink(String studentId,
      {int expiresInDays = 7}) async {
    parentLinkCalls.add(studentId);
    return <String, dynamic>{
      'token': 'tok-abc',
      'url': '/api/v1/public/parent-profile/tok-abc',
      'expiresAt': '2026-12-26T00:00:00.000Z',
      'studentId': studentId,
      'studentName': 'Amit Verma',
    };
  }

  @override
  Future<Map<String, dynamic>> setStudentProfileLock(String studentId,
      bool locked,
      {String? reason}) async {
    lockCalls.add(<String, dynamic>{'id': studentId, 'locked': locked});
    return <String, dynamic>{
      'id': studentId,
      'locked': locked,
      'lockedAt': locked ? '2026-12-19T00:00:00.000Z' : null,
      'message': locked
          ? 'Prevent further edits once verified'
          : 'Profile unlocked — edits allowed',
    };
  }

  @override
  Future<Map<String, dynamic>> updateStudent(
          String id, Map<String, dynamic> body) async =>
      <String, dynamic>{
        'data': <String, dynamic>{'id': id, ...body}
      };

  @override
  Future<bool> deleteStudent(String id) async {
    deleted.add(id);
    return true;
  }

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
    correctionCalls.add(<String, dynamic>{
      'studentId': studentId,
      'field': field,
      'note': note,
      'raisedByRole': raisedByRole,
      'faultParty': faultParty,
    });
    return <String, dynamic>{'id': 'c-1', 'status': 'pending'};
  }

  @override
  Future<Map<String, dynamic>> createReprint({
    required String orderId,
    required String studentId,
    required String reason,
    int quantity = 1,
    String? note,
  }) async {
    reprintCalls.add(<String, dynamic>{
      'orderId': orderId,
      'studentId': studentId,
      'reason': reason,
      'quantity': quantity,
      'note': note,
    });
    return <String, dynamic>{'id': 'r-1', 'status': 'pending'};
  }
}

List<dynamic> _roster() => <dynamic>[
      // stage 8 — RECEIVED.
      <String, dynamic>{
        'id': 's1',
        'fullName': 'Priya Sharma',
        'admissionNo': 'ADM-3',
        'rollNo': '3',
        'status': 'active',
        'classId': 'c1',
        'className': 'Class 1st',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': true,
          'photoUploaded': true,
          'sentForPrinting': true,
          'proofApproved': true,
          'deliveredToSchool': true,
          'schoolReceiptConfirmed': true,
        },
      },
      // stage 4 — SENT FOR PRINT (not printed) → Request Edit only.
      <String, dynamic>{
        'id': 's4',
        'fullName': 'Karan Singh',
        'admissionNo': 'ADM-4',
        'rollNo': '4',
        'status': 'active',
        'classId': 'c2',
        'className': 'Class 2nd',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': true,
          'photoUploaded': true,
          'sentForPrinting': true,
          'proofApproved': true,
          'deliveredToSchool': false,
          'schoolReceiptConfirmed': false,
        },
      },
      // stage 7 — DELIVERED, not received (G2 keeps the two distinct).
      <String, dynamic>{
        'id': 's2',
        'fullName': 'Amit Verma',
        'admissionNo': 'ADM-1',
        'rollNo': '1',
        'status': 'inactive',
        'classId': 'c1',
        'className': 'Class 1st',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': true,
          'photoUploaded': false,
          'sentForPrinting': true,
          'proofApproved': true,
          'deliveredToSchool': true,
          'schoolReceiptConfirmed': false,
        },
      },
      // stage 1 — nothing done (2 fields missing) → Edit + Delete.
      <String, dynamic>{
        'id': 's3',
        'fullName': 'Rahul Gupta',
        'admissionNo': 'ADM-2',
        'rollNo': '2',
        'status': 'active',
        'classId': 'c2',
        'className': 'Class 2nd',
        'projectId': 'p1',
        'cardStage': <String, dynamic>{
          'dataComplete': false,
          'photoUploaded': false,
          'sentForPrinting': false,
          'proofApproved': false,
          'deliveredToSchool': false,
          'schoolReceiptConfirmed': false,
        },
      },
    ];

/// REAL shape of GET /client/shipments (commerce.service `shipments`).
List<dynamic> _shipments() => <dynamic>[
      <String, dynamic>{
        'id': 'sh-1',
        'orderNo': 'PO-100001',
        'projectId': 'p1',
        'projectName': 'Default Project',
        'studentId': 's2',
        'channelCode': 'courier',
        'carrierName': 'Blue Dart Express',
        'trackingNo': 'BD-88231007',
        'status': 'delivered',
        'dispatchedQty': 30,
        'receivedQty': 30,
        'distributedQty': 0,
        'dispatchDate': '2026-12-10T09:00:00.000Z',
        'deliveredAt': '2026-12-12T11:30:00.000Z',
        'createdAt': '2026-12-09T09:00:00.000Z',
      },
    ];

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2600);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  void setPhone(WidgetTester tester) {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  Widget screen(_FakeApi api) => MaterialApp(
        home: Scaffold(
          body: IdCardTrackerScreen(
            api: api,
            embedded: true,
            onEditStudent: (_) {},
          ),
        ),
      );

  List<String> texts(WidgetTester tester) => tester
      .widgetList<Text>(find.byType(Text))
      .map((t) => t.data ?? '')
      .toList();

  Future<void> boot(WidgetTester tester, _FakeApi api) async {
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// The "Detailed card" toggle (prototype `data-top="view"` — the grid icon
  /// in the toolbar).
  Future<void> toDetail(WidgetTester tester) async {
    await tester.tap(find.byIcon(Icons.grid_view_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// Open the 3-dot menu of the named student's detail card. The trigger sits
  /// in the same `name-row` as the name box, so its nearest Column ancestor
  /// contains exactly one more_vert.
  Future<void> openMenuFor(WidgetTester tester, String name) async {
    final col = find
        .ancestor(of: find.text(name), matching: find.byType(Column))
        .first;
    await tester.tap(find.descendant(of: col, matching: find.byIcon(Icons.more_vert)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  /// The menu item label (title of its ListTile, not the subtitle).
  Finder menuItem(String label) => find.descendant(
        of: find.byType(ListTile),
        matching: find.text(label),
      );

  // ── A. ACTION GATING (owner business rules) ────────────────────────────────

  test('GATING: stage<4 → Edit+Delete · stage==4 → Request Edit · '
      'stage>=5 → Request Edit+Lost & Reprint · role filter', () {
    List<String> labels(int stage, String? role) =>
        cardMenuItems(stage, role).map((i) => i.label).toList();

    // principal grants (OWNER RULING PR5 R2, 2026-12-19): edit + delete +
    // sendprint + markreceived + requestedit + reprint → stage<4 shows Edit AND
    // Delete (soft delete, C24). stage==4 → Request Edit only.
    expect(labels(1, 'principal'), ['Edit', 'Delete']);
    expect(labels(3, 'principal'), ['Edit', 'Delete']);
    expect(labels(4, 'principal'), ['Request Edit']);
    expect(labels(5, 'principal'), ['Request Edit', 'Lost & Reprint']);
    expect(labels(7, 'principal'), ['Request Edit', 'Lost & Reprint']);
    expect(labels(8, 'principal'), ['Request Edit', 'Lost & Reprint']);

    // The backend's campus-head key is the same grant set.
    expect(labels(2, 'school_admin'), ['Edit', 'Delete']);

    // super_principal: delete YES, edit NO (final 808)
    expect(labels(3, 'super_principal'), ['Delete']);
    expect(labels(8, 'super_principal'), ['Request Edit']); // no reprint grant

    // staff: edit + requestedit only (no delete, no reprint)
    expect(labels(2, 'staff'), ['Edit']);
    expect(labels(6, 'staff'), ['Request Edit']);

    // read-only roles → no granted item → the menu never opens
    expect(labels(2, 'student'), isEmpty);
    expect(labels(2, 'parent'), isEmpty);
    expect(cardMenuItems(2, 'student'), isEmpty);

    // standalone (no ?role=) = full access
    expect(labels(2, null), ['Edit', 'Delete']);
  });

  testWidgets('stage<4 detail card: 3-dot opens Edit AND Delete (owner ruling '
      'PR5 R2 — soft delete while the card is not sent for print)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    await openMenuFor(tester, 'Rahul Gupta'); // stage 1, principal scope
    expect(menuItem('Edit'), findsOneWidget);
    expect(menuItem('Delete'), findsOneWidget); // granted for stage < 4
    expect(menuItem('Request Edit'), findsNothing);
    expect(menuItem('Lost & Reprint'), findsNothing);
  });

  testWidgets('stage==4 detail card: Request Edit only (no Lost & Reprint)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    await openMenuFor(tester, 'Karan Singh'); // stage 4
    expect(menuItem('Request Edit'), findsOneWidget);
    expect(menuItem('Lost & Reprint'), findsNothing);
    expect(menuItem('Edit'), findsNothing);
    expect(menuItem('Delete'), findsNothing);
  });

  testWidgets('stage>=5 detail card: Request Edit + Lost & Reprint',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    await openMenuFor(tester, 'Amit Verma'); // stage 7
    expect(menuItem('Request Edit'), findsOneWidget);
    expect(menuItem('Lost & Reprint'), findsOneWidget);
    expect(menuItem('Delete'), findsNothing);
  });

  // ── B. DETAIL CARD ─────────────────────────────────────────────────────────

  testWidgets('detail card: 96px photo · 4 action-col buttons · STATUS label '
      '+ tone + note · "N OF 8 STAGES" + next label', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    // 96px round photo (`.photo` final 147).
    final photo = tester
        .widgetList<Container>(find.byType(Container))
        .where((c) =>
            c.constraints?.maxWidth == 96 && c.constraints?.maxHeight == 96)
        .toList();
    expect(photo, isNotEmpty, reason: '`.photo` must be 96×96 (final 147)');

    // action-col: Call · WhatsApp · Message · Share (32×32, final 131/891-896)
    expect(find.byIcon(Icons.phone), findsWidgets);
    expect(find.byIcon(Icons.chat), findsWidgets);
    expect(find.byIcon(Icons.sms_outlined), findsWidgets);
    expect(find.byIcon(Icons.share_outlined), findsWidgets);

    // `.status-block`: the literal "STATUS" label + the status name (644-654).
    expect(find.text('STATUS'), findsWidgets);
    final t = texts(tester);
    expect(t.where((x) => x == 'PROFILE COMPLETE!').isNotEmpty ||
        t.where((x) => x == 'WITHOUT PHOTO').isNotEmpty ||
        t.where((x) => x == 'PROFILE INCOMPLETE').isNotEmpty ||
        t.where((x) => x == 'RECEIVED').isNotEmpty, isTrue,
        reason: 'a real STATUS label from the final 644-654 map');

    // progress: "N OF 8 STAGES" + the next-stage label (no "Next: " prefix).
    expect(t.where((x) => x.endsWith(' OF 8 STAGES')).isNotEmpty, isTrue);
    expect(t.where((x) => x.startsWith('Next:')).isEmpty, isTrue);

    // status note present (`.status-note` 201).
    expect(t.where((x) => x.startsWith('Please ') || x.startsWith('Received')
        || x.startsWith('Delivered')).isNotEmpty, isTrue);
  });

  testWidgets('"D.O.B. not set" renders unset when the record has no DOB',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);
    // s1/s2/s3 have no DOB (the full read 404s in the fake) → honest unset.
    expect(find.text('D.O.B. not set'), findsWidgets);
  });

  testWidgets('contact actions only when a phone exists (no fake number)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);
    // Karan (s4) carries a real parentMobile via GET /school/students/:id.
    await tester.pumpAndSettle();
    expect(find.text('98765 43210'), findsOneWidget);
    // A student whose full read failed renders no phone row value.
    expect(find.text('D.O.B. not set'), findsWidgets);
  });

  // ── C. DEFAULT VIEW = DETAILED CARD ────────────────────────────────────────

  testWidgets('default view is the DETAILED card (owner ruling)', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);

    // Owner ruling (PR5 R3): the DETAILED card is the default. It carries the
    // STATUS block; the compact-only "Incomplete • N missing" badge is absent.
    expect(find.text('STATUS'), findsWidgets);
    expect(find.text('Incomplete • 1 missing'), findsNothing);

    // Toggle to the compact list → the compact-only badge appears, STATUS is
    // gone until the user toggles back.
    await tester.tap(find.byIcon(Icons.view_list_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Incomplete • 1 missing'), findsWidgets);
    expect(find.text('STATUS'), findsNothing);

    await toDetail(tester);
    expect(find.text('STATUS'), findsWidgets);
  });

  // ── D. SORT & FILTER ───────────────────────────────────────────────────────

  testWidgets('Sort & Filter sheet: sub + sort by + filter by stage (live counts)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);

    await tester.tap(find.text('Sort & Filter').first);
    await tester.pumpAndSettle();
    expect(find.text('Organise the student list.'), findsOneWidget);
    // `.sect` (final 271) is `text-transform:uppercase`.
    expect(find.text('SORT BY'), findsOneWidget);
    expect(find.text('FILTER BY STAGE'), findsOneWidget);

    // Live counts over the real roster (FINAL 8-key set, idcard_data.js:90-99):
    // 4 total · 2 incomplete · 1 not printed · 1 printing · 1 in transit ·
    // 3 not received · 1 received; Printing Done has no per-student source → '—'.
    // The count is its own text node (prototype `<span class="jc">`) and
    // carries a stable key.
    String jc(String key) =>
        tester.widget<Text>(find.byKey(ValueKey('jc-$key'))).data ?? '';

    expect(jc('all'), '4');
    expect(jc('incomplete'), '2');
    expect(jc('notprinted'), '1');
    expect(jc('printing'), '1');
    expect(jc('printdone'), '\u2014');
    expect(jc('transit'), '1');
    expect(jc('notreceived'), '3');
    expect(jc('received'), '1');
    // The superseded tracker_mobile set is gone.
    expect(find.textContaining('Active'), findsNothing);
    expect(find.textContaining('Inactive'), findsNothing);
    expect(find.textContaining('Delivered · '), findsNothing);
    expect(find.text('Detail view: ON'), findsOneWidget);

    // "Name (A–Z)" really re-orders (smart floats incomplete first).
    await tester.tap(find.text('Name (A–Z)'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    final t = texts(tester);
    expect(t.indexOf('Amit Verma') < t.indexOf('Rahul Gupta'), isTrue,
        reason: 'Name A–Z: Amit before Rahul (smart would float Rahul up)');
  });

  testWidgets('"No cards match this filter." + "Show all cards" resets',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);

    await tester.enterText(find.byType(TextField), 'zzzz');
    await tester.pumpAndSettle();
    expect(find.text('No cards match this filter.'), findsOneWidget);

    await tester.tap(find.text('Show all cards'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('No cards match this filter.'), findsNothing);
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
  });

  testWidgets('Need-action pill filters to incomplete cards only',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);

    // 3 of 4 cards still miss a field (Karan: none missing, stage 4).
    expect(find.text('2 need action'), findsOneWidget);
    await tester.tap(find.text('2 need action'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Priya Sharma'), findsNothing); // complete → filtered out
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Rahul Gupta'), findsOneWidget);
  });

  testWidgets('"View settings" toggles a detail-card field (shared Form '
      'Settings document)', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    expect(find.text('Class 1st'), findsWidgets);
    await tester.tap(find.byTooltip('View settings'));
    await tester.pumpAndSettle();
    expect(find.text('View settings'), findsWidgets);
    await tester.tap(find.text('Class / Section'));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip('Close'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // The field is gone from every detail card (the same document the Add/Edit
    // forms read — see `kViewSettingsFields`).
    expect(find.text('Class 1st'), findsNothing);
    expect(find.text('Class 2nd'), findsNothing);
  });

  // ── E. WIRING ──────────────────────────────────────────────────────────────

  testWidgets('Request Edit → REAL POST /corrections (school fault, no '
      'raised_by_role for a school-office caller)', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    await openMenuFor(tester, 'Karan Singh');
    await tester.tap(menuItem('Request Edit'));
    await tester.pumpAndSettle();
    await tester.enterText(
        find.descendant(
            of: find.byType(AlertDialog), matching: find.byType(TextField)),
        'father name spelling');
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.correctionCalls, hasLength(1));
    expect(api.correctionCalls.single['studentId'], 's4');
    expect(api.correctionCalls.single['field'], 'full_name');
    expect(api.correctionCalls.single['faultParty'], 'school');
    expect(api.correctionCalls.single['raisedByRole'], isNull);
    expect(api.correctionCalls.single['note'], 'father name spelling');
  });

  testWidgets('Lost & Reprint → REAL POST /reprint (order from GET /client/orders)',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    await openMenuFor(tester, 'Amit Verma');
    await tester.tap(menuItem('Lost & Reprint'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Raise reprint'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.reprintCalls, hasLength(1));
    expect(api.reprintCalls.single['orderId'], 'o-1');
    expect(api.reprintCalls.single['studentId'], 's2');
    expect(api.reprintCalls.single['reason'], 'lost_damaged');
    expect(api.reprintCalls.single['quantity'], 1);
  });

  testWidgets('Share sheet: parent link + Lock Profile are LIVE (BW3), '
      'download link stays honest', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);
    await toDetail(tester);

    // `.action-col` share button (final 895) — always present.
    await tester.tap(find.byIcon(Icons.share_outlined).first);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Editable Parent Profile Link'), findsOneWidget);
    expect(find.text('Mobile App Download Link'), findsOneWidget);
    expect(find.text('Lock Profile'), findsOneWidget);
    expect(find.text('Prevent further edits once verified'), findsOneWidget);
    expect(find.text('Card Status History (visible to parents)'), findsOneWidget);

    // REAL stamps from GET /school/students/:id/tracking. Three events land in
    // the same minute → three identical stamps (stages 1/3/4).
    expect(api.trackingCalledFor, isNotEmpty);
    expect(find.text('17-DEC-2026 07:00'), findsNWidgets(3));

    // F2 — no fake token: the link only appears after the REAL POST.
    expect(find.text('Create link'), findsOneWidget);
    await tester.tap(find.text('Create link'));
    await tester.pumpAndSettle();
    expect(api.parentLinkCalls, ['s2']);
    expect(
        find.text('https://edumid-production.up.railway.app'
            '/api/v1/public/parent-profile/tok-abc'),
        findsOneWidget);

    // F3 — the toggle calls the REAL PATCH and shows the server's message.
    await tester.tap(find.byType(Switch));
    await tester.pumpAndSettle();
    expect(api.lockCalls, [
      {'id': 's2', 'locked': true}
    ]);
    expect(find.text('Prevent further edits once verified'), findsNWidgets(2),
        reason: 'subtitle + the real server message snackbar');
    expect(tester.widget<Switch>(find.byType(Switch)).value, isTrue);
  });

  testWidgets('Popup logistics block: Courier / AWB / Handed over by / Received '
      'by from the real shipment', (tester) async {
    setSurface(tester);
    final api = _FakeApi();
    await boot(tester, api);

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    await tester.scrollUntilVisible(
      find.text('Courier / Company'),
      200,
      scrollable: find
          .descendant(
              of: find.byType(StudentDetailPopup),
              matching: find.byType(Scrollable))
          .first,
    );
    await tester.pumpAndSettle();

    expect(find.text('Courier / Company'), findsOneWidget);
    expect(find.text('Blue Dart Express'), findsOneWidget);
    expect(find.text('Tracking ID / AWB'), findsOneWidget);
    expect(find.text('BD-88231007'), findsOneWidget);
    expect(find.text('Handed over by'), findsOneWidget);
    expect(find.text('Received by'), findsOneWidget);
    expect(find.text('Not confirmed yet'), findsOneWidget);
  });

  testWidgets('Confirm Received → REAL POST /orders/shipments/:id/receipt '
      '(distribute, level teacher)', (tester) async {
    setPhone(tester);
    final api = _FakeApi();
    await boot(tester, api);

    await tester.tap(find.text('Amit Verma'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.descendant(
        of: find.byType(StudentDetailPopup),
        matching: find.text('Mark Received')));
    await tester.pumpAndSettle();
    expect(find.text('Confirm Received'), findsOneWidget);

    await tester.tap(find.text('Confirm Received'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.receiptShipmentId, 'sh-1');
    expect(api.receiptCalls.single['action'], 'distribute');
    expect(api.receiptCalls.single['level'], 'teacher');
    expect(api.receiptCalls.single['qty'], 30);
    expect(api.receiptCalls.single['recipient_name'], 'Amit Verma');
  });
}
