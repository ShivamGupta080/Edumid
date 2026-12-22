// Gradient outline border — CSS equivalent of a gradient border box.
// Prototype: `conic-gradient(from var(--hm-ang), …)` ring on hero cards.
// Flutter: CustomPaint with SweepGradient stroke on the card edge.
import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';
import 'edumid_motion_theme.dart';

/// Which gradient to draw on the border edge.
enum BorderGradient {
  /// Rotating conic gradient (hero/HUD ring look).
  rotating,
  /// Static linear gradient on the border edge.
  staticLinear,
}

/// Gradient border ring around a card/surface.
/// Shows a rotating/conic gradient on the edge — visible on Full + Low tiers.
class EdumidGradientBorder extends StatelessWidget {
  const EdumidGradientBorder({
    super.key,
    required this.child,
    this.radius = EdumidMotion.radiusCard,
    this.width = 2.0,
    this.colors,
    this.gradient = BorderGradient.rotating,
  });

  final Widget child;
  final double radius;
  final double width;
  final List<Color>? colors;
  final BorderGradient gradient;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;

    final edgeColors = colors ??
        (dark
            ? const [
                Color(0xFF4DE3FF),
                Color(0xFFA78BFA),
                Color(0xFFFF6FD8),
                Color(0xFF5EFFC4),
                Color(0xFF4DE3FF),
              ]
            : [
                cs.primary,
                const Color(0xFF00C2FF),
                const Color(0xFFF0268A),
                const Color(0xFFFFB020),
                cs.primary,
              ]);

    if (mp.tier == PerfTier.ultra || mp.off) {
      return Container(
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(color: cs.outlineVariant, width: width),
        ),
        child: child,
      );
    }

    return CustomPaint(
      painter: _GradientBorderPainter(
        colors: edgeColors,
        radius: radius,
        width: width,
        gradient: gradient,
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: child,
      ),
    );
  }
}

class _GradientBorderPainter extends CustomPainter {
  _GradientBorderPainter({
    required this.colors,
    required this.radius,
    required this.width,
    required this.gradient,
  });

  final List<Color> colors;
  final double radius;
  final double width;
  final BorderGradient gradient;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final rrect = RRect.fromRectAndRadius(
      rect.deflate(width / 2),
      Radius.circular(math.max(0, radius - width / 2)),
    );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = width;

    if (gradient == BorderGradient.staticLinear) {
      paint
        ..shader = LinearGradient(
          colors: colors,
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ).createShader(rect);
    } else {
      paint
        ..shader = SweepGradient(
          colors: colors,
          transform: const GradientRotation(-math.pi / 2),
        ).createShader(rect);
    }

    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(_GradientBorderPainter old) =>
      old.colors != colors ||
      old.radius != radius ||
      old.width != width ||
      old.gradient != gradient;
}

/// Card with gradient border + optional inner fill.
class EdumidGradientBorderCard extends StatelessWidget {
  const EdumidGradientBorderCard({
    super.key,
    required this.child,
    this.radius = EdumidMotion.radiusCard,
    this.colors,
    this.fillColor,
    this.borderWidth = 2.0,
    this.padding,
  });

  final Widget child;
  final double radius;
  final List<Color>? colors;
  final Color? fillColor;
  final double borderWidth;
  final EdgeInsetsGeometry? padding;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final fill = fillColor ?? cs.surfaceContainer;

    return EdumidGradientBorder(
      radius: radius,
      width: borderWidth,
      colors: colors,
      child: Container(
        padding: padding,
        decoration: BoxDecoration(
          color: fill,
          borderRadius: BorderRadius.circular(radius),
        ),
        child: child,
      ),
    );
  }
}
