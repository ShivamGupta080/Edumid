// Session-refresh lane (auto-logout fix).
//
// The backend signs a 900-second access token (auth.module.ts:19) and rotates
// the refresh token on every POST /auth/refresh. Before this lane the app only
// refreshed at startup, so every call after 15 minutes returned 401 and the
// user looked logged out. These tests pin the contract:
//   (a) 401 → refresh → retry once → success
//   (b) 401 → refresh 401 → session cleared + onSessionExpired fired
//   (c) concurrent 401s → exactly ONE POST /auth/refresh (rotation-safe)
//   (d) token older than 12 min → proactive refresh BEFORE the call (no 401)
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'package:edumid_app/api.dart';

const _base = 'http://test.local/api/v1';

/// A three-part token carrying a real `exp` claim, so Api's JWT decoder runs.
String _jwt(Duration ttl) {
  String seg(Map<String, dynamic> m) =>
      base64Url.encode(utf8.encode(jsonEncode(m))).replaceAll('=', '');
  final exp = DateTime.now().add(ttl).millisecondsSinceEpoch ~/ 1000;
  return '${seg({'alg': 'HS256', 'typ': 'JWT'})}'
      '.${seg({'sub': 'u1', 'exp': exp})}'
      '.sig';
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues(<String, Object>{}));

  test('(a) 401 → refresh → retry once → success', () async {
    var refreshCalls = 0;
    var teacherCalls = 0;
    final oldAccess = _jwt(const Duration(minutes: 15));
    const freshAccess = 'fresh-access';

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        return http.Response(
            jsonEncode({
              'accessToken': oldAccess,
              'refreshToken': '***',
              'role': 'school_admin',
              'userId': 'u1',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        return http.Response(
            jsonEncode({
              'accessToken': freshAccess,
              'refreshToken': '***',
              'role': 'school_admin',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/school/teachers')) {
        teacherCalls++;
        if (req.headers['Authorization'] == 'Bearer $oldAccess') {
          return http.Response(jsonEncode({'message': 'Unauthorized'}), 401);
        }
        return http.Response(jsonEncode({'data': []}), 200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    expect(await api.login('a@demo.edumid', 'pw'), isNotNull);

    final teachers = await api.schoolTeachers();
    expect(teachers, isEmpty);
    expect(refreshCalls, 1, reason: 'exactly one refresh');
    expect(teacherCalls, 2, reason: 'original + one retry');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('session.refreshToken'), '***',
        reason: 'rotated refresh token persisted');
  });

  test('(b) 401 → refresh 401 → session cleared + login screen hook', () async {
    var refreshCalls = 0;
    var teacherCalls = 0;
    var expiredFired = false;
    final oldAccess = _jwt(const Duration(minutes: 15));

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        return http.Response(
            jsonEncode({
              'accessToken': oldAccess,
              'refreshToken': '***',
              'role': 'school_admin',
              'userId': 'u1',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        return http.Response(
            jsonEncode(
                {'code': 'BAD_REFRESH', 'message': 'Invalid or expired refresh token'}),
            401);
      }
      if (req.url.path.endsWith('/school/teachers')) {
        teacherCalls++;
        return http.Response(jsonEncode({'message': 'Unauthorized'}), 401);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    api.onSessionExpired = () => expiredFired = true;
    await api.login('a@demo.edumid', 'pw');

    await expectLater(api.schoolTeachers(), throwsA(isA<Exception>()));
    expect(refreshCalls, 1);
    expect(teacherCalls, 1, reason: 'no retry when the refresh itself fails');
    expect(expiredFired, isTrue, reason: 'shell told to go to login');
    expect(api.clientId, isNull, reason: 'session cleared');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('session.refreshToken'), isNull);
    expect(await api.restoreSession(), isNull);
  });

  test('(c) concurrent 401s → only one refresh call', () async {
    var refreshCalls = 0;
    final oldAccess = _jwt(const Duration(minutes: 15));

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        return http.Response(
            jsonEncode({
              'accessToken': oldAccess,
              'refreshToken': '***',
              'role': 'school_admin',
              'userId': 'u1',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        // Widen the window so the other requests definitely overlap.
        await Future<void>.delayed(const Duration(milliseconds: 30));
        return http.Response(
            jsonEncode({
              'accessToken': 'fresh-access',
              'refreshToken': '***',
              'role': 'school_admin',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.headers['Authorization'] == 'Bearer $oldAccess') {
        return http.Response(jsonEncode({'message': 'Unauthorized'}), 401);
      }
      return http.Response(jsonEncode({'data': []}), 200);
    });

    final api = Api(baseUrl: _base, client: client);
    await api.login('a@demo.edumid', 'pw');

    final results = await Future.wait([
      api.schoolTeachers(),
      api.schoolStudents(),
      api.schoolNotices(),
    ]);
    for (final r in results) {
      expect(r, isEmpty);
    }
    expect(refreshCalls, 1, reason: 'single-flight — rotation-safe');
  });

  test('(d) token aged past 12 min → proactive refresh before the call',
      () async {
    var refreshCalls = 0;
    var teacherCalls = 0;
    // 2 minutes left = 13 minutes old, inside the proactive window.
    final staleAccess = _jwt(const Duration(minutes: 2));

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/login')) {
        return http.Response(
            jsonEncode({
              'accessToken': staleAccess,
              'refreshToken': '***',
              'role': 'school_admin',
              'userId': 'u1',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        return http.Response(
            jsonEncode({
              'accessToken': 'fresh-access',
              'refreshToken': '***',
              'role': 'school_admin',
              'clientId': 'c1',
            }),
            200);
      }
      if (req.url.path.endsWith('/school/teachers')) {
        teacherCalls++;
        if (req.headers['Authorization'] != 'Bearer fresh-access') {
          return http.Response(jsonEncode({'message': 'Unauthorized'}), 401);
        }
        return http.Response(jsonEncode({'data': []}), 200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    await api.login('a@demo.edumid', 'pw');

    expect(await api.schoolTeachers(), isEmpty);
    expect(refreshCalls, 1, reason: 'refreshed BEFORE the request');
    expect(teacherCalls, 1, reason: 'no 401 round-trip for the UI');
  });
}
