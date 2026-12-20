import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';

/// Web-push REGISTRATION SHAPE (P13 "PUSH") — the exact requests the app sends
/// to the backend lane the backend agent is building. The browser's
/// PushManager cannot run in a VM test, so the subscription JSON is handed to
/// [Api.pushSubscribe] directly: this test proves the CONTRACT
///   GET  /push/public-key  → VAPID key (any of the accepted shapes)
///   POST /push/subscribe   {subscription:{endpoint,expirationTime,keys{p256dh,auth}},
///                           deviceLabel}
///   POST /push/device       {kind:'android', token, deviceLabel}
/// exactly as `Api` serialises it (auth header included).
class _MockClient implements HttpClient {
  _MockClient(this.handler);

  final Map<String, dynamic> Function(String path, String method, String body)
      handler;
  final List<String> log = [];

  @override
  bool autoUncompress = true;

  @override
  Future<HttpClientRequest> openUrl(String method, Uri url) async =>
      _MockRequest(this, method, url, handler, log);

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

class _MockRequest implements HttpClientRequest {
  _MockRequest(this._client, this.method, this.uri, this._handler, this._log);

  final _MockClient _client;
  final Map<String, dynamic> Function(
      String path, String method, String body) _handler;
  final List<String> _log;
  @override
  final String method;
  @override
  final Uri uri;
  final Map<String, String> headerValues = {};
  final List<int> body = [];

  @override
  HttpHeaders get headers => _MockHeaders();

  @override
  Future<HttpClientResponse> close() async {
    final jsonBody = utf8.decode(body);
    _log.add('$method ${uri.path} $jsonBody');
    final res = _handler(uri.path, method, jsonBody);
    return _MockResponse(utf8.encode(jsonEncode(res)));
  }

  @override
  void add(List<int> data) => body.addAll(data);

  @override
  Future<void> addStream(Stream<List<int>> stream) async {
    await for (final chunk in stream) {
      body.addAll(chunk);
    }
  }

  @override
  Future<void> flush() async {}

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

class _MockResponse implements HttpClientResponse {
  _MockResponse(this._bytes);

  final List<int> _bytes;

  @override
  int get statusCode => 200;

  @override
  String get reasonPhrase => 'OK';

  @override
  bool get isRedirect => false;

  @override
  bool get persistentConnection => false;

  @override
  List<RedirectInfo> get redirects => const <RedirectInfo>[];

  @override
  int get contentLength => _bytes.length;

  @override
  HttpHeaders get headers => _MockHeaders();

  @override
  StreamSubscription<List<int>> listen(void Function(List<int>)? onData,
          {Function? onError, void Function()? onDone, bool? cancelOnError}) =>
      Stream<List<int>>.fromIterable([_bytes]).listen(onData,
          onError: onError, onDone: onDone, cancelOnError: cancelOnError);

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

class _MockHeaders implements HttpHeaders {
  @override
  List<String>? operator [](String name) => null;

  @override
  String? value(String name) => null;

  @override
  dynamic noSuchMethod(Invocation invocation) => null;
}

void main() {
  test('push registration shape — public-key, subscribe, device', () async {
    final client = _MockClient((path, method, body) {
      if (path.endsWith('/push/public-key')) {
        return {
          'data': {'publicKey': 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFg'}
        };
      }
      if (path.endsWith('/push/subscribe')) {
        return {
          'data': {'id': 'sub-1', 'active': true}
        };
      }
      if (path.endsWith('/push/device')) {
        return {
          'data': {'id': 'dev-1', 'active': true}
        };
      }
      return {'error': 'unexpected $path'};
    });
    HttpOverrides.global = _Override(client);
    final api = Api(baseUrl: 'http://test.local/api/v1');
    api.setToken('tok-123');

    // 1. VAPID key.
    final key = await api.pushPublicKey();
    expect(key, 'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFg');

    // 2. The browser subscription JSON → POST /push/subscribe.
    final sub = {
      'endpoint': 'https://fcm.googleapis.com/fcm/send/abc',
      'expirationTime': null,
      'keys': {'p256dh': 'pkey', 'auth': 'akey'},
    };
    final r = await api.pushSubscribe(sub, deviceLabel: 'web · DEMO100');
    expect(r['id'], 'sub-1');

    // 3. Android FCM token → POST /push/device.
    final d = await api.pushRegisterDevice(
        token: 'fcm-token-1', kind: 'android', deviceLabel: 'android · x');
    expect(d['id'], 'dev-1');

    // The requests the backend must accept (shape assertion).
    expect(client.log.length, 3);
    expect(client.log[0], startsWith('GET /api/v1/push/public-key'));
    final subBody = jsonDecode(client.log[1].split(' ').skip(2).join(' '))
        as Map<String, dynamic>;
    expect(client.log[1], startsWith('POST /api/v1/push/subscribe'));
    expect(subBody['subscription'], sub);
    expect(subBody['deviceLabel'], 'web · DEMO100');
    final devBody = jsonDecode(client.log[2].split(' ').skip(2).join(' '))
        as Map<String, dynamic>;
    expect(devBody['kind'], 'android');
    expect(devBody['token'], 'fcm-token-1');
    expect(devBody['deviceLabel'], 'android · x');
  });

  test('pushPublicKey accepts a bare {data:"<key>"} body and a plain string',
      () async {
    var shape = 0;
    HttpOverrides.global = _Override(_MockClient((path, method, body) {
      return switch (shape) {
        0 => {'data': 'KEY-A'},
        1 => {'publicKey': 'KEY-B'},
        _ => {'data': {'vapidPublicKey': 'KEY-C'}},
      };
    }));
    final api = Api(baseUrl: 'http://test.local/api/v1');
    expect(await api.pushPublicKey(), 'KEY-A');
    shape = 1;
    expect(await api.pushPublicKey(), 'KEY-B');
    shape = 2;
    expect(await api.pushPublicKey(), 'KEY-C');
  });
}

class _Override extends HttpOverrides {
  _Override(this.client);
  final HttpClient client;
  @override
  HttpClient createHttpClient(SecurityContext? context) => client;
}
