import 'dart:async';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:edumid_app/api.dart';
import 'package:edumid_app/parent/parent_app.dart';
import 'package:edumid_app/parent/parent_call_audio.dart';
import 'package:edumid_app/parent/parent_incoming_call.dart';
import 'package:edumid_app/parent/parent_live.dart';
import 'package:edumid_app/parent/parent_screens.dart';

/// Parent app — "INCOMING CALL" screen for voice-call notices.
///
/// Contract under test (prototype `principal_app_prototype.html` QA_callPreview
/// :9363-9380 + CSS .call-mock/.cm-*; live backend :3100; owner rulings
/// 2026-12-20):
///   • the prompt is a normal-call-looking full screen: lock + "EDUMID PARENT
///     APP", big school monogram avatar, REAL school name, "Important call from
///     EdumID", the notice title, Decline (red) + Accept (green);
///   • BUG 1 — a 45 s ring timeout closes the screen, records an honest MISSED
///     CALL, stops the ringtone/vibration and never marks the notice read;
///   • BUG 3 — Accept shows the INLINE player (play/pause, progress, duration,
///     "Playing…") instead of only a download; blocked audio says so honestly;
///   • the trigger reads GET /parent/notices and rings only the newest UNREAD
///     notice with voiceCallEnabled:true — once per session;
///   • Decline/End → PATCH /school/notices/:id/read + the prompt disappears;
///   • the clip asset URL is URL-encoded (assetId contains "/").
class _StubApi implements Api {
  _StubApi({this.notices = const [], this.clip = true, this.assetThrows = false});

  final List<Map<String, dynamic>> notices;
  final bool clip;
  final bool assetThrows;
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
    if (assetThrows) throw StateError('asset route failed');
    return Uint8List.fromList([1, 2, 3, 4]);
  }
}

/// Records the ringtone loop + vibration calls.
class _FakeRinger implements CallRinger {
  int starts = 0;
  int stops = 0;
  bool disposed = false;

  @override
  Future<void> start() async => starts++;

  @override
  Future<void> stop() async => stops++;

  @override
  void dispose() => disposed = true;
}

/// Records the clip player calls and reports a controllable honest result.
class _FakePlayer implements CallClipPlayer {
  _FakePlayer({this.ok = true, this.total = const Duration(seconds: 12)});

  bool ok;
  Duration total;
  bool playing = false;
  bool supportsRoute = true;
  Duration _pos = Duration.zero;
  final List<double> volumes = [];
  final List<bool> routes = [];
  final List<Duration> seeks = [];
  int loads = 0;
  int resumes = 0;
  int pauses = 0;

  @override
  Future<bool> load(Uint8List bytes, String mime) async {
    loads++;
    playing = ok;
    if (ok) _pos = Duration.zero;
    return ok;
  }

  @override
  Future<bool> resume() async {
    resumes++;
    playing = ok;
    return ok;
  }

  @override
  Future<void> pause() async {
    pauses++;
    playing = false;
  }

  @override
  Future<void> stop() async => playing = false;

  @override
  Future<void> seek(Duration at) async {
    seeks.add(at);
    _pos = at;
  }

  @override
  Future<void> setVolume(double volume) async => volumes.add(volume);

  @override
  Future<bool> routeToSpeaker(bool speaker) async {
    routes.add(speaker);
    return true;
  }

  @override
  bool get isPlaying => playing;

  @override
  Duration get position => _pos;

  @override
  Duration get duration => total;

  @override
  void dispose() {}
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

/// Test shell: mounts the call screen and removes it when the call ends — the
/// same thing `ParentApp` does in production.
class _CallHost extends StatefulWidget {
  const _CallHost({
    required this.api,
    required this.notice,
    required this.ended,
    required this.ringer,
    required this.player,
    required this.spoken,
    this.timeout = const Duration(seconds: 45),
  });

  final Api api;
  final ParentCallNotice notice;
  final List<String> ended;
  final _FakeRinger ringer;
  final _FakePlayer player;
  final List<String> spoken;
  final Duration timeout;

  @override
  State<_CallHost> createState() => _CallHostState();
}

class _CallHostState extends State<_CallHost> {
  ParentCallNotice? _notice;

  @override
  void initState() {
    super.initState();
    _notice = widget.notice;
  }

  @override
  Widget build(BuildContext context) {
    final n = _notice;
    if (n == null) {
      return const Scaffold(body: Center(child: Text('call closed')));
    }
    return ParentIncomingCallScreen(
      api: widget.api,
      notice: n,
      schoolName: 'Edumid Demo Public School',
      wardName: 'Aarav Sharma',
      wardClass: 'Class 10-A',
      onEnded: (id, o) {
        widget.ended.add('$id:${o.name}');
        setState(() => _notice = null);
      },
      ringTimeout: widget.timeout,
      ringer: widget.ringer,
      clipPlayer: widget.player,
      speak: (t) {
        widget.spoken.add(t);
        return true;
      },
    );
  }
}

void main() {
  // The 1 Hz ripple is an infinite animation — `pumpAndSettle` never settles
  // with it running (production keeps it on).
  setUp(() => ParentIncomingCallScreen.pulseAnimation = false);
  tearDown(() => ParentIncomingCallScreen.pulseAnimation = true);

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

    test('the call avatar monogram comes from the school name', () {
      expect(callMonogram('Edumid Demo Public School'), 'DE');
      expect(callMonogram('Sunrise'), 'SU');
      expect(callMonogram(''), '?');
    });

    test('the countdown clock is m:ss', () {
      expect(callClock(const Duration(seconds: 45)), '0:45');
      expect(callClock(const Duration(seconds: 7)), '0:07');
      expect(callClock(const Duration(seconds: 72)), '1:12');
    });
  });

  // ── the screen itself ─────────────────────────────────────────────────────
  group('ParentIncomingCallScreen', () {
    late _FakeRinger ringer;
    late _FakePlayer player;
    late List<String> spoken;

    setUp(() {
      ringer = _FakeRinger();
      player = _FakePlayer();
      spoken = [];
    });

    Widget host(
      _StubApi api,
      ParentCallNotice n,
      List<String> ended, {
      Duration timeout = const Duration(seconds: 45),
    }) =>
        MaterialApp(
          home: _CallHost(
            api: api,
            notice: n,
            ended: ended,
            ringer: ringer,
            player: player,
            spoken: spoken,
            timeout: timeout,
          ),
        );

    testWidgets('renders the real-call prompt (monogram/name/lines/buttons)',
        (tester) async {
      await tester.pumpWidget(host(_StubApi(), _callNotice(), []));
      await tester.pump();

      expect(find.text('EDUMID PARENT APP'), findsOneWidget);
      expect(find.text('DE'), findsOneWidget); // school monogram avatar
      expect(find.text('Edumid Demo Public School'), findsOneWidget);
      expect(find.text('Important call from EdumID'), findsOneWidget);
      expect(
          find.text('Annual Sports Day — 24 January · Aarav Sharma'),
          findsOneWidget);
      expect(find.textContaining('Incoming call…'), findsOneWidget);
      expect(find.text('Ringing · 0:45'), findsOneWidget);
      expect(find.text('Notice · Class'), findsOneWidget);
      expect(find.text('Decline'), findsOneWidget);
      expect(find.text('Accept'), findsOneWidget);

      // Prototype colours: .cm-btn.decline #ff8a80 / .cm-btn.accept #7ee2a8.
      final decline = tester.widget<Text>(find.text('Decline'));
      expect(decline.style!.color!.value,
          ParentIncomingCallScreen.declineColor.withOpacity(0.9).value);
      final accept = tester.widget<Text>(find.text('Accept'));
      expect(accept.style!.color!.value,
          ParentIncomingCallScreen.acceptColor.withOpacity(0.9).value);

      // Call surface gradient: Hermes blue-violet stops (the screen's own
      // constants) — was the prototype teal #0d2b2e/#123c40 before the
      // 2026-12-21 theme pass.
      final deco = tester
          .widgetList<Container>(find.byType(Container))
          .map((c) => c.decoration)
          .whereType<BoxDecoration>()
          .firstWhere((d) => d.gradient is LinearGradient);
      expect((deco.gradient as LinearGradient).colors, [
        ParentIncomingCallScreen.gradientTop,
        ParentIncomingCallScreen.gradientBottom,
      ]);

      // The ring starts on mount.
      expect(ringer.starts, 1);
    });

    testWidgets('BUG 1: 45 s ring timeout → missed call, ring stops, unread',
        (tester) async {
      final api = _StubApi();
      final ended = <String>[];
      await tester.pumpWidget(host(api, _callNotice(), ended));
      await tester.pump();

      expect(find.text('Ringing · 0:45'), findsOneWidget);
      // 44 seconds later the countdown has moved and the screen still rings.
      for (var i = 0; i < 44; i++) {
        await tester.pump(const Duration(seconds: 1));
      }
      expect(find.text('Ringing · 0:01'), findsOneWidget);
      expect(ended, isEmpty);

      // 45th second → auto-dismiss.
      await tester.pump(const Duration(seconds: 1));
      await tester.pump();

      expect(ended, ['n-voice:missed']);
      expect(ringer.stops, greaterThan(0), reason: 'ringtone must stop');
      expect(api.readIds, isEmpty, reason: 'a missed call is never marked read');
      expect(find.text('Accept'), findsNothing);
      expect(find.text('Decline'), findsNothing);
    });

    testWidgets('Accept → inline player plays the clip, connected state',
        (tester) async {
      final api = _StubApi();
      final ended = <String>[];
      await tester.pumpWidget(host(api, _callNotice(), ended));
      await tester.pump();

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();

      expect(api.assetIds, ['uploads/abc-123.m4a']); // RAW id → Api encodes it
      expect(player.loads, 1);
      expect(ringer.stops, greaterThan(0));
      expect(find.textContaining('Connected'), findsOneWidget);
      expect(find.text('Playing…'), findsOneWidget);
      expect(find.textContaining('0:00 / 0:12'), findsOneWidget);
      expect(find.text('Accept'), findsNothing);
      expect(find.text('End call'), findsOneWidget);
      expect(find.text('Mute'), findsOneWidget);
      expect(find.text('Speaker'), findsOneWidget);

      // Pause/resume is a real player call.
      await tester.tap(find.byIcon(Icons.pause));
      await tester.pumpAndSettle();
      expect(player.pauses, 1);
      await tester.tap(find.byIcon(Icons.play_arrow));
      await tester.pumpAndSettle();
      expect(player.resumes, 1);

      // Mute is a real volume change; Speaker a real route change.
      await tester.tap(find.text('Mute'));
      await tester.pumpAndSettle();
      expect(player.volumes, [0.0]);
      await tester.tap(find.text('Speaker'));
      await tester.pumpAndSettle();
      expect(player.routes, [true]);

      await tester.tap(find.text('End call'));
      await tester.pumpAndSettle();
      expect(ended, ['n-voice:answered']);
      expect(api.readIds, ['n-voice']); // PATCH /school/notices/:id/read
    });

    testWidgets('blocked audio → honest text + the real notice body',
        (tester) async {
      player.ok = false;
      final api = _StubApi();
      await tester.pumpWidget(host(api, _callNotice(), []));
      await tester.pump();

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();

      expect(find.text('Audio blocked — tap to play'), findsOneWidget);
      expect(find.textContaining('annual sports day'), findsOneWidget);
      expect(find.text('Download clip'), findsOneWidget);
      expect(find.text('Playing…'), findsNothing);
      expect(find.text('End call'), findsOneWidget); // still dismissable
    });

    testWidgets('clip fetch failure is honest, never a fake playing state',
        (tester) async {
      final api = _StubApi(assetThrows: true);
      await tester.pumpWidget(host(api, _callNotice(), []));
      await tester.pump();

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();

      expect(find.textContaining('Could not load the clip'), findsOneWidget);
      expect(find.text('Playing…'), findsNothing);
      expect(find.textContaining('annual sports day'), findsOneWidget);
    });

    testWidgets('no clip → TTS reads the notice aloud', (tester) async {
      final api = _StubApi();
      await tester.pumpWidget(
          host(api, _callNotice(withClip: false), <String>[]));
      await tester.pump();

      await tester.tap(find.text('Accept'));
      await tester.pumpAndSettle();
      expect(spoken.single,
          'Annual Sports Day — 24 January. The annual sports day will be held on 24 January from 8:00 AM.');
      expect(api.assetIds, isEmpty);
      expect(find.textContaining('Connected'), findsOneWidget);
    });

    testWidgets('Decline → stop + PATCH read + onEnded(declined)',
        (tester) async {
      final api = _StubApi();
      final ended = <String>[];
      await tester.pumpWidget(host(api, _callNotice(), ended));
      await tester.pump();

      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      expect(ringer.stops, greaterThan(0));
      expect(api.readIds, ['n-voice']);
      expect(ended, ['n-voice:declined']);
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
      expect(find.text('Edumid Demo Public School'), findsOneWidget);
      expect(find.text('Important call from EdumID'), findsOneWidget);

      await tester.tap(find.text('Decline'));
      await tester.pumpAndSettle();
      expect(api.readIds, ['n-voice']);
      expect(find.text('Important call from EdumID'), findsNothing);
      // Home stays usable underneath.
      expect(find.text('EdumID Parent'), findsWidgets);
    });

    testWidgets('voiceCallEnabled:false → no call screen', (tester) async {
      final api = _StubApi(notices: [_voiceNotice(voiceCallEnabled: false)]);
      await tester.pumpWidget(MaterialApp(home: ParentApp(api: api)));
      await tester.pumpAndSettle();

      expect(find.text('Accept'), findsNothing);
      expect(api.readIds, isEmpty);
    });

    testWidgets('a missed call is shown honestly on the notice row',
        (tester) async {
      final api = _StubApi(notices: [_voiceNotice()]);
      final live = ParLiveController(api);
      await live.load();
      final ward = liveParWard(live, <String, dynamic>{
        'id': 'ward-1',
        'full_name': 'Aarav Sharma',
        'class_name': 'Class 10-A',
        'admission_no': 'DEMOADM001',
        'roll_no': 1,
      });
      await tester.pumpWidget(MaterialApp(
        home: Scaffold(
          body: ParentNoticesScreen(
            ward: ward,
            actions: ParentActions(onNav: (_) {}, onBlocked: (_, __) {}),
            live: live,
            api: api,
            outcomes: const {'n-voice': ParentCallOutcome.missed},
          ),
        ),
      ));
      await tester.pumpAndSettle();

      expect(find.text('Missed call'), findsOneWidget);
      // The notice is still listed (a missed call is not marked read).
      expect(find.text('Annual Sports Day — 24 January'), findsOneWidget);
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
