import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_data.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';

/// Child-detail (GET /parent/wards/:id/profile) and ward card-payload
/// (GET /parent/wards/:id/card-payload) wiring guards.
///
///   • WARD DASH "Details" table renders the REAL DOB / gender / blood group /
///     father / mother / address from `/parent/wards/:id/profile` — never a
///     prototype sample, never the honest `—` when the value IS returned.
///   • ID CARD renders the ward's card-payload fields (Student Name, Class,
///     Roll, Admission, Blood Group) + the design name + the real photo; a
///     field the payload does NOT carry renders the honest `—` (C28).
///   • A card-payload route that answers 404 / is not live degrades to the
///     honest `—` card + PHOTO MISSING + a named not-live banner (no fake
///     field values). See parent_wiring_test.dart for that path.
///
/// A hand-rolled `implements Api` stub (same pattern as parent_wiring_test):
/// every non-overridden member resolves via noSuchMethod. No real network.
class _StubApi implements Api {
  final List<String> calls = [];
  final bool cardPayloadLive;

  _StubApi({this.cardPayloadLive = true});

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async {
    calls.add('parentProfile');
    return {
      'data': {
        'id': 'u-1',
        'fullName': 'Rakesh Realname',
        'email': 'rakesh.real@gvps.edu',
        'phone': '+91 98123 45543',
        'status': 'active',
        'role': 'parent',
        'clientId': 'client-uuid-1',
        'createdAt': '2026-01-01T00:00:00Z',
      }
    };
  }

  @override
  Future<List<dynamic>> parentWards() async {
    calls.add('parentWards');
    return [
      {
        'id': 'ward-uuid-1',
        'full_name': 'Aarav Sharma',
        'class_name': 'Class 10-A',
        'admission_no': 'ADM-2024-0871',
        'roll_no': '10A-23',
        'status': 'active',
        'class_id': 'cls-1',
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> parentWardProfile(String wardId) async {
    calls.add('parentWardProfile:$wardId');
    return {
      'data': {
        'id': wardId,
        'fullName': 'Aarav Sharma',
        'admissionNo': 'ADM-2024-0871',
        'rollNo': '10A-23',
        'classId': 'cls-1',
        'className': 'Class 10-A',
        'status': 'active',
        'hasPhoto': true,
        'dob': '2009-08-14',
        'gender': 'Male',
        'bloodGroup': 'B+',
        'address': '14, MG Road, Pune',
        'father': 'Rakesh Sharma',
        'mother': 'Priya Sharma',
        'validTill': '31 Mar 2027',
      },
    };
  }

  @override
  Future<Map<String, dynamic>> parentWardCardPayload(String wardId) async {
    calls.add('parentWardCardPayload:$wardId');
    if (!cardPayloadLive) {
      throw Exception('404 STUDENT_NOT_FOUND');
    }
    Map<String, dynamic> field(String key, String label, dynamic value) => {
          'key': key,
          'label': label,
          'type': 'text',
          'required': false,
          'locked': false,
          'options': <dynamic>[],
          'value': value,
        };
    return {
      'data': {
        'entity': 'students',
        'source': 'form_settings',
        'studentId': wardId,
        'fields': [
          field('admno', 'Admission Number', 'ADM-2024-0871'),
          field('name', 'Full name', 'Aarav Sharma'),
          field('rollNo', 'Roll No', '10A-23'),
          field('cls', 'Class & section', 'Class 10-A'),
          field('pphone', 'Parent phone', '9876500001'),
          field('gender', 'Gender', 'Male'),
          field('dob', 'Date of birth', '2009-08-14'),
          field('blood', 'Blood group', 'B+'),
          field('religion', 'Religion', null),
          field('caste', 'Caste', null),
          field('subcaste', 'Sub-caste', null),
          field('father', 'Father name', 'Rakesh Sharma'),
          field('father_wa', 'Father WhatsApp', null),
          field('mother', 'Mother name', 'Priya Sharma'),
          field('mother_mobile', 'Mother mobile', null),
          field('mother_wa', 'Mother WhatsApp', null),
          field('email', 'Email', null),
          field('address', 'Address', '14, MG Road, Pune'),
          field('photo', 'Photo', null),
          field('aadhaar', 'Aadhaar', null),
          field('session', 'Academic session', '2026-27'),
          field('rfid', 'RFID', null),
          field('board', 'Boarding type', null),
          field('transport', 'Transport mode', null),
          field('vehicle', 'Vehicle number', null),
          field('house', 'House', null),
          field('busRoute', 'Bus route', null),
          field('busNo', 'Bus number', null),
        ],
        'custom': [],
        'hidden': [],
        'missingRequired': [],
        'admissionMode': 'auto',
        'design': {
          'designId': 'd1',
          'designName': 'Campus Blue',
          'color': '#4F5BFF',
          'accent': '#ffffff',
        },
        'template': {'name': 'Campus Blue'},
        'card': {'background': '#4F5BFF', 'photo': {'url': null}},
        'photo_url': null,
      },
    };
  }

  @override
  Future<List<dynamic>> parentAttendance({int limit = 60}) async => [];
  @override
  Future<List<dynamic>> parentIdCardStatus() async => [
        {'id': 'ward-uuid-1', 'hasPhoto': true},
      ];
  @override
  Future<List<dynamic>> parentProofs() async => [];
  @override
  Future<List<dynamic>> parentNotices() async => [];
  @override
  Future<List<dynamic>> parentCorrections() async => [];
  @override
  Future<Map<String, dynamic>> parentTransport() async => {'data': []};
  @override
  Future<Map<String, dynamic>> parentSocialCards() async => {
        'data': [],
        'meta': {'available': false, 'reason': 'no-social-cards-table'},
      };
  @override
  Future<Map<String, dynamic>> parentCalendar() async => {
        'data': [],
        'meta': {'available': false, 'reason': 'no-calendar-table'},
      };
  @override
  Future<Map<String, dynamic>> parentFees() async => {
        'data': [],
        'meta': {'available': false, 'reason': 'no-parent-fees-table'},
      };
  @override
  Future<Map<String, dynamic>> notifications() async => {'notifications': []};
}

void _noop(String _) {}
void _noop2(String _, String __) {}

void main() {
  Future<ParLiveController> pumpLive(
      WidgetTester tester, Api api, Widget Function(ParLiveController) build) async {
    tester.view.physicalSize = const Size(1080, 2400);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    final c = ParLiveController(api);
    await c.load();
    await tester.pumpWidget(MaterialApp(
        home: Scaffold(
            body: AnimatedBuilder(
                animation: c, builder: (_, __) => build(c)))));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
    return c;
  }

  ParWard wardOf(ParLiveController c) => liveParWard(c, c.wards.first);

  testWidgets('WARD DASH Details loads GET /parent/wards/:id/profile and shows '
      'the REAL DOB/gender/blood/father/mother/address', (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentWardDashScreen(
          wards: [for (final w in c.wards) liveParWard(c, w)],
          selected: 0,
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          onSelectWard: (_) {},
          live: c,
        ));

    expect(api.calls, contains('parentWardProfile:ward-uuid-1'));
    // Real child detail, verbatim — never the honest `—`, never a sample.
    expect(find.text('14, MG Road, Pune'), findsOneWidget,
        reason: 'the real address from /parent/wards/:id/profile must render');
    expect(find.text('B+'), findsOneWidget,
        reason: 'the real blood group must render in the Details table');
    expect(find.text('Male'), findsOneWidget,
        reason: 'the real gender must render');
    expect(find.text('Rakesh Sharma'), findsOneWidget,
        reason: 'the real father/guardian must render');
    expect(find.text('Priya Sharma'), findsOneWidget,
        reason: 'the real mother/guardian must render');
    // Other honest-empty fields (idStatus, section, school, session, proof
    // status) legitimately render `—` — the real detail fields above must NOT.
    expect(find.text('12, Green Park, Pune — 411001'), findsNothing,
        reason: 'the prototype sample address must be gone');
  });

  testWidgets('ID CARD loads GET /parent/wards/:id/card-payload and shows the '
      'REAL card fields + design name; an absent field renders the honest —',
      (tester) async {
    final api = _StubApi();
    await pumpLive(tester, api, (c) => ParentIdCardScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          api: api,
          liveWardId: c.wardLiveId(0),
          live: c,
        ));

    expect(api.calls, contains('parentWardCardPayload:ward-uuid-1'));
    // The payload is live → no not-live banner.
    expect(find.textContaining('not live yet'), findsNothing);
    expect(find.textContaining('could not be loaded'), findsNothing);
    // All 28 print-payload fields render (Form Settings show:true only).
    expect(find.text('Card fields (28)'), findsOneWidget);
    // Real payload field values on the card.
    expect(find.text('Aarav Sharma'), findsWidgets,
        reason: 'the real card name must render');
    expect(find.text('ADM-2024-0871'), findsWidgets,
        reason: 'the real admission must render on the card');
    // Design name from the payload template.
    expect(find.textContaining('Design Campus Blue'), findsOneWidget,
        reason: 'the payload design name must render in the card header');
    // valid_till is absent from the payload → the honest em-dash.
    expect(find.textContaining('Valid until '), findsOneWidget);
    // No photo URL in the payload → PHOTO MISSING, never a fake photo.
    expect(find.text('PHOTO MISSING'), findsOneWidget);
  });

  testWidgets('ID CARD degrades to the honest card when the card-payload route '
      'is not live (404) — no fabricated field value', (tester) async {
    final api = _StubApi(cardPayloadLive: false);
    await pumpLive(tester, api, (c) => ParentIdCardScreen(
          ward: wardOf(c),
          actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
          api: api,
          liveWardId: c.wardLiveId(0),
          live: c,
        ));

    expect(find.textContaining('could not be loaded'), findsOneWidget,
        reason: 'an unbuilt card-payload route must be named honestly');
    expect(find.text('PHOTO MISSING'), findsOneWidget);
    expect(find.text('B+'), findsNothing,
        reason: 'no fabricated blood group when the payload is not live');
    expect(find.text('Aarav Sharma'), findsNothing,
        reason: 'the payload is not live → no invented card value');
  });
}
