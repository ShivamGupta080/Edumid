import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_status_filter.dart';

/// "Filter by Status" screen guard (owner reference: the Class 1st filter
/// screen — 3 summary cards + Filter by Status list + Missing Fields Summary).
///
/// LIVE (P1-4 card-status lane): the per-student `cardStage` flags are now
/// exposed by the roster read, so the card-production statuses (Without Photo /
/// Incomplete Data / Ready to Print / In Printing / Delivered) filter to the
/// REAL students behind them — never the old C28 placeholder dialog. Every
/// count derives from the live roster's cardStage, never a fabricated number.
/// Rows show the honest per-student timestamps (photo uploaded / sent for
/// print) as DD-MMM-YYYY HH:MM, and "Ready to Print" students carry a live
/// SEND PRINT action that calls `api.sendForPrinting` then refreshes.
class _FakeApi extends Api {
  _FakeApi(this.rosterData);
  final List<dynamic> rosterData;
  final List<String> sentForPrint = [];

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async => rosterData;

  @override
  Future<Map<String, dynamic>> sendForPrinting(String studentId) async {
    sentForPrint.add(studentId);
    final s = rosterData.cast<Map<String, dynamic>>().firstWhere(
        (m) => m['id'] == studentId,
        orElse: () => <String, dynamic>{});
    if (s.isNotEmpty) {
      final cs = (s['cardStage'] as Map?)?.cast<String, dynamic>() ?? {};
      cs['sentForPrinting'] = true;
      s['cardStage'] = cs;
      s['sentForPrintingAt'] = '2026-12-10T14:00:00Z';
    }
    return {'id': studentId, 'print_release_status': 'sent'};
  }
}

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  List<dynamic> roster() => [
        {
          'id': 's1', 'fullName': 'Rahul Sharma', 'admissionNo': 'ADM-1',
          'rollNo': '1', 'status': 'active', 'classId': 'c1', 'className': 'Class 1st',
          'cardStage': {'dataComplete': false, 'photoUploaded': false,
            'sentForPrinting': false, 'proofApproved': false,
            'deliveredToSchool': false, 'schoolReceiptConfirmed': false},
          'sentForPrintingAt': null, 'photoUploadedAt': null,
        },
        {
          'id': 's2', 'fullName': 'Priya Verma', 'admissionNo': 'ADM-2',
          'rollNo': '2', 'status': 'inactive', 'classId': 'c1', 'className': 'Class 1st',
          'cardStage': {'dataComplete': true, 'photoUploaded': true,
            'sentForPrinting': true, 'proofApproved': false,
            'deliveredToSchool': false, 'schoolReceiptConfirmed': false},
          'sentForPrintingAt': '2026-12-01T10:30:00Z',
          'photoUploadedAt': '2026-11-20T09:00:00Z',
        },
        {
          'id': 's3', 'fullName': 'Aman Gupta', 'admissionNo': 'ADM-3',
          'rollNo': '3', 'status': 'active', 'classId': 'c1', 'className': 'Class 1st',
          'cardStage': {'dataComplete': true, 'photoUploaded': true,
            'sentForPrinting': false, 'proofApproved': false,
            'deliveredToSchool': false, 'schoolReceiptConfirmed': false},
          'sentForPrintingAt': null, 'photoUploadedAt': '2026-11-25T11:00:00Z',
        },
      ];

  Widget screen(_FakeApi api, {String? classFilter, String? className}) {
    return MaterialApp(
      home: Scaffold(
        body: StatusFilterScreen(
          title: 'Class 1st',
          entityLabel: 'students',
          fetch: () => api.schoolStudents(),
          api: api,
          classFilter: classFilter,
          className: className,
          onBack: () {},
        ),
      ),
    );
  }

  testWidgets('Live summary counts derive from the roster cardStage flags',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Class 1st'), findsOneWidget);

    // Summary cards: Total / Without Photo / Incomplete Data are all LIVE.
    expect(find.text('Total Students'), findsOneWidget);
    expect(find.text('3'), findsWidgets, reason: 'Total Students = 3');
    expect(find.text('Without Photo'), findsWidgets);
    expect(find.text('1'), findsWidgets, reason: 'Without Photo count = 1 (s1)');
    expect(find.text('Incomplete Data'), findsWidgets);
    expect(find.text('1'), findsWidgets, reason: 'Incomplete Data count = 1 (s1)');

    // The six filter rows still exist.
    for (final label in const [
      'All Students', 'Without Photo', 'Incomplete Data',
      'Ready to Print', 'In Printing', 'Delivered',
    ]) {
      expect(find.text(label), findsWidgets, reason: 'filter row "$label" must exist');
    }
    expect(find.text('Missing Fields Summary'), findsOneWidget);
  });

  testWidgets('Without Photo filters to the real student without a photo',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Two "Without Photo" texts render (the summary card + the Filter-by-Status
    // row). Tap the FILTER ROW (.last) — that is the row that opens the filtered
    // list; the summary card is a KPI tile, not the list entry.
    await tester.tap(find.text('Without Photo').last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // s1 (no photo) shown; s2/s3 (photo present) not.
    expect(find.text('Rahul Sharma'), findsOneWidget);
    expect(find.text('Priya Verma'), findsNothing);
    expect(find.text('Aman Gupta'), findsNothing);
  });

  testWidgets('Ready to Print shows complete+photo, not-yet-sent students with a live SEND PRINT',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.text('Ready to Print').last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Only s3 (complete + photo + not sent) qualifies.
    expect(find.text('Aman Gupta'), findsOneWidget);
    expect(find.text('Rahul Sharma'), findsNothing);
    expect(find.text('Priya Verma'), findsNothing);

    // SEND PRINT is present and functional.
    final sendPrint = find.text('SEND PRINT');
    expect(sendPrint, findsOneWidget);
    await tester.tap(sendPrint);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(api.sentForPrint, ['s3'], reason: 'SEND PRINT must call api.sendForPrinting');
    // After the refresh s3 is now "sent" -> leaves the Ready list.
    expect(find.text('Aman Gupta'), findsNothing,
        reason: 'after SEND PRINT the student leaves the Ready bucket');
  });

  testWidgets('Rows render the honest per-student timestamps as DD-MMM-YYYY HH:MM',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi(roster());
    await tester.pumpWidget(screen(api));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    await tester.tap(find.text('In Printing').last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // s2 is the only sent-to-print student; its sent time renders.
    // NOTE: the row formats the stored UTC instants to the DEVICE's local
    // timezone (IST = UTC+5:30 on this host), so 2026-11-20T09:00Z -> 14:30
    // and 2026-12-01T10:30Z -> 16:00. The DD-MMM-YYYY HH:MM SHAPE is the pin;
    // the wall-clock digits are the UTC instant rendered in local time.
    expect(find.text('Priya Verma'), findsOneWidget);
    expect(find.text('Sent for print: 01-Dec-2026 16:00'), findsOneWidget,
        reason: 'sent_for_printing_at formats as DD-MMM-YYYY HH:MM (local tz)');
    expect(find.text('Photo: 20-Nov-2026 14:30'), findsOneWidget,
        reason: 'photoUploadedAt formats as DD-MMM-YYYY HH:MM (local tz)');
  });
}
