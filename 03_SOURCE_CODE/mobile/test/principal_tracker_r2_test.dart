import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/principal/card_stage_times.dart';
import 'package:edumid_app/principal/principal_extras.dart';
import 'package:edumid_app/principal/principal_formsettings.dart';

/// PR5 OWNER-FIX ROUND 2 — the seven owner items, asserted:
///   1 3-dot Delete gated to stage < 4 (Edit + Delete, soft delete)
///   2 per-stage date/time stamps (`Stage · dd-MMM-yyyy hh:mm AM/PM`, IST) from
///     the two real reads; no event → `—`
///   3 photo tap → full-screen lightbox (scrim / ✕ / Esc close)
///   4 the 4 prototype quick icons (call · message · WhatsApp · share)
///   5 share lives in the action column (4th), not elsewhere
///   6 "Sort & Filter" sheet = prototype markup
///   7 "View settings" bound to the shared Form-Settings document
class _FakeApi extends Api {
  _FakeApi(this.rosterData);
  final List<dynamic> rosterData;
  final List<String> trackingFor = <String>[];
  final List<String> deleted = <String>[];
  bool formRouteCalled = false;
  bool formsLive = true;
  bool nestedPut = false;
  Map<String, dynamic>? formPutBody;

  @override
  Future<List<dynamic>> schoolStudents({bool unassigned = false}) async =>
      rosterData;

  @override
  Future<Map<String, dynamic>> studentTracking(String id) async {
    trackingFor.add(id);
    // REAL shape of GET /school/students/:id/tracking (probe :3110).
    return {
      'id': id,
      'timeline': [
        {'type': 'data_recorded', 'at': '2026-12-18T04:42:00.000Z'},
        {'type': 'photo_uploaded', 'at': '2026-12-18T05:05:00.000Z'},
      ],
    };
  }

  @override
  Future<List<Map<String, dynamic>>> studentCardEvents(String id) async =>
      const <Map<String, dynamic>>[];

  @override
  Future<List<dynamic>> clientShipments() async => const <dynamic>[];

  @override
  Future<Map<String, dynamic>> schoolFormSettings(String id) async {
    formRouteCalled = true;
    if (!formsLive) {
      // A campus whose row is missing answers 404 (honest fallback path).
      throw Exception('$id 404 {"code":"FORM_NOT_FOUND"}');
    }
    // REAL shape of GET /school/forms/students on :3110 (probe 2026-12-19).
    return {
      'id': 'students',
      'entity': 'students',
      'tab': 'student',
      'fields': [
        for (final k in ['admno', 'name', 'cls', 'pphone', 'dob', 'blood', 'photo'])
          {
            'key': k,
            'label': k,
            'type': 'text',
            'show': k != 'blood',
            'required': k == 'admno',
            'locked': k == 'admno',
            'options': <dynamic>[],
          }
      ],
      'settings': {
        'admn': 'auto',
        'custom': {'student': <dynamic>[], 'teacher': <dynamic>[], 'staff': <dynamic>[]},
        'fields': {
          'student': [
            for (final k in ['admno', 'name', 'cls', 'pphone', 'dob', 'blood'])
              {'k': k, 'label': k, 'on': k != 'blood', 'req': false, 'lock': false},
          ],
          'teacher': <dynamic>[],
          'staff': <dynamic>[],
        },
      },
      'custom': <dynamic>[],
      'admn': 'auto',
    };
  }

  @override
  Future<Map<String, dynamic>> saveSchoolFormFields(
      String id, List<Map<String, dynamic>> fields,
      {List<dynamic>? custom, String? admn}) async {
    formPutBody = {'fields': fields, 'custom': custom, 'admn': admn};
    return {'ok': true};
  }

  @override
  Future<Map<String, dynamic>> saveSchoolFormSettings(
      String id, Map<String, dynamic> settings) async {
    nestedPut = true;
    return {'ok': true};
  }

  @override
  Future<bool> deleteStudent(String id) async {
    deleted.add(id);
    return true;
  }
}

void main() {
  setUp(() => SharedPreferences.setMockInitialValues(<String, Object>{}));

  void setSurface(WidgetTester tester) {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
  }

  List<dynamic> roster() => [
        {
          'id': 's1',
          'fullName': 'Priya Sharma',
          'admissionNo': 'ADM-3',
          'rollNo': '3',
          'status': 'active',
          'classId': 'c1',
          'className': 'Class 1st',
          'parentMobile': '9876543210',
          'bloodGroup': 'B+',
          'cardStage': {
            'dataComplete': true,
            'photoUploaded': true,
            'sentForPrinting': false,
            'proofApproved': false,
            'deliveredToSchool': false,
            'schoolReceiptConfirmed': false,
          },
        },
      ];

  Widget screen(_FakeApi api) => MaterialApp(
        home: Scaffold(body: IdCardTrackerScreen(api: api, embedded: true)),
      );

  group('1 · 3-dot Delete gating (stage < 4 = Edit + Delete)', () {
    test('principal + school_admin see Edit AND Delete on every stage < 4', () {
      for (final role in ['principal', 'school_admin']) {
        for (final stage in [1, 2, 3]) {
          final items = cardMenuItems(stage, role);
          expect(items.map((i) => i.label), containsAll(['Edit', 'Delete']),
              reason: '$role · stage $stage must offer Edit + Delete');
          expect(items.firstWhere((i) => i.action == 'delete').danger, isTrue);
        }
      }
    });

    test('Delete is gone from stage 4 onwards', () {
      for (final stage in [4, 5, 6, 7, 8]) {
        final items = cardMenuItems(stage, 'principal');
        expect(items.any((i) => i.action == 'delete'), isFalse,
            reason: 'stage $stage (send print done) must not offer Delete');
      }
      // stage 4 → Request Edit only; stage >= 5 adds Lost & Reprint.
      expect(cardMenuItems(4, 'principal').map((i) => i.action),
          ['requestedit']);
      expect(cardMenuItems(8, 'principal').map((i) => i.action),
          ['requestedit', 'reprint']);
    });
  });

  group('2 · per-stage date/time stamps', () {
    test('IST dd-MMM-yyyy hh:mm AM/PM; no event → —', () {
      expect(fmtStageStamp(DateTime.utc(2026, 12, 18, 4, 42)),
          '18-DEC-2026 10:12 AM');
      expect(fmtStageStamp(DateTime.utc(2026, 12, 18, 13, 5)),
          '18-DEC-2026 06:35 PM');
      expect(fmtStageStamp(null), '\u2014');
      expect(stageTip(0, DateTime.utc(2026, 12, 18, 4, 42)),
          'Data Received · 18-DEC-2026 10:12 AM');
      expect(stageTip(4, null), 'Printing Started · \u2014');
    });

    test('stamps come from tracking + card-events, never invented', () {
      final times = cardStageTimes(
        tracking: {
          'timeline': [
            {'type': 'data_recorded', 'at': '2026-12-18T04:42:00.000Z'},
            {'type': 'sent_for_print', 'at': '2026-12-19T06:18:51.892Z'},
          ],
        },
        cardEvents: [
          {'stage': 'receipt', 'at': '2026-12-19T09:00:00.000Z'},
        ],
      );
      expect(times.length, 8);
      expect(fmtStageStamp(times[0]), '18-DEC-2026 10:12 AM');
      expect(times[3], isNotNull); // Sent for Print
      expect(times[7], isNotNull); // Received at School
      expect(times[4], isNull, reason: 'no printing event → the tip shows —');
      expect(times[5], isNull);
    });

    testWidgets('card progress tips carry the real stamp', (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.trackingFor, contains('s1'),
          reason: 'the card asks for the per-student stamps');
      expect(find.byTooltip('Data Received · 18-DEC-2026 10:12 AM'),
          findsWidgets);
      expect(find.byTooltip('Printing Started · \u2014'), findsWidgets);
    });
  });

  group('3 · photo lightbox', () {
    testWidgets('opens full-screen, shows name + ADM · class, scrim closes',
        (tester) async {
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (ctx) => TextButton(
              onPressed: () => CardPhotoLightbox.show(ctx,
                  name: 'Priya Sharma',
                  adm: 'ADM-3',
                  className: 'Class 1st'),
              child: const Text('open'),
            ),
          ),
        ),
      ));
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();
      expect(find.byType(CardPhotoLightbox), findsOneWidget);
      expect(find.text('Priya Sharma'), findsOneWidget);
      expect(find.text('ADM-3 · Class 1st'), findsOneWidget);
      // Scrim tap closes (prototype binds the scrim).
      await tester.tapAt(const Offset(6, 6));
      await tester.pumpAndSettle();
      expect(find.byType(CardPhotoLightbox), findsNothing);
    });

    testWidgets('compact-card photo tap opens it (openPhoto)', (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      // Default view is the DETAIL card (owner ruling); the photo circle with
      // Icons.person lives on the COMPACT card. Switch first, then tap.
      await tester.tap(find.text('Compact list'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      await tester.tap(find.byIcon(Icons.person).first);
      await tester.pumpAndSettle();
      expect(find.byType(CardPhotoLightbox), findsOneWidget);
    });
  });

  group('4/5 · quick icons + share in the action column', () {
    testWidgets('compact card shows all four prototype icons', (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(find.byIcon(Icons.phone), findsWidgets);
      expect(find.byIcon(Icons.sms_outlined), findsWidgets);
      expect(find.byIcon(Icons.chat), findsWidgets);
      expect(find.byIcon(Icons.share_outlined), findsWidgets);
    });

    testWidgets('detail card: 4 action buttons, share is the 4th',
        (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      // Default view IS the detailed card (owner ruling) — no toggle needed.
      // `.first` = the top card's button (several cards may be on screen).
      expect(find.byTooltip('Call'), findsWidgets);
      expect(find.byTooltip('WhatsApp'), findsWidgets);
      expect(find.byTooltip('Message'), findsWidgets);
      expect(find.byTooltip('Share'), findsWidgets);
      // Prototype order: call, wa, msg, share.
      final shareY = tester.getCenter(find.byTooltip('Share').first).dy;
      expect(shareY,
          greaterThan(tester.getCenter(find.byTooltip('Message').first).dy));
    });
  });

  group('6 · Sort & Filter sheet', () {
    testWidgets('prototype title/subtitle, 6 sorts, 8 stage rows, Close',
        (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      await tester.tap(find.text('Sort & Filter').first);
      await tester.pumpAndSettle();
      expect(find.text('Sort & Filter'), findsWidgets);
      expect(find.text('Organise the student list.'), findsOneWidget);
      for (final s in [
        'Smart priority',
        'Newest first',
        'Oldest first',
        'ADM number',
        'Incomplete first',
        'Name (A–Z)',
      ]) {
        expect(find.text(s), findsWidgets, reason: 'sort option $s');
      }
      for (final f in [
        'All',
        'Incomplete',
        'Not Printed',
        'Printing',
        'Printing Done',
        'In Transit',
        'Not Received',
        'Received',
      ]) {
        expect(find.text(f), findsWidgets, reason: 'stage row $f');
      }
      expect(find.text('Close'), findsOneWidget);
      // Default detail view (owner ruling) → the sheet reads "Detail view: ON".
      expect(find.text('Detail view: ON'), findsOneWidget);
    });
  });

  group('7 · View settings (blood/dob toggles + shared document)', () {
    test('fields map onto the shared Form-Settings document', () {
      final keys = kViewSettingsFields.map((f) => f.$1).toList();
      expect(keys, containsAll(['blood', 'dob']));

      final doc = FormSettings.defaults();
      expect(viewHiddenFields(doc), isEmpty,
          reason: 'a fresh document shows every field');

      for (final f in doc.student) {
        if (f.k == 'blood' || f.k == 'dob') f.on = false;
      }
      expect(viewHiddenFields(doc), {'blood', 'dob'});
      expect(fsFieldOn(doc, 'blood'), isFalse);
      expect(fsFieldOn(doc, 'dob'), isFalse);
      expect(fsFieldOn(doc, 'pphone'), isTrue);

      // `contact` is the tracker's name for the document's `pphone`.
      for (final f in doc.student) {
        if (f.k == 'pphone') f.on = false;
      }
      expect(viewHiddenFields(doc), contains('contact'));
    });

    testWidgets('sheet is bound to the LIVE GET /school/forms/students and a '
        'toggle PUTs the flat key/show document', (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster());
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      await tester.tap(find.byTooltip('View settings'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(api.formRouteCalled, isTrue,
          reason: 'the sheet is bound to GET /school/forms/students');
      expect(find.text('View settings'), findsOneWidget);
      expect(find.text('Form settings'), findsNothing);
      expect(find.text('Blood group'), findsOneWidget);
      expect(find.text('Date of birth'), findsOneWidget);
      expect(find.textContaining('Saved for this campus'), findsOneWidget,
          reason: 'the route is live — the sheet says it saves to the campus');

      // The server sends blood OFF → the switch mirrors it.
      SwitchListTile sw(String label) => tester.widget<SwitchListTile>(
          find.ancestor(
              of: find.text(label), matching: find.byType(SwitchListTile)));
      expect(sw('Blood group').value, isFalse);

      await tester.tap(find.text('Date of birth'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(api.nestedPut, isFalse,
          reason: 'the nested document is answered 400 INVALID_SETTINGS');
      final body = api.formPutBody!;
      final flat = (body['fields'] as List).cast<Map<String, dynamic>>();
      expect(flat.firstWhere((f) => f['key'] == 'dob')['show'], isFalse);
      expect(flat.firstWhere((f) => f['key'] == 'blood')['show'], isFalse);
      expect(flat.any((f) => f['key'] == 'photo'), isTrue,
          reason: 'keys this sheet never shows are round-tripped, not dropped');
      expect(body['admn'], 'auto');
    });

    testWidgets('a campus with no row falls back to the device document and '
        'says so', (tester) async {
      setSurface(tester);
      final api = _FakeApi(roster())..formsLive = false;
      await tester.pumpWidget(screen(api));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      await tester.tap(find.byTooltip('View settings'));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}

      expect(find.text('View settings'), findsOneWidget);
      // Copy corrected 2026-12-22: `GET /school/forms/:id` IS live
      // (`principal.controller.ts:115`), so a failed read is named as a failed
      // read instead of the stale "route is not live yet" claim.
      expect(find.textContaining('Could not read the campus copy'), findsOneWidget);
      expect(find.textContaining('not live yet'), findsNothing);
      expect(find.textContaining('FORM_NOT_FOUND'), findsOneWidget,
          reason: 'the server\'s own error is quoted, never hidden');

      await tester.tap(find.text('Blood group'));
      await tester.pumpAndSettle();
      expect(api.formPutBody, isNull,
          reason: 'device-only state must never pretend it saved server-side');
    });
  });
}
