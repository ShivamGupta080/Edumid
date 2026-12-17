import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';

/// Settings screen (P-019) completeness — D4: the prototype's Settings screen
/// is Preferences (language) + Notifications + Approval delegation (C36) +
/// Student data (ID card form settings) + Sign out. The current app screen had
/// ONLY the notification card live. This test drives the NEW sections:
///   - they render (Preferences / Approval delegation / Student data / Sign out),
///   - "ID card form settings" navigates to `formset`,
///   - "Manage delegates" navigates to `access`,
///   - "Sign out" fires onSignOut,
///   - the live notification toggles still render (not regressed).
/// The screen is a lazy ListView, so each lower section is scrolled into view
/// before asserting/tapping it.
class _FakeApi implements Api {
  @override
  Future<List<dynamic>> settingsGet(String scope) async => [
        {'key': 'notify.new_proofs', 'value': true},
        {'key': 'notify.complaints', 'value': true},
      ];

  @override
  Future<Map<String, dynamic>> settingsPut(String scope, String key, dynamic value) async => {};

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});
}

Widget _wrap(Api api,
        {required void Function(String) onNavigate,
        required VoidCallback onSignOut}) =>
    MaterialApp(
      home: Scaffold(
        body: SettingsScreen(
          api: api,
          onNavigate: onNavigate,
          onSignOut: onSignOut,
        ),
      ),
    );

Future<void> _scrollTo(WidgetTester tester, String text) async {
  await tester.scrollUntilVisible(find.text(text), 250);
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('Settings: D4 sections render (Preferences/Delegation/Student data/Sign out)',
      (tester) async {
    await tester.pumpWidget(_wrap(_FakeApi(), onNavigate: (_) {}, onSignOut: () {}));
    await tester.pumpAndSettle();

    // Top sections (visible first).
    expect(find.text('Preferences'), findsOneWidget);
    expect(find.text('Notifications'), findsOneWidget);
    expect(find.text('Default language'), findsOneWidget);
    // Live notification toggles still render.
    expect(find.byType(Switch), findsWidgets);

    // Walk down the lazy ListView, revealing each new section.
    await _scrollTo(tester, 'Approval delegation (C36)');
    expect(find.text('Approval delegation (C36)'), findsOneWidget);
    expect(find.text('Manage delegates'), findsOneWidget);

    await _scrollTo(tester, 'ID card form settings');
    expect(find.text('Student data'), findsOneWidget);
    expect(find.text('ID card form settings'), findsOneWidget);

    await _scrollTo(tester, 'Sign out');
    expect(find.text('Sign out'), findsOneWidget);
  });

  testWidgets('Settings: ID card form settings navigates to formset',
      (tester) async {
    final nav = <String>[];
    await tester.pumpWidget(_wrap(_FakeApi(), onNavigate: nav.add, onSignOut: () {}));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'ID card form settings');
    await tester.tap(find.text('ID card form settings'));
    await tester.pumpAndSettle();
    expect(nav, ['formset']);
  });

  testWidgets('Settings: Manage delegates opens the live delegation sheet',
      (tester) async {
    final nav = <String>[];
    await tester.pumpWidget(_wrap(_FakeApi(), onNavigate: nav.add, onSignOut: () {}));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'Manage delegates');
    await tester.tap(find.text('Manage delegates'));
    await tester.pumpAndSettle();
    // Wave-4a: this used to navigate to the `access` screen (a stub). It now
    // opens the real R-2 delegation sheet backed by GET/POST /school/delegations.
    expect(nav, isEmpty);
    expect(find.text('Delegations (C36)'), findsOneWidget);
    expect(find.text('Grant'), findsOneWidget);
  });

  testWidgets('Settings: Sign out fires onSignOut', (tester) async {
    var signedOut = false;
    await tester.pumpWidget(
        _wrap(_FakeApi(), onNavigate: (_) {}, onSignOut: () => signedOut = true));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'Sign out');
    await tester.tap(find.text('Sign out'));
    await tester.pumpAndSettle();
    expect(signedOut, isTrue);
  });
}
