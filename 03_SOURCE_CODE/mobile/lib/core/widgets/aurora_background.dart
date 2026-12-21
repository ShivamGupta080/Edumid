// Aurora / mesh background — the Hermes bundle's §8.10 item that was missing.
//
// Four soft radial blobs (cyan, violet, pink, amber) drift slowly behind the
// screen content. Full tier only (MotionProfile.aurora); Low and Ultra get the
// plain scaffold colour, and widget tests / previews without a PerfScope get no
// painter at all so pumpAndSettle stays deterministic.
//
// Cost control (bundle rule): the painter repaints at ~24 fps, not at the
// device frame rate, it is wrapped in a RepaintBoundary, and the drift timer is
// stopped whenever the app goes to the background.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../perf/motion_profile.dart';

class AuroraBackground extends StatefulWidget {
  const AuroraBackground({
    super.key,
    required this.child,
    this.blobScale = 1.0,
    this.opacity = 1.0,
  });

  final Widget child;

  /// 0.6 = subtle wash, 1.0 = full bundle look, 1.4 = heavy (hero/splash).
  final double blobScale;

  /// Overall blob alpha multiplier (dark and light themes need different weight).
  final double opacity;

  @override
  State<AuroraBackground> createState() => _AuroraBackgroundState();
}

class _AuroraBackgroundState extends State<AuroraBackground> with WidgetsBindingObserver {
  static const _frame = Duration(milliseconds: 42); // ~24 fps
  static const _period = Duration(seconds: 26); // one full drift cycle

  final _clock = ValueNotifier<double>(0);
  Timer? _timer;
  int _t0 = 0;
  bool _active = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync(MotionProfile.of(context).aurora);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final resumed = state == AppLifecycleState.resumed;
    if (resumed == _active) return;
    _sync(resumed && MotionProfile.of(context).aurora);
  }

  void _sync(bool on) {
    _active = on;
    _timer?.cancel();
    _timer = null;
    if (!on) return;
    _t0 = DateTime.now().millisecondsSinceEpoch;
    _timer = Timer.periodic(_frame, (_) {
      final ms = DateTime.now().millisecondsSinceEpoch - _t0;
      _clock.value = (ms % _period.inMilliseconds) / _period.inMilliseconds;
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    _clock.dispose();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final on = MotionProfile.of(context).aurora;
    if (!on) return widget.child;
    return Stack(
      fit: StackFit.passthrough,
      children: [
        Positioned.fill(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: CustomPaint(
                painter: _AuroraPainter(
                  clock: _clock,
                  scale: widget.blobScale,
                  opacity: widget.opacity,
                  dark: Theme.of(context).brightness == Brightness.dark,
                ),
              ),
            ),
          ),
        ),
        widget.child,
      ],
    );
  }
}

class _AuroraPainter extends CustomPainter {
  _AuroraPainter({
    required this.clock,
    required this.scale,
    required this.opacity,
    required this.dark,
  }) : super(repaint: clock);

  final ValueNotifier<double> clock;
  final double scale;
  final double opacity;
  final bool dark;

  @override
  void paint(Canvas canvas, Size size) {
    final t = clock.value * math.pi * 2;
    final w = size.width;
    final h = size.height;
    final shortest = math.min(w, h);

    // Bundle palette: cyan #4DE3FF, violet #A78BFA, pink #FF6FD8, amber #FFC46B.
    final blobs = <(Color, double, double, double, double)>[
      (const Color(0xFF4DE3FF), 0.22, 0.18, 0.46, 0.0),
      (const Color(0xFFA78BFA), 0.82, 0.30, 0.40, 1.9),
      (const Color(0xFFFF6FD8), 0.30, 0.86, 0.38, 3.4),
      (const Color(0xFFFFC46B), 0.88, 0.92, 0.30, 5.1),
    ];

    final weight = (dark ? 0.30 : 0.22) * opacity;

    for (final (color, ax, ay, r, phase) in blobs) {
      final cx = (ax + 0.055 * math.sin(t + phase)) * w;
      final cy = (ay + 0.045 * math.cos(t * 0.8 + phase)) * h;
      final radius = shortest * r * scale * (1 + 0.06 * math.sin(t * 0.7 + phase));
      final rect = Rect.fromCircle(center: Offset(cx, cy), radius: radius);
      final paint = Paint()
        ..shader = RadialGradient(
          colors: [
            color.withOpacity(weight),
            color.withOpacity(0.0),
          ],
          stops: const [0.0, 1.0],
        ).createShader(rect)
        ..blendMode = BlendMode.plus;
      canvas.drawRect(rect, paint);
    }
  }

  @override
  bool shouldRepaint(_AuroraPainter old) =>
      old.scale != scale || old.opacity != opacity || old.dark != dark;
}
