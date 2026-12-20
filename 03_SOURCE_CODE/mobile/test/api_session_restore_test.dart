// Session-restore lane (bug: web reload logged the user out).
//
// Symptom (visual lane, 2026-12-21): after login on the Flutter web build a
// browser reload / hard refresh landed on the login screen, so no logged-in
// screenshot could be taken — student, parent and principal alike.
//
// Root cause pinned live (headless Chrome + CDP, tokens read from the real
// localStorage): boot DID restore the session and DID call POST /auth/refresh,
// which answered 200 — but its `refreshToken` field was the whole
// `{refreshToken, ttlSeconds}` object (backend auth.service.ts destructuring
// bug). `body['refreshToken'] as String?` threw a TypeError, the outer catch
// swallowed it, `_doRefresh` returned false and `refreshSession()` fell back to
// the login screen. The rotated token was never written either.
//
// These tests pin the contract:
//   (a) reload: expired access + valid refresh → refresh → role restored
//   (b) two concurrent reload calls → exactly ONE POST /auth/refresh
//   (c) refresh answers 401 → session cleared + login hook fired
//   (d) the ROTATED refresh token is persisted (next reload stays logged in)
//   (e) backend object shape for `refreshToken` is still accepted (the live
//       regression) and stored as a plain string.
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

  /// Write the same keys the app writes on login (session.* — the storage key
  /// contract for web AND android).
  Future<void> seedSession(String access, String refresh) async {
    final p = await SharedPreferences.getInstance();
    await p.setString('session.accessToken', access);
    await p.setString('session.refreshToken', refresh);
    await p.setString('session.role', 'student');
    await p.setString('session.userId', 'u1');
    await p.setString('session.clientId', 'c1');
  }

  test('(a) reload with an EXPIRED access token + valid refresh → role restored',
      () async {
    // Expired 10 minutes ago — a browser reload carries it in storage.
    await seedSession(_jwt(const Duration(minutes: -10)), 'old-refresh');
    var refreshCalls = 0;
    var logoutCalls = 0;

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        return http.Response(
            jsonEncode({
              'accessToken': _jwt(const Duration(minutes: 15)),
              'refreshToken': 'rotated-refresh',
              'role': 'student',
              'clientId': 'c1',
            }),
            200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    api.onSessionExpired = () => logoutCalls++;

    // Exactly what main.dart does on boot.
    final restored = await api.restoreSession();
    expect(restored, 'student', reason: 'storage keys are readable after reload');
    final fresh = await api.refreshSession();

    expect(fresh, 'student', reason: 'refresh succeeded → land on home, not login');
    expect(refreshCalls, 1);
    expect(logoutCalls, 0, reason: 'a 200 refresh must never log the user out');
    expect(api.clientId, 'c1');
  });

  test('(b) two concurrent reload calls → exactly ONE refresh (single-flight)',
      () async {
    await seedSession(_jwt(const Duration(minutes: -10)), 'old-refresh');
    var refreshCalls = 0;

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) {
        refreshCalls++;
        await Future<void>.delayed(const Duration(milliseconds: 30));
        return http.Response(
            jsonEncode({
              'accessToken': _jwt(const Duration(minutes: 15)),
              'refreshToken': 'rotated-refresh',
              'role': 'student',
              'clientId': 'c1',
            }),
            200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    await api.restoreSession();
    // A reload fires several boot calls at once; both must share one rotation.
    final results = await Future.wait([
      api.refreshSession(),
      api.validateSession(),
    ]);

    expect(results.first, 'student');
    expect(results.last, isTrue);
    expect(refreshCalls, 1,
        reason: 'a second parallel refresh would present a rotated token → 401');
  });

  test('(c) refresh itself answers 401 → session cleared + login hook', () async {
    await seedSession(_jwt(const Duration(minutes: -10)), 'dead-refresh');
    var expiredFired = 0;

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) {
        return http.Response(
            jsonEncode({'code': 'BAD_REFRESH', 'message': 'Invalid refresh'}),
            401);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    api.onSessionExpired = () => expiredFired++;
    await api.restoreSession();
    final fresh = await api.refreshSession();

    expect(fresh, isNull, reason: 'hard-dead session → login screen');
    expect(expiredFired, 1);
    expect(api.clientId, isNull);
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('session.refreshToken'), isNull);
    expect(await api.restoreSession(), isNull, reason: 'nothing left to restore');
  });

  test('(d) the ROTATED refresh token is written back to storage', () async {
    await seedSession(_jwt(const Duration(minutes: -10)), 'old-refresh');

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) {
        return http.Response(
            jsonEncode({
              'accessToken': _jwt(const Duration(minutes: 15)),
              'refreshToken': 'rotated-refresh',
              'role': 'student',
              'clientId': 'c1',
            }),
            200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    await api.restoreSession();
    expect(await api.refreshSession(), 'student');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('session.refreshToken'), 'rotated-refresh',
        reason: 'the old token is revoked server-side after rotation');

    // The next reload must find the NEW token and restore again.
    final next = Api(baseUrl: _base, client: client);
    expect(await next.restoreSession(), 'student');
  });

  test('(e) live regression: refreshToken returned as an OBJECT is accepted',
      () async {
    // Exactly what :3100 answered on 2026-12-21:
    //   {"accessToken":"…","refreshToken":{"refreshToken":"…","ttlSeconds":1209600},…}
    await seedSession(_jwt(const Duration(minutes: -10)), 'old-refresh');

    final client = MockClient((req) async {
      if (req.url.path.endsWith('/auth/refresh')) {
        return http.Response(
            jsonEncode({
              'accessToken': _jwt(const Duration(minutes: 15)),
              'refreshToken': {
                'refreshToken': 'rotated-from-object',
                'ttlSeconds': 1209600,
              },
              'role': 'student',
              'clientId': 'c1',
            }),
            200);
      }
      return http.Response('{}', 404);
    });

    final api = Api(baseUrl: _base, client: client);
    await api.restoreSession();
    expect(await api.refreshSession(), 'student',
        reason: 'an object-shaped refreshToken must not throw/log out');

    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString('session.refreshToken'), 'rotated-from-object',
        reason: 'stored as a plain STRING — the storage contract');
  });
}
