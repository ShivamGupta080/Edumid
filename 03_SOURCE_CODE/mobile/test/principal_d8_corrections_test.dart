import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/principal_extras.dart';
import 'package:edumid_app/principal/principal_ops.dart';

/// §19.2 D8 — the Principal's parent/student self-service toggles are LIVE:
///   GET   /school/settings → state (parents|students × photo_upload|correction)
///   PATCH /school/settings → the EXACT body {group, setting, enabled}, then a
///          server re-read to confirm; a 400 VALIDATION flips the switch back
///          and shows the server's own message (no fake flip).
///
/// Fake API records the real arguments so the contract is asserted, not implied.
class _FakeApi implements Api {
  _FakeApi({this.failUpdate = false});

  final bool failUpdate;
  int reads = 0;
  final List<Map<String, Object?>> patches = [];

  Map<String, dynamic> _state() => {
        'parents': {'photo_upload': true, 'correction': false},
        'students': {'photo_upload': true, 'correction': true},
      };

  @override
  Future<Map<String, dynamic>> schoolChannelSettings() async {
    reads++;
    return _state();
  }

  @override
  Future<Map<String, dynamic>> schoolChannelSettingsUpdate({
    required String group,
    required String setting,
    required bool enabled,
  }) async {
    patches.add({'group': group, 'setting': setting, 'enabled': enabled});
    if (failUpdate) {
      throw SchoolSettingsException(
        statusCode: 400,
        code: 'VALIDATION',
        message: 'group ∈ {parents,students}, setting ∈ '
            '{photo_upload,correction}, enabled boolean required',
      );
    }
    return {
      'key': '$group.$setting',
      'value': {'enabled': enabled}
    };
  }

  @override
  Future<List<dynamic>> settingsGet(String scope) async => const [];

  @override
  Future<Map<String, dynamic>> settingsPut(
          String scope, String key, dynamic value) async =>
      {};

  @override
  Future<List<dynamic>> schoolDelegations() async => const [];

  @override
  Future<Map<String, dynamic>> schoolVcardProfile() async => const {};

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value(const <String, dynamic>{});
}

Widget _settings(Api api) => MaterialApp(
      home: Scaffold(
        body: SettingsScreen(api: api, onNavigate: (_) {}, onSignOut: () {}),
      ),
    );

Future<void> _scrollTo(WidgetTester tester, String text) async {
  await tester.scrollUntilVisible(find.text(text), 250);
  await tester.pumpAndSettle();
}

/// The Switch that sits in the same Row as [title].
Finder _switchFor(String title) => find.descendant(
      of: find.ancestor(of: find.text(title), matching: find.byType(Row)).first,
      matching: find.byType(Switch),
    );

void main() {
  testWidgets('D8 toggles: GET /school/settings loads the state and the switch '
      'reflects the server', (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_settings(api));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'Parent & student self-service');
    expect(api.reads, greaterThanOrEqualTo(1),
        reason: 'the screen must read GET /school/settings');

    // Parents photo_upload = true, parents correction = false (server truth).
    final photoSw = tester.widget<Switch>(_switchFor('Photo upload').first);
    expect(photoSw.value, isTrue);
    final corrSw = tester.widget<Switch>(_switchFor('Correction request').first);
    expect(corrSw.value, isFalse);

    // Students group present too.
    expect(find.text('Students'), findsOneWidget);
  });

  testWidgets('D8 toggle PATCHes the EXACT body {group,setting,enabled} and '
      're-reads the server state', (tester) async {
    final api = _FakeApi();
    await tester.pumpWidget(_settings(api));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'Parent & student self-service');
    final before = api.reads;
    await tester.tap(_switchFor('Correction request').first);
    await tester.pumpAndSettle();

    expect(api.patches.length, 1);
    expect(api.patches.first['group'], 'parents');
    expect(api.patches.first['setting'], 'correction');
    expect(api.patches.first['enabled'], isTrue);
    expect(api.reads, greaterThan(before),
        reason: 'success must re-read GET /school/settings to confirm');
  });

  testWidgets('400 VALIDATION: the switch flips BACK and the server message is '
      'shown — no fake flip', (tester) async {
    final api = _FakeApi(failUpdate: true);
    await tester.pumpWidget(_settings(api));
    await tester.pumpAndSettle();

    await _scrollTo(tester, 'Parent & student self-service');
    await tester.tap(_switchFor('Correction request').first);
    await tester.pumpAndSettle();

    expect(api.patches.length, 1);
    // Server truth restored: parents.correction is false again.
    final corrSw = tester.widget<Switch>(_switchFor('Correction request').first);
    expect(corrSw.value, isFalse);
    // The server's own VALIDATION message is surfaced.
    expect(find.textContaining('group ∈ {parents,students}'), findsOneWidget);
  });

  // ── §19.2 item 3 — PR5 corrections review (GET /corrections) ─────────────
  testWidgets('Corrections tab renders the LIVE GET /corrections rows with an '
      'honest — for the class name the API does not return', (tester) async {
    final api = _CorrApi(rows: [
      {
        'id': 'f144b902-3692-4559-9342-e12aa1d070f9',
        'student_name': 'Aarav Sharma',
        'class_id': 'c221f773-b58c-45c6-b880-085037bc0dd9',
        'field': 'full_name',
        'old_value': 'Aarav Sharma',
        'new_value': 'Aarav Sharma',
        'note': 'Probe: parent can raise a correction',
        'raised_by_role': 'parent',
        'status': 'pending',
        'created_at': '2026-12-19T22:34:57.457Z',
      },
    ]);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(body: AttendanceScreen(api: api))));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Corrections'));
    await tester.pumpAndSettle();

    expect(api.listCalls, 1, reason: 'must call GET /corrections');
    expect(find.text('Aarav Sharma'), findsOneWidget);
    expect(find.textContaining('full_name'), findsOneWidget);
    expect(find.textContaining('Aarav Sharma → Aarav Sharma'), findsOneWidget);
    expect(find.text('Pending'), findsOneWidget);
    // The API returns no class NAME → honest short-id form, never an invented name.
    expect(find.textContaining('Class c221f773'), findsOneWidget);
  });

  testWidgets('Sign off POSTs /corrections/:id/sign-off and refreshes the list',
      (tester) async {
    final api = _CorrApi(rows: [
      {
        'id': 'aaaabbbb-1111-2222-3333-444455556666',
        'student_name': 'Meera Nair',
        'class_id': 'ccccdddd-1111-2222-3333-444455556666',
        'field': 'date_of_birth',
        'old_value': '2010-04-12',
        'new_value': '2010-04-13',
        'raised_by_role': 'parent',
        'status': 'teacher_approved',
        'fault_party': 'parent',
        'created_at': '2026-12-19T10:00:00.000Z',
      },
    ]);
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(body: AttendanceScreen(api: api))));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Corrections'));
    await tester.pumpAndSettle();

    expect(find.text('Sign off'), findsOneWidget);
    final before = api.listCalls;
    await tester.tap(find.text('Sign off'));
    await tester.pumpAndSettle();

    expect(api.signedOff, ['aaaabbbb-1111-2222-3333-444455556666']);
    expect(api.listCalls, greaterThan(before),
        reason: 'success must refresh the list');
    expect(find.textContaining('Correction signed off'), findsOneWidget);
  });
}

/// Corrections fake — GET /corrections rows + the sign-off write.
class _CorrApi implements Api {
  _CorrApi({required this.rows});

  List<Map<String, dynamic>> rows;
  int listCalls = 0;
  final List<String> signedOff = [];

  @override
  Future<List<dynamic>> schoolCorrections({String? status}) async {
    listCalls++;
    return rows;
  }

  @override
  Future<Map<String, dynamic>> signOffCorrection(String id) async {
    signedOff.add(id);
    rows = [
      for (final r in rows)
        if ('${r['id']}' == id) {...r, 'status': 'signed_off'} else r,
    ];
    return {'id': id, 'status': 'signed_off'};
  }

  // The attendance shell loads its summary + class picker first.
  @override
  Future<Map<String, dynamic>> attendanceSummary(
          Map<String, dynamic> query) async =>
      {
        'classes': <dynamic>[],
        'total': 0,
        'present': 0,
        'absent': 0,
      };

  @override
  Future<List<dynamic>> schoolClasses({bool deleted = false}) async => const [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value(const <String, dynamic>{});
}
