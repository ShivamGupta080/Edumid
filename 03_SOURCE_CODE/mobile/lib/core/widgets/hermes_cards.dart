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
