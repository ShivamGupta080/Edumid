// Ported from teacher_app_hermes.html keyframes hmFlow (9s linear infinite).
// Drives a shifting gradient via AnimationController + AnimatedBuilder.
// The child appears on top of a flowing gradient background.

import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';

/// Animated flowing gradient — prototype keyframe hmFlow.
///
/// The gradient continuously shifts horizontally (300% width over 9s loop),
/// creating a flowing/running effect. The [child] appears on top.
/// Uses TileMode.repeated for seamless loop.
class HmFlow extends StatefulWidget {
  const HmFlow({
    super.key,
    required this.child,
    this.ms = 9000, // 9s matches prototype hmFlow duration
    this.colors,
  });

  final Widget child;
  final int ms;
  final List<Color>? colors;

  @override
  State<HmFlow> createState() => _HmFlowState();
}

class _HmFlowState extends State<HmFlow> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: const Duration(milliseconds: 9000))
    ..repeat();

  @override
  void initState() {
    super.initState();
    // Respect reduced-motion: stop immediately if disabled
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (MediaQuery.of(context).disableAnimations) c.stop();
    });
  }

  @override
  void dispose() {
    c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    if (mp.off) return widget.child;

    // On Low tier, scale duration shorter (65%) for performance
    if (mp.tier == PerfTier.low) {
      c.duration = Duration(milliseconds: (9000 * 0.65).round());
    } else {
      c.duration = const Duration(milliseconds: 9000);
    }

    // Colors: use widget.colors or a prototype-matched default set
    final colors = widget.colors ??
        const [Color(0xFF0721B8), Color(0xFF5318C8), Color(0xFFB3145F), Color(0xFFE04A00)];

    return AnimatedBuilder(
      animation: c,
      builder: (_, child) {
        // t runs 0.0 → 1.0 over each loop iteration
        final t = c.value;
        // Shift the container left by 300% of width over the full loop.
        // The gradient has TileMode.repeated, so shifting by 300% loops seamlessly.
        return Transform(
          transform: Matrix4.identity()
            ..translate(-t * 300.0, 0), // shift left by up to 300% of width
          child: Container(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                colors: colors,
                tileMode: TileMode.repeated,
              ),
            ),
            child: widget.child,
          ),
        );
      },
    );
  }
}

/// Convenience widget: adds HmFlow animated gradient around [child].
Widget hmFlowBar({
  required Widget child,
  List<Color> colors = const [
    Color(0xFF0721B8),
    Color(0xFF5318C8),
    Color(0xFFB3145F),
    Color(0xFFE04A00),
  ],
}) {
  return HmFlow(
    colors: colors,
    child: child,
  );
}