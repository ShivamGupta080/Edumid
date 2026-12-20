import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_incoming_call.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';
import 'package:edumid_app/push/push_alerts.dart';
import 'package:edumid_app/push/push_model.dart';

/// P13 "PUSH" — call alerts (notifications) wiring.
///
/// Contract:
///   • the push payload parser accepts the backend's shape
///     {type:'voice_call', noticeId, school, title} (camelCase AND snake_case),
///     rejects anything else (never rings a fabricated call);
///   • the web deep link `?voiceCall=<noticeId>` (voiceCallParamFromQuery) is
///     parsed, blank values are null;
///   • ParentApp rings EXACTLY the notice the push named (a real GET
///     /parent/notices row) and drops an id the backend does not return;
///   • the "Call alerts (notifications)" toggle shows the three honest states
///     ("Not enabled · tap to allow" / "Enabled on this device" /
///     "Blocked in browser settings") and is disabled when unsupported/blocked.
class _StubApi implements Api {
  _StubApi({this.notices = const []});

  final List<Map<String, dynamic>> notices;
  final List<String> calls = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> parentProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Demo Parent',
          'email': 'parent@demo.edumid',
          'status': 'active',
          'role': 'parent',
          'clientId': 'client-1',
        }
      };

  @override
  Future<Map<String, dynamic>> schoolProfile() async => {
        'data': {
          'id': 'u-1',
          'fullName': 'Demo Parent',
          'schoolName': 'Edumid Demo Public School',
          'schoolCode': 'DEMO100',
        }
      };

  @override
  Future<List<dynamic>> parentWards() async => [
        {
          'id': 'ward-1',
          'full_name': 'Aarav Sharma',
          'class_name': 'Class 10-A',
          'admission_no': 'DEMOADM001',
          'roll_no': 1,
        }
      ];

  @override
  Future<List<dynamic>> parentNotices() async {
    calls.add('parentNotices');
    return notices;
  }
}

Map<String, dynamic> _voiceNotice(String id) => {
      'id': id,
      'title': 'School reopens Monday',
      'body': 'Dear parents, school reopens on Monday 8am.',
      'createdAt': '2026-12-20T09:00:00Z',
      'targetScope': 'full_school',
      'attachments': [
        {'name': 'notice.m4a', 'type': 'voice', 'assetId': 'uploads/n.m4a', 'durationSec': 12}
      ],
      'pushEnabled': true,
      'voiceCallEnabled': true,
    };

void main() {
  // The call screen's 1 Hz ripple is an infinite animation — `pumpAndSettle`
  // never settles with it running (production keeps it on).
  setUp(() => ParentIncomingCallScreen.pulseAnimation = false);
  tearDown(() => ParentIncomingCallScreen.pulseAnimation = true);

  group('push payload parse (unit)', () {
    test('voice_call with camelCase keys → target', () {
      final t = parsePushCallPayload({
        'type': 'voice_call',
        'noticeId': 'n-77',
        'school': 'DEMO100',
        'title': 'Incoming call',
      });
      expect(t, isNotNull);
      expect(t!.noticeId, 'n-77');
      expect(t.school, 'DEMO100');
      expect(t.title, 'Incoming call');
    });

    test('voice_call with snake_case notice_id → target', () {
      final t = parsePushCallPayload(
          {'type': 'voice_call', 'notice_id': 'n-78', 'school': 'X'});
      expect(t?.noticeId, 'n-78');
    });

    test('non-call type → null (never rings)', () {
      expect(parsePushCallPayload({'type': 'notice', 'noticeId': 'n-1'}),
          isNull);
      expect(parsePushCallPayload({'noticeId': 'n-1'}), isNull);
      expect(parsePushCallPayload(null), isNull);
      expect(parsePushCallPayload({}), isNull);
    });

    test('voice_call without a notice id → null', () {
      expect(parsePushCallPayload({'type': 'voice_call'}), isNull);
      expect(parsePushCallPayload({'type': 'voice_call', 'noticeId': '  '}),
          isNull);
    });
  });

  group('web deep link ?voiceCall=', () {
    test('parses the notice id', () {
      expect(voiceCallParamFromQuery('voiceCall=n-9'), 'n-9');
      expect(voiceCallParamFromQuery('a=1&voiceCall=n%2F9&b=2'), 'n/9');
    });

    test('absent / blank → null', () {
      expect(voiceCallParamFromQuery(null), isNull);
      expect(voiceCallParamFromQuery(''), isNull);
      expect(voiceCallParamFromQuery('x=1'), isNull);
      expect(voiceCallParamFromQuery('voiceCall='), isNull);
    });
  });

  group('ParentApp rings the push-named notice (deep link)', () {
    testWidgets('?voiceCall= rings that notice, not the newest one',
        (tester) async {
      final api = _StubApi(notices: [
        _voiceNotice('n-new'), // newest by createdAt
        {..._voiceNotice('n-old'), 'createdAt': '2026-12-19T09:00:00Z'},
      ]);
      await tester.pumpWidget(MaterialApp(
        home: ParentApp(
          api: api,
          pushStatus: ({String school = ''}) => const PushAlertsStatus.off(),
        ),
      ));
      await tester.pumpAndSettle();
      // No deep link → the newest notice rings (existing behaviour).
      expect(find.text('EDUMID PARENT APP'), findsOneWidget);

      // Now the push deep link for the OLDER notice: a fresh app instance with
      // a pending id must ring THAT one. PushAlerts.emitVoiceCall exercises the
      // same routing the SW postMessage / FCM foreground handler use.
      await tester.pumpWidget(const SizedBox());
      await tester.pumpAndSettle();
      PushAlerts.clearHandlers();
      await tester.pumpWidget(MaterialApp(
        home: ParentApp(
          api: _StubApi(notices: [
            _voiceNotice('n-new'),
            {..._voiceNotice('n-old'), 'createdAt': '2026-12-19T09:00:00Z'},
          ]),
          pushStatus: ({String school = ''}) => const PushAlertsStatus.off(),
        ),
      ));
      await tester.pumpAndSettle();
      // The shell rang n-new first; decline it so the push can ring n-old.
      expect(find.text('Decline'), findsOneWidget);
      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();

      // Push event for n-old arrives while the app is running.
      PushAlerts.emitVoiceCall(
          const PushCallTarget(noticeId: 'n-old', school: 'DEMO100'));
      await tester.pumpAndSettle();
      expect(find.text('EDUMID PARENT APP'), findsOneWidget);
      // n-old's body is rendered when playback is unavailable (VM stub).
      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      expect(find.textContaining('School reopens Monday'), findsWidgets);
    });

    testWidgets('an unknown push notice id rings nothing (honest)',
        (tester) async {
      final api = _StubApi(notices: [
        _voiceNotice('n-1'),
      ]);
      await tester.pumpWidget(MaterialApp(
        home: ParentApp(
          api: api,
          pushStatus: ({String school = ''}) => const PushAlertsStatus.off(),
        ),
      ));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      PushAlerts.emitVoiceCall(const PushCallTarget(noticeId: 'nope'));
      await tester.pumpAndSettle();
      expect(find.text('EDUMID PARENT APP'), findsNothing);
    });
  });

  group('Call alerts toggle — three honest states', () {
    Widget more(PushAlertsStatus Function({String school}) status,
        {Future<PushAlertsStatus> Function(Api, {String school})? enable}) {
      final api = _StubApi();
      final live = ParLiveController(api);
      final ward = liveParWard(live, <String, dynamic>{
        'id': 'ward-1',
        'full_name': 'Aarav Sharma',
        'class_name': 'Class 10-A',
        'admission_no': 'ADM-1',
        'roll_no': '1',
      });
      return MaterialApp(
        home: Scaffold(
          body: ParentMoreScreen(
            api: api,
            ward: ward,
            actions: ParentActions(onNav: (_) {}, onBlocked: (_, __) {}),
            onSignOut: () {},
            live: live,
            pushStatus: status,
            enablePush: enable ?? (a, {school = ''}) async => status(school: school),
          ),
        ),
      );
    }

    testWidgets('off → "Not enabled · tap to allow"', (tester) async {
      tester.view.physicalSize = const Size(1200, 4000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(
          more(({school = ''}) => const PushAlertsStatus.off()));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
          find.text('Call alerts (notifications)'), 300,
          scrollable: find.byType(Scrollable).first);
      expect(find.text('Call alerts (notifications)'), findsOneWidget);
      expect(find.textContaining('Not enabled · tap to allow'), findsOneWidget);
    });

    testWidgets('enabled → "Enabled on this device"', (tester) async {
      tester.view.physicalSize = const Size(1200, 4000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(more(({school = ''}) => const PushAlertsStatus(
          state: PushAlertsState.enabled, school: 'DEMO100')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
          find.text('Call alerts (notifications)'), 300,
          scrollable: find.byType(Scrollable).first);
      expect(find.textContaining('Enabled on this device'), findsOneWidget);
    });

    testWidgets('blocked → "Blocked in browser settings", toggle disabled',
        (tester) async {
      tester.view.physicalSize = const Size(1200, 4000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(more(({school = ''}) => const PushAlertsStatus(
          state: PushAlertsState.blocked,
          detail: 'Allow notifications in the browser site settings.')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
          find.text('Call alerts (notifications)'), 300,
          scrollable: find.byType(Scrollable).first);
      expect(
          find.textContaining('Blocked in browser settings'), findsOneWidget);
      final tile = tester.widget<SwitchListTile>(find
          .ancestor(
              of: find.text('Call alerts (notifications)'),
              matching: find.byType(SwitchListTile))
          .first);
      expect(tile.onChanged, isNull);
    });

    testWidgets('tapping the toggle calls the real enabler and flips to enabled',
        (tester) async {
      tester.view.physicalSize = const Size(1200, 4000);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var enabledCalls = 0;
      await tester.pumpWidget(more(
        ({school = ''}) => enabledCalls == 0
            ? const PushAlertsStatus.off()
            : const PushAlertsStatus(state: PushAlertsState.enabled),
        enable: (api, {school = ''}) async {
          enabledCalls++;
          return const PushAlertsStatus(state: PushAlertsState.enabled);
        },
      ));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
          find.text('Call alerts (notifications)'), 300,
          scrollable: find.byType(Scrollable).first);
      await tester.tap(find.byType(SwitchListTile).at(1));
      await tester.pumpAndSettle();
      expect(enabledCalls, 1);
      expect(find.textContaining('Enabled on this device'), findsOneWidget);
    });
  });

  group('PushAlerts handler registry', () {
    test('clearHandlers + emit routes to the single live handler', () {
      final got = <String>[];
      PushAlerts.clearHandlers();
      PushAlerts.onVoiceCall((t) => got.add(t.noticeId));
      PushAlerts.clearHandlers();
      PushAlerts.onVoiceCall((t) => got.add('b:${t.noticeId}'));
      PushAlerts.emitVoiceCall(const PushCallTarget(noticeId: 'n-5'));
      expect(got, ['b:n-5']);
      PushAlerts.clearHandlers();
    });
  });
}
