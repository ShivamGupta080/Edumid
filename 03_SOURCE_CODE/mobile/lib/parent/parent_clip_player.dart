// Inline voice-clip player for the parent app (owner bug 3, 2026-12-20:
// "voice message play nahi hua, download button aaya").
//
// Used in TWO places, same widget:
//   • the connected state of the full-screen call screen
//     (`parent_incoming_call.dart`), and
//   • the notice detail sheet (`parent_screens.dart` → ParentNoticesScreen).
//
// UI TRUTH: the prototype has no clip player of its own — the owner asked for a
// real one in the call screen's `.call-mock` visual language: play/pause,
// progress bar, duration ("0:12"), "Playing…". It is deliberately minimal: one
// round play/pause button, a seekable progress bar, the time row, and the
// "Download clip" action demoted to a small secondary link underneath (the
// owner: primary = play, download secondary).
//
// ENDPOINT (live, verified): GET /school/notices/asset/:assetId via
// `Api.fetchNoticeAssetBytes`, which URL-encodes the assetId
// (`uploads/<uuid>.m4a` raw → 404 NOTICE_ASSET_FOUND; encoded → 200 audio/mp4).
//
// HONESTY: when the browser/device refuses playback the card says
// "Audio blocked — tap to play" and the button retries. It never shows a
// playing state that is not real.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart' show SchedulerPhase, SchedulerBinding;

import '../api.dart';
import '../core/theme/hermes_theme.dart' show HermesExt;
import '../student/pdf_download.dart' as dl;
import 'parent_call_audio.dart';
import 'parent_call_audio_io.dart'
    if (dart.library.js_interop) 'parent_call_audio_web.dart';

class ParentClipPlayer extends StatefulWidget {
  const ParentClipPlayer({
    super.key,
    required this.api,
    required this.assetId,
    required this.name,
    this.durationSec,
    this.player,
    this.onDark = false,
    this.showDownload = true,
    this.autoplay = false,
    this.onBlocked,
  });

  final Api api;

  /// The raw assetId from GET /parent/notices (`uploads/<uuid>.m4a`). Encoded
  /// inside `Api.fetchNoticeAssetBytes` — never build the URL by hand.
  final String assetId;
  final String name;

  /// `durationSec` from the notice attachment — the fallback total when the
  /// platform player has not reported a duration yet.
  final int? durationSec;

  /// Injected player (tests); defaults to the platform implementation.
  final CallClipPlayer? player;

  /// Light text on the dark call surface.
  final bool onDark;

  final bool showDownload;
  final bool autoplay;

  /// Fired after every play attempt: true when playback is blocked/failed, so
  /// the host screen can show the real notice text instead of a fake player.
  final void Function(bool blocked)? onBlocked;

  @override
  State<ParentClipPlayer> createState() => _ParentClipPlayerState();
}

class _ParentClipPlayerState extends State<ParentClipPlayer> {
  late final CallClipPlayer _player;
  late final bool _ownsPlayer;

  Timer? _ticker;
  bool _loading = false;
  bool _loaded = false;
  bool _blocked = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _ownsPlayer = widget.player == null;
    _player = widget.player ?? createCallClipPlayer();
    _ticker = Timer.periodic(const Duration(milliseconds: 250), (_) {
      if (!mounted) return;
      if (_player.isPlaying || _loaded) setState(() {});
    });
    // Autoplay AFTER the first frame: starting the async fetch/play inside
    // initState can call back into the host's setState during the build phase
    // ("setState() called during build").
    if (widget.autoplay) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) unawaited(_toggle());
      });
    }
  }

  @override
  void dispose() {
    _ticker?.cancel();
    if (_ownsPlayer) _player.dispose();
    super.dispose();
  }

  Duration get _total {
    final d = _player.duration;
    if (d > Duration.zero) return d;
    final secs = widget.durationSec ?? 0;
    return Duration(seconds: secs);
  }

  Future<void> _toggle() async {
    if (_loading) return;
    if (_player.isPlaying) {
      await _player.pause();
      if (mounted) setState(() {});
      return;
    }
    setState(() {
      _loading = true;
      _blocked = false;
      _error = null;
    });
    var ok = false;
    String? error;
    if (!_loaded) {
      try {
        final bytes = await widget.api.fetchNoticeAssetBytes(widget.assetId);
        ok = await _player.load(bytes, _mime());
      } catch (e) {
        error = 'Could not load the clip: $e';
      }
    } else {
      ok = await _player.resume();
    }
    if (!mounted) return;
    setState(() {
      _loading = false;
      _loaded = ok || _loaded;
      _blocked = !ok;
      _error = error;
    });
    // Never notify the host during a build/layout phase (that is what
    // "setState() called during build" is made of) — defer to after the frame.
    final notify = widget.onBlocked;
    if (notify != null) {
      if (SchedulerBinding.instance.schedulerPhase ==
          SchedulerPhase.persistentCallbacks) {
        WidgetsBinding.instance
            .addPostFrameCallback((_) => notify(!ok));
      } else {
        notify(!ok);
      }
    }
  }

  String _mime() {
    final n = widget.name.toLowerCase();
    if (n.endsWith('.mp3')) return 'audio/mpeg';
    if (n.endsWith('.wav')) return 'audio/wav';
    if (n.endsWith('.ogg') || n.endsWith('.oga')) return 'audio/ogg';
    if (n.endsWith('.webm')) return 'audio/webm';
    return 'audio/mp4'; // .m4a / .mp4 / .aac — what the backend serves
  }

  Future<void> _seekTo(double fraction) async {
    if (!_loaded) return;
    final total = _total;
    if (total <= Duration.zero) return;
    final at = Duration(milliseconds: (total.inMilliseconds * fraction).round());
    await _player.seek(at);
    if (mounted) setState(() {});
  }

  Future<void> _download() async {
    final messenger = ScaffoldMessenger.of(context);
    try {
      final bytes = await widget.api.fetchNoticeAssetBytes(widget.assetId);
      final saved = await dl.downloadBytes(bytes, widget.name, _mime());
      messenger.showSnackBar(
          SnackBar(content: Text('Clip saved (${bytes.length} bytes) → $saved')));
    } catch (e) {
      messenger.showSnackBar(SnackBar(content: Text('Clip download failed: $e')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final dark = widget.onDark;
    // Bundle tokens: the clip player sits on the notice sheet (normal surfaces)
    // or inside the dark call surface (`onDark`). Brand hexes were removed —
    // only white-on-dark stays, which is the semantic overlay colour.
    final cs = Theme.of(context).colorScheme;
    final fg = dark ? Colors.white : cs.onSurface;
    final dim = dark ? const Color(0xB3FFFFFF) : cs.onSurfaceVariant;
    final accent = dark ? HermesExt.mint : cs.primary;
    final total = _total;
    final pos = _player.position;
    final fraction = total > Duration.zero
        ? (pos.inMilliseconds / total.inMilliseconds).clamp(0.0, 1.0)
        : 0.0;

    final String status;
    if (_error != null) {
      status = _error!;
    } else if (_blocked) {
      status = 'Audio blocked — tap to play';
    } else if (_loading) {
      status = 'Loading clip…';
    } else if (_player.isPlaying) {
      status = 'Playing…';
    } else if (_loaded) {
      status = 'Paused';
    } else {
      status = 'Tap to play the school’s voice clip';
    }

    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
      decoration: BoxDecoration(
        color: dark ? const Color(0x1FFFFFFF) : cs.surfaceContainerHigh,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              _roundButton(
                icon: _player.isPlaying ? Icons.pause : Icons.play_arrow,
                color: accent,
                onTap: _loading ? null : _toggle,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(widget.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: fg)),
                    const SizedBox(height: 6),
                    _progressBar(fraction, accent, dark),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        Text('${callClock(pos)} / ${callClock(total)}',
                            style: TextStyle(fontSize: 11, color: dim)),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(status,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              textAlign: TextAlign.right,
                              style: TextStyle(fontSize: 11, color: dim)),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (widget.showDownload)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: _download,
                style: TextButton.styleFrom(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  minimumSize: const Size(0, 32),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                icon: Icon(Icons.download_outlined, size: 15, color: dim),
                label: Text('Download clip',
                    style: TextStyle(fontSize: 11.5, color: dim)),
              ),
            ),
        ],
      ),
    );
  }

  Widget _progressBar(double fraction, Color accent, bool dark) {
    final cs = Theme.of(context).colorScheme;
    return LayoutBuilder(
      builder: (context, constraints) => GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (d) {
          final w = constraints.maxWidth;
          if (w <= 0) return;
          unawaited(_seekTo((d.localPosition.dx / w).clamp(0.0, 1.0)));
        },
        child: SizedBox(
          height: 14,
          child: Center(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(4),
              child: LinearProgressIndicator(
                value: fraction,
                minHeight: 5,
                backgroundColor: dark
                    ? const Color(0x33FFFFFF)
                    : cs.outlineVariant,
                valueColor: AlwaysStoppedAnimation<Color>(accent),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _roundButton({
    required IconData icon,
    required Color color,
    required VoidCallback? onTap,
  }) =>
      Material(
        color: color.withOpacity(0.16),
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onTap,
          child: SizedBox(
            width: 46,
            height: 46,
            child: Icon(icon, size: 26, color: color),
          ),
        ),
      );
}
