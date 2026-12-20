import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_incoming_call.dart';

/// Parent app — "INCOMING CALL" screen for voice-call notices.
///
/// Contract under test (prototype `principal_app_prototype.html` QA_callPreview
/// :9363-9380 + CSS .call-mock/.cm-*; live backend :3100):
///   • the prompt is a normal-call-looking full screen: lock + "EDUMID PARENT
///     APP", "Incoming call", phone avatar, REAL school name, REAL ward ·
///     class, scope chip, clip note, Decline (red) + Accept (green);
///   • the trigger reads GET /parent/notices and rings only the newest UNREAD
///     notice with voiceCallEnabled:true — once per session;
///   • Decline/End → PATCH /school/notices/:id/read + the prompt disappears;
///   • Accept → the clip is fetched and played (mock) or TTS speaks the notice;
///     End call stops the audio;
///   • the clip asset URL is URL-encoded (assetId contains "/").
class _StubApi implements Api {
  _StubApi({this.notices = const [], this.voice = false, this.clip = true});

  final List<Map<String, dynamic>> notices;
  final bool voice;
  final bool clip;
  final List<String> calls = [];
  final List<String> readIds = [];
  final List<String> assetIds = [];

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

  @override
  Future<Map<String, dynamic>> markNoticeRead(String id) async {
    readIds.add(id);
    return {'data': {'id': id, 'readAt': '2026-12-20T10:00:00Z'}};
  }

  @override
  Future<Uint8List> fetchNoticeAssetBytes(String assetId) async {
    assetIds.add(assetId);
    return Uint8List.fromList([1, 2, 3, 4]);
  }
}

Map<String, dynamic> _voiceNotice({
  String id = 'n-voice',
  String createdAt = '2026-12-20T09:00:00Z',
  bool voiceCallEnabled = true,
  bool withClip = true,
  String? readAt,
}) =>
    {
      'id': id,
      'title': 'Annual Sports Day — 24 January',
      'body': 'The annual sports day will be held on 24 January from 8:00 AM.',
      'createdAt': createdAt,
      'targetScope': 'class',
      'attachments': withClip
          ? [
              {
                'name': 'voice-note.m4a',
                'type': 'voice',
                'assetId': 'uploads/abc-123.m4a',
                'durationSec': 12,
              }
            ]
          : <Map<String, dynamic>>[],
      'pushEnabled': true,
      'voiceCallEnabled': voiceCallEnabled,
      if (readAt != null) 'readAt': readAt,
    };

ParentCallNotice _callNotice({bool withClip = true}) =>
    ParentCallNotice.fromJson(_voiceNotice(withClip: withClip));

void main() {
  // ── model / trigger selection ─────────────────────────────────────────────
  group('ParentCallNotice', () {
    test('parses the voice attachment + scope label', () {
      final n = _callNotice();
      expect(n.id, 'n-voice');
      expect(n.voiceCallEnabled, isTrue);
      expect(n.hasClip, isTrue);
      expect(n.clipName, 'voice-note.m4a');
      expect(n.clipAssetId, 'uploads/abc-123.m4a');
      expect(n.clipDurationSec, 12);
      expect(n.scopeLabel, 'Class');
      expect(n.unread, isTrue);
    });

    test('a notice without a voice attachment has no clip', () {
      final n = _callNotice(withClip: false);
      expect(n.hasClip, isFalse);
      expect(n.clipAssetId, isNull);
    });

    test('readAt marks it read', () {
      final n = ParentCallNotice.fromJson(
          _voiceNotice(readAt: '2026-12-20T10:00:00Z'));
      expect(n.unread, isFalse);
    });

    test('newest unread voice notice wins; non-voice and rang ones skipped', () {
      final all = parCallNoticesFrom([
        _voiceNotice(id: 'old', createdAt: '2026-12-01T09:00:00Z'),
        _voiceNotice(id: 'new', createdAt: '2026-12-19T09:00:00Z'),
        _voiceNotice(id: 'silent', voiceCallEnabled: false),
      ]);
      expect(newestVoiceCallNotice(all, <String>{})!.id, 'new');
      expect(newestVoiceCallNotice(all, {'new'})!.id, 'old');
      expect(newestVoiceCallNotice(all, {'new', 'old'}), isNull);
    });

    test('clip mime from the file name (backend serves audio/mp4)', () {
      expect(callClipMime('voice-note.m4a'), 'audio/mp4');
      expect(callClipMime('a.mp3'), 'audio/mpeg');
      expect(callClipMime('a.wav'), 'audio/wav');
    });
  });

  // ── the screen itself ─────────────────────────────────────────────────────
  group('ParentIncomingCallScreen', () {
    late List<String> played;
    late List<String> spoken;
    late List<String> stopped;
    late bool startOk;

    setUp(() {
      played = [];
      spoken = [];
      stopped = [];
      startOk = true;
    });

    Future<bool> start(Uint8List bytes, String mime) async {
      played.add('$mime ${bytes.length}b');
      return startOk;
    }

    void stop() => stopped.add('stop');

    bool speak(String t) {
      spoken.add(t);
      return true;
    }

    Widget host(_StubApi api, ParentCallNotice n, List<String> finished) =>
        MaterialApp(
          home: ParentIncomingCallScreen(
            api: api,
            notice: n,
            schoolName: 'Edumid Demo Public School',
            wardName: 'Aarav Sharma',
            wardClass: 'Class 10-A',
            onFinished: finished.add,
            startAudio: start,
            stopAudio: stop,
            speak: speak,
          ),
        );

    testWidgets('renders the prototype call prompt (name/ward/chip/note/buttons)',
        (tester) async {
      await tester.pumpWidget(host(_StubApi(), _callNotice(), []));

      expect(find.text('EDUMID PARENT APP'), findsOneWidget);
      expect(find.text('Incoming call'), findsOneWidget);
      expect(find.byIcon(Icons.phone), findsNWidgets(2)); // avatar + Accept
      expect(find.text('Edumid Demo Public School'), findsOneWidget);
      expect(find.text('Aarav Sharma · Class 10-A'), findsOneWidget);
      expect(find.text('Notice · Class'), findsOneWidget);
      expect(find.textContaining('playing'), findsOneWidget);
      expect(find.textContaining('voice-note.m4a'), findsOneWidget);
      expect(find.textContaining('12s'), findsOneWidget);
      expect(find.text('Decline'), findsOneWidget);
      expect(find.text('Accept'), findsOneWidget);

      // Prototype colours: .cm-btn.decline #ff8a80 / .cm-btn.accept #7ee2a8.
      final decline = tester.widget<Text>(find.text('Decline'));
      expect(decline.style!.color!.value,
          ParentIncomingCallScreen.declineColor.withOpacity(0.9).value);
      final accept = tester.widget<Text>(find.text('Accept'));
      expect(accept.style!.color!.value,
          ParentIncomingCallScreen.acceptColor.withOpacity(0.9).value);

      // .call-mock gradient linear-gradient(160deg,#0d2b2e,#123c40).
      final deco = tester
          .widgetList<Container>(find.byType(Container))
          .map((c) => c.decoration)
          .whereType<BoxDecoration>()
          .firstWhere((d) => d.gradient is LinearGradient);
      expect((deco.gradient as LinearGradient).colors,
          [const Color(0xFF0D2B2E), const Color(0xFF123C40)]);
    });

    testWidgets('Accept plays the clip; End call stops it', (tester) async {
      final api = _StubApi();
      final finished = <String>[];
      await tester.pumpWidget(host(api, _callNotice(), finished));

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();

      expect(api.assetIds, ['uploads/abc-123.m4a']); // RAW id → Api encodes it
      expect(played, ['audio/mp4 4b']);
      expect(find.text('Playing…'), findsOneWidget);
      expect(find.text('End call'), findsOneWidget);
      expect(find.text('Accept'), findsNothing);

      await tester.tap(find.text('End call'));
      await tester.pumpAndSettle();
      expect(stopped, isNotEmpty);
      expect(finished, ['n-voice']);
      expect(api.readIds, ['n-voice']); // PATCH /school/notices/:id/read
    });

    testWidgets('no clip → TTS reads the notice aloud', (tester) async {
      final api = _StubApi();
      await tester.pumpWidget(
          host(api, _callNotice(withClip: false), <String>[]));
      expect(find.textContaining('reading the notice aloud'), findsOneWidget);

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      expect(spoken.single,
          'Annual Sports Day — 24 January. The annual sports day will be held on 24 January from 8:00 AM.');
      expect(api.assetIds, isEmpty);
      expect(find.text('Playing…'), findsOneWidget);
    });

    testWidgets('playback refused → honest state + the real notice text',
        (tester) async {
      startOk = false;
      final api = _StubApi();
      await tester.pumpWidget(host(api, _callNotice(), <String>[]));

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      expect(find.text('Playback not available on this device'), findsOneWidget);
      expect(find.textContaining('annual sports day'), findsOneWidget);
      expect(find.text('Download clip'), findsOneWidget);
      expect(find.text('Decline'), findsOneWidget); // still dismissable
      expect(find.text('Playing…'), findsNothing);
    });

    testWidgets('Decline → stop + PATCH read + onFinished', (tester) async {
      final api = _StubApi();
      final finished = <String>[];
      await tester.pumpWidget(host(api, _callNotice(), finished));

      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      expect(stopped, isNotEmpty);
      expect(api.readIds, ['n-voice']);
      expect(finished, ['n-voice']);
    });
  });

  // ── the trigger inside the parent shell ───────────────────────────────────
  group('ParentApp trigger', () {
    testWidgets('voiceCallEnabled:true → the call prompt rings on open',
        (tester) async {
      final api = _StubApi(notices: [_voiceNotice()]);
      await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
      await tester.pumpAndSettle();

      expect(api.calls, contains('parentNotices'));
      expect(find.text('Incoming call'), findsOneWidget);
      expect(find.text('Edumid Demo Public School'), findsOneWidget);
      expect(find.text('Aarav Sharma · Class 10-A'), findsOneWidget);

      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      expect(api.readIds, ['n-voice']);
      expect(find.text('Incoming call'), findsNothing); // session-dismissed
      // Home stays usable underneath.
      expect(find.text('EdumID Parent'), findsWidgets);
    });

    testWidgets('voiceCallEnabled:false → no call screen', (tester) async {
      final api =
          _StubApi(notices: [_voiceNotice(voiceCallEnabled: false)]);
      await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
      await tester.pumpAndSettle();

      expect(find.text('Incoming call'), findsNothing);
      expect(find.text('Accept'), findsNothing);
      expect(api.readIds, isEmpty);
    });
  });

  // ── the encoded clip URL (assetId contains "/") ───────────────────────────
  test('fetchNoticeAssetBytes URL-encodes the assetId (no 404 path split)', () async {
    // flutter_test installs an HttpOverrides that answers 400 for every request;
    // clear it so the local server sees the real URL.
    final prev = HttpOverrides.current;
    HttpOverrides.global = null;
    final server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    final paths = <String>[];
    final sub = server.listen((req) async {
      paths.add(req.uri.path);
      req.response.headers.contentType = ContentType.parse('audio/mp4');
      req.response.add([7, 7, 7]);
      await req.response.close();
    });

    final api = Api(baseUrl: 'http://127.0.0.1:${server.port}/api/v1')
      ..setToken('t0k');
    final bytes = await api.fetchNoticeAssetBytes('uploads/abc 123.m4a');
    expect(bytes, [7, 7, 7]);

    // Encoded: "uploads%2Fabc%20123.m4a" is ONE segment. Unencoded it would be
    // two ("uploads", "abc 123.m4a") → the backend answers 404
    // NOTICE_ASSET_NOT_FOUND.
    final uri = Uri.parse('http://x${paths.single}');
    expect(uri.pathSegments.length, 6,
        reason: 'api/v1/school/notices/asset/<encoded assetId>');
    expect(uri.pathSegments.last, 'uploads/abc 123.m4a');

    await sub.cancel();
    await server.close(force: true);
    HttpOverrides.global = prev;
  });
}
