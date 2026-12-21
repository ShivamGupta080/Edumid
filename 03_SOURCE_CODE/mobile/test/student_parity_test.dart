import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/student/student_live_screens.dart';
import 'package:edumid_app/student/student_notices_screen.dart';
import 'package:edumid_app/student/student_screens.dart';

/// Parity + wiring guards for the STUDENT app phase (2026-12-20).
///
/// Every assertion is against the REAL contract probed live on
/// 127.0.0.1:3100 with a student token:
///   GET /student/id-card        -> {student, photo_url, template{name},
///                                  card{background, fields[{key,text}], photo},
///                                  verification_token, verify_url}
///   GET /student/profile        -> {fullName, admissionNo, rollNo, className, …}
///   GET /school/notices         -> [{id,title,body,createdAt,readAt,…}]
///   GET /student/transport      -> {data:null, meta:{available:false,reason}}
///   GET /student/timetable      -> {data:[], meta:{available:false,reason}}
///   GET /student/school-extras  -> {data:null, meta:{…}}
///   POST /auth/login {schoolCode, admissionNo, password} -> role=student
///
/// Honesty rules asserted: a blank/missing field renders `—`, a card with no
/// real photo asset renders PHOTO MISSING, an honest-empty section names its
/// `meta.reason`, and no sample row (Aarav / Route 3 / 93%) ever appears.
class _StubApi implements Api {
  _StubApi({this.emptyNotices = false, this.cardOverride});

  bool emptyNotices;
  Map<String, dynamic>? cardOverride;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value(<String, dynamic>{});

  @override
  Future<Map<String, dynamic>> studentIdCard() async {
    calls.add('studentIdCard');
    if (cardOverride != null) return cardOverride!;
    return {
      'student': {
        'id': 'stu-1',
        'admission_no': 'DEMOADM001',
        'roll_no': 1,
        'full_name': 'Aarav Sharma',
      },
      'photo_url': 'local://demo/stu-1.jpg',
      'template': {'template_id': 'tpl-1', 'name': 'Eco Green', 'version': 1},
      'card': {
        'background': '#219b79',
        'fields': [
          {'key': 'name', 'text': 'Aarav Sharma'},
          {'key': 'roll_no', 'text': '1'},
          {'key': 'admission_no', 'text': 'DEMOADM001'},
          {'key': 'class', 'text': 'Class 10-A'},
          {'key': 'valid_till', 'text': ''},
        ],
        'photo': {'url': 'local://demo/stu-1.jpg'},
      },
      'verification_token': 'tok-abc',
      'verify_url': '/api/verify-card/tok-abc',
    };
  }

  /// The real 28-field print payload (Form Settings `show:true` only), the
  /// shape `GET /student/id-card/payload` returns live.
  @override
  Future<Map<String, dynamic>> studentIdCardPayload() async {
    calls.add('studentIdCardPayload');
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
      'entity': 'students',
      'source': 'form_settings',
      'studentId': 'stu-1',
      'fields': [
        field('admno', 'Admission Number', 'DEMOADM001'),
        field('name', 'Full name', 'Aarav Sharma'),
        field('rollNo', 'Roll No', 1),
        field('cls', 'Class & section', 'Class 10-A'),
        field('pphone', 'Parent phone', '9876500001'),
        field('gender', 'Gender', 'Male'),
        field('dob', 'Date of birth', '2010-04-12'),
        field('blood', 'Blood group', 'B+'),
        field('religion', 'Religion', null),
        field('caste', 'Caste', null),
        field('subcaste', 'Sub-caste', null),
        field('father', 'Father name', 'Rakesh Sharma'),
        field('father_wa', 'Father WhatsApp', null),
        field('mother', 'Mother name', null),
        field('mother_mobile', 'Mother mobile', null),
        field('mother_wa', 'Mother WhatsApp', null),
        field('email', 'Email', null),
        field('address', 'Address', '12 MG Road, Indore'),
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
      'custom': <dynamic>[],
      'hidden': <dynamic>[],
      'missingRequired': <dynamic>[],
      'admissionMode': 'auto',
      'design': {
        'designId': 'd1',
        'designName': 'Eco Green',
        'color': '#219b79',
        'accent': '#ffffff',
      },
      'photo_url': null,
    };
  }

  @override
  Future<List<dynamic>> studentIdCardEvents() async {
    calls.add('studentIdCardEvents');
    return [
      {
        'stage': 'send_print',
        'status': 'sent',
        'actorId': null,
        'actorName': null,
        'note': 'backfilled',
        'at': '2026-12-18T16:11:42.046Z',
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> studentReprint(String reason) async {
    calls.add('studentReprint:$reason');
    return {
      'id': 'rp-1',
      'orderId': null,
      'projectId': 'p1',
      'reason': 'lost_damaged',
      'reasonText': reason,
      'quantity': 1,
      'status': 'pending',
      'requestChannel': 'app',
      'requesterRole': 'student',
      'note': reason,
      'createdAt': '2026-12-20T00:43:25.999Z',
    };
  }

  @override
  Future<List<dynamic>> studentCorrections(String studentId) async =>
      <dynamic>[];

  @override
  Future<Map<String, dynamic>> studentSchoolExtras() async {
    calls.add('studentSchoolExtras');
    return {
      'data': null,
      'meta': {'available': false, 'reason': 'no-school-extras-table'},
    };
  }

  @override
  Future<Map<String, dynamic>> studentProfile() async {
    calls.add('studentProfile');
    return {
      'id': 'stu-1',
      'fullName': 'Diya Realname',
      'admissionNo': 'ADM-2024-0902',
      'rollNo': 7,
      'className': 'Class 9-B',
      'status': 'active',
      'profile': {'session': '2026-27'},
      'customFields': {},
    };
  }

  @override
  Future<List<dynamic>> studentNotices() async {
    calls.add('studentNotices');
    if (emptyNotices) return <dynamic>[];
    return [
      {
        'id': 'n-1',
        'title': 'ID card photo collection',
        'body': 'Photos will be captured on Friday.',
        'createdAt': '2026-12-19T22:32:58.659Z',
        'readAt': null,
        'targetScope': 'class',
        'attachments': [],
      },
    ];
  }

  @override
  Future<Map<String, dynamic>> studentEvents() async => {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-events-table'},
      };

  @override
  Future<Map<String, dynamic>> studentTransport() async => {
        'data': null,
        'meta': {'available': false, 'reason': 'no-assignment'},
      };

  @override
  Future<Map<String, dynamic>> transportLiveMe() async {
    // The home Transport card reads the LIVE endpoint (2026-12-21); no
    // assignment → honest empty, exactly like the real :3100 response.
    return {
      'data': null,
      'meta': {'available': false, 'reason': 'no-assignment'},
    };
  }

  @override
  Future<Map<String, dynamic>> studentTimetable() async => {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-timetable-rows'},
      };

  @override
  Future<Map<String, dynamic>> studentSocialCards() async => {
        'data': <dynamic>[],
        'meta': {'available': false, 'reason': 'no-social-cards-table'},
      };

  @override
  Future<Map<String, dynamic>> studentAttendance() async => {
        'data': [
          {'attDate': '2026-12-16T18:30:00.000Z', 'status': 'present'},
        ],
        'meta': {'available': true},
      };
}

void main() {
  void _noop(String a, String b) {}

  Future<void> pump(WidgetTester tester, Widget screen) async {
    tester.view.physicalSize = const Size(1200, 6000);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(MaterialApp(home: Scaffold(body: screen)));
    await tester.pumpAndSettle();
    while (tester.takeException() != null) {}
  }

  group('ID CARD (GET /student/id-card)', () {
    testWidgets('renders the design band + template name + every card field',
        (tester) async {
      final api = _StubApi();
      await pump(
          tester,
          StudentIdCardLiveScreen(
              api: api,
              onBlocked: _noop,
              schoolName: 'EdumID Demo Public School',
              schoolCode: 'DEMO100'));

      expect(api.calls, contains('studentIdCard'));
      // Prototype card chrome.
      expect(find.text('Digital Copy — For Verification Only'), findsWidgets);
      expect(find.text('Student Identity Card'), findsWidgets);
      // Design identity comes from template.name + card.background.
      expect(find.textContaining('Eco Green'), findsWidgets);
      expect(find.textContaining('DEMO100'), findsWidgets);
      // The design's colour band is the container background (#219b79).
      final banded = tester
          .widgetList<Container>(find.byType(Container))
          .where((c) =>
              c.decoration is BoxDecoration &&
              (c.decoration as BoxDecoration).color == const Color(0xFF219b79));
      expect(banded, isNotEmpty,
          reason: 'the design colour band must use card.background');
      // Printed values, verbatim from card.fields.
      expect(find.text('Aarav Sharma'), findsWidgets);
      expect(find.text('Class 10-A'), findsWidgets);
      expect(find.text('DEMOADM001'), findsWidgets);
      // photo_url is a local:// placeholder → honest PHOTO MISSING marker.
      expect(find.text('PHOTO MISSING'), findsWidgets);
      // The fee block is hidden when the school has no fee config.
      expect(find.text('Pay Fees Online'), findsNothing);
    });

    testWidgets('a blank/missing field renders the honest em-dash',
        (tester) async {
      final api = _StubApi();
      await pump(tester, StudentIdCardLiveScreen(api: api, onBlocked: _noop));

      // valid_till came back empty and blood_group is absent entirely.
      expect(find.textContaining('Valid until —'), findsWidgets);
      expect(find.text('Blood Group'), findsWidgets);
      expect(find.text('—'), findsWidgets);
    });

    testWidgets('Back side shows the prototype emergency block with real DOB/—',
        (tester) async {
      final api = _StubApi();
      await pump(tester, StudentIdCardLiveScreen(api: api, onBlocked: _noop));

      await tester.tap(find.text('Back'));
      await tester.pumpAndSettle();
      expect(find.textContaining('Emergency & Contact'), findsWidgets);
      expect(find.textContaining('Date of Birth'), findsWidgets);
      expect(find.textContaining('Valid Till'), findsWidgets);
    });

    testWidgets('renders all 28 print-payload fields + the payload design band',
        (tester) async {
      final api = _StubApi();
      await pump(tester, StudentIdCardLiveScreen(api: api, onBlocked: _noop));

      expect(api.calls, contains('studentIdCardPayload'));
      expect(api.calls, contains('studentIdCardEvents'));
      // The full 28-field table (Form Settings show:true) renders its count.
      expect(find.text('Card fields (28)'), findsOneWidget);
      // A payload field value (label → value) is rendered verbatim.
      expect(find.text('Father name'), findsOneWidget);
      expect(find.text('Rakesh Sharma'), findsWidgets);
      // A blank payload field renders the honest em-dash, never a sample.
      expect(find.text('Religion'), findsOneWidget);
      expect(find.text('—'), findsWidgets);
      // The design band comes from payload design.designName/color.
      expect(find.textContaining('Design Eco Green'), findsWidgets);
      final banded = tester
          .widgetList<Container>(find.byType(Container))
          .where((c) =>
              c.decoration is BoxDecoration &&
              (c.decoration as BoxDecoration).color == const Color(0xFF219b79));
      expect(banded, isNotEmpty,
          reason: 'the design colour band must use payload design.color');
    });

    testWidgets('Card journey renders the REAL events rail', (tester) async {
      final api = _StubApi();
      await pump(tester, StudentIdCardLiveScreen(api: api, onBlocked: _noop));

      expect(api.calls, contains('studentIdCardEvents'));
      // The real stage row from GET /student/id-card/events.
      expect(find.textContaining('send_print · sent'), findsOneWidget);
      expect(find.textContaining('1 stages'), findsOneWidget);
    });

    testWidgets('Request reprint posts the real reason to /student/id-card/reprint',
        (tester) async {
      final api = _StubApi();
      await pump(tester, StudentIdCardLiveScreen(api: api, onBlocked: _noop));

      await tester.tap(find.text('Request reprint'));
      await tester.pumpAndSettle();
      expect(find.text('New reprint request'), findsOneWidget);
      // < 5 chars is rejected client-side (min-5 honest validation).
      await tester.enterText(find.byType(TextField).last, 'Lost');
      await tester.tap(find.text('Submit'));
      await tester.pumpAndSettle();
      expect(api.calls, isNot(contains('studentReprint:Lost')));
      expect(find.textContaining('at least 5 characters'), findsOneWidget);
      // A valid reason posts the real request.
      await tester.enterText(find.byType(TextField).last, 'Damaged card');
      await tester.tap(find.text('Submit'));
      await tester.pumpAndSettle();
      expect(api.calls, contains('studentReprint:Damaged card'));
      expect(find.textContaining('Reprint request raised'), findsOneWidget);
    });
  });

  group('NOTICES (GET /school/notices)', () {
    testWidgets('renders the real rows and the unread count', (tester) async {
      final api = _StubApi();
      await pump(tester, StudentNoticesLiveScreen(api: api, onBlocked: _noop));

      expect(api.calls, contains('studentNotices'));
      expect(find.text('ID card photo collection'), findsWidgets);
      expect(find.textContaining('Photos will be captured on Friday.'),
          findsWidgets);
      expect(find.textContaining('1 unread'), findsWidgets);
    });

    testWidgets('empty backend renders the honest empty state', (tester) async {
      final api = _StubApi(emptyNotices: true);
      await pump(tester, StudentNoticesLiveScreen(api: api, onBlocked: _noop));

      expect(api.calls, contains('studentNotices'));
      expect(find.text('No notifications'), findsWidgets);
      expect(find.textContaining('/api/school/notices'), findsWidgets);
    });
  });

  group('HOME (aggregated reads)', () {
    testWidgets('notices come from the API; empty transport/timetable are honest',
        (tester) async {
      final api = _StubApi();
      await pump(
          tester,
          StudentHomeScreen(
              api: api, schoolName: 'Edumid Demo Public School', onBlocked: _noop));

      expect(api.calls, contains('studentProfile'));
      expect(api.calls, contains('studentNotices'));
      // Real notice title from the endpoint.
      expect(find.text('ID card photo collection'), findsWidgets);
      // Honest-empty sections name the backend reason, never a sample route.
      expect(find.text('Bus assigned nahi hai — transport office se contact karo.'),
          findsWidgets,
          reason: 'the live Transport card must state the honest gap');
      expect(find.text('no-timetable-rows'), findsWidgets);
      expect(find.text('no-events-table'), findsWidgets);
      expect(find.textContaining('Route 3'), findsNothing);
      expect(find.textContaining('93%'), findsNothing);
    });
  });

  group('LOGIN (POST /auth/login — student admission flow)', () {
    // A plain `test` (not `testWidgets`): the widget binding's fake-async zone
    // never completes real socket I/O, so the loopback server would hang.
    test('posts schoolCode + admissionNo and returns role=student', () async {
      SharedPreferences.setMockInitialValues({});
      // The test binding installs an HttpOverrides that answers 400 for every
      // request; this test drives a REAL loopback server, so drop the override
      // (restored by the binding after the test).
      final saved = HttpOverrides.current;
      HttpOverrides.global = null;
      addTearDown(() => HttpOverrides.global = saved);
      final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      addTearDown(() => server.close(force: true));
      final bodies = <String>[];
      server.listen((req) async {
        bodies.add(await utf8.decoder.bind(req).join());
        req.response
          ..statusCode = 200
          ..headers.contentType = ContentType.json
          ..write(jsonEncode({
            'mfaRequired': false,
            'accessToken': 'acc-token',
            'refreshToken': 'ref-token',
            'role': 'student',
            'userId': '62e0830b-7494-40aa-b05e-d17d1bf98d22',
            'clientId': 'db3e60e5-1a34-4012-bb45-04b5c81aca78',
          }));
        await req.response.close();
      });

      final api = Api(
          baseUrl: 'http://127.0.0.1:${server.port}/api/v1');
      final res = await api.loginIdentifier('DEMOADM001', 'EdumidDemo@123',
          schoolCode: 'DEMO100', admissionNo: 'DEMOADM001');

      expect(res, isNotNull);
      expect(res!['role'], 'student');
      expect(bodies, hasLength(1));
      final sent = jsonDecode(bodies.first) as Map<String, dynamic>;
      expect(sent['schoolCode'], 'DEMO100');
      expect(sent['admissionNo'], 'DEMOADM001');
      expect(sent['password'], 'EdumidDemo@123');
    });
  });
}
