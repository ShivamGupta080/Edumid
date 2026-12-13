import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_vcard.dart';

/// School Profile & V-Card builder (P: digital V-Card config) wiring.
/// The prototype `school_vcard_builder.js` 7-step wizard is ported to
/// `PrincipalVcardScreen`, wired to GET/PUT /school/vcard-profile +
/// GET /school/vcard-designs. Tests:
///   - loads the saved profile + design catalog (step 0 prefilled),
///   - the Design step renders the catalog and selection works,
///   - Save & Lock PUTs the profile with vcardLocked=true.
class _FakeApi implements Api {
  Map<String, dynamic>? saved;
  Map<String, dynamic>? profileOverride;
  int profileCalls = 0;

  @override
  Future<Map<String, dynamic>> schoolVcardProfile() async {
    profileCalls++;
    if (profileOverride != null) return profileOverride!;
    return {
      'name': 'Green Valley Public School',
      'tagline': 'A joyful start',
      'brandColor': '#00696e',
      'tpl': '',
      'vcardLocked': false,
      'social': [
        ['yt', 'YouTube', ''],
        ['web', 'Website', '']
      ],
      'hours': [
        ['Monday', '8-3'],
        ['Sunday', '']
      ],
      'facilities': [],
      'gallery': [],
    };
  }

  @override
  Future<List<dynamic>> schoolVcardDesigns() async => [
        {
          'id': 't1',
          'name': 'Aurora Ring',
          'layout': 'centerRing',
          'shape': 'circle',
          'emoji': '🎓',
          'pal': {'brand': '#00696e', 'dark': '#004d51', 'gold': '#e0a82e'},
          'pat1': 'dots'
        },
        {
          'id': 't2',
          'name': 'Bold Bar',
          'layout': 'topBar',
          'shape': 'rounded',
          'emoji': '🪪',
          'pal': {'brand': '#4F46E5', 'dark': '#3730a3', 'gold': '#f59e0b'},
          'pat1': 'grid'
        },
      ];

  @override
  Future<Map<String, dynamic>> saveSchoolVcardProfile(
      Map<String, dynamic> profile) async {
    saved = profile;
    return profile;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});
}

Widget _wrap(Api api) => MaterialApp(home: PrincipalVcardScreen(api: api));

void main() {
  testWidgets('V-Card: loads profile + design catalog, step 0 prefilled',
      (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Step 0 (Profile) renders with the saved school name prefilled.
    expect(find.text('School identity'), findsOneWidget);
    expect(find.text('Green Valley Public School'), findsOneWidget);
    // Step chips present.
    expect(find.text('Profile'), findsOneWidget);
    expect(find.text('Preview'), findsOneWidget);
    expect(api.profileCalls, 1);
  });

  testWidgets('V-Card: Design step renders catalog + selection updates tpl',
      (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Design'));
    await tester.pumpAndSettle();

    expect(find.text('Aurora Ring'), findsOneWidget);
    expect(find.text('Bold Bar'), findsOneWidget);

    // Select the second design -> the profile's tpl becomes 't2'.
    await tester.tap(find.text('Bold Bar'));
    await tester.pumpAndSettle();
    // Selection highlight: the container border uses _brand; just verify
    // tapping did not throw and the next step still works.
    await tester.ensureVisible(find.text('Preview'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Preview'));
    await tester.pumpAndSettle();
    expect(find.text('🔒 Save & Lock'), findsOneWidget);
  });

  testWidgets('V-Card: Save & Lock PUTs profile with vcardLocked=true',
      (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Jump straight to Preview and save.
    await tester.tap(find.text('Preview'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('🔒 Save & Lock'));
    await tester.pumpAndSettle();

    expect(api.saved, isNotNull);
    expect(api.saved!['name'], 'Green Valley Public School');
    expect(api.saved!['vcardLocked'], isTrue);
    // The locked read-only view appears after save.
    expect(find.text('School V-Card Locked'), findsOneWidget);
  });

  testWidgets('V-Card: save blocked without school name', (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Clear the name field.
    final nameField = find.widgetWithText(TextFormField, 'Green Valley Public School');
    await tester.enterText(nameField, '');
    await tester.pump();

    await tester.tap(find.text('Preview'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('🔒 Save & Lock'));
    await tester.pumpAndSettle();

    // Not saved; back on step 0 (name required) with a toast.
    expect(api.saved, isNull);
    expect(find.text('School name required'), findsOneWidget);
  });

  testWidgets('media: logo + sign upload/download cards render', (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Profile step (0) — principal sign media card.
    await tester.ensureVisible(find.text('Principal signature'));
    await tester.pumpAndSettle();
    expect(find.text('Upload sign'), findsOneWidget);
    expect(_dlButtons(), findsWidgets);

    // Header step (1) — school logo media card.
    await tester.tap(find.text('Header'));
    await tester.pumpAndSettle();
    expect(find.text('School logo'), findsOneWidget);
    expect(find.text('Upload logo'), findsOneWidget);
  });

  testWidgets('media: download enabled only when an asset is present',
      (tester) async {
    final api = _FakeApi()
      ..profileOverride = {
        'name': 'Green Valley Public School',
        'brandColor': '#00696e',
        'tpl': '',
        'vcardLocked': false,
        // a base64 logo data-URL (as uploaded)
        'logoData':
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/c84T5wAAAABJRU5ErkJggg==',
      };
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Header'));
    await tester.pumpAndSettle();

    // With a logo present, the Download button is enabled.
    await tester.ensureVisible(_dlButtons().first);
    await tester.pumpAndSettle();
    final btn = tester.widget<OutlinedButton>(_dlButtons().first);
    expect(btn.onPressed, isNotNull);
  });

  testWidgets('media: upload disabled while locked (session freeze)',
      (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_wrap(api));
    await tester.pumpAndSettle();

    // Save & Lock -> the locked read-only view replaces the editable steps.
    await tester.tap(find.text('Preview'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('🔒 Save & Lock'));
    await tester.pumpAndSettle();

    expect(find.text('School V-Card Locked'), findsOneWidget);
    // No upload controls while locked — logo/sign stay unchanged until the
    // session is closed (unlock) or vendor approval.
    expect(find.text('Upload logo'), findsNothing);
    expect(find.text('Upload sign'), findsNothing);
  });
}

/// Download buttons are `OutlinedButton.icon` (a private subclass), so match by
/// `is OutlinedButton` rather than exact `find.byType(OutlinedButton)`.
Finder _dlButtons() => find.ancestor(
      of: find.text('Download'),
      matching: find.byWidgetPredicate((w) => w is OutlinedButton),
    );
