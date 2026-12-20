import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_data.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_live_screens.dart';
import 'package:edumid_app/parent/parent_screens.dart';
import 'package:edumid_app/principal/principal_widgets.dart';

/// Wiring guards for the PARENT writes that were honest-blocked and are now
/// backed by REAL routes (backend commit 9021d37, migration 0076):
///
///   POST /parent/verify                       -> [Api.parentVerify]
///   GET  /parent/wards/:id/verification       -> [Api.parentVerification]
///   POST /notifications/mark-all-read         -> [Api.notificationsMarkAllRead]
///
/// Three properties are asserted:
///   1. the verify screen POSTs on "Approve details", then RE-READS the
///      verification state and names the server-recorded time;
///   2. mark-all-read shows the server's `updated:N` honestly, including 0;
///   3. the wire body is **snake_case `student_id`** (camelCase is a 400 on the
///      live DTO: "property studentId should not exist") and a 400 surfaces as
///      a failure, never as a fake success.
class _StubApi implements Api {
  _StubApi({this.markAllUpdated = 0, this.verifyFails = false});

  final int markAllUpdated;
  final bool verifyFails;
  final List<String> calls = [];
  Map<String, dynamic>? _verif;
  bool markedAll = false;

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Rakesh Realname',
          'email': 'rakesh.real@gvps.edu',
          'phone': '+91 98123 45543',
          'role': 'parent',
        }
      };

  @override
  Future<Map<String, dynamic>> parentVerification(String wardId) async {
    calls.add('parentVerification:$wardId');
    return _verif ??
        {
          'verified': false,
          'studentId': wardId,
          'verifiedAt': null,
          'by': null,
          'proofVersion': null,
          'fields': <dynamic>[],
          'note': null,
        };
  }

  @override
  Future<Map<String, dynamic>> parentVerify(String studentId,
      {List<String>? fields, String? note}) async {
    calls.add('parentVerify:$studentId');
    if (verifyFails) {
      throw Exception(
          'parent/verify 400 [property studentId should not exist]');
    }
    const at = '2026-12-20T10:15:00Z';
    _verif = {
      'verified': true,
      'studentId': studentId,
      'verifiedAt': at,
      'by': {'id': 'u-1', 'fullName': 'Rakesh Realname'},
      'proofVersion': 2,
      'fields': <dynamic>[],
      'note': null,
    };
    return {'verified': true, 'studentId': studentId, 'verifiedAt': at};
  }

  @override
  Future<Map<String, dynamic>> notifications() async {
    calls.add('notifications');
    return {
      'unread': markedAll ? 0 : 2,
      'notifications': [
        {
          'id': 'n1',
          'event_key': 'idcard_printed',
          'title': 'ID card printed',
          'body': 'Aarav’s card is ready for collection',
          'status': 'sent',
          'read_at': markedAll ? '2026-12-20T10:20:00Z' : null,
          'created_at': '2026-12-19T09:00:00Z',
        },
        {
          'id': 'n2',
          'event_key': 'bus_update',
          'title': 'Bus delayed',
          'body': 'Route 7 is running 10 minutes late',
          'status': 'sent',
          'read_at': markedAll ? '2026-12-20T10:20:00Z' : null,
          'created_at': '2026-12-19T10:00:00Z',
        },
      ],
    };
  }

  @override
  Future<int> notificationsMarkAllRead() async {
    calls.add('notificationsMarkAllRead');
    if (markAllUpdated > 0) markedAll = true;
    return markAllUpdated;
  }

  @override
  Future<List<dynamic>> notificationPreferences() async {
    calls.add('notificationPreferences');
    return <dynamic>[];
  }

  @override
  Future<void> setNotificationPreference(
      String eventKey, String channel, bool enabled,
      {bool? whatsappConsent}) async {
    calls.add('setNotificationPreference:$eventKey:$channel:$enabled');
  }
}

const String _wardId = '62e0830b-7494-40aa-b05e-d17d1bf98d22';

Map<String, dynamic> _rawWard() => {
      'id': _wardId,
      'full_name': 'Aarav Sharma',
      'class_name': 'Class 10-A',
      'admission_no': 'DEMOADM001',
      'roll_no': '10A-23',
      'status': 'active',
    };

/// A controller with NO load() — the verify screen's own reads are the only
/// calls under test (the shell's reads are covered by parent_wiring_test.dart).
ParWard _wardFor(Api api) {
  final c = ParLiveController(api);
  addTearDown(c.dispose);
  return liveParWard(c, _rawWard());
}

Future<void> _pump(WidgetTester tester, Widget child) async {
  tester.view.physicalSize = const Size(1080, 2400);
  tester.view.devicePixelRatio = 1.0;
  addTearDown(tester.view.reset);
  await tester.pumpWidget(MaterialApp(home: Scaffold(body: child)));
  await tester.pumpAndSettle();
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  group('POST /parent/verify', () {
    testWidgets('Approve details POSTs, refreshes the GET, and names the '
        'server-recorded time', (tester) async {
      final api = _StubApi();
      await _pump(
          tester,
          ParentVerifyScreen(
            ward: _wardFor(api),
            actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
            live: ParLiveController(api),
            api: api,
          ));

      // The honest pre-state came from GET /parent/wards/:id/verification.
      expect(api.calls, contains('parentVerification:$_wardId'));
      expect(find.text('Not confirmed'), findsOneWidget);
      expect(find.text('Approve details'), findsOneWidget);

      await tester.tap(find.text('Approve details'));
      await tester.pumpAndSettle();

      // Real POST with the ward's UUID, then a RE-READ of the state.
      expect(api.calls, contains('parentVerify:$_wardId'));
      expect(
          api.calls.where((c) => c == 'parentVerification:$_wardId').length, 2,
          reason: 'the screen must refresh the verification state after the POST');
      // Honest confirmation snackbar with the server time.
      expect(find.textContaining('Details confirmed — recorded at'), findsOneWidget);
      // The pill/switch now reflect the server row.
      expect(find.text('Confirmed'), findsWidgets);
      expect(find.textContaining('recorded at 20 Dec 2026'), findsWidgets);
    });

    testWidgets('a 400 (camelCase/unknown property) surfaces as a failure — '
        'never a fake success', (tester) async {
      final api = _StubApi(verifyFails: true);
      await _pump(
          tester,
          ParentVerifyScreen(
            ward: _wardFor(api),
            actions: const ParentActions(onNav: _noop, onBlocked: _noop2),
            live: ParLiveController(api),
            api: api,
          ));

      await tester.tap(find.text('Approve details'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Confirmation was NOT recorded'), findsOneWidget);
      expect(find.textContaining('Details confirmed'), findsNothing);
      expect(find.text('Not confirmed'), findsOneWidget,
          reason: 'a failed POST must not flip the state to Confirmed');
    });

    test('the wire body is snake_case student_id (camelCase is a live 400)',
        () async {
      // The test binding installs an HttpOverrides that answers 400 for every
      // request; this case needs a real loopback socket, so clear it (same
      // pattern as student_parity_test.dart).
      final saved = HttpOverrides.current;
      HttpOverrides.global = null;
      addTearDown(() => HttpOverrides.global = saved);
      final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      addTearDown(() => server.close(force: true));
      final bodies = <String>[];
      var bad = false;
      server.listen((req) async {
        bodies.add(await utf8.decoder.bind(req).join());
        req.response.headers.contentType = ContentType.json;
        if (bad) {
          req.response.statusCode = 400;
          req.response.write(jsonEncode({
            'statusCode': 400,
            'message': ['property studentId should not exist'],
            'error': 'Bad Request',
          }));
        } else {
          req.response.statusCode = 201;
          req.response.write(jsonEncode({
            'data': {
              'id': 'pv-1',
              'studentId': _wardId,
              'verified': true,
              'verifiedAt': '2026-12-20T10:15:00Z',
              'by': {'id': 'u-1', 'fullName': 'Rakesh Realname'},
              'proofVersion': 2,
              'fields': <dynamic>[],
              'note': null,
            }
          }));
        }
        await req.response.close();
      });

      final api = Api(baseUrl: 'http://127.0.0.1:${server.port}/api/v1');
      final ok = await api.parentVerify(_wardId);
      expect(ok['verified'], isTrue);
      final body = jsonDecode(bodies.last) as Map<String, dynamic>;
      expect(body['student_id'], _wardId);
      expect(body.containsKey('studentId'), isFalse,
          reason: 'camelCase is rejected by the live DTO with a 400');

      bad = true;
      await expectLater(
          api.parentVerify(_wardId),
          throwsA(predicate((e) =>
              '$e'.contains('400') && '$e'.contains('should not exist'))));
    });
  });

  group('POST /notifications/mark-all-read', () {
    testWidgets('{updated:3} marks every row read and reports the count',
        (tester) async {
      final api = _StubApi(markAllUpdated: 3);
      await _pump(
          tester,
          ParentNotificationsLiveScreen(api: api, onBlocked: _noop2));

      expect(api.calls, contains('notifications'));
      expect(find.text('2 unread'), findsOneWidget);

      await tester.tap(find.text('Mark all read'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('notificationsMarkAllRead'));
      expect(find.text('3 notifications marked read.'), findsOneWidget);
      expect(find.text('All read'), findsOneWidget,
          reason: 'the inbox is re-read after the bulk write');
      expect(
          api.calls.where((c) => c == 'notifications').length, 2,
          reason: 'the list must be refreshed from the server after marking');
    });

    testWidgets('{updated:0} is shown honestly as "no unread"', (tester) async {
      final api = _StubApi(markAllUpdated: 0);
      await _pump(
          tester,
          ParentNotificationsLiveScreen(api: api, onBlocked: _noop2));

      await tester.tap(find.text('Mark all read'));
      await tester.pumpAndSettle();

      expect(api.calls, contains('notificationsMarkAllRead'));
      expect(find.text('No unread notifications — nothing to mark.'),
          findsOneWidget);
      expect(find.textContaining('0 notification'), findsNothing);
    });
  });

  group('POST /notifications/preferences', () {
    testWidgets('a toggle sends the REAL seeded event_key, never the '
        'category name (a category name is a live 404 EVENT_NOT_FOUND)',
        (tester) async {
      final api = _StubApi();
      await _pump(tester, NotificationPrefsScreen(api: api));

      expect(api.calls, contains('notificationPreferences'));
      // The approval card's email switch.
      await tester.tap(find.widgetWithText(SwitchListTile, 'email').first);
      await tester.pumpAndSettle();

      expect(
          api.calls,
          contains('setNotificationPreference:approval.granted:email:false'),
          reason: 'the seeded event_key must be sent, not "approval"');
      expect(api.calls.where((c) => c.contains(':approval:')).isEmpty, isTrue);
    });
  });
}

void _noop(String a) {}
void _noop2(String a, String b) {}
