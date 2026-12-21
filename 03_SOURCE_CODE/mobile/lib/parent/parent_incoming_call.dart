// Parent app — the full-screen "INCOMING CALL" screen for voice-call notices.
//
// UI TRUTH (prototype, copied — not redesigned):
//   `D:\EDUMID\02_DESIGN\Mobile_Design\principal_app_prototype.html`
//     markup  : QA_callPreview()  :9363-9380
//     CSS     : .call-mock / .cm-* block  → gradient
//               linear-gradient(160deg,#0d2b2e,#123c40), padding 22/16, white
//               text; .cm-status 10px uppercase opacity .6 letter-spacing .4;
//               .cm-label 13px opacity .75; .cm-av 66×66 circle
//               rgba(255,255,255,.12) with the phone glyph; .cm-name 17px w600;
//               .cm-sub 12.5px opacity .7; .cm-chip 11px w600 radius 14;
//               .cm-note 11.5px opacity .7; .cm-actions gap 34; .cm-btn column
//               icon 22 + label 11px; .decline #ff8a80, .accept #7ee2a8
//   HERMES (2026-12-21): the call SURFACE gradient moved from the prototype's
//               teal stops to the bundle's blue-violet stops (#0B3A52 →
//               #0D1427) so the screen is no longer a teal island; accept is
//               the bundle mint (HermesExt.mint). Decline stays semantic red.
//               Layout, timing (45 s), ripples and every action are unchanged.
//   note    : :9382 "Full-screen in the Parent app — looks like a normal call,
//             but it is the alert playing the clip."
//
// OWNER RULINGS (2026-12-20, after testing on the phone):
//   A. RING TIMEOUT — the phone was locked, the ring kept going with no
//      auto-dismiss. Now: a 45 s ring timeout closes the screen, records the
//      honest "Missed call" entry, and does NOT mark the notice read. The
//      ringtone loop + vibration stop with it, and the lock-screen call
//      notification is cancelled.
//   C. INLINE PLAYER — the clip plays inline (play/pause, progress, duration,
//      "Playing…"); "Download clip" is demoted to a small secondary link.
//   D. "REAL CALL" LOOK — full-screen dark gradient with blurred glows, a big
//      avatar (school monogram — no logo field exists in the parent API),
//      school name / "Important call from EdumID" / notice title, three 1 Hz
//      pulsing rings, and native-dialer-sized Decline / Accept circles.
//      EdumID branding stays visible: this is a school alert, never a fake
//      dialer impersonation.
//
// LANE B HOOK (NOT built here — owner ruling: ship A first, B in its own lane)
//   Native Android `ConnectionService` (self-managed, MANAGE_OWN_CALLS) must
//   drive the real system call UI later. It needs ONE entry point into this
//   screen: the accept/decline pair in [_ParentIncomingCallScreenState._accept]
//   and [_ParentIncomingCallScreenState._end] (plus the missed path
//   [_ParentIncomingCallScreenState._timeout]). A native layer should call
//   exactly those three, so the UI, the read-marking and the outcome
//   bookkeeping stay in one place.
//
// LIVE BACKEND (verified on :3100, not invented):
//   GET   /parent/notices                    → row {id,title,body,createdAt,
//            targetScope,attachments:[{name,type,assetId,durationSec}],
//            pushEnabled,voiceCallEnabled}
//   GET   /school/notices/asset/:assetId     → raw clip bytes (assetId contains
//            "/" → Api.fetchNoticeAssetBytes URL-encodes it; unencoded = 404
//            NOTICE_ASSET_NOT_FOUND)
//   PATCH /school/notices/:id/read           → mark one of the caller's own
//            notices read (Api.markNoticeRead) — NOT called on a missed call
//   GET   /school/profile                    → {fullName,…,schoolName,schoolCode}
import 'dart:async';
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../core/theme/hermes_theme.dart' show HermesExt, hermesDark;
import '../principal/voice_stub.dart'
    if (dart.library.js_interop) '../principal/voice_web.dart';
import 'parent_call_audio.dart';
import 'parent_call_audio_io.dart'
    if (dart.library.js_interop) 'parent_call_audio_web.dart';
import 'parent_call_notif_stub.dart'
    if (dart.library.io) 'parent_call_notif_io.dart';
import 'parent_clip_player.dart';
import 'parent_live.dart';

/// One notice shaped for the call screen: the notice plus its voice clip.
///
/// `readAt` is projected by GET /school/notices but NOT yet by
/// /parent/notices (verified on :3100) — it is parsed here so the screen starts
/// honouring it the moment the backend adds the field; until then the session
/// "already rang" set in `ParentApp` is the effective unread gate.
class ParentCallNotice {
  const ParentCallNotice({
    required this.id,
    required this.title,
    required this.body,
    this.createdAt,
    this.readAt,
    this.scopeLabel = 'School',
    this.voiceCallEnabled = false,
    this.clipName,
    this.clipAssetId,
    this.clipDurationSec,
  });

  final String id;
  final String title;
  final String body;
  final String? createdAt;
  final String? readAt;

  /// `full_school` → School, `class` → Class, `student` → Student.
  final String scopeLabel;
  final bool voiceCallEnabled;

  /// The notice's voice attachment (type == 'voice'), if it has one.
  final String? clipName;
  final String? clipAssetId;
  final int? clipDurationSec;

  bool get hasClip => (clipAssetId ?? '').isNotEmpty;

  /// Unread as far as the API lets us know (see the class comment).
  bool get unread => (readAt ?? '').isEmpty;

  factory ParentCallNotice.fromJson(Map<String, dynamic> j) {
    final atts = j['attachments'];
    String? clipName;
    String? clipAssetId;
    int? clipDur;
    if (atts is List) {
      for (final a in atts) {
        if (a is! Map) continue;
        final type = '${a['type'] ?? ''}'.toLowerCase();
        final assetId = '${a['assetId'] ?? ''}'.trim();
        if (type != 'voice' || assetId.isEmpty) continue;
        final name = '${a['name'] ?? ''}'.trim();
        clipName = name.isEmpty ? 'voice-note' : name;
        clipAssetId = assetId;
        final d = a['durationSec'];
        clipDur = d is int ? d : (d is num ? d.round() : null);
        break;
      }
    }
    final scope = '${j['targetScope'] ?? ''}';
    return ParentCallNotice(
      id: '${j['id'] ?? ''}',
      title: parTxt(j['title']),
      body: parTxt(j['body']),
      createdAt: j['createdAt'] == null ? null : '${j['createdAt']}',
      readAt: j['readAt'] == null ? null : '${j['readAt']}',
      scopeLabel: switch (scope) {
        'full_school' => 'School',
        'class' => 'Class',
        'student' => 'Student',
        _ => 'School',
      },
      voiceCallEnabled: j['voiceCallEnabled'] == true,
      clipName: clipName,
      clipAssetId: clipAssetId,
      clipDurationSec: clipDur,
    );
  }
}

/// Adapts the raw GET /parent/notices rows to [ParentCallNotice]s.
List<ParentCallNotice> parCallNoticesFrom(List<Map<String, dynamic>> rows) => [
      for (final r in rows)
        if ('${r['id'] ?? ''}'.isNotEmpty) ParentCallNotice.fromJson(r),
    ];

/// The notice the call screen should ring for: the NEWEST voice-call notice
/// that is unread and has not already rung in this session. Returns null when
/// there is nothing to ring (→ no call screen, honest).
ParentCallNotice? newestVoiceCallNotice(
    List<ParentCallNotice> all, Set<String> alreadyRang) {
  ParentCallNotice? best;
  DateTime? bestAt;
  for (final n in all) {
    if (!n.voiceCallEnabled || !n.unread || alreadyRang.contains(n.id)) {
      continue;
    }
    final at = n.createdAt == null ? null : DateTime.tryParse(n.createdAt!);
    if (best == null) {
      best = n;
      bestAt = at;
      continue;
    }
    if (at == null) continue; // keep the first (backend order is DESC)
    if (bestAt == null || at.isAfter(bestAt)) {
      best = n;
      bestAt = at;
    }
  }
  return best;
}

/// The clip's MIME type from its file name (the backend serves voice clips as
/// `audio/mp4`; the other cases cover what an upload may legitimately be).
String callClipMime(String name) {
  final n = name.toLowerCase();
  if (n.endsWith('.mp3')) return 'audio/mpeg';
  if (n.endsWith('.wav')) return 'audio/wav';
  if (n.endsWith('.ogg') || n.endsWith('.oga')) return 'audio/ogg';
  if (n.endsWith('.webm')) return 'audio/webm';
  return 'audio/mp4'; // .m4a / .mp4 / .aac
}

/// The monogram for the big call avatar — the first letters of the school name
/// ("Edumid Demo Public School" → "ED"). The parent API exposes no school logo
/// field, so a monogram is the honest avatar (owner: "na ho to school ke
/// initials ka monogram circle").
String callMonogram(String name) {
  final words = name
      .split(RegExp(r'[\s\-_.]+'))
      .where((w) => w.isNotEmpty && !_stopWords.contains(w.toLowerCase()))
      .toList();
  if (words.isEmpty) return '?';
  if (words.length == 1) {
    final w = words.first;
    return w.substring(0, w.length >= 2 ? 2 : 1).toUpperCase();
  }
  return (words[0].substring(0, 1) + words[1].substring(0, 1)).toUpperCase();
}

const Set<String> _stopWords = {
  'the', 'of', 'and', 'for', 'school', 'public', 'academy', 'edumid',
};

/// How the call ended — recorded by the shell so the notices list can show the
/// honest state ("Missed call" / "Declined" / "Answered").
enum ParentCallOutcome { answered, declined, missed }

/// Speaks text aloud (web: SpeechSynthesis; native: honest false).
typedef ParentCallSpeaker = bool Function(String text);

/// Full-screen "Incoming call" prompt for a voice-call notice.
///
/// Rendered over the whole parent shell (the prototype's own note: "Full-screen
/// in the Parent app — looks like a normal call").
class ParentIncomingCallScreen extends StatefulWidget {
  const ParentIncomingCallScreen({
    super.key,
    required this.api,
    required this.notice,
    required this.schoolName,
    required this.wardName,
    required this.wardClass,
    required this.onEnded,
    this.ringTimeout = const Duration(seconds: 45),
    this.ringer,
    this.clipPlayer,
    this.speak = speakTts,
  });

  final Api api;
  final ParentCallNotice notice;
  final String schoolName;
  final String wardName;
  final String wardClass;

  /// Called exactly once when the call is over — Decline, End call or the ring
  /// timeout. The shell removes the prompt and records the outcome.
  final void Function(String noticeId, ParentCallOutcome outcome) onEnded;

  /// The ring timeout (owner: 45 s). After it the screen closes itself.
  final Duration ringTimeout;

  /// Injected ringer / clip player (tests); defaults to the platform pair.
  final CallRinger? ringer;
  final CallClipPlayer? clipPlayer;

  final ParentCallSpeaker speak;

  /// Tests set this false: an infinite ripple animation makes
  /// `WidgetTester.pumpAndSettle` time out (it never stops scheduling frames).
  /// Production keeps it true.
  static bool pulseAnimation = true;

  /// The prototype's colours (`.cm-btn.decline` / `.cm-btn.accept`) — kept as
  /// SEMANTIC status colours. Accept is the bundle's mint accent.
  static const Color declineColor = Color(0xFFFF8A80);
  static const Color acceptColor = HermesExt.mint;

  /// The call surface gradient: the Hermes palette's own blue-violet family
  /// (dark primary-container → dark surface) so the call screen stops being a
  /// teal island inside an otherwise Hermes app. A call screen is always a
  /// dark surface, so both brightnesses use the DARK scheme's stops.
  /// NOTE: `final`, not `const` — [hermesDark] is built by `copyWith`, so its
  /// fields are not compile-time constants.
  static final Color gradientTop = hermesDark.primaryContainer;
  static final Color gradientBottom = hermesDark.surface;

  @override
  State<ParentIncomingCallScreen> createState() =>
      _ParentIncomingCallScreenState();
}

enum _CallPhase { ringing, connected, unavailable }

class _ParentIncomingCallScreenState extends State<ParentIncomingCallScreen>
    with SingleTickerProviderStateMixin {
  _CallPhase _phase = _CallPhase.ringing;
  String? _honestReason;
  bool _busy = false;
  bool _ended = false;

  late final CallRinger _ringer;
  late final bool _ownsRinger;

  late final AnimationController _pulse;
  Timer? _countdown;
  Timer? _elapsedTimer;
  int _remaining = 0;
  Duration _elapsed = Duration.zero;

  bool _muted = false;
  bool _speaker = false;
  bool _clipBlocked = false;

  @override
  void initState() {
    super.initState();
    // Light status-bar icons over the dark call surface.
    SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light);
    _ownsRinger = widget.ringer == null;
    _ringer = widget.ringer ?? createCallRinger();
    _remaining = widget.ringTimeout.inSeconds;
    _pulse = AnimationController(
        vsync: this, duration: const Duration(seconds: 1));
    if (ParentIncomingCallScreen.pulseAnimation) {
      _pulse.repeat();
    }
    _countdown = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      if (_phase != _CallPhase.ringing) return;
      setState(() => _remaining -= 1);
      if (_remaining <= 0) _timeout();
    });
    unawaited(_ringer.start());
  }

  @override
  void dispose() {
    _countdown?.cancel();
    _elapsedTimer?.cancel();
    _pulse.dispose();
    unawaited(_ringer.stop());
    if (_ownsRinger) _ringer.dispose();
    SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.dark);
    super.dispose();
  }

  /// Accept → the clip plays inline (or the notice is read aloud when there is
  /// no clip). Lane-B hook: the native ConnectionService must call this.
  Future<void> _accept() async {
    if (_busy || _phase != _CallPhase.ringing) return;
    _countdown?.cancel();
    unawaited(_ringer.stop());
    setState(() {
      _busy = true;
      _phase = _CallPhase.connected;
      _honestReason = null;
    });
    final n = widget.notice;
    if (!n.hasClip) {
      final ok = widget.speak('${n.title}. ${n.body}');
      if (!mounted) return;
      setState(() {
        _phase = ok ? _CallPhase.connected : _CallPhase.unavailable;
        if (!ok) {
          _honestReason =
              'This device has no speech engine — read the notice below';
        }
      });
    }
    _elapsedTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (mounted) setState(() => _elapsed += const Duration(seconds: 1));
    });
    if (mounted) setState(() => _busy = false);
  }

  /// Decline (ringing) or End call (connected) → stop everything, mark the
  /// notice read on the server (best effort, honest failure) and close.
  /// Lane-B hook: the native ConnectionService must call this.
  Future<void> _end({required bool declined}) async {
    if (_ended) return;
    _ended = true;
    _countdown?.cancel();
    _elapsedTimer?.cancel();
    // Never block the UI on the audio layer — a ringer that cannot be created
    // must not keep the call screen on screen.
    unawaited(_ringer.stop());
    unawaited(cancelCallNotification());
    final id = widget.notice.id;
    widget.onEnded(
        id, declined ? ParentCallOutcome.declined : ParentCallOutcome.answered);
    if (id.isEmpty) return;
    try {
      await widget.api.markNoticeRead(id);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Notice not marked read: $e')));
    }
  }

  /// 45 s with no answer → close the prompt, stop the ring + notification, and
  /// record an honest missed call. The notice stays UNREAD (owner ruling).
  /// Lane-B hook: the native ConnectionService must call this.
  void _timeout() {
    if (_ended || _phase != _CallPhase.ringing) return;
    _ended = true;
    _countdown?.cancel();
    unawaited(_ringer.stop());
    unawaited(cancelCallNotification());
    widget.onEnded(widget.notice.id, ParentCallOutcome.missed);
  }

  Future<void> _toggleMute() async {
    setState(() => _muted = !_muted);
    await _player?.setVolume(_muted ? 0 : 1);
  }

  Future<void> _toggleSpeaker() async {
    final next = !_speaker;
    final ok = await _player?.routeToSpeaker(next) ?? false;
    if (!mounted) return;
    if (!ok) {
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('This device cannot switch speaker')));
      return;
    }
    setState(() => _speaker = next);
  }

  CallClipPlayer? get _player => widget.clipPlayer;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: ParentIncomingCallScreen.gradientTop,
      child: Container(
        decoration: BoxDecoration(
          // Call surface gradient (Hermes stops — see [gradientTop]).
          gradient: LinearGradient(
            begin: const Alignment(0.34, -1),
            end: const Alignment(-0.34, 1),
            colors: [
              ParentIncomingCallScreen.gradientTop,
              ParentIncomingCallScreen.gradientBottom,
            ],
          ),
        ),
        child: Stack(
          children: [
            // Soft blurred glows — the "dark gradient + blur" depth the owner
            // asked for, without pulling in an image asset. Hermes accents:
            // cyan (primary) + violet (secondary) over the dark call surface.
            _glow(top: -80, left: -60, size: 300, color: hermesDark.primary),
            _glow(
                bottom: -100,
                right: -70,
                size: 320,
                color: hermesDark.secondary),
            SafeArea(
              child: Padding(
                // .call-mock padding: 22px 16px.
                padding:
                    const EdgeInsets.symmetric(horizontal: 16, vertical: 22),
                child: Column(
                  children: [
                    _statusRow(),
                    Expanded(
                      child: SingleChildScrollView(
                        child: Column(
                          children: [
                            const SizedBox(height: 8),
                            _phaseLine(),
                            const SizedBox(height: 18),
                            _avatarWithRipples(),
                            const SizedBox(height: 18),
                            _identity(),
                            const SizedBox(height: 10),
                            _scopeChip(),
                            const SizedBox(height: 12),
                            _body(),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),
                    _actions(),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _glow({
    double? top,
    double? left,
    double? right,
    double? bottom,
    required double size,
    required Color color,
  }) =>
      Positioned(
        top: top,
        left: left,
        right: right,
        bottom: bottom,
        child: IgnorePointer(
          child: ImageFiltered(
            imageFilter: ImageFilter.blur(sigmaX: 60, sigmaY: 60),
            child: Container(
              width: size,
              height: size,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: color.withOpacity(0.55),
              ),
            ),
          ),
        ),
      );

  /// `.cm-status` — lock glyph + "EDUMID PARENT APP" (uppercase, 10px, .6).
  /// Deliberately kept: this is a SCHOOL alert, not a fake dialer.
  Widget _statusRow() => const Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.lock_outline, size: 12, color: Color(0x99FFFFFF)),
          SizedBox(width: 4),
          Text('EDUMID PARENT APP',
              style: TextStyle(
                  fontSize: 10,
                  letterSpacing: 0.4,
                  color: Color(0x99FFFFFF))),
        ],
      );

  /// "Ringing · 0:32" (ringing) / "Connected · 0:07" (connected).
  Widget _phaseLine() {
    final String text;
    if (_phase == _CallPhase.ringing) {
      text = 'Ringing · ${callClock(Duration(seconds: _remaining))}';
    } else if (_phase == _CallPhase.connected) {
      text = 'Connected · ${callClock(_elapsed)}';
    } else {
      text = 'Notice call';
    }
    return Text(text,
        style: const TextStyle(
            fontSize: 12, letterSpacing: 0.3, color: Color(0xB3FFFFFF)));
  }

  Widget _avatarWithRipples() {
    final avatar = _avatarCircle();
    if (_phase != _CallPhase.ringing ||
        !ParentIncomingCallScreen.pulseAnimation) {
      return avatar;
    }
    return SizedBox(
      width: 236,
      height: 236,
      child: AnimatedBuilder(
        animation: _pulse,
        builder: (context, child) => Stack(
          alignment: Alignment.center,
          children: [
            for (var i = 0; i < 3; i++) _ripple((_pulse.value + i / 3) % 1.0),
            child!,
          ],
        ),
        child: avatar,
      ),
    );
  }

  /// One ripple ring: grows from the avatar to 2.1× and fades out (1 Hz).
  Widget _ripple(double p) {
    final size = 112 + 112 * p;
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Colors.white.withOpacity(0.12 * (1 - p)),
          border: Border.all(
              color: ParentIncomingCallScreen.acceptColor
                  .withOpacity(0.30 * (1 - p)),
              width: 2),
        ),
      ),
    );
  }

  /// The big circular avatar: school monogram (the API exposes no logo).
  Widget _avatarCircle() => Container(
        width: 112,
        height: 112,
        alignment: Alignment.center,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          color: Color(0x2EFFFFFF),
          // .cm-av circle rgba(255,255,255,.12) — scaled up for a real call.
          border: Border.fromBorderSide(
              BorderSide(color: Color(0x33FFFFFF), width: 1.5)),
        ),
        child: Text(
          callMonogram(widget.schoolName),
          style: const TextStyle(
              fontSize: 38, fontWeight: FontWeight.w600, color: Colors.white),
        ),
      );

  /// Line 1 school name (big, bold) · Line 2 "Important call from EdumID" ·
  /// Line 3 the notice title (small).
  Widget _identity() => Column(
        children: [
          Text(
            widget.schoolName,
            textAlign: TextAlign.center,
            style: const TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.2,
                color: Colors.white),
          ),
          const SizedBox(height: 4),
          const Text(
            'Important call from EdumID',
            textAlign: TextAlign.center,
            style: TextStyle(
                fontSize: 14, fontWeight: FontWeight.w500, color: Colors.white),
          ),
          const SizedBox(height: 6),
          Text(
            '${widget.notice.title} · ${widget.wardName}',
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, color: Color(0xB3FFFFFF)),
          ),
        ],
      );

  /// `.cm-chip` — the notice scope (honest: /parent/notices returns no
  /// attendance status for the call).
  Widget _scopeChip() => Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
        decoration: BoxDecoration(
            color: const Color(0x1FFFFFFF),
            borderRadius: BorderRadius.circular(14)),
        child: Text(
          'Notice · ${widget.notice.scopeLabel}',
          style: const TextStyle(
              fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white),
        ),
      );

  /// The ringing note / the inline player / the honest fallback text.
  Widget _body() {
    final n = widget.notice;
    if (_phase == _CallPhase.ringing) {
      final clip = n.hasClip
          ? '  ${n.clipName}${(n.clipDurationSec ?? 0) > 0 ? ' · ${n.clipDurationSec}s' : ''}'
          : '';
      return Text(
        'Incoming call…$clip',
        textAlign: TextAlign.center,
        style: const TextStyle(fontSize: 11.5, color: Color(0xB3FFFFFF)),
      );
    }
    if (_phase == _CallPhase.unavailable) {
      return Column(
        children: [
          Text(_honestReason ?? 'Playback not available on this device',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 11.5, color: Color(0xB3FFFFFF))),
          const SizedBox(height: 12),
          _noticeText(),
        ],
      );
    }
    // Connected: the inline player (owner bug 3) + the notice text when the
    // clip cannot actually play — never a fake "playing" state.
    return Column(
      children: [
        if (n.hasClip)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8),
            child: ParentClipPlayer(
              api: widget.api,
              assetId: n.clipAssetId!,
              name: n.clipName ?? 'voice-note.m4a',
              durationSec: n.clipDurationSec,
              player: widget.clipPlayer,
              onDark: true,
              autoplay: true,
              onBlocked: (blocked) {
                if (mounted && blocked != _clipBlocked) {
                  setState(() => _clipBlocked = blocked);
                }
              },
            ),
          ),
        if (!n.hasClip || _clipBlocked) ...[
          const SizedBox(height: 12),
          _noticeText(),
        ],
      ],
    );
  }

  /// The honest fallback: the real notice text (never a fake state).
  Widget _noticeText() => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
            color: const Color(0x14FFFFFF),
            borderRadius: BorderRadius.circular(12)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.notice.title,
                style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: Colors.white)),
            const SizedBox(height: 4),
            Text(widget.notice.body,
                style: const TextStyle(
                    fontSize: 11.5, height: 1.4, color: Color(0xCCFFFFFF))),
          ],
        ),
      );

  /// Decline (red) + Accept (green) while ringing; mute / speaker / End call
  /// once connected — native-dialer sized circles.
  Widget _actions() {
    if (_phase == _CallPhase.ringing) {
      return Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _actionButton(
            label: 'Decline',
            icon: Icons.call_end,
            color: ParentIncomingCallScreen.declineColor,
            onTap: _busy ? null : () => _end(declined: true),
          ),
          const SizedBox(width: 34), // .cm-actions gap 34
          _actionButton(
            label: 'Accept',
            icon: Icons.phone,
            color: ParentIncomingCallScreen.acceptColor,
            onTap: _busy ? null : _accept,
          ),
        ],
      );
    }
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceEvenly,
      children: [
        _actionButton(
          label: _muted ? 'Unmute' : 'Mute',
          icon: _muted ? Icons.mic_off : Icons.mic,
          color: Colors.white,
          fill: _muted ? const Color(0x3DFFFFFF) : const Color(0x26FFFFFF),
          iconColor: Colors.white,
          onTap: _toggleMute,
        ),
        if (_player?.supportsRoute ?? false)
          _actionButton(
            label: 'Speaker',
            icon: _speaker ? Icons.volume_up : Icons.volume_down,
            color: _speaker ? ParentIncomingCallScreen.acceptColor : Colors.white,
            fill: _speaker
                ? ParentIncomingCallScreen.acceptColor
                : const Color(0x26FFFFFF),
            iconColor: _speaker
                ? ParentIncomingCallScreen.gradientBottom
                : Colors.white,
            onTap: _toggleSpeaker,
          ),
        _actionButton(
          label: 'End call',
          icon: Icons.call_end,
          color: ParentIncomingCallScreen.declineColor,
          onTap: () => _end(declined: false),
        ),
      ],
    );
  }

  /// `.cm-btn` — a 72 px circle (native dialer size) with an 12 px label.
  /// The whole column (circle + label) is tappable, like a dialer button.
  Widget _actionButton({
    required String label,
    required IconData icon,
    required Color color,
    required VoidCallback? onTap,
    Color? fill,
    // Default = the call surface's bottom stop (hermesDark.surface). Spelled as
    // its literal because a default argument must be a compile-time constant
    // and `ColorScheme` fields are built by copyWith.
    Color iconColor = const Color(0xFF070B16),
  }) =>
      InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Material(
                color: fill ?? color,
                shape: const CircleBorder(),
                clipBehavior: Clip.antiAlias,
                child: SizedBox(
                  width: 72,
                  height: 72,
                  child: Icon(icon, size: 32, color: iconColor),
                ),
              ),
              const SizedBox(height: 8),
              Text(label,
                  style: TextStyle(fontSize: 12, color: color.withOpacity(0.9))),
            ],
          ),
        ),
      );
}
