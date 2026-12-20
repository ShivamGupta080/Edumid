import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/push/push_alerts.dart';
import 'package:edumid_app/push/push_auto.dart';
import 'package:edumid_app/student/student_app.dart';
import 'package:edumid_app/teacher/teacher_app.dart';

/// P13 "PUSH" — AUTOMATIC device registration (the root-cause fix).
///
/// Root cause proven against the live DB: `push_subscriptions` had ZERO rows, so
/// the backend fan-out (`SELECT u.id FROM users WHERE client_id=$1` → send to
/// every subscription) had nothing to send to. The token was only registered on
/// a MANUAL "Enable call alerts" tap, and the teacher + student apps had no push
/// code at all.
///
/// These tests prove, with a fake [Api] that records the calls, that the device
/// registers by itself after login in ALL THREE role apps — parent, teacher and
/// student — through `POST /push/device` (Android) and `POST /push/subscribe`
/// (web). A failing registration must never throw.
class _RecordingApi implements Api {
  _RecordingApi({this.failDevice = false});

  final bool failDevice;
  final List<String> calls = [];
  final List<Map<String, dynamic>> deviceBodies = [];
  final List<Map<String, dynamic>> subBodies = [];

  @override
  dynamic noSuchMethod(Invocation invocation) =>
      Future<Map<String, dynamic>>.value({});

  @override
  Future<Map<String, dynamic>> pushRegisterDevice({
    required String token,
    String kind = 'android',
    String? deviceLabel,
  }) async {
    calls.add('pushRegisterDevice');
    deviceBodies.add(
        {'token': token, 'kind': kind, 'deviceLabel': deviceLabel ?? ''});
    if (failDevice) throw Exception('push/device 500');
    return {
      'data': {'id': 'dev-1', 'active': true}
    };
  }

  @override
  Future<Map<String, dynamic>> pushSubscribe(
    Map<String, dynamic> subscription, {
    String? deviceLabel,
  }) async {
    calls.add('pushSubscribe');
    subBodies.add(
        {'subscription': subscription, 'deviceLabel': deviceLabel ?? ''});
    return {
      'data': {'id': 'sub-1', 'active': true}
    };
  }

  @override
  Future<Map<String, dynamic>> notifications() async => {'unread': 0};
}

const _webSubscription = {
  'endpoint': 'https://fcm.googleapis.com/fcm/send/abc',
  'expirationTime': null,
  'keys': {'p256dh': 'pkey', 'auth': 'akey'},
};

void _androidLane(String token) {
  PushAuto.androidTokenSource = () async =>
      PushDeviceRegistration(token: token, deviceLabel: 'android · test');
}

void _webLane() {
  PushAuto.webSubscriptionSource = (Api api) async => _webSubscription;
  PushAuto.webDeviceLabel = () => 'web · test';
}

void main() {
  setUp(PushAuto.resetForTest);
  tearDown(PushAuto.resetForTest);

  group('PushAuto (unit) — the registration call itself', () {
    test('android lane → POST /push/device with the FCM token', () async {
      _androidLane('fcm-token-1');
      final api = _RecordingApi();
      final out = await PushAuto.register(api);
      expect(out.state, PushAutoState.registered);
      expect(api.calls, ['pushRegisterDevice']);
      expect(api.deviceBodies.single['token'], 'fcm-token-1');
      expect(api.deviceBodies.single['kind'], 'android');
      expect(api.deviceBodies.single['deviceLabel'], 'android · test');
    });

    test('web lane → POST /push/subscribe with the browser subscription',
        () async {
      _webLane();
      final api = _RecordingApi();
      final out = await PushAuto.register(api);
      expect(out.state, PushAutoState.registered);
      expect(api.calls, ['pushSubscribe']);
      expect(api.subBodies.single['subscription'], _webSubscription);
      expect(api.subBodies.single['deviceLabel'], 'web · test');
    });

    test('a browser that cannot subscribe (LAN http / no permission) → skipped, '
        'no request', () async {
      PushAuto.webSubscriptionSource = (Api api) async => null;
      final api = _RecordingApi();
      final out = await PushAuto.register(api);
      expect(out.state, PushAutoState.skipped);
      expect(api.calls, isEmpty);
    });

    test('a build with no push lane → skipped, no request', () async {
      final api = _RecordingApi();
      final out = await PushAuto.register(api);
      expect(out.state, PushAutoState.skipped);
      expect(api.calls, isEmpty);
    });

    test('a failing registration never throws — it reports failed', () async {
      _androidLane('fcm-token-2');
      final api = _RecordingApi(failDevice: true);
      final out = await PushAuto.register(api); // must not throw
      expect(out.state, PushAutoState.failed);
      expect(api.calls, ['pushRegisterDevice']);
    });
  });

  group('after login the shell registers the device by itself', () {
    testWidgets('TEACHER app → pushRegisterDevice on mount', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      _androidLane('fcm-teacher');
      final api = _RecordingApi();
      await tester.pumpWidget(MaterialApp(home: TeacherApp(api: api)));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.contains('pushRegisterDevice'), isTrue,
          reason: 'teacher shell must register its FCM token after login');
      expect(api.deviceBodies.first['token'], 'fcm-teacher');
    });

    testWidgets('STUDENT app → pushRegisterDevice on mount', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      _androidLane('fcm-student');
      final api = _RecordingApi();
      await tester.pumpWidget(MaterialApp(home: StudentApp(api: api)));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.contains('pushRegisterDevice'), isTrue,
          reason: 'student app must register its FCM token after login');
      expect(api.deviceBodies.first['token'], 'fcm-student');
    });

    testWidgets('PARENT app → pushRegisterDevice on mount', (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      _androidLane('fcm-parent');
      final api = _RecordingApi();
      await tester.pumpWidget(MaterialApp(
        home: ParentApp(
          api: api,
          pushStatus: ({String school = ''}) => const PushAlertsStatus.off(),
        ),
      ));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.contains('pushRegisterDevice'), isTrue,
          reason: 'parent app must register its FCM token after login');
      expect(api.deviceBodies.first['token'], 'fcm-parent');
    });

    testWidgets('WEB shell → pushSubscribe on mount (secure context + granted)',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      _webLane();
      final api = _RecordingApi();
      await tester.pumpWidget(MaterialApp(home: StudentApp(api: api)));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.contains('pushSubscribe'), isTrue,
          reason: 'web build must subscribe the browser after login');
      expect(api.subBodies.first['subscription'], _webSubscription);
    });

    testWidgets('app resume re-registers (idempotent, backend upserts)',
        (tester) async {
      tester.view.physicalSize = const Size(1080, 2400);
      tester.view.devicePixelRatio = 1.0;
      addTearDown(tester.view.reset);
      _androidLane('fcm-resume');
      final api = _RecordingApi();
      await tester.pumpWidget(MaterialApp(home: TeacherApp(api: api)));
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.length, 1);
      // inactive → resumed is a real app-resume transition.
      tester.binding
          .handleAppLifecycleStateChanged(AppLifecycleState.inactive);
      tester.binding
          .handleAppLifecycleStateChanged(AppLifecycleState.resumed);
      await tester.pumpAndSettle();
      while (tester.takeException() != null) {}
      expect(api.calls.length, greaterThanOrEqualTo(2),
          reason: 'a resume must re-register the same token (safe upsert)');
    });
  });
}
