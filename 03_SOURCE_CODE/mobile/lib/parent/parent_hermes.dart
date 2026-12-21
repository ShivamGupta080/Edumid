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
import 'dart:ui' show ImageFilter;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/perf/motion_profile.dart';
import '../core/perf/perf_governor.dart';
import '../core/theme/hermes_theme.dart';
import '../core/widgets/icon_motion.dart';
import '../core/widgets/press_scale.dart';

/// Hermes hero surface (prototype `.id-hero`): the bundle's 135° brand
/// gradient in BOTH brightnesses, radius 28, glow while motion is on and a
/// 1px `glassBorder` hairline. Ultra gets the flat variant (no shadow).
class ParHeroCard extends StatelessWidget {
  const ParHeroCard({
    super.key,
    required this.child,
    this.radius = 28,
    this.padding = const EdgeInsets.all(16),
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
    return Container(
      width: double.infinity,
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: cs.primaryContainer,
        gradient: gradient,
        borderRadius: BorderRadius.circular(radius),
        // Ultra: no shadow at all, just the hairline border (§4).
        boxShadow: mp.off ? null : (ext?.glow ?? const []),
        border: Border.all(
          color: mp.flatSurfaces
              ? cs.outlineVariant
              : (ext?.glassBorder ?? cs.outlineVariant),
        ),
      ),
      child: Padding(padding: padding, child: child),
    );
  }
}

/// Glass card: `BackdropFilter` blur + `glassBorder` on Full, a solid
/// `surfaceContainer` with no blur on Low/Ultra (handoff §4, §8.9).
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

    Widget surface = Container(
      padding: padding,
      decoration: BoxDecoration(
        // Blur is Full-only; everything else paints the solid container.
        color: mp.blur ? (ext?.glass ?? cs.surfaceContainer) : cs.surfaceContainer,
        borderRadius: r,
        border: Border.all(color: ext?.glassBorder ?? cs.outlineVariant),
        boxShadow: mp.off ? null : (ext?.glow ?? const []),
      ),
      child: child,
    );
    if (mp.blur) {
      surface = ClipRRect(
        borderRadius: r,
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 18, sigmaY: 18),
          child: surface,
        ),
      );
    }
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
