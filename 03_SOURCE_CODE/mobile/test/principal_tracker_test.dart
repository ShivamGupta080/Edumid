import 'package:flutter/material.dart';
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
  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => rosterData;
  @override
  Future<Map<String, dynamic>> studentTracking(String id) async => {
        'id': id,
        'timeline': <dynamic>[],
      };
}

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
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

  testWidgets('Default sort is Name A–Z; search filters live; clearing restores', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Compact rows render names UPPERCASE (prototype .crow-name).
    final texts = tester
        .widgetList<Text>(find.byType(Text))
        .map((t) => t.data ?? '')
        .toList();
    expect(texts.indexOf('AMIT VERMA') < texts.indexOf('PRIYA SHARMA'), isTrue,
        reason: 'Default sort puts Amit before Priya (A–Z)');

    // Search narrows to matching students.
    await tester.enterText(find.byType(TextField), 'rah');
    await tester.pumpAndSettle();
    expect(find.text('RAHUL GUPTA'), findsOneWidget);
    expect(find.text('PRIYA SHARMA'), findsNothing);
    expect(find.text('AMIT VERMA'), findsNothing);

    // Clearing restores the full list.
    await tester.enterText(find.byType(TextField), '');
    await tester.pumpAndSettle();
    expect(find.text('RAHUL GUPTA'), findsOneWidget);
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('AMIT VERMA'), findsOneWidget);
  });

  testWidgets('Filter chips: Active / Inactive scope the live roster', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Tap "Active" chip.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Active'));
    await tester.pumpAndSettle();
    expect(find.text('RAHUL GUPTA'), findsOneWidget);
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('AMIT VERMA'), findsNothing);

    // Tap "Inactive" chip.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Inactive'));
    await tester.pumpAndSettle();
    expect(find.text('AMIT VERMA'), findsOneWidget);
    expect(find.text('RAHUL GUPTA'), findsNothing);
  });

  testWidgets('Class scope (classFilter) shows only that class', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api, classFilter: 'c2', className: 'Class 2nd'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('RAHUL GUPTA'), findsOneWidget);
    expect(find.text('PRIYA SHARMA'), findsNothing);
    expect(find.text('AMIT VERMA'), findsNothing);
  });

  testWidgets('Compact rows derive the journey honestly (C28/G2): status pill + N/8 + missing', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Derived status pills — one per student, from the real cardStage flags.
    expect(find.text('RECEIVED'), findsOneWidget); // Priya (all true) → 8/8
    expect(find.text('DELIVERED'), findsOneWidget); // Amit (delivered, not received)
    expect(find.text('INCOMPLETE'), findsOneWidget); // Rahul (nothing done)

    // Honest N/8 counts — stages 5/6 are NEVER claimed (C28).
    expect(find.text('8/8'), findsOneWidget);
    expect(find.text('7/8'), findsOneWidget);
    expect(find.text('1/8'), findsOneWidget);

    // Missing sub-line: real unmet (data + photo) per student.
    expect(find.textContaining('1 missing'), findsOneWidget); // Amit: photo only
    expect(find.textContaining('2 missing'), findsOneWidget); // Rahul: data+photo

    // G2: Delivered and Received stay DISTINCT — no merged "Delivery".
    expect(find.text('Delivery'), findsNothing);
    expect(find.text('PRINTING'), findsNothing); // no per-student printing stage (C28)
  });

  testWidgets('View toggle swaps compact rows for detailed cards', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Compact by default.
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('8/8'), findsOneWidget);

    // Toggle to detailed cards.
    await tester.tap(find.byIcon(Icons.grid_view_outlined));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Detailed card: name in original case, derived "N OF 8 STAGES" + STATUS.
    expect(find.text('Priya Sharma'), findsOneWidget);
    expect(find.text('Amit Verma'), findsOneWidget);
    expect(find.text('Rahul Gupta'), findsOneWidget);
    expect(find.text('8 OF 8 STAGES'), findsOneWidget);
    expect(find.text('7 OF 8 STAGES'), findsOneWidget);
    expect(find.text('1 OF 8 STAGES'), findsOneWidget);
    expect(find.text('STATUS'), findsNWidgets(3));
    // C31: parent/DOB fields stay masked — honest note, never invented values.
    expect(
      find.textContaining('masked from the school app (C31)'),
      findsNWidgets(3),
    );
    // Honest logistics block (C28) — no fabricated courier/location.
    expect(
      find.textContaining('No shipment tracking on this student record yet (C28).'),
      findsWidgets,
    );
  });

  testWidgets('G4 stage filters: Received shows only schoolReceiptConfirmed students', (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // All 3 students initially (filter = All).
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('AMIT VERMA'), findsOneWidget);
    expect(find.text('RAHUL GUPTA'), findsOneWidget);

    // Tap the "Received" stage filter (G4) — shows only schoolReceiptConfirmed.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Received'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Priya (received true) stays; Amit + Rahul (received false) filtered out.
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('AMIT VERMA'), findsNothing);
    expect(find.text('RAHUL GUPTA'), findsNothing);

    // Delivered filter (G4) shows Priya + Amit (delivered true), not Rahul.
    await tester.tap(find.widgetWithText(ChoiceChip, 'Delivered'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('PRIYA SHARMA'), findsOneWidget);
    expect(find.text('AMIT VERMA'), findsOneWidget);
    expect(find.text('RAHUL GUPTA'), findsNothing);
  });
}
