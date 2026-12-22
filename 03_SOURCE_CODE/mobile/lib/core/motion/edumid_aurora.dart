// Aurora / mesh background — drifting soft radial blobs behind screen content.
// Prototype equivalence: teacher_app_hermes.html / parent_app_hermes.html
// hero glow + ambient neon background.
// Respects MotionProfile: Full + Low get light drift; Ultra / reduced-motion = off.
import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';

/// Animated aurora blobs that drift behind screen content.
/// Full tier: 4 blobs, full opacity, continuous drift.
/// Low tier: 2 blobs, reduced opacity, slower drift.
/// Ultra / off: nothing rendered (child passes through).
class AuroraBackground extends StatefulWidget {
  const AuroraBackground({
    super.key,
    required this.child,
    this.blobScale = 1.0,
    this.opacity = 1.0,
    this.dark = false,
  });

  final Widget child;
  final double blobScale;
  final double opacity;
  final bool dark;

  @override
  State<AuroraBackground> createState() => _AuroraBackgroundState();
}

class _AuroraBackgroundState extends State<AuroraBackground>
    with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    // No inherited lookup here (throws before initState completes); the tier is
    // applied in didChangeDependencies.
    _c = AnimationController(vsync: this, duration: const Duration(seconds: 6));
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final mp = MotionProfile.of(context);
    // Honor test/preview binding (no PerfScope ancestor → enabled == false)
    // and Ultra/reduced-motion: no ticking controller in those cases.
    if (mp.tier == PerfTier.ultra || mp.off || !mp.enabled) {
      _c.stop();
      return;
    }
    _c.duration = mp.tier == PerfTier.low
        ? const Duration(seconds: 8)
        : const Duration(seconds: 6);
    if (!_c.isAnimating) _c.repeat(reverse: true);
  }

  @override
  void didUpdateWidget(AuroraBackground oldWidget) {
    super.didUpdateWidget(oldWidget);
    final mp = MotionProfile.of(context);
    if (mp.tier == PerfTier.ultra || mp.off || !mp.enabled) {
      _c.stop();
    } else if (!_c.isAnimating) {
      _c.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.tier == PerfTier.ultra || mp.off) return widget.child;

    final blobCount = mp.tier == PerfTier.low ? 2 : 4;
    final blobOpacity = (widget.opacity * (mp.tier == PerfTier.low ? 0.5 : 1.0)).clamp(0.0, 1.0);

    return Stack(
      children: [
        // Aurora blobs BEHIND content (prototype: glow content ke peeche hai)
        Positioned.fill(
          child: IgnorePointer(
            child: RepaintBoundary(
              child: AnimatedBuilder(
                animation: _c,
                builder: (_, child) {
                  final t = _c.value;
                  return CustomPaint(
                    painter: _AuroraPainter(
                      t: t,
                      count: blobCount,
                      scale: widget.blobScale,
                      opacity: blobOpacity,
                      dark: widget.dark,
                    ),
                    size: Size.infinite,
                  );
                },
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
    required this.t,
    required this.count,
    required this.scale,
    required this.opacity,
    required this.dark,
  });

  final double t;
  final int count;
  final double scale;
  final double opacity;
  final bool dark;

  // Bundle palette: cyan #4DE3FF, violet #A78BFA, pink #FF6FD8, amber #FFC46B
  static final List<List<double>> _blobDefs = [
    [0x4D / 255, 0xE3 / 255, 0xFF / 255, 0.22, 0.18, 0.46, 0.0],
    [0xA7 / 255, 0x8B / 255, 0xFA / 255, 0.82, 0.30, 0.40, 1.9],
    [0xFF / 255, 0x6F / 255, 0xD8 / 255, 0.30, 0.86, 0.38, 3.4],
    [0xFF / 255, 0xC4 / 255, 0x6B / 255, 0.88, 0.92, 0.30, 5.1],
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final shortest = math.min(w, h);
    final weight = (dark ? 0.30 : 0.22) * opacity;

    for (int i = 0; i < count; i++) {
      final def = _blobDefs[i % _blobDefs.length];
      final r = def[0];
      final g = def[1];
      final b = def[2];
      final ax = def[3];
      final ay = def[4];
      final rad = def[5];
      final phase = def[6];

      final cx = (ax + 0.055 * math.sin(t * math.pi * 2 + phase)) * w;
      final cy = (ay + 0.045 * math.cos(t * math.pi * 2 * 0.8 + phase)) * h;
      final radius = shortest * rad * scale * (1 + 0.06 * math.sin(t * math.pi * 2 * 0.7 + phase));

      final rect = Rect.fromCircle(
        center: Offset(cx, cy),
        radius: radius,
      );
      final paint = Paint()
        ..shader = RadialGradient(
          colors: [
            Color.fromRGBO(
              (r * 255).round(),
              (g * 255).round(),
              (b * 255).round(),
              weight,
            ),
            Color.fromRGBO(
              (r * 255).round(),
              (g * 255).round(),
              (b * 255).round(),
              0.0,
            ),
          ],
          stops: const [0.0, 1.0],
        ).createShader(rect)
        ..blendMode = BlendMode.plus;
      canvas.drawRect(rect, paint);
    }
  }

  @override
  bool shouldRepaint(_AuroraPainter old) => old.t != t;
}
