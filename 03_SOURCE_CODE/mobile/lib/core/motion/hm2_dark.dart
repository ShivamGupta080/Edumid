// Dark-theme animation primitives for the EdumID Hermes teacher home (T1).
// Light-theme files are NOT touched; this file only adds the dark widgets
// named in 15_home.md §4 (LightOnly, GlowPulse, SpinBorder, GradientText,
// MeshGradient) plus exprRise. All loops respect MotionProfile (reduced
// motion -> instant child, no controller).
//
// Flutter 3.24.5: Color.withOpacity only (no Color.withValues).
library;

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../perf/motion_profile.dart';
import 'hm2_animations.dart';

/// Conditional child: [light] in light theme, [dark] in dark theme.
class LightOnly extends StatelessWidget {
  const LightOnly({super.key, required this.light, required this.dark});
  final Widget light;
  final Widget dark;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    return MotionProfile.of(context).off ? (isDark ? dark : light) : (isDark ? dark : light);
  }
}

/// FAB glow pulse: a soft expanding halo behind the FAB (dark theme, 3.2s).
class GlowPulse extends StatelessWidget {
  const GlowPulse({super.key, required this.child, this.color = const Color(0xFF4DE3FF), this.duration = const Duration(milliseconds: 3200)});
  final Widget child;
  final Color color;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).off) return child;
    return HmLoop(
      duration: duration,
      child: child,
      builder: (_, t, ch) => Stack(
        alignment: Alignment.center,
        children: [
          DecoratedBox(
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              boxShadow: [
                BoxShadow(color: color.withOpacity(0.35 * (1 - t)), spreadRadius: 44 * t, blurRadius: 70 * t),
              ],
            ),
          ),
          if (ch != null) ch,
        ],
      ),
    );
  }
}

/// Rotating gradient border around the profile hero (dark theme, 6s linear).
class SpinBorder extends StatelessWidget {
  const SpinBorder({super.key, required this.child, this.duration = const Duration(seconds: 6)});
  final Widget child;
  final Duration duration;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).off) return child;
    return HmLoop(
      duration: duration,
      builder: (_, t, __) => Stack(
        alignment: Alignment.center,
        children: [
          Transform.rotate(
            angle: t * 2 * math.pi,
            child: const DecoratedBox(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: SweepGradient(
                  colors: [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A), Color(0xFF4DE3FF)],
                ),
              ),
            ),
          ),
          Padding(padding: const EdgeInsets.all(3), child: ClipOval(child: child)),
        ],
      ),
    );
  }
}

/// Gradient-text heading / number (dark theme). [seconds] is the shimmer period.
class GradientText extends StatelessWidget {
  const GradientText(
    this.data, {
    super.key,
    this.style,
    this.seconds = 8,
    this.colors = const [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A), Color(0xFF4DE3FF)],
  });
  final String data;
  final TextStyle? style;
  final int seconds;
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).off) return Text(data, style: style);
    return HmLoop(
      duration: Duration(seconds: seconds),
      builder: (_, t, __) => ShaderMask(
        shaderCallback: (r) => LinearGradient(
          begin: Alignment(-1.0 + t, 0),
          end: Alignment(1.0 + t, 0),
          colors: colors,
          tileMode: TileMode.mirror,
        ).createShader(r),
        blendMode: BlendMode.srcATop,
        child: Text(data, style: style),
      ),
    );
  }
}

/// Moving mesh gradient behind a filled button (dark theme, ~6-8s).
class MeshGradient extends StatelessWidget {
  const MeshGradient(
    {super.key, required this.child, this.duration = const Duration(seconds: 8),
    this.colors = const [Color(0xFF4DE3FF), Color(0xFF7C3AED), Color(0xFFF0268A)]});
  final Widget child;
  final Duration duration;
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).off) return child;
    return HmFlowGradient(child: child, duration: duration, colors: colors);
  }
}

/// Dark-theme entrance: cards rise 550ms (hmRise) instead of light's 700ms
/// spring, per 15_home.md §4. [delay] staggers consecutive cards.
Widget darkRise(Widget child, {Duration delay = Duration.zero}) => HmOnce(
  duration: const Duration(milliseconds: 550),
  delay: delay,
  curve: hmEase,
  builder: (_, t, ch) => Opacity(
    opacity: t.clamp(0.0, 1.0),
    child: Transform.translate(
        offset: Offset(0, 14 * (1 - t)),
        child: Transform.scale(scale: .985 + .015 * t, child: ch ?? const SizedBox.shrink())),
  ),
  child: child,
);
