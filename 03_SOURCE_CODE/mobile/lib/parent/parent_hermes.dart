// Parent-local Hermes bundle layer (HERMES_UI_HANDOFF.md §3, §7, §8.9-10).
//
// The shared role-agnostic pieces live in core/widgets (aurora, icon motion,
// count-up, press scale, scroll progress) and the stagger primitive is
// PrEntrance in principal_widgets. This file only adds what the parent screens
// need on top, so the parent lane never re-implements the bundle:
//
//   • ParHeroCard  — 28px hero with the REAL HermesExt 135° gradient (+glow),
//                    never the pastel surfaceContainerHighest fallback.
//   • ParGlassCard — glass surface: BackdropFilter blur + glassBorder on Full,
//                    solid surfaceContainer (no blur) on Low/Ultra (§4 matrix).
//   • ParTierChip  — "Animations · Full/Low/Ultra" indicator on the dashboard
//                    (C3); tapping it opens Settings → Animations.
//   • parSuccessHaptic — double mediumImpact pulse on approve/confirm success
//                    (§7.4); haptics run on every tier.
//   • parCacheExtent — small cache extent on Low/Ultra lists (§7.7).
import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/perf/motion_profile.dart';
import '../core/perf/perf_governor.dart';
import '../core/theme/hermes_theme.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';

/* ------------------------------------------------------------------ */
/* Holographic HUD ring — the prototype's conic-gradient border        */
/* ------------------------------------------------------------------ */

/// The prototype's `conic-gradient(from var(--hm-ang), …)` ring colours.
///
/// Dark set `parent_app_hermes.html:1419` (`.id-hero,.verify-hero`):
/// `#4de3ff → #a78bfa → #ff6fd8 → #5effc4 → #4de3ff`.
/// Light card set `:1845` + the v6 override `:1910`:
/// `var(--ac) → #00C2FF → #F0268A → #FFB020 → var(--ac)`, and `--ac` is
/// `#1F5BFF` for every `.card` (`:1709`) — our `cs.primary`.
List<Color> parHudRingColors(ColorScheme cs) => cs.brightness == Brightness.dark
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
      ];

/// Paints the 2px conic ring exactly on the surface's rounded edge.
class ParHudRingPainter extends CustomPainter {
  const ParHudRingPainter({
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
      // CSS `conic-gradient(from 0deg, …)` starts at the top and turns
      // clockwise; SweepGradient starts at +x, hence the -90° rotation.
      ..shader = SweepGradient(
        colors: colors,
        transform: const GradientRotation(-math.pi / 2),
      ).createShader(rect);
    canvas.drawRRect(rrect, paint);
  }

  @override
  bool shouldRepaint(ParHudRingPainter old) =>
      old.radius != radius || old.width != width || old.colors != colors;
}

/// Wraps a rounded surface with the HUD ring.
///
/// Ultra (`flatSurfaces`) keeps the plain `outlineVariant` hairline instead —
/// the prototype switches every shadow/border animation off there
/// (`parent_app_hermes.html:2104-2131`).
class ParHudRing extends StatelessWidget {
  const ParHudRing({
    super.key,
    required this.child,
    this.radius = 24,
    this.width = 2,
  });

  final Widget child;
  final double radius;
  final double width;

  @override
  Widget build(BuildContext context) {
    if (MotionProfile.of(context).flatSurfaces) return child;
    return CustomPaint(
      foregroundPainter: ParHudRingPainter(
        colors: parHudRingColors(Theme.of(context).colorScheme),
        radius: radius,
        width: width,
      ),
      child: child,
    );
  }
}

/// Hermes hero surface (prototype `.id-hero`): the bundle's 135° brand
/// gradient in BOTH brightnesses, radius 24 / padding 20×16 (`:399-403`), the
/// prototype's violet hero glow (`:1771` light, `:1420` dark) and the HUD ring.
/// Ultra gets the flat variant (no glow, hairline border).
class ParHeroCard extends StatelessWidget {
  const ParHeroCard({
    super.key,
    required this.child,
    this.radius = 24,
    this.padding = const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
  });

  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ext = Theme.of(context).extension<HermesExt>();
    final mp = MotionProfile.of(context);
    final gradient = ext?.linear ??
        LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [cs.primary, cs.secondary, cs.tertiary],
          stops: const [0, .53, 1],
        );
    // `.id-hero` glow — light `:1771` `0 22px 50px rgba(106,44,240,.5)`,
    // dark `:1420` `0 0 50px rgba(77,227,255,.16)`. Ultra: none (§4).
    final glow = mp.off
        ? null
        : <BoxShadow>[
            if (cs.brightness == Brightness.dark)
              const BoxShadow(color: Color(0x294DE3FF), blurRadius: 50)
            else
              const BoxShadow(
                  color: Color(0x806A2CF0),
                  blurRadius: 50,
                  offset: Offset(0, 22)),
            ...?ext?.glow,
          ];
    return ParHudRing(
      radius: radius,
      child: Container(
        width: double.infinity,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: cs.primaryContainer,
          gradient: gradient,
          borderRadius: BorderRadius.circular(radius),
          boxShadow: glow,
          // Ultra: no ring, just the hairline border (§4).
          border: mp.flatSurfaces ? Border.all(color: cs.outlineVariant) : null,
        ),
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// Glass card: the prototype's `.card` fill + HUD ring.
///
/// Light: `linear-gradient(180deg,#fff,#F6F9FF)` (`:1844`, v6 `:1909`) under
/// the conic ring. Dark: the glass container (`BackdropFilter` blur on Full).
/// Low keeps the glass without blur, Ultra paints a solid `surfaceContainer`
/// with the plain hairline (no ring, no shadow — `:2104-2131`).
class ParGlassCard extends StatelessWidget {
  const ParGlassCard({
    super.key,
    required this.child,
    this.radius = 24,
    this.padding = const EdgeInsets.all(14),
    this.onTap,
  });

  final Widget child;
  final double radius;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ext = Theme.of(context).extension<HermesExt>();
    final mp = MotionProfile.of(context);
    final r = BorderRadius.circular(radius);
    // Light cards are the prototype's white→#F6F9FF sheet, not the tonal
    // `surfaceContainer`; the dark set keeps the glass container.
    final fill = (!mp.flatSurfaces && cs.brightness == Brightness.light)
        ? const LinearGradient(
            begin: Alignment.topCenter,
            end: Alignment.bottomCenter,
            colors: [Color(0xFFFFFFFF), Color(0xFFF6F9FF)],
          )
        : null;

    Widget surface = Container(
      padding: padding,
      decoration: BoxDecoration(
        // Blur is Full-only; everything else paints the solid container.
        color: fill != null
            ? null
            : (mp.blur ? (ext?.glass ?? cs.surfaceContainer) : cs.surfaceContainer),
        gradient: fill,
        borderRadius: r,
        border: mp.flatSurfaces ? Border.all(color: cs.outlineVariant) : null,
        boxShadow: mp.off ? null : [BoxShadow(color: const Color(0x1A3250B4), blurRadius: 30, offset: Offset(0, 10))],
      ),
      child: child,
    );
    if (mp.blur) {
      surface = ClipRRect(
        borderRadius: r,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
          child: surface,
        ),
      );
    }
    if (!mp.flatSurfaces) surface = ParHudRing(radius: radius, child: surface);
    if (onTap == null) return surface;
    return PressScale(onTap: onTap, child: surface);
  }
}

/// Small dashboard indicator: "Animations · Full" / "· Low" / "· Ultra".
/// Tapping opens Settings → Animations (`PerfSettingTile`). Hidden when no
/// PerfScope is mounted (widget tests / previews).
class ParTierChip extends StatelessWidget {
  const ParTierChip({super.key, this.onTap});

  final VoidCallback? onTap;

  static String labelFor(PerfTier tier) => switch (tier) {
        PerfTier.full => 'Full',
        PerfTier.low => 'Low',
        PerfTier.ultra => 'Ultra',
      };

  @override
  Widget build(BuildContext context) {
    final g = PerfScope.maybeOf(context);
    if (g == null) return const SizedBox.shrink();
    final cs = Theme.of(context).colorScheme;
    final mp = MotionProfile.of(context);
    final auto = g.pref == PerfPref.auto ? ' (auto)' : '';
    final chip = Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: mp.blur ? cs.surfaceContainerHigh : cs.surfaceContainer,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(
            mp.off
                ? Icons.motion_photos_off
                : Icons.animation,
            size: 14,
            color: cs.primary),
        const SizedBox(width: 6),
        Text('Animations · ${labelFor(g.tier)}$auto',
            style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: cs.onSurfaceVariant)),
      ]),
    );
    if (onTap == null) return chip;
    return PressScale(onTap: onTap, child: chip);
  }
}

/// Parent-side icon-motion routing: the bundle's 9 kinds, resolved by route /
/// action name. Same table as the prototype, plus the parent-only actions
/// (correction ≈ complaint → shake, notice → pulse).
IconMotionKind parMotionForKey(String key) {
  final k = key.toLowerCase();
  if (k.contains('correction') || k.contains('complaint')) {
    return IconMotionKind.shake;
  }
  if (k.contains('notice') || k.contains('attendance') || k.contains('social')) {
    return IconMotionKind.pulse;
  }
  return motionForKey(key);
}

/// §7.7 — a scrolling body built with `ListView.builder` (lazily inflated) and
/// a small cache extent on Low/Ultra. Keeps the prototype's block order while
/// giving the governor something to tune.
class ParListView extends StatelessWidget {
  const ParListView({
    super.key,
    required this.children,
    this.padding = const EdgeInsets.all(12),
  });

  final List<Widget> children;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) => ListView.builder(
        padding: padding,
        cacheExtent: parCacheExtent(context),
        itemCount: children.length,
        itemBuilder: (context, i) => children[i],
      );
}

/// Success pulse (handoff §7.4): two `mediumImpact` beats with a short gap —
/// used wherever the app shows an approve / confirm / deliver success.
Future<void> parSuccessHaptic() async {
  await HapticFeedback.mediumImpact();
  await Future<void>.delayed(const Duration(milliseconds: 90));
  await HapticFeedback.mediumImpact();
}

/// §7.7: Full keeps Flutter's default cache extent, Low/Ultra use a small one.
double? parCacheExtent(BuildContext context) {
  final tier = MotionProfile.of(context).tier;
  return switch (tier) {
    PerfTier.ultra => 200,
    PerfTier.low => 300,
    PerfTier.full => 800,
  };
}
