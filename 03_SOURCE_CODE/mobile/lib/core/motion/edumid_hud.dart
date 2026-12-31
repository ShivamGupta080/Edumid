// EdumID HUD layer — the prototype's holographic surface treatment, shared by
// every role screen that carries it (teacher today, parent already has its own
// local copy in parent/parent_hermes.dart).
//
// Tokens come straight from the role prototype, never invented:
//   • hero conic ring   `teacher_app_hermes.html:1699`
//     `conic-gradient(from var(--hm-ang),#22d3ee,#a78bfa,#ff4fd8,#ffb020,#a3ff5c,#22d3ee)`
//   • hero radius 28    `:1511`  (`.id-hero{border-radius:28px}`)
//   • hero glow         `:1700`  `0 0 70px rgba(167,139,250,.28),0 0 120px rgba(34,211,238,.14)`
//   • card radius 16    `:223`   (`.card{border-radius:16px}`)
//   • light glass fill  `:1743`  `--hm-glass:#ffffff` + border `rgba(60,80,255,.16)`
//   • light card shadow `:1502`  `0 10px 30px rgba(50,80,180,.10),inset 0 1px 0 #fff`
//   • brand gradient    `:1433`/`:1444`  135deg cyan→indigo→violet (dark) /
//                                      #0b6bff→#6d4aff→#c026d3 (light)
//   • icon chip soft    `:1434`/`:1445`  `--hm-grad-soft`
//
// Every surface degrades honestly through [MotionProfile]: Ultra gets the flat
// hairline variant (no blur, no ring, no shadow — the prototype switches all of
// it off for reduced motion at `:1731`), reduced-motion gets zero animation.
import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';

import '../perf/motion_profile.dart';

/// The prototype's HUD token set (role-agnostic — the colours are the bundle's).
class EdumidHud {
  const EdumidHud._();

  static const Color cyan = Color(0xFF4DE3FF); // :1432 --hm-cyan (dark)
  static const Color violet = Color(0xFFA78BFA); // :1432 --hm-violet
  static const Color pink = Color(0xFFFF6FD8); // :1432 --hm-pink
  static const Color mint = Color(0xFF5EFFC4); // :1432 --hm-mint
  static const Color amber = Color(0xFFFFB020); // :1699 ring stop
  static const Color lime = Color(0xFFA3FF5C); // :1699 ring stop

  /// Light-theme accents (`:1740` `--c1..--c6`).
  static const Color lightBlue = Color(0xFF1F5BFF);
  static const Color lightViolet = Color(0xFF7C3AED);
  static const Color lightPink = Color(0xFFF0268A);

  /// `.card` / `.stat-card` / `.class-tile` radius (`:223`, `:797`, `:829`).
  static const double radiusCard = 16;

  /// `.id-hero` radius (`:1511`).
  static const double radiusHero = 28;

  /// The hero ring's conic stops — `:1699`.
  static List<Color> ringColors(bool dark) => dark
      ? const [cyan, violet, pink, amber, lime, cyan]
      : const [lightBlue, lightViolet, lightPink, amber, Color(0xFF0FB872), lightBlue];

  /// `--hm-grad` — the brand 135° gradient (`:1433` dark, `:1444` light).
  static LinearGradient brandGradient(bool dark) => dark
      ? const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF4DE3FF), Color(0xFF7B8CFF), Color(0xFFC46BFF)],
          stops: [0, .52, 1],
        )
      : const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF0B6BFF), Color(0xFF6D4AFF), Color(0xFFC026D3)],
          stops: [0, .55, 1],
        );

  /// `--hm-grad-soft` — the tinted icon-chip fill (`:1434` / `:1445`).
  static LinearGradient softGradient(bool dark) => dark
      ? const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0x294DE3FF), Color(0x29A78BFA)],
        )
      : const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0x291F5BFF), Color(0x297C3AED)],
        );

  /// The icon colour that sits on [softGradient] (`:1508` `.stat-card .st-ic`).
  static Color softIcon(bool dark) => dark ? cyan : lightBlue;

  /// Light card fill `#fff → #F6F9FF` (`:1501`, v6 `:1909`).
  static const LinearGradient lightCardFill = LinearGradient(
    begin: Alignment.topCenter,
    end: Alignment.bottomCenter,
    colors: [Color(0xFFFFFFFF), Color(0xFFF6F9FF)],
  );

  /// `--hm-glass-b` hairline (`:1743` light, `:1435` dark).
  static Color hairline(bool dark) =>
      dark ? const Color(0x2978A0FF) : const Color(0x293C50FF);

  /// Card shadow (`:1499` dark, `:1502` light).
  static List<BoxShadow> cardShadow(bool dark) => dark
      ? const [
          BoxShadow(color: Color(0x2E000000), blurRadius: 30, offset: Offset(0, 10)),
        ]
      : const [
          BoxShadow(color: Color(0x1A3250B4), blurRadius: 30, offset: Offset(0, 10)),
        ];

  /// Hero glow (`:1700`).
  static List<BoxShadow> heroGlow(bool dark) => dark
      ? const [
          BoxShadow(color: Color(0x47A78BFA), blurRadius: 70),
          BoxShadow(color: Color(0x2422D3EE), blurRadius: 120),
        ]
      : const [
          BoxShadow(color: Color(0x3D7C3AED), blurRadius: 50, offset: Offset(0, 18)),
          BoxShadow(color: Color(0x1A22D3EE), blurRadius: 90),
        ];
}

/// Paints the 2px conic ring exactly on a rounded surface's edge — the
/// prototype's rotating `conic-gradient(…) border-box` (`:1511-1515`).
class EdumidHudRingPainter extends CustomPainter {
  const EdumidHudRingPainter({
    required this.colors,
    required this.radius,
    this.width = 2,
  });

  final List<Color> colors;
  final double radius;
  final double width;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final rrect = RRect.fromRectAndRadius(
      rect.deflate(width / 2),
      Radius.circular(math.max(0, radius - width / 2)),
    );
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = width
      // CSS conic gradients start at 12 o'clock and turn clockwise;
      // SweepGradient starts at +x, hence the -90° rotation.
      ..shader = SweepGradient(
        colors: colors,
        transform: const GradientRotation(-math.pi / 2),
      ).createShader(rect);
    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(EdumidHudRingPainter old) =>
      old.radius != radius || old.width != width || old.colors != colors;
}

/// Wraps a rounded surface with the HUD ring. Ultra (`flatSurfaces`) keeps the
/// plain hairline instead — the prototype turns the ring off for reduced motion.
class EdumidHudRing extends StatelessWidget {
  const EdumidHudRing({
    super.key,
    required this.child,
    this.radius = EdumidHud.radiusCard,
    this.width = 2,
  });

  final Widget child;
  final double radius;
  final double width;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).flatSurfaces) return child;
    final dark = Theme.of(context).brightness == Brightness.dark;
    return CustomPaint(
      foregroundPainter: EdumidHudRingPainter(
        colors: EdumidHud.ringColors(dark),
        radius: radius,
        width: width,
      ),
      child: child,
    );
  }
}

/// The hero surface (`.id-hero`): brand gradient + glow + conic ring.
class EdumidHeroSurface extends StatelessWidget {
  const EdumidHeroSurface({
    super.key,
    required this.child,
    this.radius = EdumidHud.radiusHero,
    this.padding = const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
    this.gradient,
  });

  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;

  /// Optional brand gradient override (defaults to [EdumidHud.brandGradient]).
  /// The teacher home passes the prototype `linear-gradient(120deg,#0A24C8 ->
  /// #5A1FD8 45% -> #C81874 80% -> #E04A00)`.
  final Gradient? gradient;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final mp = MotionProfile.of(context);
    return EdumidHudRing(
      radius: radius,
      child: Container(
        width: double.infinity,
        clipBehavior: Clip.antiAlias,
        padding: padding,
        decoration: BoxDecoration(
          gradient: gradient ?? EdumidHud.brandGradient(dark),
          borderRadius: BorderRadius.circular(radius),
          boxShadow: mp.off ? null : EdumidHud.heroGlow(dark),
          // Ultra: no ring, just the hairline (§4 / `:1731`).
          border: mp.flatSurfaces
              ? Border.all(color: EdumidHud.hairline(dark))
              : null,
        ),
        child: child,
      ),
    );
  }
}

/// Glass card (`.card` / `.stat-card` / `.class-tile`): the prototype's
/// white→#F6F9FF sheet in light, the blurred glass container in dark.
class EdumidHudCard extends StatelessWidget {
  const EdumidHudCard({
    super.key,
    required this.child,
    this.radius = EdumidHud.radiusCard,
    this.padding = const EdgeInsets.all(16),
    this.ring = false,
    this.onTap,
  });

  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;

  /// Draw the conic HUD ring around the card (hero-like surfaces only).
  final bool ring;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final mp = MotionProfile.of(context);
    final r = BorderRadius.circular(radius);

    Widget surface = Container(
      padding: padding,
      decoration: BoxDecoration(
        gradient: dark
            ? (mp.flatSurfaces
                ? null
                : const LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [Color(0xE60D1427), Color(0xE6070B16)],
                  ))
            : EdumidHud.lightCardFill,
        borderRadius: r,
        border: Border.all(color: EdumidHud.hairline(dark)),
        boxShadow: mp.flatSurfaces ? null : EdumidHud.cardShadow(dark),
      ),
      child: child,
    );
    if (mp.blur && dark) {
      surface = ClipRRect(
        borderRadius: r,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
          child: surface,
        ),
      );
    }
    if (ring) surface = EdumidHudRing(radius: radius, child: surface);
    if (onTap == null) return surface;
    return _HudPress(onTap: onTap!, child: surface);
  }
}

/// The prototype's icon chip: `--hm-grad-soft` fill + cyan icon (`:1508`).
class EdumidIconChip extends StatelessWidget {
  const EdumidIconChip({
    super.key,
    required this.child,
    this.size = 40,
    this.radius = 12,
    this.gradient,
    this.backgroundColor,
    this.boxShadow,
  });

  final Widget child;
  final double size;
  final double radius;
  /// Custom gradient for the chip fill. When not provided, uses the prototype's
  /// `--hm-grad-soft` (cyan → violet at alpha .16).
  final Gradient? gradient;
  /// Custom solid background colour for the chip. When not provided, the gradient
  /// is used (fallback to --hm-grad-soft for backward compatibility).
  final Color? backgroundColor;
  /// Custom box-shadow for the chip. When not provided, uses the prototype's
  /// inset + outer glow effect.
  final List<BoxShadow>? boxShadow;

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    final chipGradient = gradient ?? const LinearGradient(
      begin: Alignment.topLeft,
      end: Alignment.bottomRight,
      colors: [Color(0x294DE3FF), Color(0x29A78BFA)], // --hm-grad-soft: rgba(77,227,255,.16), rgba(167,139,250,.16)
    );
    final chipBoxShadow = boxShadow ?? [
      BoxShadow(color: Color(0x304DE3FF), offset: Offset(0, 0), blurRadius: 18),
      BoxShadow(color: Color(0x304DE3FF), offset: Offset(0, 0), spreadRadius: -1.0),
    ];
    final effectiveBackground = backgroundColor ?? (gradient == null ? null : chipGradient);
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: effectiveBackground is Color ? effectiveBackground : null,
        gradient: effectiveBackground is Gradient ? null : chipGradient,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: chipBoxShadow,
      ),
      child: IconTheme.merge(
        data: IconThemeData(color: EdumidHud.softIcon(dark), size: size * .55),
        child: child,
      ),
    );
  }
}

/// Minimal press-scale (the prototype's `.card:hover translateY(-2px)`), gated
/// by the motion profile so Ultra stays static.
class _HudPress extends StatefulWidget {
  const _HudPress({required this.child, required this.onTap});

  final Widget child;
  final VoidCallback onTap;

  @override
  State<_HudPress> createState() => _HudPressState();
}

class _HudPressState extends State<_HudPress> {
  bool _down = false;

  @override
  Widget build(BuildContext context) {
    final mp = MotionProfile.of(context);
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTapDown: mp.off ? null : (_) => setState(() => _down = true),
      onTapCancel: mp.off ? null : () => setState(() => _down = false),
      onTapUp: mp.off
          ? null
          : (_) {
              setState(() => _down = false);
              widget.onTap();
            },
      onTap: mp.off ? widget.onTap : null,
      child: AnimatedScale(
        duration: mp.off ? Duration.zero : const Duration(milliseconds: 140),
        scale: _down ? .98 : 1,
        child: widget.child,
      ),
    );
  }
}
