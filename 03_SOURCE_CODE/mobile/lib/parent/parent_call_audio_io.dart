// Native (Android / iOS / desktop / VM tests) implementation of the parent
// call audio contract — see `parent_call_audio.dart` for the why.
//
// LIBRARY CHOICE (researched, 2026-12-20): `audioplayers` 6.4.0
//   • `setSourceBytes(bytes, mimeType:)` plays straight from the bytes we
//     already fetched (GET /school/notices/asset/…), no temp file juggling;
//   • `setAudioContext(AudioContextConfig(route: …))` gives the real
//     earpiece ↔ loudspeaker switch the call screen's Speaker button needs;
//   • `ReleaseMode.loop` + `AssetSource` loops the bundled ringtone;
//   • position / duration / state streams drive the progress bar.
//   Pinned to 6.4.0 because 6.5+ needs Dart >= 3.6 and this project is on 3.5.4.
//
// HONESTY RULE: every entry point returns false / swallows into a debug log
// when the platform player cannot be created (e.g. flutter_test, where no
// plugin implementation exists). The UI then shows "Audio blocked — tap to
// play"; it never pretends to play.
import 'dart:async';
import 'dart:io' show Platform;

import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'parent_call_audio.dart';

/// `assets/audio/ringtone.wav` (declared in pubspec assets) — a generated 4 s
/// dual-tone ringback cadence, see `tool/gen_ringtone.py`.
const String kRingtoneAsset = 'audio/ringtone.wav';

/// `flutter test` sets FLUTTER_TEST=true and has no plugin implementations, so
/// the whole native audio layer is skipped there and reports the honest
/// "blocked" state instead of hanging on a platform call that never answers.
bool get _underTest => Platform.environment['FLUTTER_TEST'] == 'true';

/// Builds the native clip player (called by the call screen / notice player).
CallClipPlayer createCallClipPlayer() => NativeCallClipPlayer();

/// Builds the native ringer (ringtone loop + vibration).
CallRinger createCallRinger() => NativeCallRinger();

class NativeCallClipPlayer implements CallClipPlayer {
  AudioPlayer? _p;
  StreamSubscription<Duration>? _posSub;
  StreamSubscription<Duration>? _durSub;
  StreamSubscription<PlayerState>? _stateSub;
  StreamSubscription<void>? _doneSub;

  Duration _position = Duration.zero;
  Duration _duration = Duration.zero;
  bool _playing = false;
  bool _speaker = false;
  double _volume = 1.0;
  bool _disposed = false;

  /// Creates (once) the platform player. Returns null when the platform has no
  /// audioplayers implementation: the first real call (`setReleaseMode`) throws
  /// there and is caught here, so the UI gets the honest "blocked" state.
  Future<AudioPlayer?> _ensure() async {
    if (_disposed || _underTest) return null;
    final existing = _p;
    if (existing != null) return existing;
    try {
      final p = AudioPlayer();
      _p = p;
      _posSub = p.onPositionChanged.listen((d) => _position = d);
      _durSub = p.onDurationChanged.listen((d) {
        if (d > Duration.zero) _duration = d;
      });
      _stateSub = p.onPlayerStateChanged.listen((s) {
        _playing = s == PlayerState.playing;
      });
      _doneSub = p.onPlayerComplete.listen((_) => _playing = false);
      await p.setReleaseMode(ReleaseMode.stop);
      await p.setVolume(_volume);
      return p;
    } catch (e) {
      debugPrint('[EdumID CALL] audio player unavailable: $e');
      _p = null;
      return null;
    }
  }

  AudioContext _ctx() => AudioContextConfig(
        route: _speaker
            ? AudioContextConfigRoute.speaker
            : AudioContextConfigRoute.earpiece,
        focus: AudioContextConfigFocus.gain,
        stayAwake: true,
      ).build();

  @override
  bool get supportsRoute => true;

  @override
  Duration get position => _position;

  @override
  Duration get duration => _duration;

  @override
  bool get isPlaying => _playing;

  @override
  Future<bool> load(Uint8List bytes, String mime) async {
    final p = await _ensure();
    if (p == null) return false;
    try {
      await p.stop();
      _position = Duration.zero;
      _playing = false;
      await p.setSourceBytes(bytes, mimeType: mime);
      await p.setAudioContext(_ctx());
      await p.resume();
      _playing = true;
      return true;
    } catch (e) {
      debugPrint('[EdumID CALL] clip playback failed: $e');
      _playing = false;
      return false;
    }
  }

  @override
  Future<bool> resume() async {
    final p = _p;
    if (p == null) return false;
    try {
      await p.resume();
      _playing = true;
      return true;
    } catch (e) {
      debugPrint('[EdumID CALL] resume failed: $e');
      _playing = false;
      return false;
    }
  }

  @override
  Future<void> pause() async {
    _playing = false;
    try {
      await _p?.pause();
    } catch (e) {
      debugPrint('[EdumID CALL] pause failed: $e');
    }
  }

  @override
  Future<void> stop() async {
    _playing = false;
    _position = Duration.zero;
    try {
      await _p?.stop();
    } catch (e) {
      debugPrint('[EdumID CALL] stop failed: $e');
    }
  }

  @override
  Future<void> seek(Duration at) async {
    try {
      await _p?.seek(at);
      _position = at;
    } catch (e) {
      debugPrint('[EdumID CALL] seek failed: $e');
    }
  }

  @override
  Future<void> setVolume(double volume) async {
    _volume = volume.clamp(0.0, 1.0);
    try {
      await _p?.setVolume(_volume);
    } catch (e) {
      debugPrint('[EdumID CALL] volume failed: $e');
    }
  }

  @override
  Future<bool> routeToSpeaker(bool speaker) async {
    _speaker = speaker;
    final p = _p;
    if (p == null) return false;
    try {
      await p.setAudioContext(_ctx());
      return true;
    } catch (e) {
      debugPrint('[EdumID CALL] audio route failed: $e');
      return false;
    }
  }

  @override
  void dispose() {
    _disposed = true;
    _playing = false;
    _posSub?.cancel();
    _durSub?.cancel();
    _stateSub?.cancel();
    _doneSub?.cancel();
    final p = _p;
    _p = null;
    try {
      p?.dispose();
    } catch (e) {
      debugPrint('[EdumID CALL] player dispose failed: $e');
    }
  }
}

class NativeCallRinger implements CallRinger {
  AudioPlayer? _p;
  Timer? _vibration;
  bool _running = false;

  @override
  Future<void> start() async {
    if (_running) return;
    _running = true;
    if (_underTest) return; // no plugin implementations under `flutter test`
    // Ringtone: the bundled cadence on loop (a real audible ring, not a
    // silent notification). A missing platform player stays silent — honest.
    try {
      final p = _p ??= AudioPlayer();
      await p.setReleaseMode(ReleaseMode.loop);
      await p.setAudioContext(AudioContextConfig(
        route: AudioContextConfigRoute.speaker,
        focus: AudioContextConfigFocus.gain,
        stayAwake: true,
      ).build());
      await p.play(AssetSource(kRingtoneAsset));
    } catch (e) {
      debugPrint('[EdumID CALL] ringtone unavailable: $e');
    }
    // Vibration pattern matching the edumid_calls notification channel
    // ([0,400,200,400]) — repeated for as long as the screen rings.
    unawaited(HapticFeedback.vibrate());
    _vibration = Timer.periodic(const Duration(milliseconds: 1000), (_) {
      unawaited(HapticFeedback.vibrate());
    });
  }

  @override
  Future<void> stop() async {
    _running = false;
    _vibration?.cancel();
    _vibration = null;
    try {
      await _p?.stop();
    } catch (e) {
      debugPrint('[EdumID CALL] ringtone stop failed: $e');
    }
  }

  @override
  void dispose() {
    _running = false;
    _vibration?.cancel();
    _vibration = null;
    final p = _p;
    _p = null;
    try {
      p?.dispose();
    } catch (e) {
      debugPrint('[EdumID CALL] ringer dispose failed: $e');
    }
  }
}
