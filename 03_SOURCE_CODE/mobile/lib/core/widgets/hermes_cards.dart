// Shared Hermes role-agnostic cards for the EdumID role apps.
//
// These are the widgets the staff / vendor / driver / owner lanes restyle with
// on the Hermes bundle (hermes_theme.dart). They exist so a role lane does NOT
// re-implement the hero/stat/quick/n ote pattern per screen, and so the same
// treatment is shared across lanes without touching lib/principal (the Pr*
// widgets there stay the Principal's; this file is the generic layer that any
// role app may import).
//
// Every piece is gated on [MotionProfile] via the shared motion widgets:
//   - IconMotion / CountUpText / PressScale (core/widgets)
//   - PrEntrance / PrStatCard / PrSnapTile / PrQuickTile (principal_widgets) are
//     NOT re-exported here to keep this file dependency-light; role lanes that
//     want the exact `.stat-card` motion import principal_widgets directly.
import 'package:flutter/material.dart';
import '../motion/edumid_glass_card.dart';
import '../motion/edumid_hud.dart';
import '../motion/edumid_motion_theme.dart';
import '../motion/edumid_pressable.dart';
import '../motion/edumid_screen_enter.dart';
import '../../m3/m3_motion.dart' show M3Shadow;
import '../../m3/m3_theme.dart' show M3Type, M3Vibrant;
import '../theme/hermes_theme.dart';
import 'icon_motion.dart';
import 'press_scale.dart';

/// The Hermes identity hero (`.id-hero` / `.p-hero`): the bundle's 135° gradient
/// in BOTH brightnesses with white-on-glass copy (same treatment as the
/// student / parent / teacher heroes). Falls back to the container pair when no
/// [HermesExt] is mounted (widget tests / previews).
class HermesHero extends StatelessWidget {
  const HermesHero({
    super.key,
    required this.name,
    required this.subtitle,
    this.initials,
    this.tag,
    this.chips = const [],
    this.avatarSize = 64,
    this.radius = 24,
  });

  final String name;
  final String subtitle;

  /// Initials shown in the avatar circle. Null → derived from [name].
  final String? initials;

  /// A single white-on-glass pill (e.g. "Verified" / trip status).
  final String? tag;

  /// Extra pills rendered under the subtitle.
  final List<Widget> chips;

  final double avatarSize;
  final double radius;

  String _inits() {
    final s = initials ?? name;
    if (s.trim().isEmpty) return '—';
    return s.trim().split(RegExp(r'\s+')).where((w) => w.isNotEmpty)
        .take(2).map((w) => w[0].toUpperCase()).join();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final ext = Theme.of(context).extension<HermesExt>();
    const onHero = Colors.white;
    final glass = ext != null;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: cs.primaryContainer,
        gradient: ext?.linear ?? M3Vibrant.heroGradient(cs),
        borderRadius: BorderRadius.circular(radius),
        boxShadow: ext?.glow ?? M3Shadow.card(cs.shadow),
      ),
      child: Row(
        children: [
          Container(
            width: avatarSize,
            height: avatarSize,
            alignment: Alignment.center,
            decoration: glass
                ? BoxDecoration(
                    shape: BoxShape.circle,
                    color: Colors.white.withOpacity(.18),
                    border: Border.all(color: Colors.white.withOpacity(.35), width: 1.5),
                  )
                : BoxDecoration(shape: BoxShape.circle, color: cs.onPrimaryContainer),
            child: Text(
              _inits(),
              style: TextStyle(
                fontSize: avatarSize * .34,
                fontWeight: FontWeight.w600,
                color: glass ? onHero : cs.primaryContainer,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(name,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: M3Type.heroName,
                      fontWeight: FontWeight.w600,
                      height: 30 / 28,
                      color: glass ? onHero : cs.onPrimaryContainer,
                    )),
                const SizedBox(height: 2),
                Text(subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: M3Type.heroSub,
                      color: glass
                          ? onHero.withOpacity(.85)
                          : cs.onPrimaryContainer.withOpacity(.85),
                    )),
                if (tag != null || chips.isNotEmpty) ...[
                  const SizedBox(height: 10),
                  Wrap(spacing: 8, runSpacing: 6, children: [
                    if (tag != null)
                      _HeroPill(text: tag!, onHero: onHero, glass: glass, cs: cs),
                    ...chips,
                  ]),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// White-on-glass pill used inside [HermesHero].
class _HeroPill extends StatelessWidget {
  const _HeroPill({required this.text, required this.onHero, required this.glass, required this.cs});
  final String text;
  final Color onHero;
  final bool glass;
  final ColorScheme cs;
  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
        decoration: BoxDecoration(
          color: glass ? const Color(0x33FFFFFF) : cs.onPrimaryContainer,
          borderRadius: BorderRadius.circular(999),
        ),
        child: Text(text,
            style: TextStyle(
              fontSize: M3Type.chip,
              fontWeight: FontWeight.w600,
              color: glass ? onHero : cs.primaryContainer,
            )),
      );
}

/// Prototype `.quick-card` (column, 44px tonal chip cycling primary /
/// secondary / tertiary containers) with the Hermes motion layer: the chip icon
/// wiggles on press ([IconMotion]) and the card springs ([PressScale]).
class HermesQuickCard extends StatefulWidget {
  const HermesQuickCard({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    required this.i,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String sub;

  /// Grid index — drives the container tone cycle (0/1/2).
  final int i;
  final VoidCallback onTap;

  @override
  State<HermesQuickCard> createState() => _HermesQuickCardState();
}

class _HermesQuickCardState extends State<HermesQuickCard> {
  int _token = 0;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (chipBg, chipFg) = switch ((widget.i % 3) + 1) {
      1 => (cs.primaryContainer, cs.onPrimaryContainer),
      2 => (cs.secondaryContainer, cs.onSecondaryContainer),
      _ => (cs.tertiaryContainer, cs.onTertiaryContainer),
    };
    return PressScale(
      onTap: () {
        setState(() => _token++);
        widget.onTap();
      },
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: cs.surfaceContainerLow,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: cs.outlineVariant),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: chipBg,
                borderRadius: BorderRadius.circular(12),
              ),
              child: IconMotion(
                kind: IconMotionKind.wiggle,
                playToken: _token,
                child: Icon(widget.icon, size: 22, color: chipFg),
              ),
            ),
            const SizedBox(height: 10),
            Text(widget.title,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                    fontSize: M3Type.listSub,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            const SizedBox(height: 2),
            Text(widget.sub,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(fontSize: M3Type.tiny, color: cs.onSurfaceVariant)),
          ],
        ),
      ),
    );
  }
}

/// A compact neutral provenance/gap note (replaces the old `DemoBanner` framing
/// on screens that now read a real endpoint). `tone` = info (primary) / warn
/// (tertiary) / error. Never claims a success; the text states the honest
/// source or gap.
class HermesNote extends StatelessWidget {
  const HermesNote({
    super.key,
    required this.message,
    this.icon = Icons.info_outline,
    this.tone = HermesNoteTone.info,
  });

  final String message;
  final IconData icon;
  final HermesNoteTone tone;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (bg, fg) = switch (tone) {
      HermesNoteTone.warn => (cs.tertiaryContainer, cs.onTertiaryContainer),
      HermesNoteTone.error => (cs.errorContainer, cs.onErrorContainer),
      HermesNoteTone.info => (cs.surfaceContainerHigh, cs.onSurfaceVariant),
    };
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icon, size: 16, color: fg),
          const SizedBox(width: 8),
          Expanded(
            child: Text(message,
                style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: fg)),
          ),
        ],
      ),
    );
  }
}

enum HermesNoteTone { info, warn, error }

// ===========================================================================
// Shared Hermes card components — ported from the student role prototype's
// expressive design system (`.stat-card`, `.quick-card`, `.kpi-tile`,
// `.class-tile`, `.list-item`, `.pill`).
//
// Every surface is glass: `EdumidGlassCard` (blur 16px / saturate 1.4, the
// light hairline + soft shadow, radius 16; hero surfaces 28) wrapped in
// `EdumidPressable` for the prototype press spring. No motion or surface is
// re-implemented here — both come from lib/core/motion.
// ===========================================================================

/// Prototype `.pill`: inline chip, radius 999, pad 4x12, 12px/600,
/// secondary-container fill. [onTap] makes it a pressable chip.
class EdumidPill extends StatelessWidget {
  const EdumidPill({
    super.key,
    required this.text,
    this.bg,
    this.fg,
    this.onTap,
  });

  final String text;
  final Color? bg;
  final Color? fg;
  final VoidCallback? onTap;

  Widget _chip(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final b = bg ?? cs.secondaryContainer;
    final f = fg ?? cs.onSecondaryContainer;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
      decoration: BoxDecoration(
        color: b,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(text,
          style: TextStyle(
              fontSize: 12, fontWeight: FontWeight.w600, color: f)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final w = _chip(context);
    if (onTap == null) return w;
    return EdumidPressable(onTap: onTap, child: w);
  }
}

/// Prototype `.stat-card`: icon chip (40x40 r12, cyan on grad-soft),
/// title + value (value 34/760), trailing chevron, glass surface r16,
/// pad 14x16, press lift. [staggerIndex] applies an entrance delay
/// (`exprStagger * index`) so a row of cards rises in sequence.
class EdumidStatCard extends StatelessWidget {
  const EdumidStatCard({
    super.key,
    required this.icon,
    required this.title,
    required this.value,
    this.onTap,
    this.staggerIndex = 0,
  });

  final IconData icon;
  final String title;
  final String value;
  final VoidCallback? onTap;
  final int staggerIndex;

  Widget _surface(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidGlassCard(
      radius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      child: Row(
        children: [
          EdumidIconChip(
            size: 40,
            radius: 12,
            child: Icon(icon, size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                        fontSize: 34,
                        fontWeight: FontWeight.w700,
                        letterSpacing: -0.75,
                        height: 1.1,
                        color: Colors.black87)),
                const SizedBox(height: 2),
                Text(title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                        fontSize: 13, color: cs.onSurfaceVariant)),
              ],
            ),
          ),
          Icon(Icons.chevron_right,
              size: 18, color: cs.onSurfaceVariant.withOpacity(0.7)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget w = EdumidPressable(onTap: onTap, child: _surface(context));
    if (staggerIndex > 0) {
      w = EdumidScreenEnter(
          duration: EdumidMotion.standard,
          delay: EdumidMotion.exprStagger * staggerIndex,
          child: w);
    }
    return w;
  }
}

/// Prototype `.quick-card`: icon + qc-title (600) + sub, glass surface r16,
/// pad 16, press lift. [staggerIndex] applies an entrance delay so a grid of
/// cards rises in sequence (`--i` in the prototype).
class EdumidQuickCard extends StatelessWidget {
  const EdumidQuickCard({
    super.key,
    required this.icon,
    required this.title,
    required this.sub,
    this.onTap,
    this.staggerIndex = 0,
  });

  final IconData icon;
  final String title;
  final String sub;
  final VoidCallback? onTap;
  final int staggerIndex;

  Widget _surface(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidGlassCard(
      radius: 16,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          EdumidIconChip(
            size: 44,
            radius: 12,
            child: Icon(icon, size: 22),
          ),
          const SizedBox(height: 10),
          Text(title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w600,
                  color: cs.onSurface)),
          const SizedBox(height: 2),
          Text(sub,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget w = EdumidPressable(onTap: onTap, child: _surface(context));
    if (staggerIndex > 0) {
      w = EdumidScreenEnter(
          duration: EdumidMotion.standard,
          delay: EdumidMotion.exprStagger * staggerIndex,
          child: w);
    }
    return w;
  }
}

/// Prototype `.kpi-tile`: value (30/760) + label, glass surface r16,
/// pad 14x16, press lift.
class EdumidKpiTile extends StatelessWidget {
  const EdumidKpiTile({
    super.key,
    required this.value,
    required this.label,
    this.onTap,
    this.staggerIndex = 0,
  });

  final String value;
  final String label;
  final VoidCallback? onTap;
  final int staggerIndex;

  Widget _surface(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidGlassCard(
      radius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(value,
              style: const TextStyle(
                  fontSize: 30,
                  fontWeight: FontWeight.w700,
                  letterSpacing: -0.75,
                  color: Colors.black87)),
          const SizedBox(height: 2),
          Text(label,
              style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget w = EdumidPressable(onTap: onTap, child: _surface(context));
    if (staggerIndex > 0) {
      w = EdumidScreenEnter(
          duration: EdumidMotion.standard,
          delay: EdumidMotion.exprStagger * staggerIndex,
          child: w);
    }
    return w;
  }
}

/// Prototype `.class-tile`: ct-name (21/700) + meta, glass surface r16,
/// pad 16, press lift.
class EdumidClassTile extends StatelessWidget {
  const EdumidClassTile({
    super.key,
    required this.name,
    required this.meta,
    this.onTap,
    this.staggerIndex = 0,
  });

  final String name;
  final String meta;
  final VoidCallback? onTap;
  final int staggerIndex;

  Widget _surface(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return EdumidGlassCard(
      radius: 16,
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(name,
              style: TextStyle(
                  fontSize: 21,
                  fontWeight: FontWeight.w700,
                  color: cs.onSurface)),
          const SizedBox(height: 2),
          Text(meta,
              style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant)),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget w = EdumidPressable(onTap: onTap, child: _surface(context));
    if (staggerIndex > 0) {
      w = EdumidScreenEnter(
          duration: EdumidMotion.standard,
          delay: EdumidMotion.exprStagger * staggerIndex,
          child: w);
    }
    return w;
  }
}

/// Prototype `.list-item`: flex row, gap 16, pad 12x16, radius 16, glass,
/// press lift, hover border `rgba(167,139,250,.4)`.
class EdumidListItem extends StatefulWidget {
  const EdumidListItem({
    super.key,
    required this.title,
    this.sub,
    this.leading,
    this.trailing,
    this.onTap,
    this.staggerIndex = 0,
  });

  final String title;
  final String? sub;
  final Widget? leading;
  final Widget? trailing;
  final VoidCallback? onTap;
  final int staggerIndex;

  @override
  State<EdumidListItem> createState() => _EdumidListItemState();
}

class _EdumidListItemState extends State<EdumidListItem> {
  bool _hovered = false;

  Widget _surface(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final children = <Widget>[
      if (widget.leading != null) ...[
        widget.leading!,
        const SizedBox(width: 12),
      ],
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(widget.title,
                style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: cs.onSurface)),
            if (widget.sub != null && widget.sub!.isNotEmpty)
              Text(widget.sub!,
                  style: TextStyle(
                      fontSize: 12, color: cs.onSurfaceVariant)),
          ],
        ),
      ),
      if (widget.trailing != null) widget.trailing!,
    ];
    return EdumidGlassCard(
      radius: 16,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      borderColor: _hovered ? const Color(0x66A78BFA) : null,
      child: Row(children: children),
    );
  }

  @override
  Widget build(BuildContext context) {
    Widget w = MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: EdumidPressable(
        onTap: widget.onTap,
        hoverLift: true,
        child: _surface(context),
      ),
    );
    if (widget.staggerIndex > 0) {
      w = EdumidScreenEnter(
          duration: EdumidMotion.standard,
          delay: EdumidMotion.exprStagger * widget.staggerIndex,
          child: w);
    }
    return w;
  }
}
