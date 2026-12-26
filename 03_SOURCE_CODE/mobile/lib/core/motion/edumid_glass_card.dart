// Glass surface: BackdropFilter blur + translucent border + soft glow.
// Equivalent of .edumidfx-glass / .edumidfx-glass-strong.
import 'dart:ui' show ImageFilter;
import 'package:flutter/material.dart';
import '../perf/motion_profile.dart';
import '../perf/perf_governor.dart';
import 'edumid_motion_theme.dart';

/// Glass surface with selective blur. Strong variant uses 22px blur.
class EdumidGlassCard extends StatelessWidget {
  const EdumidGlassCard({
    super.key,
    required this.child,
    this.radius = EdumidMotion.radiusCard,
    this.padding,
    this.strong = false,
    this.borderColor,
    this.bgColor,
    this.glowColor,
    this.prototypeGlass = false,
  });

  final Widget child;
  final double radius;
  /// Inner padding applied inside the glass surface (the card components
  /// pass their prototype padding here rather than re-implementing the surface).
  final EdgeInsetsGeometry? padding;
  final bool strong;
  final Color? borderColor;
  final Color? bgColor;
  final Color? glowColor;
  /// When true, uses the prototype glass surface: backdrop-filter blur(16px) saturate(1.4),
  /// bg rgba(255,255,255,.62), border 1px solid rgba(80,110,220,.16),
  /// box-shadow: 0 10px 30px rgba(50,80,180,.10), inset 0 1px 0 #fff.
  final bool prototypeGlass;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final dark = Theme.of(context).brightness == Brightness.dark;

    // Prototype glass: backdrop-filter blur(16px) saturate(1.4), bg rgba(255,255,255,.62),
    // border 1px solid rgba(80,110,220,.16), box-shadow: 0 10px 30px rgba(50,80,180,.10), inset 0 1px 0 #fff
    if (prototypeGlass) {
      final bg = bgColor ?? const Color(0xA0FFFFFF); // rgba(255,255,255,.62)
      final border = borderColor ?? const Color(0x29506CD0); // rgba(80,110,205,.16) approx

      if (mp.off) {
        return Container(
          decoration: BoxDecoration(
            color: dark ? const Color(0xFF070B16) : Colors.white,
            borderRadius: BorderRadius.circular(radius),
            border: Border(top: BorderSide(color: Colors.white, width: 1)),
          ),
          child: padding != null ? Padding(padding: padding!, child: child) : child,
        );
      }

      return ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 16.0, sigmaY: 16.0),
          child: Container(
            decoration: BoxDecoration(
              color: bg,
              borderRadius: BorderRadius.circular(radius),
              border: Border(top: BorderSide(color: Colors.white, width: 1)),
              boxShadow: [BoxShadow(color: const Color(0x1A3250B4), blurRadius: 30, offset: Offset(0, 10))],
            ),
            child: padding != null ? Padding(padding: padding!, child: child) : child,
          ),
        ),
      );
    }

    final blurSigma = strong ? 22.0 : 16.0;
    final bg = bgColor ?? (dark
        ? const Color(0x8F0D1427)
        : colorMix(cs.surface, Colors.white, 0.78));
    final border = borderColor ?? (dark
        ? const Color(0x2978A0FF)
        : colorMix(cs.outlineVariant, Colors.black, 0.55));
    final glow = glowColor ?? (dark
        ? const Color(0x2E4DE3FF)
        : const Color(0x243C5ADC));

    if (mp.off) {
      return Container(
        decoration: BoxDecoration(
          color: dark ? const Color(0xFF070B16) : Colors.white,
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(color: border, width: 1),
        ),
        child: padding != null ? Padding(padding: padding!, child: child) : child,
      );
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: blurSigma, sigmaY: blurSigma),
        child: Container(
          decoration: BoxDecoration(
            color: bg,
            borderRadius: BorderRadius.circular(radius),
            border: Border.all(color: border, width: 1),
            boxShadow: mp.tier == PerfTier.full
                ? [BoxShadow(color: glow, blurRadius: 22, offset: const Offset(0, 8))]
                : null,
          ),
          child: padding != null ? Padding(padding: padding!, child: child) : child,
        ),
      ),
    );
  }
}

/// Mix two colors with a weight (CSS color-mix approximation).
Color colorMix(Color a, Color b, double weightA) {
  final w = weightA.clamp(0.0, 1.0);
  return Color.fromARGB(
    ((a.alpha * w + b.alpha * (1 - w)) ~/ 1).clamp(0, 255),
    ((a.red * w + b.red * (1 - w)) ~/ 1).clamp(0, 255),
    ((a.green * w + b.green * (1 - w)) ~/ 1).clamp(0, 255),
    ((a.blue * w + b.blue * (1 - w)) ~/ 1).clamp(0, 255),
  );
}
