import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_missing_fields.dart';

/// "Missing Fields Summary" screen guard (owner reference: per-field
/// completeness — purple Field Name / Missing Count header + overall ring).
///
/// DYNAMIC: rows come from the school's form settings (GET /forms) when the
/// settings carry a parseable field list; otherwise per-role defaults.
/// HONEST (C28): fields whose data the read projections do NOT expose (student
/// photo / DOB / address, teacher subject / photo, staff email / phone / photo)
/// render '—' + no count, never a fabricated missing figure.
class _FakeApi extends Api {
  _FakeApi(this.formsData);
  final List<dynamic> formsData;
  @override
  Future<List<dynamic>> forms() async => formsData;
}

void main() {
  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  Widget screen(_FakeApi api, Future<List<dynamic>> Function() fetch,
      {String entityLabel = 'students', String title = 'Class 1st'}) {
    return MaterialApp(
      home: MissingFieldsSummaryScreen(
        api: api,
        fetch: fetch,
        entityLabel: entityLabel,
        title: title,
        onBack: () {},
      ),
    );
  }

  testWidgets('Rows come from live form settings (dynamic) and missing counts are computed',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi([
      {
        'id': 'f1',
        'settings': {
          'fields': [
            {'label': 'Full name'},
            {'label': 'Admission number'},
            {'label': 'Photo'},
          ],
        },
      },
    ]);
    final fetch = () async => [
          {'id': 's1', 'fullName': 'Rahul', 'admissionNo': 'ADM-1'},
          {'id': 's2', 'fullName': '', 'admissionNo': null},
        ];
    await tester.pumpWidget(screen(api, fetch));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Dynamic labels from settings.
    expect(find.text('Full name'), findsOneWidget);
    expect(find.text('Admission number'), findsOneWidget);
    expect(find.text('Photo'), findsOneWidget);
    // "Fields from live form settings" badge shown.
    expect(find.text('Fields from live form settings'), findsOneWidget);

    // Exposed fields: live missing counts (1 of 2 records missing).
    expect(find.text('1 / 2 Missing'), findsNWidgets(2),
        reason: 'Full name + Admission number each missing on 1 of 2 records');

    // Photo is NOT exposed by the student projection (C28) -> honest '—'.
    expect(find.text('—'), findsOneWidget);

    // Overall card: 0 exposed fields fully complete (both have 1 missing).
    expect(find.text('Overall Data Completeness'), findsOneWidget);
    expect(find.text('0 of 3 fields complete'), findsOneWidget);
  });

  testWidgets('Empty form settings falls back to per-role defaults; non-exposed fields are honest',
      (tester) async {
    setSurface(tester);
    final api = _FakeApi([]); // no form settings -> defaults
    final fetch = () async => [
          {'id': 's1', 'fullName': 'Rahul', 'admissionNo': 'ADM-1', 'rollNo': '1'},
          {'id': 's2', 'fullName': 'Priya', 'admissionNo': 'ADM-2', 'rollNo': '2'},
        ];
    await tester.pumpWidget(screen(api, fetch));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Default student fields present.
    expect(find.text('Full name'), findsOneWidget);
    expect(find.text('Class'), findsOneWidget);
    expect(find.text('Roll number'), findsOneWidget);
    // Not-exposed fields are honest '—' (photo, DOB, address), never a count.
    expect(find.text('Photo'), findsOneWidget);
    expect(find.text('Date of birth'), findsOneWidget);
    expect(find.text('Address'), findsOneWidget);
    expect(find.text('—'), findsNWidgets(3),
        reason: 'Photo, Date of birth, Address are not exposed by the read projection (C28)');

    // All default fields that ARE exposed are complete here.
    expect(find.text('Complete'), findsWidgets);
    // No "Fields from live form settings" badge (defaults used).
    expect(find.text('Fields from live form settings'), findsNothing);
  });
}
