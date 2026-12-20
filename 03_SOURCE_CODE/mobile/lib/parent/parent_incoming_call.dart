// Parent app — "INCOMING CALL" screen for voice-call notices.
//
// UI TRUTH (prototype, copied — not redesigned):
//   `D:\EDUMID\02_DESIGN\Mobile_Design\principal_app_prototype.html`
//     markup  : QA_callPreview()  :9363-9380
//     CSS     : .call-mock / .cm-* block  (injected blob, `grep -o "\.call-mock..."`
//               → gradient linear-gradient(160deg,#0d2b2e,#123c40), padding 22/16,
//               white text; .cm-status 10px uppercase opacity .6 letter-spacing .4;
//               .cm-label 13px opacity .75 margin-top 18; .cm-av 66×66 circle
//               rgba(255,255,255,.12) with the phone glyph at 30px; .cm-name 17px
//               w600 margin-top 12; .cm-sub 12.5px opacity .7 margin-top 2;
//               .cm-chip 11px w600 radius 14 padding 3/10 margin-top 10;
//               .cm-note 11.5px opacity .7 margin-top 10 with <b> at opacity 1;
//               .cm-actions gap 34 margin-top 20; .cm-btn column icon 22 + label
//               11px opacity .9; .decline #ff8a80, .accept #7ee2a8)
//   note    : :9382 "Full-screen in the Parent app — looks like a normal call,
//             but it is the alert playing the clip."
//
// LIVE BACKEND (verified on :3100, not invented):
//   GET   /parent/notices                    → row {id,title,body,createdAt,
//            targetScope,attachments:[{name,type,assetId,durationSec}],
//            pushEnabled,voiceCallEnabled}
//   GET   /school/notices/asset/:assetId     → raw clip bytes (assetId contains
//            "/" → Api.fetchNoticeAssetBytes URL-encodes it; unencoded = 404
//            NOTICE_ASSET_NOT_FOUND)
//   PATCH /school/notices/:id/read           → mark one of the caller's own
//            notices read (Api.markNoticeRead)
//   GET   /school/profile                    → {fullName,…,schoolName,schoolCode}
//            (answers 200 for a parent token → the call screen's school name is
//            REAL, never the prototype's "Sunrise Public School")
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../student/pdf_download.dart' as dl;
import 'parent_call_audio_io.dart'
    if (dart.library.js_interop) 'parent_call_audio_web.dart';
import 'parent_live.dart';
import '../principal/voice_stub.dart'
    if (dart.library.js_interop) '../principal/voice_web.dart';

/// Plays the clip bytes (web: HTML5 Audio + Blob URL; native: honest false).
typedef ParentCallAudioStarter = Future<bool> Function(
    Uint8List bytes, String mime);

/// Stops playback (Decline / End call).
typedef ParentCallAudioStopper = void Function();

/// Speaks text aloud (web: SpeechSynthesis; native: honest false).
typedef ParentCallSpeaker = bool Function(String text);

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

/// Full-screen "Incoming call" prompt for a voice-call notice.
///
/// Rendered over the whole parent shell (the prototype's own note: "Full-screen
/// in the Parent app — looks like a normal call"). Decline / End mark the
/// notice read and hand the id back through [onFinished] so the shell can drop
/// it for the rest of the session.
class ParentIncomingCallScreen extends StatefulWidget {
  const ParentIncomingCallScreen({
    super.key,
    required this.api,
    required this.notice,
    required this.schoolName,
    required this.wardName,
    required this.wardClass,
    required this.onFinished,
    this.startAudio = startCallAudio,
    this.stopAudio = stopCallAudio,
    this.speak = speakTts,
  });

  final Api api;
  final ParentCallNotice notice;
  final String schoolName;
  final String wardName;
  final String wardClass;

  /// Called once the call is over (Decline or End) — the shell removes the
  /// prompt and never rings the same notice again in this session.
  final void Function(String noticeId) onFinished;

  final ParentCallAudioStarter startAudio;
  final ParentCallAudioStopper stopAudio;
  final ParentCallSpeaker speak;

  /// The prototype's colours (`.cm-btn.decline` / `.cm-btn.accept`).
  static const Color declineColor = Color(0xFFFF8A80);
  static const Color acceptColor = Color(0xFF7EE2A8);
  static const Color gradientTop = Color(0xFF0D2B2E);
  static const Color gradientBottom = Color(0xFF123C40);

  @override
  State<ParentIncomingCallScreen> createState() =>
      _ParentIncomingCallScreenState();
}

enum _CallPhase { ringing, playing, unavailable }

class _ParentIncomingCallScreenState extends State<ParentIncomingCallScreen> {
  _CallPhase _phase = _CallPhase.ringing;
  String? _honestReason;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    // Light status-bar icons over the dark call surface.
    SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.light);
  }

  @override
  void dispose() {
    widget.stopAudio();
    SystemChrome.setSystemUIOverlayStyle(SystemUiOverlayStyle.dark);
    super.dispose();
  }

  /// Accept → play the clip, or speak the notice when there is no clip.
  Future<void> _accept() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _phase = _CallPhase.playing;
      _honestReason = null;
    });
    final n = widget.notice;
    var ok = false;
    String? reason;
    if (n.hasClip) {
      try {
        // Api.fetchNoticeAssetBytes URL-encodes the assetId ("uploads/x.m4a").
        final bytes = await widget.api.fetchNoticeAssetBytes(n.clipAssetId!);
        ok = await widget.startAudio(bytes, callClipMime(n.clipName ?? ''));
        if (!ok) reason = 'Playback not available on this device';
      } catch (e) {
        reason = 'Could not load the clip: $e';
      }
    } else {
      ok = widget.speak('${n.title}. ${n.body}');
      if (!ok) {
        reason = 'This device has no speech engine — read the notice below';
      }
    }
    if (!mounted) return;
    setState(() {
      _busy = false;
      _phase = ok ? _CallPhase.playing : _CallPhase.unavailable;
      _honestReason = reason;
    });
  }

  /// Decline (ringing) or End call (playing) → stop the audio, mark the notice
  /// read on the server (best effort, honest failure) and close the prompt.
  Future<void> _end({required bool declined}) async {
    widget.stopAudio();
    final id = widget.notice.id;
    widget.onFinished(id);
    if (id.isEmpty) return;
    try {
      await widget.api.markNoticeRead(id);
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: Text('Notice not marked read: $e')));
    }
  }

  Future<void> _downloadClip() async {
    final n = widget.notice;
    if (!n.hasClip) return;
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await widget.api.fetchNoticeAssetBytes(n.clipAssetId!);
      final saved = await dl.downloadBytes(
          bytes, n.clipName ?? 'voice-note.m4a', callClipMime(n.clipName ?? ''));
      messenger.showSnackBar(SnackBar(
          content: Text('Clip saved (${bytes.length} bytes) → $saved')));
    } catch (e) {
      messenger.showSnackBar(
          SnackBar(content: Text('Clip download failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final n = widget.notice;
    return Material(
      color: ParentIncomingCallScreen.gradientTop,
      child: Container(
        decoration: const BoxDecoration(
          // .call-mock gradient: linear-gradient(160deg,#0d2b2e,#123c40).
          gradient: LinearGradient(
            begin: Alignment(0.34, -1),
            end: Alignment(-0.34, 1),
            colors: [
              ParentIncomingCallScreen.gradientTop,
              ParentIncomingCallScreen.gradientBottom,
            ],
          ),
        ),
        child: SafeArea(
          child: Padding(
            // .call-mock padding: 22px 16px.
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 22),
            child: Center(
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _statusChipRow(),
                    const SizedBox(height: 18), // .cm-label margin-top 18
                    Text(
                      _phase == _CallPhase.ringing ? 'Incoming call' : 'Notice call',
                      style: const TextStyle(
                          fontSize: 13, color: Color(0xBFFFFFFF)),
                    ),
                    const SizedBox(height: 14), // .cm-av margin-top 14
                    _avatar(),
                    const SizedBox(height: 12), // .cm-name margin-top 12
                    Text(
                      widget.schoolName,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w600,
                          color: Colors.white),
                    ),
                    const SizedBox(height: 2), // .cm-sub margin-top 2
                    Text(
                      '${widget.wardName} · ${widget.wardClass}',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                          fontSize: 12.5, color: Color(0xB3FFFFFF)),
                    ),
                    const SizedBox(height: 10), // .cm-chip margin-top 10
                    _scopeChip(),
                    const SizedBox(height: 10), // .cm-note margin-top 10
                    _note(),
                    if (_phase == _CallPhase.unavailable) ...[
                      const SizedBox(height: 12),
                      _noticeText(),
                      if (n.hasClip) ...[
                        const SizedBox(height: 10),
                        _textButton('Download clip', Icons.download_outlined,
                            _downloadClip),
                      ],
                    ],
                    const SizedBox(height: 20), // .cm-actions margin-top 20
                    _actions(),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// `.cm-status` — lock glyph + "EdumID Parent App" (uppercase, 10px, .6).
  Widget _statusChipRow() => const Row(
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

  /// `.cm-av` — 66×66 circle rgba(255,255,255,.12) with the phone glyph at 30.
  Widget _avatar() => Container(
        width: 66,
        height: 66,
        decoration: const BoxDecoration(
            shape: BoxShape.circle, color: Color(0x1FFFFFFF)),
        child: const Icon(Icons.phone, size: 30, color: Colors.white),
      );

  /// `.cm-chip` — the notice scope ("Notice" when no attendance status exists;
  /// /parent/notices returns no attendance status field).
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

  /// `.cm-note` — "playing <clip>" / "reading the notice aloud", 11.5px, .7.
  Widget _note() {
    final n = widget.notice;
    if (_phase == _CallPhase.playing) {
      return const Text('Playing…',
          style: TextStyle(fontSize: 11.5, color: Color(0xB3FFFFFF)));
    }
    if (_phase == _CallPhase.unavailable) {
      return Text(_honestReason ?? 'Playback not available on this device',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 11.5, color: Color(0xB3FFFFFF)));
    }
    return Text.rich(
      TextSpan(
        children: [
          TextSpan(text: n.hasClip ? 'playing' : 'reading the notice aloud'),
          if (n.hasClip)
            TextSpan(
              text: ' ${n.clipName}',
              style: const TextStyle(
                  color: Colors.white, fontWeight: FontWeight.w600),
            ),
          if (n.hasClip && (n.clipDurationSec ?? 0) > 0)
            TextSpan(text: ' · ${n.clipDurationSec}s'),
        ],
      ),
      textAlign: TextAlign.center,
      style: const TextStyle(fontSize: 11.5, color: Color(0xB3FFFFFF)),
    );
  }

  /// The honest fallback: when playback is impossible the parent still gets the
  /// real notice text (never a fake "playing" state).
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

  /// `.cm-actions` — Decline (red) + Accept (green); after Accept the row
  /// becomes "Playing…" + End call (red).
  Widget _actions() {
    if (_phase == _CallPhase.playing) {
      return Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          _actionButton(
            label: 'End call',
            icon: Icons.close,
            color: ParentIncomingCallScreen.declineColor,
            onTap: _busy ? null : () => _end(declined: false),
          ),
        ],
      );
    }
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        _actionButton(
          label: 'Decline',
          icon: Icons.close,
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

  /// `.cm-btn` — column, icon 22 above an 11px label at opacity .9.
  Widget _actionButton({
    required String label,
    required IconData icon,
    required Color color,
    required VoidCallback? onTap,
  }) =>
      InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(48),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 22, color: color),
              const SizedBox(height: 5), // .cm-btn gap 5
              Text(label,
                  style: TextStyle(
                      fontSize: 11, color: color.withOpacity(0.9))),
            ],
          ),
        ),
      );

  Widget _textButton(String label, IconData icon, VoidCallback onTap) =>
      TextButton.icon(
        onPressed: onTap,
        icon: Icon(icon, size: 16, color: Colors.white),
        label: Text(label,
            style: const TextStyle(fontSize: 12, color: Colors.white)),
      );
}
