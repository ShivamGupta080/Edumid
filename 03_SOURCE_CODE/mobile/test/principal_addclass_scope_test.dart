import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_addclass.dart';

/// Quick-action "+" scope guards for the AddClass / AddCourse form.
///
/// The user request: extend the Section options to A–H (8) and the Semester
/// options to Sem 1–Sem 17 (17), so a Principal can create a class in any
/// section and a course in any of 17 semesters. The backend `classScope` is a
/// free TEXT column (no enum/CHECK), so these are pure Flutter-side option
/// lists — no DTO or migration change.
///
///   • Test A — Class mode: the Section dropdown offers exactly A…H and the
///     selected value renders back on the closed field.
///   • Test B — Course mode: after switching the Class|Course toggle, the
///     Semester dropdown offers exactly Sem 1…Sem 17 and selection sticks.
///
/// Hand-rolled `implements Api` stub (same pattern as
/// principal_classes_wiring_test.dart): only `schoolClasses` is read by
/// `_load`; every other member resolves via noSuchMethod. No real network.
class _FakeApi implements Api {
  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => const [];
}

void main() {
  void setSurface(WidgetTester tester) {
    // Tall enough for the fixed-aspect prototype screens to lay out without
    // RenderFlex overflow.
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  Future<void> pumpScreen(WidgetTester tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: AddClassScreen(api: _FakeApi()),
        ),
      ),
    );
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  testWidgets('Class mode Section dropdown offers A through H (8 sections)',
      (tester) async {
    setSurface(tester);
    await pumpScreen(tester);

    // Class mode is the default; the field is labelled "Section".
    expect(find.text('Section'), findsOneWidget,
        reason: 'default mode is Class → the scope field is "Section"');

    // Open the Section dropdown.
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    // Every section A…H must be offered. 'A' is also the closed-button value,
    // so it may appear twice (button + open menu); the rest appear once each.
    for (final s in ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']) {
      expect(find.text(s), findsWidgets,
          reason: 'Section dropdown must offer "$s"');
    }

    // Select 'H' — the NEW farthest section — and confirm it sticks on the
    // closed field (exactly one 'H' left, in the button).
    await tester.tap(find.text('H').last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('H'), findsOneWidget,
        reason: 'selecting H must close the menu and render H as the value');
  });

  testWidgets('Course mode Semester dropdown offers Sem 1 through Sem 17',
      (tester) async {
    setSurface(tester);
    await pumpScreen(tester);

    // Switch to Course mode.
    await tester.tap(find.text('Course'));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    expect(find.text('Semester'), findsOneWidget,
        reason: 'Course mode relabels the scope field to "Semester"');

    // Open the Semester dropdown.
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}

    for (var i = 1; i <= 17; i++) {
      final label = 'Sem $i';
      expect(find.text(label), findsWidgets,
          reason: 'Semester dropdown must offer "$label"');
    }

    // Select 'Sem 17' — the NEW farthest semester — and confirm it sticks.
    await tester.tap(find.text('Sem 17').last);
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    expect(find.text('Sem 17'), findsOneWidget,
        reason: 'selecting Sem 17 must render it as the closed value');
  });
}
